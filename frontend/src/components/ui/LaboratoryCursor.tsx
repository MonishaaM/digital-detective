import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

export function LaboratoryCursor() {
  const [visible, setVisible] = useState(false);
  const cursorX = useMotionValue(-100);
  const cursorY = useMotionValue(-100);

  const springX = useSpring(cursorX, { stiffness: 420, damping: 32 });
  const springY = useSpring(cursorY, { stiffness: 420, damping: 32 });

  useEffect(() => {
    // Respect reduced-motion & touch-only devices (Section 8)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    if (reduced || coarse) return;

    const move = (e: MouseEvent) => {
      cursorX.set(e.clientX - 14);
      cursorY.set(e.clientY - 14);
      if (!visible) setVisible(true);
    };
    const leave = () => setVisible(false);

    window.addEventListener('mousemove', move, { passive: true });
    window.addEventListener('mouseleave', leave);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseleave', leave);
    };
  }, [cursorX, cursorY, visible]);

  if (!visible) return null;

  return (
    <motion.div
      style={{ x: springX, y: springY }}
      className="pointer-events-none fixed top-0 left-0 z-50 w-7 h-7 rounded-full border border-cyan-400/60 shadow-[0_0_15px_rgba(0,240,255,0.45)] flex items-center justify-center mix-blend-screen"
    >
      <div className="w-1.5 h-1.5 rounded-full bg-fuchsia-400" />
    </motion.div>
  );
}