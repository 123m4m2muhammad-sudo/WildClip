import { motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import templateCreatorDesk from '../assets/images/template_creator_desk_1796711095680.jpg';
import templateFounderKeynote from '../assets/images/template_founder_keynote_1796711096248.jpg';
import templatePodcastHost from '../assets/images/template_podcast_host_1796711095773.jpg';

const KINETIC_WORDS = ['LONG', 'FORM', 'TO', 'VIRAL', 'SHORTS'];
const CLIP_CARDS = [
  {
    id: 'clip-1',
    label: '01 · Hook',
    duration: '00:24',
    image: templatePodcastHost,
    caption: 'STOP SCROLLING',
    accent: '#B9F500',
  },
  {
    id: 'clip-2',
    label: '02 · Insight',
    duration: '00:36',
    image: templateFounderKeynote,
    caption: 'THE LEVERAGE',
    accent: '#8B5CF6',
  },
  {
    id: 'clip-3',
    label: '03 · Story',
    duration: '00:31',
    image: templateCreatorDesk,
    caption: 'HOW IT WORKS',
    accent: '#B9F500',
  },
];

export function VideoTransformCenterpiece() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [wordStep, setWordStep] = useState(0);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateY = useSpring(rawX, { stiffness: 120, damping: 20, mass: 0.9 });
  const rotateX = useSpring(rawY, { stiffness: 120, damping: 20, mass: 0.9 });

  useEffect(() => {
    const interval = window.setInterval(() => {
      setWordStep((s) => (s + 1) % KINETIC_WORDS.length);
    }, 680);
    return () => window.clearInterval(interval);
  }, []);

  function handlePointerMove(e: MouseEvent<HTMLDivElement>) {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawX.set(nx * 10);
    rawY.set(-ny * 8);
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  return (
    <div
      ref={stageRef}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className="relative w-full h-[430px] sm:h-[490px] flex flex-col items-center justify-center perspective-stage select-none"
    >
      {/* Atmospheric Lighting Behind Glass Rig */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 w-[360px] h-[240px] rounded-full bg-[#723BFA]/26 blur-[100px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 right-10 w-[240px] h-[180px] rounded-full bg-[#B9F500]/14 blur-[90px]"
      />

      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className="relative w-full max-w-[480px] flex flex-col items-center gap-5 preserve-3d"
      >
        {/* Source 16:9 Master Frame */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          style={{ transform: 'translateZ(18px)' }}
          className="relative w-full aspect-[16/7.6] rounded-2xl overflow-hidden liquid-glass"
        >
          <img
            src={templateFounderKeynote}
            alt="Source widescreen video"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#18181C]/90 via-[#18181C]/35 to-[#18181C]/85" />

          {/* Animated AI Cut-Scan Line */}
          <motion.div
            aria-hidden="true"
            animate={{ x: ['-10%', '110%'] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-transparent via-[#B9F500] to-transparent shadow-[0_0_18px_2px_rgba(185,245,0,0.65)]"
          />

          {/* 3 Highlight Region Brackets inside Master 16:9 */}
          <div className="absolute inset-x-4 bottom-3 flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#A5A5AA]">
            <span>16:9 MASTER</span>
            <span className="text-white">
              {KINETIC_WORDS.map((word, idx) => (
                <span
                  key={word}
                  className={`mx-1 transition-colors duration-150 ${
                    idx === wordStep ? 'text-[#B9F500] font-semibold' : 'text-white/60'
                  }`}
                >
                  {word}
                </span>
              ))}
            </span>
            <span className="text-[#8B5CF6]">AI SPLIT</span>
          </div>
        </motion.div>

        {/* Subtle Refractive Connector Lines */}
        <div
          aria-hidden="true"
          className="w-4/5 flex items-center justify-between px-10 -my-2"
        >
          <div className="w-px h-5 bg-gradient-to-b from-[#723BFA]/70 to-[#B9F500]/70" />
          <div className="w-px h-5 bg-gradient-to-b from-[#B9F500]/90 to-[#723BFA]/80" />
          <div className="w-px h-5 bg-gradient-to-b from-[#723BFA]/70 to-white/40" />
        </div>

        {/* Transformed Trio of 9:16 Vertical Shorts */}
        <div
          style={{ transform: 'translateZ(44px)' }}
          className="w-full grid grid-cols-3 gap-3 sm:gap-4 preserve-3d"
        >
          {CLIP_CARDS.map((card, i) => (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{
                opacity: 1,
                y: [0, i === 1 ? -7 : -3, 0],
              }}
              transition={{
                opacity: { duration: 0.55, delay: 0.15 + i * 0.1 },
                y: {
                  duration: 4.4 + i * 0.6,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.25,
                },
              }}
              className={`relative aspect-[9/15] rounded-2xl overflow-hidden glass-floating ${
                i === 1 ? 'ring-1 ring-[#B9F500]/45' : ''
              }`}
            >
              <img
                src={card.image}
                alt={card.label}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#18181C]/95 via-[#18181C]/20 to-transparent" />

              <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between text-[10px] font-mono-tabular">
                <span className="text-white/90">{card.label}</span>
                <span className="text-[#A5A5AA]">{card.duration}</span>
              </div>

              <div className="absolute bottom-3 inset-x-2.5 text-center">
                <span
                  style={{ color: card.accent }}
                  className="font-clash text-xs sm:text-sm font-bold tracking-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
                >
                  {card.caption}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}
