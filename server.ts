import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import {
  analyzeTranscriptHighlights,
  extractAudioTrack,
  generateAssSubtitleFile,
  probeVideo,
  renderVerticalClipMp4,
  transcribeAudioWithGemini,
} from './server/mediaPipeline.ts';
import type {
  CaptionPresetId,
  ClipData,
  FramingMode,
  PipelineStageEvent,
  TranscriptSegment,
  YouTubeInspectResult,
} from './src/types/aiclip.ts';

const PORT = 3000;
const MEDIA_ROOT = path.resolve(process.cwd(), 'workspace_media');
fs.mkdirSync(MEDIA_ROOT, { recursive: true });

interface ServerJobRecord {
  jobId: string;
  projectId: string;
  sourcePath: string;
  originalName: string;
  fileSizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  captionPreset: CaptionPresetId;
  framingMode: FramingMode;
  targetDurationSec: number;
  latestEvent: PipelineStageEvent;
  transcriptText?: string;
  transcriptSegments: TranscriptSegment[];
  clips: ClipData[];
  listeners: Set<Response>;
}

const jobs = new Map<string, ServerJobRecord>();

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.mov', '.webm', '.mkv', '.m4v']);

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const jobId = (req as Request & { uploadJobId?: string }).uploadJobId || crypto.randomUUID();
    (req as Request & { uploadJobId?: string }).uploadJobId = jobId;
    const jobDir = path.join(MEDIA_ROOT, jobId);
    fs.mkdirSync(jobDir, { recursive: true });
    cb(null, jobDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    cb(null, `source${ext}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 500 * 1024 * 1024, // 500 MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isVideoMime = file.mimetype.startsWith('video/');
    if (ALLOWED_EXTENSIONS.has(ext) || isVideoMime) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file format. Please upload MP4, MOV, WebM, or MKV.'));
    }
  },
});

function emitJobEvent(job: ServerJobRecord, event: PipelineStageEvent): void {
  job.latestEvent = event;
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const res of job.listeners) {
    res.write(payload);
  }
}

function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        const v = parsed.searchParams.get('v');
        return v && /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
      }
      const shortsMatch = parsed.pathname.match(/^\/(shorts|embed|live)\/([a-zA-Z0-9_-]{11})/);
      if (shortsMatch) return shortsMatch[2];
    }
    return null;
  } catch {
    return null;
  }
}

async function runProcessingPipeline(job: ServerJobRecord): Promise<void> {
  const jobDir = path.dirname(job.sourcePath);
  const audioPath = path.join(jobDir, 'audio.mp3');

  try {
    if (!job.hasAudio) {
      throw new Error(
        'This video does not contain an audio track. WildClip requires spoken audio to transcribe and detect highlights.'
      );
    }

    emitJobEvent(job, {
      stage: 'extracting',
      percent: 15,
      message: 'Extracting mono audio stream with FFmpeg...',
      durationSec: job.durationSec,
      width: job.width,
      height: job.height,
    });

    await extractAudioTrack(job.sourcePath, audioPath);

    emitJobEvent(job, {
      stage: 'transcribing',
      percent: 38,
      message: 'Generating verbatim timestamped transcript with Gemini...',
    });

    const transcriptText = await transcribeAudioWithGemini(audioPath, job.durationSec);
    job.transcriptText = transcriptText;

    emitJobEvent(job, {
      stage: 'analyzing',
      percent: 60,
      message: 'Detecting hooks, insights, and viral moments...',
      transcriptText,
    });

    const analysis = await analyzeTranscriptHighlights({
      transcriptText,
      durationSec: job.durationSec,
      targetDurationSec: job.targetDurationSec,
    });
    job.transcriptSegments = analysis.segments;

    const clips: ClipData[] = analysis.highlights.map((h, index) => ({
      id: `clip_${index + 1}_${crypto.randomBytes(3).toString('hex')}`,
      projectId: job.projectId,
      title: h.title,
      hookText: h.hookText,
      category: h.category,
      rationale: h.rationale,
      startSec: h.startSec,
      endSec: h.endSec,
      framingMode: job.framingMode,
      captionPreset: job.captionPreset,
      renderStatus: 'pending',
      words: h.words,
    }));
    job.clips = clips;

    for (let i = 0; i < clips.length; i++) {
      const clip = clips[i];
      clip.renderStatus = 'rendering';
      const basePercent = 68 + Math.round((i / clips.length) * 28);
      emitJobEvent(job, {
        stage: 'rendering',
        percent: basePercent,
        message: `Rendering 9:16 clip ${i + 1} of ${clips.length}: "${clip.title}"...`,
        clips: [...clips],
        transcriptSegments: job.transcriptSegments,
      });

      const assPath = path.join(jobDir, `${clip.id}.ass`);
      const mp4Name = `${clip.id}.mp4`;
      const outMp4Path = path.join(jobDir, mp4Name);

      try {
        await generateAssSubtitleFile({
          words: clip.words,
          clipStartSec: clip.startSec,
          clipEndSec: clip.endSec,
          preset: clip.captionPreset,
          outAssPath: assPath,
        });

        await renderVerticalClipMp4({
          sourcePath: job.sourcePath,
          outPath: outMp4Path,
          assPath,
          startSec: clip.startSec,
          endSec: clip.endSec,
          framingMode: clip.framingMode,
          hasAudio: job.hasAudio,
        });

        clip.renderStatus = 'ready';
        clip.downloadUrl = `/api/media/${job.jobId}/${mp4Name}`;
      } catch (renderErr) {
        clip.renderStatus = 'error';
        clip.errorMessage =
          renderErr instanceof Error ? renderErr.message : 'FFmpeg render failed';
      }
    }

    emitJobEvent(job, {
      stage: 'completed',
      percent: 100,
      message: `Generated ${clips.filter((c) => c.renderStatus === 'ready').length} vertical 9:16 clips.`,
      durationSec: job.durationSec,
      width: job.width,
      height: job.height,
      transcriptText: job.transcriptText,
      transcriptSegments: job.transcriptSegments,
      clips: [...clips],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Video processing failed.';
    emitJobEvent(job, {
      stage: 'failed',
      percent: 0,
      message,
      error: message,
    });
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Upload local video and probe real metadata
  app.post('/api/jobs/upload', (req, res) => {
    const uploadJobId = `job_${crypto.randomBytes(6).toString('hex')}`;
    (req as Request & { uploadJobId?: string }).uploadJobId = uploadJobId;

    upload.single('video')(req, res, async (err) => {
      if (err) {
        res.status(400).json({ error: err.message || 'Upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No video file provided.' });
        return;
      }

      try {
        const probe = await probeVideo(req.file.path);
        const projectId =
          typeof req.body?.projectId === 'string' && req.body.projectId.trim()
            ? req.body.projectId.trim()
            : `proj_${uploadJobId}`;

        const record: ServerJobRecord = {
          jobId: uploadJobId,
          projectId,
          sourcePath: req.file.path,
          originalName: req.file.originalname,
          fileSizeBytes: req.file.size,
          durationSec: probe.durationSec,
          width: probe.width,
          height: probe.height,
          hasAudio: probe.hasAudio,
          captionPreset: 'bold-pop',
          framingMode: 'crop',
          targetDurationSec: 30,
          latestEvent: {
            stage: 'queued',
            percent: 5,
            message: 'Video uploaded and validated. Ready for AI processing.',
            durationSec: probe.durationSec,
            width: probe.width,
            height: probe.height,
          },
          transcriptSegments: [],
          clips: [],
          listeners: new Set(),
        };
        jobs.set(uploadJobId, record);

        res.json({
          jobId: uploadJobId,
          projectId,
          originalName: req.file.originalname,
          fileSizeBytes: req.file.size,
          durationSec: probe.durationSec,
          width: probe.width,
          height: probe.height,
          hasAudio: probe.hasAudio,
        });
      } catch (probeErr) {
        fs.rmSync(path.join(MEDIA_ROOT, uploadJobId), { recursive: true, force: true });
        res.status(400).json({
          error:
            probeErr instanceof Error
              ? `Invalid or unreadable video stream: ${probeErr.message}`
              : 'Could not inspect uploaded video.',
        });
      }
    });
  });

  // Start AI transcription + highlight detection + 9:16 FFmpeg rendering
  app.post('/api/jobs/:jobId/process', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Upload job not found. Please re-upload your video.' });
      return;
    }

    const { captionPreset, framingMode, targetDurationSec, projectId } = req.body ?? {};
    if (projectId && typeof projectId === 'string') job.projectId = projectId;
    if (captionPreset) job.captionPreset = captionPreset as CaptionPresetId;
    if (framingMode) job.framingMode = framingMode as FramingMode;
    if (typeof targetDurationSec === 'number') {
      job.targetDurationSec = Math.max(15, Math.min(90, targetDurationSec));
    }

    res.json({ started: true, jobId: job.jobId });
    void runProcessingPipeline(job);
  });

  // SSE stream of processing status
  app.get('/api/jobs/:jobId/stream', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    job.listeners.add(res);
    res.write(`data: ${JSON.stringify(job.latestEvent)}\n\n`);

    req.on('close', () => {
      job.listeners.delete(res);
    });
  });

  app.get('/api/jobs/:jobId', (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json({
      jobId: job.jobId,
      projectId: job.projectId,
      durationSec: job.durationSec,
      width: job.width,
      height: job.height,
      transcriptText: job.transcriptText,
      transcriptSegments: job.transcriptSegments,
      clips: job.clips,
      latestEvent: job.latestEvent,
    });
  });

  // Re-render a single clip with updated trim, framing, or caption preset
  app.post('/api/jobs/:jobId/clips/:clipId/render', async (req, res) => {
    const job = jobs.get(req.params.jobId);
    if (!job) {
      res.status(404).json({
        error:
          'Source video session has expired on the server. Re-upload the source video to re-render MP4 clips.',
      });
      return;
    }

    const clip = job.clips.find((c) => c.id === req.params.clipId);
    if (!clip) {
      res.status(404).json({ error: 'Clip not found in active job.' });
      return;
    }

    const { startSec, endSec, framingMode, captionPreset } = req.body ?? {};
    const nextStart =
      typeof startSec === 'number' ? Math.max(0, startSec) : clip.startSec;
    const nextEnd =
      typeof endSec === 'number'
        ? Math.min(job.durationSec, Math.max(nextStart + 2, endSec))
        : clip.endSec;

    clip.startSec = Number(nextStart.toFixed(2));
    clip.endSec = Number(nextEnd.toFixed(2));
    if (framingMode === 'crop' || framingMode === 'fit') {
      clip.framingMode = framingMode;
    }
    if (
      captionPreset === 'bold-pop' ||
      captionPreset === 'violet-pulse' ||
      captionPreset === 'gold-impact' ||
      captionPreset === 'clean-glass'
    ) {
      clip.captionPreset = captionPreset;
    }
    clip.renderStatus = 'rendering';

    const jobDir = path.dirname(job.sourcePath);
    const assPath = path.join(jobDir, `${clip.id}.ass`);
    const mp4Name = `${clip.id}_${Date.now()}.mp4`;
    const outMp4Path = path.join(jobDir, mp4Name);

    try {
      await generateAssSubtitleFile({
        words: clip.words,
        clipStartSec: clip.startSec,
        clipEndSec: clip.endSec,
        preset: clip.captionPreset,
        outAssPath: assPath,
      });

      await renderVerticalClipMp4({
        sourcePath: job.sourcePath,
        outPath: outMp4Path,
        assPath,
        startSec: clip.startSec,
        endSec: clip.endSec,
        framingMode: clip.framingMode,
        hasAudio: job.hasAudio,
      });

      clip.renderStatus = 'ready';
      clip.downloadUrl = `/api/media/${job.jobId}/${mp4Name}`;
      res.json({ clip });
    } catch (renderErr) {
      clip.renderStatus = 'error';
      clip.errorMessage =
        renderErr instanceof Error ? renderErr.message : 'Re-render failed.';
      res.status(500).json({ error: clip.errorMessage });
    }
  });

  // Cancel / delete server job media
  app.delete('/api/jobs/:jobId', (req, res) => {
    const jobId = req.params.jobId;
    if (!/^[a-zA-Z0-9_-]+$/.test(jobId)) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }
    const job = jobs.get(jobId);
    if (job) {
      for (const listener of job.listeners) {
        listener.end();
      }
      jobs.delete(jobId);
    }
    fs.rmSync(path.join(MEDIA_ROOT, jobId), { recursive: true, force: true });
    res.json({ deleted: true });
  });

  // Stream or download rendered MP4 clip with HTTP Range support
  app.get('/api/media/:jobId/:filename', (req, res) => {
    const { jobId, filename } = req.params;
    if (
      !/^[a-zA-Z0-9_-]+$/.test(jobId) ||
      !/^[a-zA-Z0-9_.-]+\.mp4$/.test(filename)
    ) {
      res.status(400).json({ error: 'Invalid media path.' });
      return;
    }

    const filePath = path.join(MEDIA_ROOT, jobId, filename);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Rendered clip file not found.' });
      return;
    }

    const stat = fs.statSync(filePath);
    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="WildClip_${filename}"`
      );
    }
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Content-Length': chunkSize,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { 'Content-Length': stat.size });
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // Inspect YouTube URL via official public oEmbed endpoint (no unauthorized video scraping)
  app.post('/api/youtube/inspect', async (req, res) => {
    const rawUrl = String(req.body?.url ?? '').trim();
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({
        error:
          'Enter a valid YouTube video URL (youtube.com/watch?v=..., youtu.be/..., or youtube.com/shorts/...).',
      });
      return;
    }

    try {
      const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`
      );

      if (!oembedRes.ok) {
        res.status(404).json({
          error:
            'Could not verify this YouTube video via oEmbed. It may be private, unlisted, or age-restricted.',
        });
        return;
      }

      const oembed = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };

      const result: YouTubeInspectResult = {
        videoId,
        url: canonicalUrl,
        title: oembed.title || `YouTube Video (${videoId})`,
        authorName: oembed.author_name || 'YouTube Creator',
        thumbnailUrl:
          oembed.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        captionsAvailable: false,
        limitationNote:
          'YouTube restricts automated server-side downloading of raw video streams. WildClip never fakes unrendered clips—please upload a local MP4, MOV, or WebM copy of your video to extract audio, generate dynamic captions, and export 9:16 MP4 shorts.',
      };

      res.json(result);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? `Unable to reach YouTube metadata service: ${err.message}`
            : 'Unable to inspect YouTube URL.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`WildClip server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
