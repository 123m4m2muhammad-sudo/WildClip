import { motion, useMotionTemplate, useMotionValue, useSpring } from 'motion/react';
import { useRef, type MouseEvent, type ReactNode } from 'react';

interface LiquidGlassCardProps {
  children: ReactNode;
  className?: string;
  maxTiltDeg?: number;
  highlightColor?: string;
  interactive?: boolean;
}

export function LiquidGlassCard({
  children,
  className = '',
  maxTiltDeg = 3,
  highlightColor = 'rgba(255, 107, 26, 0.16)',
  interactive = true,
}: LiquidGlassCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawMouseX = useMotionValue(50);
  const rawMouseY = useMotionValue(20);

  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.6 });
  const mouseX = useSpring(rawMouseX, { stiffness: 260, damping: 28 });
  const mouseY = useSpring(rawMouseY, { stiffness: 260, damping: 28 });

  const specularSheen = useMotionTemplate`radial-gradient(420px circle at ${mouseX}% ${mouseY}%, ${highlightColor}, transparent 65%)`;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!interactive || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;

    rawMouseX.set(xPct);
    rawMouseY.set(yPct);

    const normX = (xPct / 100 - 0.5) * 2;
    const normY = (yPct / 100 - 0.5) * 2;
    rawRotateY.set(normX * maxTiltDeg);
    rawRotateX.set(-normY * maxTiltDeg);
  }

  function handleMouseLeave() {
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawMouseX.set(50);
    rawMouseY.set(20);
  }

  return (
    <div className="perspective-stage">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX: interactive ? rotateX : 0,
          rotateY: interactive ? rotateY : 0,
          transformStyle: 'preserve-3d',
        }}
        className={`relative liquid-glass rounded-2xl overflow-hidden transition-colors duration-200 hover:border-white/[0.15] ${className}`}
      >
        {/* Specular liquid light reflection */}
        <motion.div
          aria-hidden="true"
          style={{ background: specularSheen }}
          className="pointer-events-none absolute inset-0 opacity-80"
        />
        <div className="relative z-10">{children}</div>
      </motion.div>
    </div>
  );
}
