import { type ReactNode, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';

export type FrameTransitionStyle = 'perspectiveZoom' | 'depthSlide' | 'radarExpand' | 'holoLift';

interface Props {
  frameKey: string;
  title: string;
  subtitle?: string;
  badge?: string;
  accent?: 'cyan' | 'fuchsia' | 'emerald' | 'amber';
  transitionStyle?: FrameTransitionStyle;
  enableTilt?: boolean;
  children: ReactNode;
}

const ACCENT_MAP = {
  cyan: {
    border: 'border-cyan-400/35 hover:border-cyan-400/60',
    glow: 'shadow-[0_0_45px_rgba(0,240,255,0.12)]',
    badge: 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300',
    bar: 'from-cyan-400 via-blue-500 to-transparent',
  },
  fuchsia: {
    border: 'border-fuchsia-400/35 hover:border-fuchsia-400/60',
    glow: 'shadow-[0_0_45px_rgba(217,70,239,0.14)]',
    badge: 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-300',
    bar: 'from-fuchsia-400 via-purple-500 to-transparent',
  },
  emerald: {
    border: 'border-emerald-400/35 hover:border-emerald-400/60',
    glow: 'shadow-[0_0_45px_rgba(16,185,129,0.12)]',
    badge: 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300',
    bar: 'from-emerald-400 via-teal-500 to-transparent',
  },
  amber: {
    border: 'border-amber-400/35 hover:border-amber-400/60',
    glow: 'shadow-[0_0_45px_rgba(245,158,11,0.12)]',
    badge: 'bg-amber-500/15 border-amber-400/40 text-amber-300',
    bar: 'from-amber-400 via-orange-500 to-transparent',
  },
};

const TRANSITION_VARIANTS: Record<
  FrameTransitionStyle,
  { initial: Record<string, number>; animate: Record<string, number>; exit: Record<string, number> }
> = {
  perspectiveZoom: {
    initial: { opacity: 0, scale: 0.94, rotateX: 6, y: 18 },
    animate: { opacity: 1, scale: 1, rotateX: 0, y: 0 },
    exit: { opacity: 0, scale: 1.03, rotateX: -4, y: -14 },
  },
  depthSlide: {
    initial: { opacity: 0, x: 42, scale: 0.98 },
    animate: { opacity: 1, x: 0, scale: 1 },
    exit: { opacity: 0, x: -42, scale: 0.98 },
  },
  radarExpand: {
    initial: { opacity: 0, scale: 0.88 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.92 },
  },
  holoLift: {
    initial: { opacity: 0, y: 28, rotateY: -4 },
    animate: { opacity: 1, y: 0, rotateY: 0 },
    exit: { opacity: 0, y: -22, rotateY: 4 },
  },
};

export function HolographicFrame({
  frameKey,
  title,
  subtitle,
  badge,
  accent = 'cyan',
  transitionStyle = 'perspectiveZoom',
  enableTilt = false,
  children,
}: Props) {
  const style = ACCENT_MAP[accent];
  const variants = TRANSITION_VARIANTS[transitionStyle];

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [2.5, -2.5]), { stiffness: 200, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-2.5, 2.5]), { stiffness: 200, damping: 24 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!enableTilt) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - rect.left) / rect.width - 0.5);
    mouseY.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  return (
    <motion.section
      key={frameKey}
      initial={variants.initial}
      animate={variants.animate}
      exit={variants.exit}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      style={enableTilt ? { rotateX, rotateY, transformPerspective: 1200 } : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative rounded-3xl bg-[#060a1e]/90 backdrop-blur-2xl border ${style.border} ${style.glow} p-6 overflow-hidden transition-colors`}
    >
      {/* Top Holographic Energy Bar */}
      <div className={`pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${style.bar}`} />

      {/* Frame Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2.5">
            {badge && (
              <span className={`text-[10px] font-mono uppercase tracking-widest px-2.5 py-0.5 rounded-full border ${style.badge}`}>
                {badge}
              </span>
            )}
            <h2 className="text-lg font-bold tracking-tight text-white">{title}</h2>
          </div>
          {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
        </div>
      </div>

      <div className="relative z-10">{children}</div>
    </motion.section>
  );
}