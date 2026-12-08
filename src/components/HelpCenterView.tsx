import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useState } from 'react';

interface HelpCenterViewProps {
  onStartCreating: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Which video formats and file sizes are supported?',
    a: 'WildClip supports MP4, MOV, WebM, and MKV files up to 500 MB. Videos must include an audio track with intelligible spoken dialogue so AI transcription can detect highlight hooks.',
  },
  {
    q: 'Why can YouTube URLs be inspected but not automatically downloaded to MP4?',
    a: 'YouTube prohibits automated third-party downloading of raw video streams under its Terms of Service. WildClip inspects official public oEmbed metadata for YouTube links and asks you to upload a local copy to perform genuine FFmpeg audio extraction, 9:16 framing, and burned-in MP4 rendering.',
  },
  {
    q: 'How does the AI highlight detection choose short segments?',
    a: 'After FFmpeg extracts a compact mono audio stream, the speech engine transcribes dialogue verbatim and isolates strong opening hooks, educational takeaways, concise explanations, storytelling, humor, and memorable conclusions.',
  },
  {
    q: 'What is the difference between Center Fill Crop and Blurred Fill Fit?',
    a: 'Center Fill Crop zooms a horizontal 16:9 frame into a full-bleed 1080×1920 vertical 9:16 canvas—ideal for single-speaker podcasts or talking-head videos. Blurred Fill Fit keeps the entire horizontal frame visible over a softly blurred vertical background.',
  },
  {
    q: 'Can I trim a clip or change its caption preset after processing?',
    a: 'Yes. Open any active project in the studio, adjust the Start Time or End Time in seconds, switch framing or subtitle preset, and click Apply & Re-render to generate a fresh downloadable MP4.',
  },
];

export function HelpCenterView({ onStartCreating }: HelpCenterViewProps) {
  const [openIndex, setOpenIndex] = useState<number>(0);

  return (
    <div className="max-w-3xl space-y-10 pb-12">
      <div className="space-y-2.5 pt-2">
        <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
          DOCUMENTATION & SPECS
        </p>
        <h1 className="font-clash text-4xl sm:text-5xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
          Workflow guide.
        </h1>
        <p className="text-sm sm:text-base text-[#B4C2B6]">
          Supported media specs, pipeline architecture, and export guidance for Shorts, TikTok, and Reels.
        </p>
      </div>

      {/* Platform Specifications */}
      <div className="liquid-glass rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]">
        <div className="p-6 space-y-1.5">
          <p className="text-xs text-[#B4C2B6]">Output Resolution</p>
          <p className="font-clash text-2xl font-bold text-[#B9F500] font-mono-tabular">
            1080 × 1920
          </p>
          <p className="text-xs text-[#B4C2B6]">9:16 H.264 / AAC MP4</p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs text-[#B4C2B6]">Recommended Length</p>
          <p className="font-clash text-2xl font-bold text-[#FF8533] font-mono-tabular">
            15s – 58s
          </p>
          <p className="text-xs text-[#B4C2B6]">Shorts, TikTok & Reels</p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs text-[#B4C2B6]">Max Upload Size</p>
          <p className="font-clash text-2xl font-bold text-white font-mono-tabular">
            500 MB
          </p>
          <p className="text-xs text-[#B4C2B6]">MP4, MOV, WebM, MKV</p>
        </div>
      </div>

      {/* Interactive Accordion */}
      <div className="liquid-glass rounded-2xl divide-y divide-white/[0.06] overflow-hidden">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <span className="font-display text-sm font-medium text-white">
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#B4C2B6] shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-180 text-[#B9F500]' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-6 pb-5 text-xs sm:text-sm text-[#B4C2B6] leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="liquid-glass rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="font-display text-base font-semibold text-white">
            Ready to convert your next video?
          </p>
          <p className="text-xs sm:text-sm text-[#B4C2B6]">
            Upload a local recording to extract highlights and burn in word-by-word captions.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartCreating}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <span>Start creating</span>
          <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
        </button>
      </div>
    </div>
  );
}
