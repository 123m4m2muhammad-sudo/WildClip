import { ArrowUpRight, Check, Film, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CAPTION_TEMPLATES } from '../lib/templates.ts';
import type { CaptionPresetId } from '../types/aiclip.ts';
import { LiquidGlassCard } from './LiquidGlassCard.tsx';

interface TemplatesViewProps {
  activePreset: CaptionPresetId;
  onSelectTemplate: (presetId: CaptionPresetId) => void;
}

export function TemplatesView({
  activePreset,
  onSelectTemplate,
}: TemplatesViewProps) {
  const [tick, setTick] = useState(0);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 620);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="space-y-10 pb-12">
      <div className="space-y-2.5 max-w-2xl pt-2">
        <p className="font-mono-tabular text-xs text-[#B9F500] tracking-wider">
          DYNAMIC CAPTION PRESETS
        </p>
        <h1 className="font-clash text-4xl sm:text-5xl lg:text-6xl font-bold tracking-[-0.035em] leading-[0.98] text-white">
          Kinetic caption styles.
        </h1>
        <p className="text-sm sm:text-base text-[#A5A5AA] leading-relaxed">
          Preview how word-by-word dynamic captions render inside 1080×1920 vertical exports. Select a preset to apply it to your next short.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {CAPTION_TEMPLATES.map((tpl) => {
          const isSelected = activePreset === tpl.id;
          const activeWordIdx = tick % tpl.previewWords.length;
          const hasImage = Boolean(tpl.previewImage) && !imgErrors[tpl.id];

          return (
            <LiquidGlassCard
              key={tpl.id}
              maxTiltDeg={6}
              highlightColor={
                tpl.accentHex === '#B9F500'
                  ? 'rgba(185, 245, 0, 0.14)'
                  : 'rgba(139, 92, 246, 0.18)'
              }
              className={`flex flex-col ${
                isSelected ? 'ring-1 ring-[#B9F500]/65' : ''
              }`}
            >
              {/* 9:16 Vertical Preview Frame */}
              <div className="relative aspect-[9/16] bg-[#131317] overflow-hidden">
                {hasImage ? (
                  <img
                    src={tpl.previewImage}
                    alt={tpl.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, [tpl.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-b from-[#252532] via-[#1C1C23] to-[#131317] flex flex-col items-center justify-center p-6 text-center">
                    <Film className="w-8 h-8 text-[#A5A5AA] mb-2" />
                    <span className="text-xs font-mono-tabular text-[#A5A5AA]">
                      9:16 EDITORIAL FRAME
                    </span>
                  </div>
                )}

                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#18181C]/95 via-[#18181C]/20 to-transparent"
                  aria-hidden="true"
                />

                <div className="absolute top-3 inset-x-3 flex items-center justify-between text-[10px] font-mono-tabular">
                  <span className="text-white/80">{tpl.sampleCategory.toUpperCase()}</span>
                  <span className="text-[#A5A5AA]">{tpl.sampleDurationSec}s</span>
                </div>

                {/* Live 3D Floating Word-by-Word Caption Preview */}
                <div
                  style={{ transform: 'translateZ(28px)' }}
                  className="absolute inset-x-4 bottom-12 text-center pointer-events-none"
                >
                  <div
                    className={`inline-block px-3 py-1.5 rounded-xl ${
                      tpl.id === 'clean-glass' ? 'glass-floating' : ''
                    }`}
                  >
                    <p
                      className={`leading-tight tracking-tight ${
                        tpl.id === 'clean-glass'
                          ? 'text-sm font-medium'
                          : 'font-clash text-xl font-bold uppercase drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)]'
                      }`}
                    >
                      {tpl.previewWords.map((word, idx) => {
                        const isWordActive = idx === activeWordIdx;
                        return (
                          <span
                            key={`${word}-${idx}`}
                            style={{
                              color: isWordActive ? tpl.accentHex : '#FFFFFF',
                            }}
                            className={`inline-block mx-1 transition-transform duration-150 ${
                              isWordActive && tpl.id !== 'clean-glass'
                                ? 'scale-110'
                                : 'scale-100'
                            }`}
                          >
                            {word}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                </div>
              </div>

              {/* Template Details & Action */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4 border-t border-white/[0.08]">
                <div className="space-y-1.5">
                  <h2 className="font-display text-sm sm:text-base font-semibold text-white">
                    {tpl.name}
                  </h2>
                  <p className="text-xs text-[#A5A5AA] leading-relaxed">
                    {tpl.subtitle}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl.id)}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#B9F500] text-[#18181C]'
                      : 'bg-[#723BFA] hover:bg-[#8B5CF6] text-white'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Active Default · Use Now</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Use Template</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-[#B9F500]" />
                    </>
                  )}
                </button>
              </div>
            </LiquidGlassCard>
          );
        })}
      </div>
    </div>
  );
}
