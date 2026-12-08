import { AnimatePresence, motion, useMotionValue, useSpring } from 'motion/react';
import { useEffect, useRef, useState, type MouseEvent } from 'react';

interface FloatingSpark {
  id: number;
  x: number;
  y: number;
  color: string;
}

export function FoxBerryAnimation() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'reach' | 'pluck' | 'chew'>('reach');
  const [berryCount, setBerryCount] = useState(0);
  const [sparks, setSparks] = useState<FloatingSpark[]>([]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateY = useSpring(rawX, { stiffness: 120, damping: 20, mass: 0.9 });
  const rotateX = useSpring(rawY, { stiffness: 120, damping: 20, mass: 0.9 });

  // Continuous loop: fox reaches -> plucks wild berry -> happily chews
  useEffect(() => {
    let active = true;
    const runCycle = () => {
      if (!active) return;
      setPhase('reach');

      const t1 = window.setTimeout(() => {
        if (!active) return;
        setPhase('pluck');
      }, 950);

      const t2 = window.setTimeout(() => {
        if (!active) return;
        setPhase('chew');
        setBerryCount((c) => c + 1);
        const burstId = Date.now();
        setSparks([
          { id: burstId + 1, x: -18, y: -14, color: '#FF6B1A' },
          { id: burstId + 2, x: 16, y: -20, color: '#B9F500' },
          { id: burstId + 3, x: -6, y: -26, color: '#FF3B7F' },
          { id: burstId + 4, x: 22, y: -6, color: '#22C55E' },
        ]);
      }, 1550);

      const t3 = window.setTimeout(() => {
        if (!active) return;
        setSparks([]);
      }, 2500);

      return [t1, t2, t3];
    };

    let timers = runCycle() ?? [];
    const loop = window.setInterval(() => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = runCycle() ?? [];
    }, 3400);

    return () => {
      active = false;
      window.clearInterval(loop);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function handleFeedFox() {
    setPhase('chew');
    setBerryCount((c) => c + 1);
    const burstId = Date.now();
    setSparks([
      { id: burstId + 1, x: -20, y: -18, color: '#B9F500' },
      { id: burstId + 2, x: 18, y: -22, color: '#FF6B1A' },
      { id: burstId + 3, x: 0, y: -28, color: '#FF3B7F' },
    ]);
  }

  function handlePointerMove(e: MouseEvent<HTMLDivElement>) {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    rawX.set(nx * 9);
    rawY.set(-ny * 7);
  }

  function handlePointerLeave() {
    rawX.set(0);
    rawY.set(0);
  }

  const isChewing = phase === 'chew';
  const isPlucking = phase === 'pluck';

  return (
    <div
      ref={stageRef}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className="relative w-full h-[420px] sm:h-[480px] flex items-center justify-center perspective-stage select-none"
    >
      {/* Rich Orange & Green Woodland Aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-4 w-[320px] h-[250px] rounded-full bg-[#FF6B1A]/30 blur-[105px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-4 w-[320px] h-[240px] rounded-full bg-[#22C55E]/28 blur-[105px]"
      />

      <motion.div
        style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
        onClick={handleFeedFox}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleFeedFox();
          }
        }}
        aria-label="Animated WildClip fox eating wild berries — click to feed another berry"
        className="relative w-full max-w-[470px] rounded-3xl liquid-glass p-5 sm:p-6 cursor-pointer overflow-hidden preserve-3d group border border-white/[0.16] hover:border-[#B9F500]/45 transition-colors"
      >
        {/* Top Ambient Forest Gradient inside Frame */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#FF6B1A]/18 via-[#0E1A11]/55 to-[#22C55E]/22 pointer-events-none"
        />

        {/* Subtle Top HUD */}
        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono-tabular text-[#C7D3C9] mb-2">
          <span className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#B9F500]" />
            <span>WILDCLIP MASCOT</span>
          </span>
          <span className="text-[#FF8533]">
            BERRIES: <strong className="text-[#B9F500]">{berryCount}</strong>
          </span>
        </div>

        {/* Main SVG Scene: Wild Orange Fox + Lush Green Berry Branch */}
        <div className="relative z-10 w-full aspect-[4/3] rounded-2xl bg-gradient-to-b from-[#132217]/90 via-[#101C13]/95 to-[#0B120D] border border-white/[0.08] overflow-hidden">
          {/* Glowing Sunlit Forest Backdrop Orbs */}
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.45, 0.7, 0.45] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-8 -left-8 w-44 h-44 rounded-full bg-[#FF6B1A]/35 blur-3xl pointer-events-none"
          />
          <motion.div
            animate={{ scale: [1.06, 1, 1.06], opacity: [0.35, 0.6, 0.35] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -bottom-8 -right-8 w-48 h-48 rounded-full bg-[#22C55E]/35 blur-3xl pointer-events-none"
          />

          <svg
            viewBox="0 0 420 310"
            className="w-full h-full"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="foxFur" x1="60" y1="90" x2="210" y2="260" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF8533" />
                <stop offset="55%" stopColor="#FF6B1A" />
                <stop offset="100%" stopColor="#D9480F" />
              </linearGradient>
              <linearGradient id="foxTail" x1="25" y1="155" x2="120" y2="250" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FF7A26" />
                <stop offset="100%" stopColor="#CC4108" />
              </linearGradient>
              <linearGradient id="leafGreen" x1="230" y1="80" x2="395" y2="230" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#4ADE80" />
                <stop offset="100%" stopColor="#15803D" />
              </linearGradient>
              <radialGradient id="berryGlow" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#FF85A6" />
                <stop offset="45%" stopColor="#E11D48" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
              <radialGradient id="limeBerryGlow" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#E4FF80" />
                <stop offset="50%" stopColor="#B9F500" />
                <stop offset="100%" stopColor="#4D7C0F" />
              </radialGradient>
            </defs>

            {/* Lush Woodland Floor Hills */}
            <path
              d="M0 262C90 240 190 250 280 242C340 237 385 246 420 256V310H0V262Z"
              fill="#14291B"
            />
            <path
              d="M0 278C115 264 235 276 420 265V310H0V278Z"
              fill="#0D1D12"
            />

            {/* Swaying Wild Berry Bush on the Right */}
            <motion.g
              animate={{ rotate: [-1.5, 2, -1.5] }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
              style={{ originX: '370px', originY: '250px' }}
            >
              {/* Woody Stem & Leaves */}
              <path
                d="M398 258C365 215 332 176 286 156C268 148 252 146 238 150"
                stroke="#3F6212"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M342 194C358 164 384 146 404 146C394 176 370 194 342 194Z"
                fill="url(#leafGreen)"
              />
              <path
                d="M312 168C318 134 344 108 370 106C364 138 340 164 312 168Z"
                fill="url(#leafGreen)"
              />
              <path
                d="M276 154C268 124 282 96 306 90C312 120 298 146 276 154Z"
                fill="#22C55E"
              />
              <path
                d="M300 176C282 194 268 214 276 234C298 220 310 198 300 176Z"
                fill="#16A34A"
              />
              <path
                d="M352 216C328 224 314 242 320 262C344 252 360 234 352 216Z"
                fill="#15803D"
              />

              {/* Static Ripe Berries on Bush */}
              <circle cx="332" cy="182" r="9.5" fill="url(#berryGlow)" />
              <circle cx="329" cy="179" r="2.5" fill="#FFFFFF" opacity="0.65" />

              <circle cx="352" cy="166" r="8" fill="url(#limeBerryGlow)" />
              <circle cx="349.5" cy="163.5" r="2" fill="#FFFFFF" opacity="0.7" />

              <circle cx="294" cy="134" r="8.5" fill="url(#berryGlow)" />
              <circle cx="291.5" cy="131.5" r="2.2" fill="#FFFFFF" opacity="0.65" />

              <circle cx="268" cy="174" r="9" fill="url(#berryGlow)" />
              <circle cx="265" cy="171" r="2.3" fill="#FFFFFF" opacity="0.65" />
            </motion.g>

            {/* Target Wild Berry that Gets Plucked & Eaten */}
            <motion.g
              animate={
                phase === 'reach'
                  ? { x: 0, y: 0, scale: 1, opacity: 1 }
                  : phase === 'pluck'
                    ? { x: -34, y: 4, scale: 1.15, opacity: 1 }
                    : { x: -58, y: 12, scale: 0.15, opacity: 0 }
              }
              transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
            >
              <circle cx="242" cy="158" r="11" fill="url(#berryGlow)" />
              <circle cx="238.5" cy="154" r="3" fill="#FFFFFF" opacity="0.75" />
              <circle
                cx="242"
                cy="158"
                r="15"
                stroke="#B9F500"
                strokeWidth="1.2"
                strokeDasharray="3 3"
                opacity="0.65"
              />
            </motion.g>

            {/* Fox Fluffy Tail */}
            <motion.g
              animate={{
                rotate: isChewing ? [-6, 12, -5, 10, -4] : [-3, 5, -3],
              }}
              transition={{
                duration: isChewing ? 0.65 : 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              style={{ originX: '112px', originY: '234px' }}
            >
              <path
                d="M114 238C76 244 40 220 34 182C30 154 48 134 66 138C82 142 84 166 94 190C102 208 112 222 114 238Z"
                fill="url(#foxTail)"
              />
              {/* Cream Tail Tip */}
              <path
                d="M34 182C31 158 45 137 64 138C71 140 73 152 67 166C57 175 45 182 34 182Z"
                fill="#FFF4E6"
              />
            </motion.g>

            {/* Fox Sitting Body */}
            <path
              d="M104 252C102 204 126 168 158 168C188 168 202 208 194 254C166 260 132 260 104 252Z"
              fill="url(#foxFur)"
            />
            {/* Creamy Chest Fur */}
            <path
              d="M148 176C170 176 184 202 180 248C164 252 150 248 144 234C138 214 140 188 148 176Z"
              fill="#FFF4E6"
            />

            {/* Front Paws */}
            <motion.g
              animate={
                isPlucking
                  ? { y: -8, x: 8, rotate: -10 }
                  : isChewing
                    ? { y: [0, -3, 0], x: 0, rotate: 0 }
                    : { y: 0, x: 0, rotate: 0 }
              }
              transition={{ duration: 0.35 }}
            >
              <rect x="166" y="232" width="26" height="16" rx="8" fill="#1F1D1A" />
              <rect x="136" y="238" width="24" height="15" rx="7.5" fill="#1F1D1A" />
            </motion.g>

            {/* Fox Head Group (Leans to Pluck, Bobs while Chewing) */}
            <motion.g
              animate={
                phase === 'reach'
                  ? { x: 4, y: 2, rotate: 3 }
                  : phase === 'pluck'
                    ? { x: 18, y: 6, rotate: 9 }
                    : {
                        x: [6, 4, 6, 4],
                        y: [0, 3, -1, 2],
                        rotate: [-2, 3, -2, 2],
                      }
              }
              transition={{
                duration: isChewing ? 0.45 : 0.5,
                repeat: isChewing ? Infinity : 0,
                ease: 'easeInOut',
              }}
              style={{ originX: '158px', originY: '165px' }}
            >
              {/* Back Ear */}
              <motion.path
                animate={{ rotate: isChewing ? [-3, 4, -3] : [0, 2, 0] }}
                transition={{ duration: 1.2, repeat: Infinity }}
                style={{ originX: '166px', originY: '115px' }}
                d="M162 116L176 74L196 114Z"
                fill="#D9480F"
              />
              <path d="M168 112L177 84L189 110Z" fill="#2A1B14" />

              {/* Front Ear */}
              <motion.path
                animate={{ rotate: isChewing ? [3, -4, 3] : [0, -2, 0] }}
                transition={{ duration: 1.4, repeat: Infinity }}
                style={{ originX: '132px', originY: '118px' }}
                d="M118 122L126 72L152 112Z"
                fill="#FF6B1A"
              />
              <path d="M125 117L129 84L145 111Z" fill="#FFF4E6" />

              {/* Head Silhouette */}
              <path
                d="M118 138C118 114 140 100 166 104C192 108 214 130 226 146C212 166 184 176 154 174C130 172 118 158 118 138Z"
                fill="url(#foxFur)"
              />

              {/* Creamy Cheek Patch */}
              <path
                d="M126 148C136 140 156 142 178 152C196 156 212 152 224 147C212 167 184 176 154 174C136 172 126 162 126 148Z"
                fill="#FFF4E6"
              />

              {/* Animated Jaw / Mouth for Chewing */}
              <motion.path
                animate={
                  isChewing
                    ? { d: ['M196 156 Q208 164 218 155', 'M196 156 Q208 158 218 155', 'M196 156 Q208 164 218 155'] }
                    : isPlucking
                      ? { d: 'M194 155 Q208 168 220 152' }
                      : { d: 'M196 156 Q207 159 218 155' }
                }
                transition={{ duration: 0.28, repeat: isChewing ? Infinity : 0 }}
                stroke="#181210"
                strokeWidth="3"
                strokeLinecap="round"
                fill={isPlucking ? '#881337' : 'none'}
              />

              {/* Nose */}
              <circle cx="224" cy="147" r="5" fill="#181210" />
              <circle cx="222.5" cy="145.5" r="1.4" fill="#FFFFFF" opacity="0.65" />

              {/* Happy Squint Eyes when Chewing vs Bright Eyes when Reaching */}
              {isChewing ? (
                <path
                  d="M168 134C172 129 179 129 183 134"
                  stroke="#181210"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              ) : (
                <g>
                  <circle cx="175" cy="133" r="5" fill="#181210" />
                  <circle cx="176.5" cy="131.5" r="1.7" fill="#FFFFFF" />
                </g>
              )}

              {/* Warm Blush Spot */}
              <ellipse
                cx="166"
                cy="146"
                rx="6"
                ry="3.2"
                fill="#FF4D4D"
                opacity={isChewing ? 0.5 : 0.25}
              />
            </motion.g>
          </svg>

          {/* Berry Juice & Sparkle Particles when Chomping */}
          <AnimatePresence>
            {sparks.map((spark) => (
              <motion.span
                key={spark.id}
                initial={{ opacity: 1, scale: 0.4, x: 0, y: 0 }}
                animate={{ opacity: 0, scale: 1.25, x: spark.x, y: spark.y }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                style={{ backgroundColor: spark.color }}
                className="pointer-events-none absolute left-[52%] top-[47%] w-2.5 h-2.5 rounded-full shadow-[0_0_12px_currentColor]"
              />
            ))}
          </AnimatePresence>

          {/* Bottom Caption Overlay */}
          <div className="absolute bottom-3 inset-x-4 flex items-center justify-between text-[11px] font-mono-tabular">
            <span className="text-[#A5B8A8]">
              {isChewing
                ? 'CRUNCH · YUM!'
                : isPlucking
                  ? 'PLUCKING BERRY...'
                  : 'SPOTTING WILD BERRY'}
            </span>
            <span className="text-[#B9F500]">TAP TO FEED</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
