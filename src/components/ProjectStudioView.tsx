import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  Download,
  FileText,
  Film,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Scissors,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDuration } from '../lib/format.ts';
import { CAPTION_TEMPLATES } from '../lib/templates.ts';
import type {
  CaptionPresetId,
  ClipData,
  FramingMode,
  ProjectData,
} from '../types/aiclip.ts';

interface ProjectStudioViewProps {
  project: ProjectData;
  clips: ClipData[];
  loadingClips: boolean;
  onBack: () => void;
  onUpdateClip: (clip: ClipData) => Promise<void>;
}

export function ProjectStudioView({
  project,
  clips,
  loadingClips,
  onBack,
  onUpdateClip,
}: ProjectStudioViewProps) {
  const [selectedClipId, setSelectedClipId] = useState<string>(clips[0]?.id ?? '');
  const [inspectorTab, setInspectorTab] = useState<'clips' | 'style' | 'transcript'>('clips');
  const [transcriptQuery, setTranscriptQuery] = useState('');

  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(30);
  const [framingMode, setFramingMode] = useState<FramingMode>('crop');
  const [captionPreset, setCaptionPreset] = useState<CaptionPresetId>('bold-pop');
  const [rerendering, setRerendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [clipPlayDuration, setClipPlayDuration] = useState(0);
  const [showOverlayPreview, setShowOverlayPreview] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const selectedClip = useMemo(
    () => clips.find((c) => c.id === selectedClipId) ?? clips[0] ?? null,
    [clips, selectedClipId]
  );

  useEffect(() => {
    if (clips.length > 0 && !clips.some((c) => c.id === selectedClipId)) {
      setSelectedClipId(clips[0].id);
    }
  }, [clips, selectedClipId]);

  useEffect(() => {
    if (selectedClip) {
      setTrimStart(selectedClip.startSec);
      setTrimEnd(selectedClip.endSec);
      setFramingMode(selectedClip.framingMode);
      setCaptionPreset(selectedClip.captionPreset);
      setRenderError(null);
      setCurrentTimeSec(0);
      setIsPlaying(false);
    }
  }, [selectedClip?.id]);

  const filteredSegments = useMemo(() => {
    const q = transcriptQuery.trim().toLowerCase();
    if (!q) return project.transcriptSegments ?? [];
    return (project.transcriptSegments ?? []).filter((s) =>
      s.text.toLowerCase().includes(q)
    );
  }, [project.transcriptSegments, transcriptQuery]);

  const activeOverlayChunk = useMemo(() => {
    if (!selectedClip || !showOverlayPreview) return null;
    const absTime = selectedClip.startSec + currentTimeSec;
    const words = selectedClip.words ?? [];
    const idx = words.findIndex((w) => absTime >= w.startSec && absTime <= w.endSec + 0.12);
    if (idx === -1) return null;
    const chunkStart = Math.floor(idx / 3) * 3;
    return {
      words: words.slice(chunkStart, chunkStart + 3),
      activeIdx: idx - chunkStart,
    };
  }, [selectedClip, currentTimeSec, showOverlayPreview]);

  function togglePlayback() {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  }

  async function handleRerenderClip() {
    if (!selectedClip || !project.serverJobId) {
      setRenderError(
        'This cloud-synced project does not have an active source video session on the server. Re-upload the video to re-render MP4s.'
      );
      return;
    }

    setRerendering(true);
    setRenderError(null);

    try {
      const res = await fetch(
        `/api/jobs/${project.serverJobId}/clips/${selectedClip.id}/render`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            startSec: trimStart,
            endSec: trimEnd,
            framingMode,
            captionPreset,
          }),
        }
      );
      const data = (await res.json()) as { clip?: ClipData; error?: string };
      if (!res.ok || !data.clip) {
        throw new Error(data.error || 'Could not re-render clip.');
      }
      await onUpdateClip({
        ...selectedClip,
        ...data.clip,
      });
    } catch (err) {
      setRenderError(
        err instanceof Error ? err.message : 'Failed to re-render clip.'
      );
    } finally {
      setRerendering(false);
    }
  }

  const totalSourceSec = Math.max(1, project.durationSec || 60);

  return (
    <div className="space-y-6 pb-10">
      {/* Studio Editor Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2.5 rounded-xl liquid-glass-subtle hover:border-white/25 text-[#A5A5AA] hover:text-white transition-colors cursor-pointer shrink-0"
            aria-label="Back to projects"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0 space-y-0.5">
            <h1 className="font-clash text-xl sm:text-2xl font-bold text-white truncate">
              {project.title}
            </h1>
            <p className="text-xs text-[#A5A5AA] font-mono-tabular">
              {formatDuration(project.durationSec)} · {clips.length} shorts ·{' '}
              <span className="text-[#B9F500]">1080×1920 9:16</span>
            </p>
          </div>
        </div>

        {selectedClip?.downloadUrl && (
          <a
            href={`${selectedClip.downloadUrl}?download=1`}
            download
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors whitespace-nowrap self-start sm:self-auto shadow-[0_10px_28px_-10px_rgba(255,107,26,0.85)]"
          >
            <Download className="w-4 h-4" />
            <span>Export MP4</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F500]" />
          </a>
        )}
      </div>

      {loadingClips ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-[560px] liquid-glass rounded-2xl" />
          <div className="lg:col-span-5 h-[560px] liquid-glass rounded-2xl" />
        </div>
      ) : clips.length === 0 ? (
        <div className="liquid-glass rounded-2xl p-12 text-center space-y-2">
          <Film className="w-6 h-6 text-[#A5A5AA] mx-auto" />
          <p className="text-sm font-medium text-white">No clips available for this project</p>
          <p className="text-xs text-[#A5A5AA]">
            Create a new project from a video with spoken dialogue to generate vertical shorts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Stage: Large 9:16 Vertical Preview + Floating Glass Transport + Source Timeline */}
          <div className="lg:col-span-7 space-y-5">
            <div className="relative rounded-3xl bg-[#0D1710] border border-white/[0.1] p-6 sm:p-8 flex flex-col items-center justify-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-1/3 -translate-x-1/2 w-[300px] h-[180px] rounded-full bg-[#FF6B1A]/20 blur-[90px]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 right-1/3 translate-x-1/2 w-[300px] h-[180px] rounded-full bg-[#22C55E]/16 blur-[90px]"
              />

              {/* Vertical 9:16 Cinema Frame */}
              <div className="relative z-10 aspect-[9/16] w-full max-w-[300px] bg-black rounded-2xl overflow-hidden border border-white/[0.16] shadow-[0_32px_70px_-20px_rgba(0,0,0,0.9)]">
                {selectedClip?.downloadUrl ? (
                  <video
                    ref={videoRef}
                    key={selectedClip.downloadUrl}
                    src={selectedClip.downloadUrl}
                    playsInline
                    onLoadedMetadata={(e) =>
                      setClipPlayDuration(e.currentTarget.duration || 0)
                    }
                    onTimeUpdate={(e) =>
                      setCurrentTimeSec(e.currentTarget.currentTime)
                    }
                    onEnded={() => setIsPlaying(false)}
                    onClick={togglePlayback}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
                    <Film className="w-7 h-7 text-[#A5A5AA]" />
                    <p className="text-xs text-[#A5A5AA]">
                      {selectedClip?.errorMessage ||
                        'MP4 preview unavailable. Re-render clip if source media is active.'}
                    </p>
                  </div>
                )}

                {showOverlayPreview && activeOverlayChunk && (
                  <div className="pointer-events-none absolute inset-x-4 bottom-20 text-center">
                    <span className="inline-block px-2 py-1 text-lg font-extrabold tracking-tight uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                      {activeOverlayChunk.words.map((w, i) => (
                        <span
                          key={`${w.text}-${i}`}
                          className={`mx-1 ${
                            i === activeOverlayChunk.activeIdx
                              ? captionPreset === 'gold-impact'
                                ? 'text-[#B9F500]'
                                : captionPreset === 'bold-pop'
                                  ? 'text-[#FF8533]'
                                  : 'text-[#4ADE80]'
                              : 'text-white'
                          }`}
                        >
                          {captionPreset === 'clean-glass'
                            ? w.text
                            : w.text.toUpperCase()}
                        </span>
                      ))}
                    </span>
                  </div>
                )}
              </div>

              {/* Floating Liquid Glass Playback Controls */}
              <div className="relative z-10 mt-5 w-full max-w-[360px] glass-floating rounded-2xl px-4 py-2.5 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={togglePlayback}
                  aria-label={isPlaying ? 'Pause clip' : 'Play clip'}
                  className="w-8 h-8 rounded-lg bg-[#FF6B1A] hover:bg-[#FF8533] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  {isPlaying ? (
                    <Pause className="w-4 h-4" />
                  ) : (
                    <Play className="w-4 h-4 ml-0.5" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="h-1.5 w-full bg-white/[0.1] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#B9F500]"
                      style={{
                        width: `${
                          clipPlayDuration > 0
                            ? Math.min(100, (currentTimeSec / clipPlayDuration) * 100)
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-[#A5A5AA]">
                    <span>{formatDuration(currentTimeSec)}</span>
                    <span>
                      {formatDuration(
                        clipPlayDuration ||
                          (selectedClip ? selectedClip.endSec - selectedClip.startSec : 0)
                      )}
                    </span>
                  </div>
                </div>

                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#A5A5AA] hover:text-white cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={showOverlayPreview}
                    onChange={(e) => setShowOverlayPreview(e.target.checked)}
                    className="accent-[#B9F500]"
                  />
                  <span>Preview</span>
                </label>
              </div>
            </div>

            {/* Source Video Timeline Track */}
            <div className="liquid-glass rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#A5A5AA]">
                <span className="font-medium text-white">Source Timeline</span>
                <span className="font-mono-tabular">
                  Selected: <span className="text-[#B9F500]">{formatDuration(trimStart)}</span> –{' '}
                  <span className="text-[#B9F500]">{formatDuration(trimEnd)}</span>
                </span>
              </div>

              <div className="relative h-10 rounded-xl bg-[#0B120D] border border-white/[0.08] overflow-hidden">
                {clips.map((clip) => {
                  const leftPct = (clip.startSec / totalSourceSec) * 100;
                  const widthPct = Math.max(
                    2,
                    ((clip.endSec - clip.startSec) / totalSourceSec) * 100
                  );
                  const isSel = selectedClip?.id === clip.id;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setSelectedClipId(clip.id)}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      title={clip.title}
                      className={`absolute top-1.5 bottom-1.5 rounded-lg transition-all cursor-pointer ${
                        isSel
                          ? 'bg-[#FF6B1A]/75 border border-[#B9F500] z-10'
                          : 'bg-white/[0.08] border border-white/[0.12] hover:bg-white/[0.16]'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Creative Inspector */}
          <div className="lg:col-span-5 space-y-4">
            {/* Segmented Inspector Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 liquid-glass-subtle rounded-xl">
              <button
                type="button"
                onClick={() => setInspectorTab('clips')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'clips'
                    ? 'bg-[#FF6B1A] text-white'
                    : 'text-[#B4C2B6] hover:text-white'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Highlights</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('style')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'style'
                    ? 'bg-[#FF6B1A] text-white'
                    : 'text-[#B4C2B6] hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Captions</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('transcript')}
                className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  inspectorTab === 'transcript'
                    ? 'bg-[#FF6B1A] text-white'
                    : 'text-[#B4C2B6] hover:text-white'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Transcript</span>
              </button>
            </div>

            {inspectorTab === 'clips' && (
              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                {clips.map((clip, idx) => {
                  const isSelected = selectedClip?.id === clip.id;
                  return (
                    <button
                      key={clip.id}
                      type="button"
                      onClick={() => setSelectedClipId(clip.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                        isSelected
                          ? 'liquid-glass border-[#FF8533]'
                          : 'liquid-glass-subtle hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#B9F500] font-mono-tabular">
                          0{idx + 1} · {clip.category}
                        </span>
                        <span className="font-mono-tabular text-[#A5A5AA]">
                          {formatDuration(clip.endSec - clip.startSec)}
                        </span>
                      </div>
                      <p className="font-display text-sm font-semibold text-white leading-snug">
                        {clip.title}
                      </p>
                      {clip.hookText && (
                        <p className="text-xs text-[#A5A5AA] line-clamp-2">
                          “{clip.hookText}”
                        </p>
                      )}
                      {clip.rationale && (
                        <p className="text-[11px] text-[#A5A5AA]/80 line-clamp-2">
                          {clip.rationale}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {inspectorTab === 'style' && selectedClip && (
              <div className="liquid-glass rounded-2xl p-5 space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-sm font-semibold text-white">
                    {selectedClip.title}
                  </h2>
                  <p className="text-xs text-[#A5A5AA]">
                    Adjust trim bounds, vertical framing, and burned-in subtitle styling.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
                  <div className="space-y-1">
                    <label
                      htmlFor="trim-start-sec"
                      className="block text-xs text-[#A5A5AA]"
                    >
                      Start Time (sec)
                    </label>
                    <input
                      id="trim-start-sec"
                      type="number"
                      step="0.5"
                      min={0}
                      max={Math.max(0, trimEnd - 2)}
                      value={trimStart}
                      onChange={(e) => setTrimStart(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono-tabular text-white bg-[#0B120D]/90 border border-white/[0.12] focus:border-[#FF8533] rounded-lg focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="trim-end-sec"
                      className="block text-xs text-[#B4C2B6]"
                    >
                      End Time (sec)
                    </label>
                    <input
                      id="trim-end-sec"
                      type="number"
                      step="0.5"
                      min={trimStart + 2}
                      max={project.durationSec || 3600}
                      value={trimEnd}
                      onChange={(e) => setTrimEnd(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs font-mono-tabular text-white bg-[#0B120D]/90 border border-white/[0.12] focus:border-[#FF8533] rounded-lg focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs text-[#B4C2B6]">9:16 Framing</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFramingMode('crop')}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        framingMode === 'crop'
                          ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                      }`}
                    >
                      Center Fill Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => setFramingMode('fit')}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        framingMode === 'fit'
                          ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                      }`}
                    >
                      Blurred Fill Fit
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs text-[#B4C2B6]">Subtitle Preset</span>
                  <div className="grid grid-cols-2 gap-2">
                    {CAPTION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setCaptionPreset(tpl.id)}
                        className={`px-3 py-2 text-left text-xs font-medium rounded-lg border transition-colors cursor-pointer truncate ${
                          captionPreset === tpl.id
                            ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                        }`}
                      >
                        {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>

                {renderError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{renderError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={rerendering}
                  onClick={() => void handleRerenderClip()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                >
                  {rerendering ? (
                    <Loader2 className="w-4 h-4 animate-spin text-[#B9F500]" />
                  ) : (
                    <RefreshCw className="w-4 h-4 text-[#B9F500]" />
                  )}
                  <span>{rerendering ? 'Re-rendering MP4...' : 'Apply & Re-render'}</span>
                </button>
              </div>
            )}

            {inspectorTab === 'transcript' && (
              <div className="liquid-glass rounded-2xl overflow-hidden">
                <div className="p-3.5 border-b border-white/[0.08] flex items-center gap-3">
                  <Search className="w-4 h-4 text-[#A5A5AA] shrink-0" />
                  <input
                    type="text"
                    value={transcriptQuery}
                    onChange={(e) => setTranscriptQuery(e.target.value)}
                    placeholder="Search spoken lines..."
                    className="flex-1 bg-transparent text-xs sm:text-sm text-white placeholder-[#A5A5AA] focus:outline-none"
                  />
                </div>
                <div className="max-h-[480px] overflow-y-auto divide-y divide-white/[0.06]">
                  {filteredSegments.length > 0 ? (
                    filteredSegments.map((seg, i) => (
                      <div key={i} className="px-4 py-3 flex items-start gap-3.5">
                        <span className="font-mono-tabular text-xs text-[#B9F500] pt-0.5 shrink-0">
                          {formatDuration(seg.startSec)}
                        </span>
                        <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
                          {seg.text}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-xs text-[#A5A5AA]">
                      {project.transcriptText
                        ? project.transcriptText
                        : 'No matching transcript segments found.'}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
