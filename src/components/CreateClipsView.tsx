import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  FileVideo,
  Link2,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { formatBytes, formatDuration } from '../lib/format.ts';
import { CAPTION_TEMPLATES } from '../lib/templates.ts';
import type {
  CaptionPresetId,
  ClipData,
  FramingMode,
  PipelineStageEvent,
  ProjectData,
  YouTubeInspectResult,
} from '../types/aiclip.ts';

interface CreateClipsViewProps {
  initialPreset: CaptionPresetId;
  initialFraming: FramingMode;
  initialDuration: number;
  onJobProgressChange: (
    progress: { projectTitle: string; event: PipelineStageEvent } | null
  ) => void;
  onProjectCreated: (project: ProjectData, clips: ClipData[]) => void;
}

const MAX_FILE_BYTES = 500 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];
const ALLOWED_EXTS = ['.mp4', '.mov', '.webm', '.mkv', '.m4v'];

export function CreateClipsView({
  initialPreset,
  initialFraming,
  initialDuration,
  onJobProgressChange,
  onProjectCreated,
}: CreateClipsViewProps) {
  const { user } = useAuth();
  const [inputMode, setInputMode] = useState<'local' | 'youtube'>('local');

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    durationSec: number;
    width: number;
    height: number;
  } | null>(null);
  const [projectTitle, setProjectTitle] = useState('');
  const [captionPreset, setCaptionPreset] = useState<CaptionPresetId>(initialPreset);
  const [framingMode, setFramingMode] = useState<FramingMode>(initialFraming);
  const [targetDurationSec, setTargetDurationSec] = useState<number>(initialDuration);
  const [dragActive, setDragActive] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [uploadState, setUploadState] = useState<
    'idle' | 'uploading' | 'processing' | 'error'
  >('idle');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [pipelineEvent, setPipelineEvent] = useState<PipelineStageEvent | null>(null);
  const [pipelineError, setPipelineError] = useState<string | null>(null);

  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeJobIdRef = useRef<string | null>(null);

  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeLoading, setYoutubeLoading] = useState(false);
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [youtubeInfo, setYoutubeInfo] = useState<YouTubeInspectResult | null>(null);

  useEffect(() => {
    setCaptionPreset(initialPreset);
  }, [initialPreset]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      sseRef.current?.close();
    };
  }, [previewUrl]);

  function validateAndSelectFile(file: File) {
    setFileError(null);
    setPipelineError(null);
    const lowerName = file.name.toLowerCase();
    const hasAllowedExt = ALLOWED_EXTS.some((ext) => lowerName.endsWith(ext));
    const hasAllowedMime =
      ALLOWED_MIME_PREFIXES.includes(file.type) || file.type.startsWith('video/');

    if (!hasAllowedExt && !hasAllowedMime) {
      setFileError('Unsupported file format. Please select an MP4, MOV, WebM, or MKV video.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError('File exceeds the 500 MB upload limit. Please trim or compress your video.');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setPreviewUrl(url);
    setVideoMeta(null);
    setProjectTitle(file.name.replace(/\.[^/.]+$/, ''));
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) validateAndSelectFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) validateAndSelectFile(file);
  }

  function handleClearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setVideoMeta(null);
    setProjectTitle('');
    setFileError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function handleCancelUploadOrProcessing() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    if (sseRef.current) {
      sseRef.current.close();
      sseRef.current = null;
    }
    if (activeJobIdRef.current) {
      void fetch(`/api/jobs/${activeJobIdRef.current}`, { method: 'DELETE' });
      activeJobIdRef.current = null;
    }
    setUploadState('idle');
    setUploadPercent(0);
    setPipelineEvent(null);
    onJobProgressChange(null);
  }

  function startProcessing() {
    if (!selectedFile) return;

    const cleanTitle = projectTitle.trim() || selectedFile.name.replace(/\.[^/.]+$/, '');
    const projectId = `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    setUploadState('uploading');
    setUploadPercent(0);
    setPipelineError(null);

    const formData = new FormData();
    formData.append('projectId', projectId);
    formData.append('video', selectedFile);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        setUploadPercent(pct);
      }
    };

    xhr.onerror = () => {
      setUploadState('error');
      setPipelineError('Network error during video upload. Please try again.');
      xhrRef.current = null;
    };

    xhr.onabort = () => {
      xhrRef.current = null;
    };

    xhr.onload = async () => {
      xhrRef.current = null;
      if (xhr.status < 200 || xhr.status >= 300) {
        let msg = 'Upload failed.';
        try {
          const parsed = JSON.parse(xhr.responseText) as { error?: string };
          if (parsed.error) msg = parsed.error;
        } catch {
          // ignore
        }
        setUploadState('error');
        setPipelineError(msg);
        return;
      }

      const uploaded = JSON.parse(xhr.responseText) as {
        jobId: string;
        projectId: string;
        fileSizeBytes: number;
        durationSec: number;
        width: number;
        height: number;
        hasAudio: boolean;
      };

      activeJobIdRef.current = uploaded.jobId;
      setUploadState('processing');

      if (!uploaded.hasAudio) {
        setUploadState('error');
        setPipelineError(
          'This video has no audio stream. WildClip needs spoken audio to generate transcripts and detect highlights.'
        );
        return;
      }

      const es = new EventSource(`/api/jobs/${uploaded.jobId}/stream`);
      sseRef.current = es;

      es.onmessage = (event) => {
        const data = JSON.parse(event.data) as PipelineStageEvent;
        setPipelineEvent(data);
        onJobProgressChange({ projectTitle: cleanTitle, event: data });

        if (data.stage === 'completed') {
          es.close();
          sseRef.current = null;
          onJobProgressChange(null);

          const finalProject: ProjectData = {
            id: uploaded.projectId,
            ownerId: user?.uid,
            title: cleanTitle,
            sourceType: 'local',
            durationSec: data.durationSec ?? uploaded.durationSec,
            width: data.width ?? uploaded.width,
            height: data.height ?? uploaded.height,
            fileSizeBytes: uploaded.fileSizeBytes,
            status: 'completed',
            statusMessage: data.message,
            captionPreset,
            framingMode,
            serverJobId: uploaded.jobId,
            clipCount: (data.clips ?? []).length,
            transcriptText: data.transcriptText,
            transcriptSegments: data.transcriptSegments ?? [],
            createdAtMs: Date.now(),
            updatedAtMs: Date.now(),
          };

          const clips = (data.clips ?? []).map((c) => ({
            ...c,
            projectId: uploaded.projectId,
            ownerId: user?.uid,
          }));

          onProjectCreated(finalProject, clips);
        } else if (data.stage === 'failed') {
          es.close();
          sseRef.current = null;
          onJobProgressChange(null);
          setUploadState('error');
          setPipelineError(data.error || data.message || 'Processing failed.');
        }
      };

      es.onerror = () => {
        // transient reconnect
      };

      try {
        const procRes = await fetch(`/api/jobs/${uploaded.jobId}/process`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: uploaded.projectId,
            captionPreset,
            framingMode,
            targetDurationSec,
          }),
        });
        if (!procRes.ok) {
          const body = (await procRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Could not start AI processing.');
        }
      } catch (err) {
        es.close();
        sseRef.current = null;
        onJobProgressChange(null);
        setUploadState('error');
        setPipelineError(
          err instanceof Error ? err.message : 'Failed starting processing job.'
        );
      }
    };

    xhr.open('POST', '/api/jobs/upload');
    xhr.send(formData);
  }

  async function handleInspectYouTube() {
    setYoutubeError(null);
    setYoutubeInfo(null);
    if (!youtubeUrl.trim()) {
      setYoutubeError('Please paste a YouTube video URL first.');
      return;
    }

    setYoutubeLoading(true);
    try {
      const res = await fetch('/api/youtube/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: youtubeUrl.trim() }),
      });
      const data = (await res.json()) as YouTubeInspectResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not verify YouTube URL.');
      }
      setYoutubeInfo(data);
    } catch (err) {
      setYoutubeError(
        err instanceof Error ? err.message : 'Unable to inspect YouTube URL.'
      );
    } finally {
      setYoutubeLoading(false);
    }
  }

  const pipelineStages = [
    { key: 'extracting', label: 'Extract Audio' },
    { key: 'transcribing', label: 'Transcribe Speech' },
    { key: 'analyzing', label: 'Isolate Highlights' },
    { key: 'rendering', label: 'Render 9:16 MP4' },
  ];

  const activeStageIdx = pipelineEvent
    ? pipelineStages.findIndex((s) => s.key === pipelineEvent.stage)
    : -1;

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-2">
        <div className="space-y-2.5">
          <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
            INGEST & AI EXTRACTION
          </p>
          <h1 className="font-clash text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
            Bring your video to life.
          </h1>
        </div>

        {/* Minimalist Glass Source Switcher */}
        <div className="inline-flex items-center gap-1 p-1 liquid-glass-subtle rounded-xl self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setInputMode('local')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              inputMode === 'local'
                ? 'bg-[#FF6B1A] text-white'
                : 'text-[#B4C2B6] hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Local Video</span>
          </button>
          <button
            type="button"
            onClick={() => setInputMode('youtube')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              inputMode === 'youtube'
                ? 'bg-[#FF6B1A] text-white'
                : 'text-[#B4C2B6] hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>YouTube URL</span>
          </button>
        </div>
      </div>

      {inputMode === 'local' ? (
        <div className="space-y-6">
          {/* Active Upload / Processing Monitor */}
          {(uploadState === 'uploading' || uploadState === 'processing') && (
            <div className="glass-floating rounded-2xl p-6 space-y-5 border-[#FF6B1A]/50">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <Loader2 className="w-4 h-4 text-[#B9F500] animate-spin shrink-0" />
                    <h2 className="font-display text-base font-semibold text-white">
                      {uploadState === 'uploading'
                        ? 'Uploading video stream...'
                        : pipelineEvent?.message || 'Initializing AI pipeline...'}
                    </h2>
                  </div>
                  <p className="text-xs text-[#B4C2B6] font-mono-tabular">
                    {selectedFile?.name}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCancelUploadOrProcessing}
                  className="px-3.5 py-1.5 text-xs font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-[#B4C2B6]">
                  <span>
                    {uploadState === 'uploading' ? 'Upload Progress' : 'Pipeline Progress'}
                  </span>
                  <span className="font-mono-tabular text-[#B9F500] font-semibold">
                    {uploadState === 'uploading'
                      ? `${uploadPercent}%`
                      : `${pipelineEvent?.percent ?? 10}%`}
                  </span>
                </div>
                <div className="h-2 w-full bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#FF6B1A] via-[#22C55E] to-[#B9F500] transition-all duration-300"
                    style={{
                      width: `${
                        uploadState === 'uploading'
                          ? uploadPercent
                          : pipelineEvent?.percent ?? 10
                      }%`,
                    }}
                  />
                </div>
              </div>

              {uploadState === 'processing' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {pipelineStages.map((stage, idx) => {
                    const isDone =
                      pipelineEvent?.stage === 'completed' ||
                      (activeStageIdx >= 0 && idx < activeStageIdx);
                    const isCurrent = idx === activeStageIdx;
                    return (
                      <div
                        key={stage.key}
                        className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                          isCurrent
                            ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                            : isDone
                              ? 'bg-white/[0.04] border-[#B9F500]/45 text-[#B9F500]'
                              : 'bg-white/[0.02] border-white/[0.08] text-[#B4C2B6]'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#B9F500] shrink-0" />
                        ) : isCurrent ? (
                          <Loader2 className="w-3.5 h-3.5 text-[#FF8533] animate-spin shrink-0" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full border border-white/15 shrink-0" />
                        )}
                        <span className="truncate">{stage.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(fileError || pipelineError) && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3">
              <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
              <p className="text-sm text-rose-200 flex-1">{fileError || pipelineError}</p>
              <button
                type="button"
                onClick={() => {
                  setFileError(null);
                  setPipelineError(null);
                  if (uploadState === 'error') setUploadState('idle');
                }}
                aria-label="Dismiss error"
                className="text-rose-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!selectedFile ? (
            /* Sculptural Animated-Border Liquid Glass Dropzone */
            <div className="p-[1.5px] rounded-3xl animated-glass-ring">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`relative rounded-[22px] bg-[#0D1710]/92 backdrop-blur-2xl p-12 sm:p-20 text-center transition-all duration-200 overflow-hidden ${
                  dragActive ? 'bg-[#132217]/92 scale-[0.995]' : ''
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 left-1/3 -translate-x-1/2 w-[320px] h-[180px] rounded-full bg-[#FF6B1A]/25 blur-[90px]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 right-1/3 translate-x-1/2 w-[320px] h-[180px] rounded-full bg-[#22C55E]/20 blur-[90px]"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.mov,.webm,.mkv,.m4v"
                  onChange={handleFileChange}
                  className="hidden"
                  id="aiclip-file-upload"
                />

                <div className="relative z-10 space-y-6 max-w-md mx-auto">
                  <div className="w-14 h-14 rounded-2xl liquid-glass flex items-center justify-center mx-auto">
                    <FileVideo className="w-6 h-6 text-[#B9F500]" />
                  </div>
                  <div className="space-y-2">
                    <h2 className="font-clash text-2xl sm:text-3xl font-bold text-white">
                      Drop your master footage
                    </h2>
                    <p className="text-xs sm:text-sm text-[#B4C2B6] leading-relaxed">
                      MP4, MOV, WebM, or MKV up to 500 MB. Spoken dialogue is automatically transcribed and cut into vertical 9:16 shorts.
                    </p>
                  </div>

                  <label
                    htmlFor="aiclip-file-upload"
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer shadow-[0_14px_34px_-10px_rgba(255,107,26,0.9)]"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Choose Video File</span>
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Source Video Preview */}
              <div className="lg:col-span-7 liquid-glass rounded-2xl overflow-hidden">
                <div className="aspect-video bg-[#0B120D] flex items-center justify-center">
                  {previewUrl && (
                    <video
                      src={previewUrl}
                      controls
                      className="w-full h-full object-contain"
                      onLoadedMetadata={(e) => {
                        const vid = e.currentTarget;
                        setVideoMeta({
                          durationSec: vid.duration || 0,
                          width: vid.videoWidth || 0,
                          height: vid.videoHeight || 0,
                        });
                      }}
                    />
                  )}
                </div>
                <div className="p-5 border-t border-white/[0.08] flex items-center justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-sm font-semibold text-white truncate">
                      {selectedFile.name}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-[#B4C2B6] font-mono-tabular flex-wrap">
                      <span>{formatBytes(selectedFile.size)}</span>
                      {videoMeta && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatDuration(videoMeta.durationSec)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B9F500]">
                            {videoMeta.width}×{videoMeta.height}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  {(uploadState === 'idle' || uploadState === 'error') && (
                    <button
                      type="button"
                      onClick={handleClearFile}
                      className="px-3.5 py-1.5 text-xs font-medium text-[#B4C2B6] hover:text-white liquid-glass-subtle rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Replace
                    </button>
                  )}
                </div>
              </div>

              {/* Studio Conversion Parameters */}
              <div className="lg:col-span-5 liquid-glass rounded-2xl p-6 space-y-6">
                <div className="space-y-1.5">
                  <label
                    htmlFor="project-title-input"
                    className="block text-xs font-medium text-[#B4C2B6]"
                  >
                    Project Title
                  </label>
                  <input
                    id="project-title-input"
                    type="text"
                    value={projectTitle}
                    onChange={(e) => setProjectTitle(e.target.value)}
                    disabled={uploadState === 'uploading' || uploadState === 'processing'}
                    placeholder="My Podcast Episode"
                    className="w-full px-3.5 py-2.5 text-sm text-white bg-[#0B120D]/90 border border-white/[0.12] focus:border-[#FF8533] rounded-xl focus:outline-none"
                  />
                </div>

                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-[#B4C2B6]">
                    Caption Style
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {CAPTION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        disabled={uploadState === 'uploading' || uploadState === 'processing'}
                        onClick={() => setCaptionPreset(tpl.id)}
                        className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                          captionPreset === tpl.id
                            ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                        }`}
                      >
                        <p className="text-xs font-semibold truncate">{tpl.name}</p>
                        <p className="text-[11px] text-[#B4C2B6] truncate mt-0.5">
                          {tpl.id === 'bold-pop' ? 'Word-by-word pop' : tpl.sampleCategory}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-[#B4C2B6]">
                    9:16 Vertical Framing
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={uploadState === 'uploading' || uploadState === 'processing'}
                      onClick={() => setFramingMode('crop')}
                      className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                        framingMode === 'crop'
                          ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                      }`}
                    >
                      Center Fill Crop
                    </button>
                    <button
                      type="button"
                      disabled={uploadState === 'uploading' || uploadState === 'processing'}
                      onClick={() => setFramingMode('fit')}
                      className={`px-3 py-2.5 text-xs font-medium rounded-xl border transition-colors cursor-pointer ${
                        framingMode === 'fit'
                          ? 'bg-[#FF6B1A]/20 border-[#FF8533] text-white'
                          : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                      }`}
                    >
                      Blurred Fill Fit
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-[#B4C2B6]">
                    Target Clip Length
                  </span>
                  <div className="grid grid-cols-4 gap-2">
                    {[15, 30, 45, 60].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        disabled={uploadState === 'uploading' || uploadState === 'processing'}
                        onClick={() => setTargetDurationSec(sec)}
                        className={`py-2 text-xs font-mono-tabular font-medium rounded-xl border transition-colors cursor-pointer ${
                          targetDurationSec === sec
                            ? 'bg-[#22C55E]/20 border-[#B9F500] text-[#B9F500]'
                            : 'bg-white/[0.03] border-white/[0.08] text-[#B4C2B6] hover:text-white'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </div>

                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  disabled={uploadState === 'uploading' || uploadState === 'processing'}
                  onClick={startProcessing}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] disabled:opacity-50 rounded-xl transition-colors cursor-pointer shadow-[0_12px_32px_-10px_rgba(255,107,26,0.85)]"
                >
                  <span>
                    {uploadState === 'uploading' || uploadState === 'processing'
                      ? 'Processing Video...'
                      : 'Generate Shorts'}
                  </span>
                  <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
                </motion.button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* YouTube URL Input */
        <div className="liquid-glass rounded-2xl p-6 sm:p-8 space-y-5 max-w-3xl">
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-white">
              Inspect a YouTube Video URL
            </h2>
            <p className="text-xs sm:text-sm text-[#B4C2B6]">
              Verify video metadata via YouTube’s official oEmbed API before importing your source file.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="flex-1 px-4 py-2.5 text-sm text-white bg-[#0B120D]/90 border border-white/[0.12] focus:border-[#FF8533] rounded-xl focus:outline-none"
            />
            <button
              type="button"
              disabled={youtubeLoading}
              onClick={() => void handleInspectYouTube()}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] disabled:opacity-60 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {youtubeLoading ? 'Inspecting...' : 'Inspect URL'}
            </button>
          </div>

          {youtubeError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-center gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{youtubeError}</span>
            </div>
          )}

          {youtubeInfo && (
            <div className="border border-white/[0.1] bg-[#0B120D]/80 rounded-2xl overflow-hidden">
              <div className="p-4 flex flex-col sm:flex-row gap-4 items-start">
                <img
                  src={youtubeInfo.thumbnailUrl}
                  alt={youtubeInfo.title}
                  referrerPolicy="no-referrer"
                  className="w-full sm:w-44 aspect-video object-cover rounded-xl border border-white/[0.1] shrink-0 bg-[#121C15]"
                />
                <div className="space-y-1.5 min-w-0">
                  <p className="font-display text-sm font-semibold text-white">
                    {youtubeInfo.title}
                  </p>
                  <p className="text-xs text-[#B4C2B6]">
                    {youtubeInfo.authorName} · ID:{' '}
                    <span className="font-mono-tabular text-[#B9F500]">
                      {youtubeInfo.videoId}
                    </span>
                  </p>
                </div>
              </div>
              <div className="px-4 py-3.5 border-t border-white/[0.08] bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <p className="text-xs text-[#B4C2B6] leading-relaxed">
                  {youtubeInfo.limitationNote}
                </p>
                <button
                  type="button"
                  onClick={() => setInputMode('local')}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Upload Local Video
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
