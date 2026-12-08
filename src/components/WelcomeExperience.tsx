import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import { FoxBerryAnimation } from './FoxBerryAnimation.tsx';

interface WelcomeExperienceProps {
  projectCount: number;
  onStartCreating: () => void;
  onExploreWorkspace: () => void;
  onOpenTemplates: () => void;
}

const STUDIO_PILLARS = [
  {
    index: '001',
    phase: 'PHASE / INGEST',
    title: 'Local MP4, MOV & WebM',
  },
  {
    index: '002',
    phase: 'PHASE / TRANSCRIBE',
    title: 'Verbatim AI Speech Timing',
  },
  {
    index: '003',
    phase: 'PHASE / ISOLATE',
    title: 'Viral Hooks & Key Moments',
  },
  {
    index: '004',
    phase: 'PHASE / EXPORT',
    title: '9:16 Dynamic MP4 Burn-In',
  },
];

export function WelcomeExperience({
  projectCount,
  onStartCreating,
  onExploreWorkspace,
  onOpenTemplates,
}: WelcomeExperienceProps) {
  return (
    <div className="space-y-20 pb-12">
      {/* Full-Screen Editorial Hero Composition */}
      <section className="relative pt-4 sm:pt-10 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left: Monumental Clash Display Typography & CTAs */}
          <div className="lg:col-span-6 xl:col-span-7 space-y-8 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-4 text-xs font-mono-tabular tracking-widest text-[#B4C2B6]"
            >
              <span className="text-[#FF8533] font-semibold">WILDCLIP STUDIO</span>
              <span aria-hidden="true">/</span>
              <span className="text-[#B9F500]">9:16 VERTICAL ENGINE</span>
            </motion.div>

            <div className="space-y-1">
              <motion.h1
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="font-clash text-[clamp(3.15rem,6.8vw,6.15rem)] font-bold tracking-[-0.04em] leading-[0.94] text-white"
              >
                Your videos.
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="font-clash text-[clamp(3.15rem,6.8vw,6.15rem)] font-bold tracking-[-0.04em] leading-[0.94] bg-gradient-to-r from-[#FF6B1A] via-[#FF9E2C] to-[#B9F500] bg-clip-text text-transparent"
              >
                Reimagined.
              </motion.p>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="text-base sm:text-lg text-[#B4C2B6] max-w-lg leading-relaxed font-normal"
            >
              Turn long-form content into extraordinary short videos with AI—crafted in WildClip’s vibrant green and orange studio.
            </motion.p>

            {/* Primary & Secondary CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="flex flex-wrap items-center gap-4 pt-2"
            >
              <motion.button
                type="button"
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                onClick={onStartCreating}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold text-white bg-[#FF6B1A] hover:bg-[#FF8533] rounded-xl transition-colors cursor-pointer whitespace-nowrap shadow-[0_16px_40px_-12px_rgba(255,107,26,0.9)]"
              >
                <span>Start creating</span>
                <ArrowUpRight className="w-4 h-4 text-[#B9F500]" />
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
                onClick={onExploreWorkspace}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-medium text-white liquid-glass hover:border-[#22C55E]/60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Explore WildClip</span>
                <ArrowRight className="w-4 h-4 text-[#B9F500]" />
              </motion.button>
            </motion.div>
          </div>

          {/* Right: Animated Fox Eating Wild Berries Centerpiece */}
          <div className="lg:col-span-6 xl:col-span-5">
            <FoxBerryAnimation />
          </div>
        </div>

        {/* Architectural Editorial Grid Line Horizon */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="mt-14 pt-6 border-t border-white/[0.1] grid grid-cols-2 lg:grid-cols-4 gap-8"
        >
          {STUDIO_PILLARS.map((item, idx) => (
            <div
              key={item.index}
              className="relative pl-4 border-l border-white/[0.14] flex flex-col justify-between min-h-[76px]"
            >
              <span className="font-mono-tabular text-[11px] text-[#B4C2B6]">
                {item.index}
              </span>
              <div className="space-y-1 pt-4">
                <p
                  className={`font-mono-tabular text-[10px] tracking-wider ${
                    idx % 2 === 0 ? 'text-[#FF8533]' : 'text-[#B9F500]'
                  }`}
                >
                  {item.phase}
                </p>
                <p className="font-display text-xs sm:text-sm font-medium text-white">
                  {item.title}
                </p>
              </div>
            </div>
          ))}
        </motion.div>
      </section>

      {/* Editorial Studio Capabilities Index */}
      <section className="pt-8 border-t border-white/[0.1] grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
        <div className="lg:col-span-5 space-y-3">
          <p className="font-mono-tabular text-xs text-[#22C55E]">
            CRAFTED FOR CREATORS
          </p>
          <h2 className="font-clash text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight">
            From raw footage to ready-to-post vertical reels.
          </h2>
        </div>

        <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <ul className="space-y-2 font-display text-sm sm:text-base font-medium text-[#B4C2B6]">
            <li className="text-white">FFmpeg 1080×1920 vertical reframing</li>
            <li>Gemini verbatim audio transcription</li>
            <li>Word-by-word dynamic caption burn-in</li>
            <li>Instant trim timeline & MP4 export</li>
          </ul>

          <div className="flex flex-col items-start sm:items-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white liquid-glass hover:border-[#FF6B1A]/60 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Preview Caption Styles</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F500]" />
            </button>
            {projectCount > 0 && (
              <button
                type="button"
                onClick={onExploreWorkspace}
                className="text-xs font-mono-tabular text-[#B9F500] hover:underline cursor-pointer"
              >
                Open {projectCount} saved {projectCount === 1 ? 'project' : 'projects'} →
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
