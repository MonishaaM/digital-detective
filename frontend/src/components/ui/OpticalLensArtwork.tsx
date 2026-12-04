import { useState, type MouseEvent } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { MacroEvidenceLensPlate } from './AtelierArtPlates';

interface Props {
  variant?: 'lens' | 'globe';
  activeStep?: number;
  className?: string;
}

export function OpticalLensArtwork({ variant = 'lens', activeStep = 0, className = '' }: Props) {
  const [imgFailed, setImgFailed] = useState(false);
  const [glint, setGlint] = useState({ x: 50, y: 50, active: false });

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [8, -8]), { stiffness: 180, damping: 22 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-9, 9]), { stiffness: 180, damping: 22 });

  const src =
    variant === 'globe'
      ? '/atelier/evidence-constellation.png?v=8'
      : '/atelier/evidence-lens.png?v=8';

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    mouseX.set(nx - 0.5);
    mouseY.set(ny - 0.5);
    setGlint({ x: nx * 100, y: ny * 100, active: true });
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setGlint((prev) => ({ ...prev, active: false }));
  };

  if (imgFailed) {
    return <MacroEvidenceLensPlate activeStep={activeStep} className={className} />;
  }

  return (
    <div style={{ perspective: 1200 }} className={`w-full ${className}`}>
      <motion.div
        animate={{
          rotateY: [-3, 3, -3],
          rotateX: [2, -2, 2],
        }}
        transition={{
          duration: 10,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        <motion.div
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
          className="relative w-full overflow-hidden rounded-xl bg-[#111815] border border-[#C9A96E]/35 shadow-[0_24px_55px_-15px_rgba(0,0,0,0.9)]"
        >
          <img
            src={src}
            alt={variant === 'globe' ? 'Archive Constellation Globe' : 'Macro Brass Evidence Lens'}
            onError={() => setImgFailed(true)}
            className="w-full h-auto object-cover block select-none"
          />

          {/* Floating 3D Brass & Mint Orbital Ring Layers */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 38, repeat: Infinity, ease: 'linear' }}
            style={{ transform: 'translateZ(28px)' }}
            className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-[#C9A96E]/30"
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 54, repeat: Infinity, ease: 'linear' }}
            style={{ transform: 'translateZ(42px)' }}
            className="pointer-events-none absolute inset-14 rounded-full border border-[#9CC9B5]/25"
          />

          {glint.active && (
            <div
              className="pointer-events-none absolute inset-0 transition-opacity duration-150"
              style={{
                background: `radial-gradient(240px circle at ${glint.x}% ${glint.y}%, rgba(201,169,110,0.24), rgba(156,201,181,0.08) 45%, transparent 72%)`,
              }}
            />
          )}

          <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_32px_rgba(17,24,21,0.88)]" />
        </motion.div>
      </motion.div>
    </div>
  );
}