import { GoogleGenAI, Type } from '@google/genai';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type {
  CaptionPresetId,
  FramingMode,
  HighlightCategory,
  TranscriptSegment,
  WordToken,
} from '../src/types/aiclip.ts';

const execFileAsync = promisify(execFile);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface VideoProbeInfo {
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export async function probeVideo(videoPath: string): Promise<VideoProbeInfo> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'quiet',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    videoPath,
  ]);
  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{
      codec_type?: string;
      width?: number;
      height?: number;
      duration?: string;
    }>;
  };
  const videoStream = parsed.streams?.find((s) => s.codec_type === 'video');
  const audioStream = parsed.streams?.find((s) => s.codec_type === 'audio');
  const rawDuration =
    Number(parsed.format?.duration) || Number(videoStream?.duration) || 0;

  return {
    durationSec: Math.max(0, Number(rawDuration.toFixed(2))),
    width: videoStream?.width ?? 0,
    height: videoStream?.height ?? 0,
    hasAudio: Boolean(audioStream),
  };
}

export async function extractAudioTrack(
  videoPath: string,
  audioPath: string
): Promise<void> {
  await execFileAsync(
    'ffmpeg',
    [
      '-y',
      '-i',
      videoPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '64k',
      audioPath,
    ],
    { maxBuffer: 10 * 1024 * 1024 }
  );
}

export async function transcribeAudioWithGemini(
  audioPath: string,
  durationSec: number
): Promise<string> {
  const ai = getGeminiClient();
  const audioBuffer = await fs.promises.readFile(audioPath);
  const base64Audio = audioBuffer.toString('base64');

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'audio/mp3',
            data: base64Audio,
          },
        },
        {
          text: `Transcribe all spoken dialogue in this ${Math.round(
            durationSec
          )}-second audio recording verbatim. Prefix each sentence or natural phrase with an approximate timestamp in [MM:SS] format. If there is no intelligible speech, respond strictly with NO_SPEECH_DETECTED.`,
        },
      ],
    },
  });

  const text = (response.text ?? '').trim();
  if (!text || text === 'NO_SPEECH_DETECTED') {
    throw new Error(
      'No intelligible spoken dialogue was detected in this video audio track.'
    );
  }
  return text;
}

interface AnalyzedHighlightRaw {
  title: string;
  hookText: string;
  category: HighlightCategory;
  rationale: string;
  startSec: number;
  endSec: number;
  excerptText: string;
}

export interface HighlightAnalysisOutput {
  segments: TranscriptSegment[];
  highlights: Array<{
    title: string;
    hookText: string;
    category: HighlightCategory;
    rationale: string;
    startSec: number;
    endSec: number;
    words: WordToken[];
  }>;
}

const VALID_CATEGORIES = new Set<HighlightCategory>([
  'Hook',
  'Educational',
  'Explanation',
  'Storytelling',
  'Funny',
  'Conclusion',
  'Interesting',
]);

function buildWordTokensFromSegments(
  segments: TranscriptSegment[],
  fallbackText: string,
  clipStartSec: number,
  clipEndSec: number
): WordToken[] {
  const overlapping = segments.filter(
    (s) => s.endSec > clipStartSec && s.startSec < clipEndSec && s.text.trim().length > 0
  );

  const tokens: WordToken[] = [];

  if (overlapping.length > 0) {
    for (const seg of overlapping) {
      const sStart = Math.max(clipStartSec, seg.startSec);
      const sEnd = Math.min(clipEndSec, seg.endSec);
      const words = seg.text.trim().split(/\s+/).filter(Boolean);
      if (words.length === 0 || sEnd <= sStart) continue;

      const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0);
      let cursor = sStart;
      const span = sEnd - sStart;
      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const share = (Math.max(2, w.length) / totalWeight) * span;
        const wEnd = i === words.length - 1 ? sEnd : Math.min(sEnd, cursor + share);
        tokens.push({
          text: w,
          startSec: Number(cursor.toFixed(3)),
          endSec: Number(Math.max(cursor + 0.08, wEnd).toFixed(3)),
        });
        cursor = wEnd;
      }
    }
  }

  if (tokens.length === 0 && fallbackText.trim().length > 0) {
    const words = fallbackText.trim().split(/\s+/).filter(Boolean);
    const span = Math.max(1, clipEndSec - clipStartSec);
    const totalWeight = words.reduce((acc, w) => acc + Math.max(2, w.length), 0);
    let cursor = clipStartSec;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      const share = (Math.max(2, w.length) / totalWeight) * span;
      const wEnd =
        i === words.length - 1 ? clipEndSec : Math.min(clipEndSec, cursor + share);
      tokens.push({
        text: w,
        startSec: Number(cursor.toFixed(3)),
        endSec: Number(Math.max(cursor + 0.08, wEnd).toFixed(3)),
      });
      cursor = wEnd;
    }
  }

  return tokens.slice(0, 380);
}

export async function analyzeTranscriptHighlights(params: {
  transcriptText: string;
  durationSec: number;
  targetDurationSec: number;
}): Promise<HighlightAnalysisOutput> {
  const ai = getGeminiClient();
  const safeDuration = Math.max(5, params.durationSec || 60);
  const desiredClipCount = safeDuration < 40 ? 2 : safeDuration < 120 ? 3 : 5;
  const minClipLen = Math.min(12, Math.max(4, Math.floor(safeDuration * 0.4)));
  const maxClipLen = Math.min(safeDuration, Math.max(minClipLen + 4, params.targetDurationSec));

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `You are an expert short-form video editor specializing in YouTube Shorts, TikTok, and Instagram Reels.

Total video duration: ${safeDuration.toFixed(1)} seconds.
Target clip length: ~${params.targetDurationSec} seconds (strictly between ${minClipLen}s and ${maxClipLen}s, and within [0, ${safeDuration.toFixed(1)}]).

Analyze this timestamped transcript:
"""
${params.transcriptText.slice(0, 40000)}
"""

Tasks:
1. Produce clean chronological transcript segments covering the speech with accurate startSec and endSec (in seconds).
2. Identify ${desiredClipCount} high-engagement vertical short-video moments (look for strong opening hooks, interesting statements, educational insights, clear explanations, emotional storytelling, funny moments, and memorable conclusions).
3. Ensure every clip has startSec >= 0, endSec <= ${safeDuration.toFixed(1)}, endSec > startSec + 3, a compelling title, an opening hookText, a category, a short rationale, and the exact spoken excerptText from that timeframe.`,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          segments: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                startSec: { type: Type.NUMBER },
                endSec: { type: Type.NUMBER },
                text: { type: Type.STRING },
              },
              required: ['startSec', 'endSec', 'text'],
            },
          },
          highlights: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                hookText: { type: Type.STRING },
                category: {
                  type: Type.STRING,
                  description:
                    'Must be one of: Hook, Educational, Explanation, Storytelling, Funny, Conclusion, Interesting',
                },
                rationale: { type: Type.STRING },
                startSec: { type: Type.NUMBER },
                endSec: { type: Type.NUMBER },
                excerptText: { type: Type.STRING },
              },
              required: [
                'title',
                'hookText',
                'category',
                'rationale',
                'startSec',
                'endSec',
                'excerptText',
              ],
            },
          },
        },
        required: ['segments', 'highlights'],
      },
    },
  });

  const rawJson = (response.text ?? '').trim();
  if (!rawJson) {
    throw new Error('AI highlight analysis returned an empty response.');
  }

  const parsed = JSON.parse(rawJson) as {
    segments?: TranscriptSegment[];
    highlights?: AnalyzedHighlightRaw[];
  };

  const segments: TranscriptSegment[] = (parsed.segments ?? [])
    .map((s) => ({
      startSec: Math.max(0, Math.min(safeDuration, Number(s.startSec) || 0)),
      endSec: Math.max(0, Math.min(safeDuration, Number(s.endSec) || 0)),
      text: String(s.text ?? '').trim(),
    }))
    .filter((s) => s.endSec > s.startSec && s.text.length > 0)
    .slice(0, 450);

  const rawHighlights = parsed.highlights ?? [];
  if (rawHighlights.length === 0) {
    throw new Error('No highlight segments could be identified from the transcript.');
  }

  const highlights = rawHighlights.slice(0, 8).map((h, idx) => {
    let startSec = Math.max(0, Math.min(safeDuration - 3, Number(h.startSec) || 0));
    let endSec = Math.min(safeDuration, Number(h.endSec) || safeDuration);
    if (endSec <= startSec + 2) {
      startSec = Math.max(0, Math.min(safeDuration - 4, (idx * safeDuration) / rawHighlights.length));
      endSec = Math.min(safeDuration, startSec + Math.min(params.targetDurationSec, safeDuration - startSec));
    }
    const category: HighlightCategory = VALID_CATEGORIES.has(h.category)
      ? h.category
      : 'Interesting';
    const words = buildWordTokensFromSegments(
      segments,
      String(h.excerptText ?? ''),
      startSec,
      endSec
    );

    return {
      title: String(h.title || `Clip ${idx + 1}`).slice(0, 150),
      hookText: String(h.hookText || '').slice(0, 250),
      category,
      rationale: String(h.rationale || '').slice(0, 480),
      startSec: Number(startSec.toFixed(2)),
      endSec: Number(endSec.toFixed(2)),
      words,
    };
  });

  return { segments, highlights };
}

function formatAssTime(sec: number): string {
  const clamped = Math.max(0, sec);
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = Math.floor(clamped % 60);
  const cs = Math.min(99, Math.floor((clamped - Math.floor(clamped)) * 100));
  return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(
    2,
    '0'
  )}.${String(cs).padStart(2, '0')}`;
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')');
}

interface PresetAssConfig {
  fontName: string;
  fontSize: number;
  bold: number;
  baseColorAss: string;
  activeColorAss: string;
  outlineColorAss: string;
  backColorAss: string;
  borderStyle: number;
  outline: number;
  shadow: number;
  marginV: number;
  uppercase: boolean;
  scalePop: number;
}

function getAssStyleForPreset(preset: CaptionPresetId): PresetAssConfig {
  switch (preset) {
    case 'violet-pulse':
      return {
        fontName: 'DejaVu Sans',
        fontSize: 78,
        bold: -1,
        baseColorAss: '&H00FFFFFF',
        activeColorAss: '&H0080DE4A', // #4ADE80 lush green
        outlineColorAss: '&H000B120D',
        backColorAss: '&H80000000',
        borderStyle: 1,
        outline: 6,
        shadow: 2,
        marginV: 340,
        uppercase: true,
        scalePop: 112,
      };
    case 'gold-impact':
      return {
        fontName: 'DejaVu Sans',
        fontSize: 80,
        bold: -1,
        baseColorAss: '&H00FFFFFF',
        activeColorAss: '&H0000F5B9', // #B9F500 Acid Lime
        outlineColorAss: '&H000B120D',
        backColorAss: '&H90000000',
        borderStyle: 1,
        outline: 7,
        shadow: 3,
        marginV: 350,
        uppercase: true,
        scalePop: 114,
      };
    case 'clean-glass':
      return {
        fontName: 'DejaVu Sans',
        fontSize: 60,
        bold: 0,
        baseColorAss: '&H00F8FAFC',
        activeColorAss: '&H005EC522', // #22C55E emerald green
        outlineColorAss: '&H000B120D',
        backColorAss: '&H660B120D',
        borderStyle: 3,
        outline: 14,
        shadow: 0,
        marginV: 270,
        uppercase: false,
        scalePop: 103,
      };
    case 'bold-pop':
    default:
      return {
        fontName: 'DejaVu Sans',
        fontSize: 82,
        bold: -1,
        baseColorAss: '&H00FFFFFF',
        activeColorAss: '&H001A6BFF', // #FF6B1A wild orange
        outlineColorAss: '&H000B120D',
        backColorAss: '&H90000000',
        borderStyle: 1,
        outline: 7,
        shadow: 3,
        marginV: 350,
        uppercase: true,
        scalePop: 115,
      };
  }
}

export async function generateAssSubtitleFile(params: {
  words: WordToken[];
  clipStartSec: number;
  clipEndSec: number;
  preset: CaptionPresetId;
  outAssPath: string;
}): Promise<void> {
  const cfg = getAssStyleForPreset(params.preset);
  const clipDuration = Math.max(0.5, params.clipEndSec - params.clipStartSec);

  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,${cfg.fontName},${cfg.fontSize},${cfg.baseColorAss},${cfg.activeColorAss},${cfg.outlineColorAss},${cfg.backColorAss},${cfg.bold},0,0,0,100,100,0,0,${cfg.borderStyle},${cfg.outline},${cfg.shadow},2,64,64,${cfg.marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const relativeWords = params.words
    .map((w) => ({
      text: cfg.uppercase ? w.text.toUpperCase() : w.text,
      start: Math.max(0, w.startSec - params.clipStartSec),
      end: Math.min(clipDuration, w.endSec - params.clipStartSec),
    }))
    .filter((w) => w.end > w.start && w.start < clipDuration);

  // Group words into punchy 2-3 word chunks
  const chunks: Array<typeof relativeWords> = [];
  let current: typeof relativeWords = [];
  let charCount = 0;

  for (const w of relativeWords) {
    if (
      current.length >= 3 ||
      (current.length >= 2 && charCount + w.text.length > 16)
    ) {
      chunks.push(current);
      current = [];
      charCount = 0;
    }
    current.push(w);
    charCount += w.text.length + 1;
  }
  if (current.length > 0) {
    chunks.push(current);
  }

  const lines: string[] = [];
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      const activeWord = chunk[i];
      const nextWord = chunk[i + 1];
      const lineStart = activeWord.start;
      const lineEnd = nextWord ? Math.max(activeWord.end, nextWord.start) : activeWord.end;
      if (lineEnd <= lineStart) continue;

      const rendered = chunk
        .map((w, idx) => {
          const safe = escapeAssText(w.text);
          if (idx === i) {
            return `{\\c${cfg.activeColorAss}\\fscx${cfg.scalePop}\\fscy${cfg.scalePop}}${safe}{\\rDefault}`;
          }
          return safe;
        })
        .join(' ');

      lines.push(
        `Dialogue: 0,${formatAssTime(lineStart)},${formatAssTime(
          lineEnd
        )},Default,,0,0,0,,${rendered}`
      );
    }
  }

  await fs.promises.writeFile(params.outAssPath, header + lines.join('\n') + '\n', 'utf-8');
}

export async function renderVerticalClipMp4(params: {
  sourcePath: string;
  outPath: string;
  assPath: string;
  startSec: number;
  endSec: number;
  framingMode: FramingMode;
  hasAudio: boolean;
}): Promise<void> {
  const duration = Math.max(1, params.endSec - params.startSec);
  const workDir = path.dirname(params.assPath);
  const assFileName = path.basename(params.assPath);

  const filterGraph =
    params.framingMode === 'fit'
      ? `split[bg][fg];[bg]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=24:6,eq=brightness=-0.08[bgb];[fg]scale=1080:-2:force_original_aspect_ratio=decrease[fgb];[bgb][fgb]overlay=(W-w)/2:(H-h)/2,setsar=1,ass=${assFileName}`
      : `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,ass=${assFileName}`;

  const args = [
    '-y',
    '-ss',
    params.startSec.toFixed(3),
    '-i',
    params.sourcePath,
    '-t',
    duration.toFixed(3),
    '-vf',
    filterGraph,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '22',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
  ];

  if (params.hasAudio) {
    args.push('-c:a', 'aac', '-b:a', '128k');
  } else {
    args.push('-an');
  }

  args.push(params.outPath);

  await execFileAsync('ffmpeg', args, {
    cwd: workDir,
    maxBuffer: 20 * 1024 * 1024,
  });
}
