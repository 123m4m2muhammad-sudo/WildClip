export type CaptionPresetId = 'bold-pop' | 'violet-pulse' | 'gold-impact' | 'clean-glass';

export type FramingMode = 'crop' | 'fit';

export type HighlightCategory =
  | 'Hook'
  | 'Educational'
  | 'Explanation'
  | 'Storytelling'
  | 'Funny'
  | 'Conclusion'
  | 'Interesting';

export interface WordToken {
  text: string;
  startSec: number;
  endSec: number;
}

export interface TranscriptSegment {
  startSec: number;
  endSec: number;
  text: string;
}

export interface ClipData {
  id: string;
  projectId: string;
  ownerId?: string;
  title: string;
  hookText: string;
  category: HighlightCategory;
  rationale: string;
  startSec: number;
  endSec: number;
  framingMode: FramingMode;
  captionPreset: CaptionPresetId;
  renderStatus: 'pending' | 'rendering' | 'ready' | 'error';
  downloadUrl?: string;
  errorMessage?: string;
  words: WordToken[];
}

export interface ProjectData {
  id: string;
  ownerId?: string;
  title: string;
  sourceType: 'local' | 'youtube';
  sourceUrl?: string;
  durationSec: number;
  width: number;
  height: number;
  fileSizeBytes: number;
  status: 'uploading' | 'processing' | 'completed' | 'failed';
  statusMessage?: string;
  captionPreset: CaptionPresetId;
  framingMode: FramingMode;
  serverJobId?: string;
  clipCount: number;
  transcriptText?: string;
  transcriptSegments: TranscriptSegment[];
  clips?: ClipData[];
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  defaultCaptionPreset: CaptionPresetId;
  defaultFramingMode: FramingMode;
  defaultTargetDuration: number;
}

export interface PipelineStageEvent {
  stage: 'queued' | 'extracting' | 'transcribing' | 'analyzing' | 'rendering' | 'completed' | 'failed';
  percent: number;
  message: string;
  durationSec?: number;
  width?: number;
  height?: number;
  transcriptText?: string;
  transcriptSegments?: TranscriptSegment[];
  clips?: ClipData[];
  error?: string;
}

export interface YouTubeInspectResult {
  videoId: string;
  url: string;
  title: string;
  authorName: string;
  thumbnailUrl: string;
  captionsAvailable: boolean;
  transcriptText?: string;
  transcriptSegments?: TranscriptSegment[];
  limitationNote: string;
}

export interface CaptionTemplateMeta {
  id: CaptionPresetId;
  name: string;
  subtitle: string;
  accentHex: string;
  previewWords: string[];
  activeWordIndex: number;
  sampleCategory: HighlightCategory;
  sampleDurationSec: number;
  previewImage: string;
}
