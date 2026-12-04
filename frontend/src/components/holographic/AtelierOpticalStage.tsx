import React from 'react';
import { motion } from 'framer-motion';
import type { AtelierFrameId } from '../navigation/AtelierShell';

const STUDIO_TRANSITIONS: Record<
  AtelierFrameId,
  {
    initial: Record<string, any>;
    animate: Record<string, any>;
    exit: Record<string, any>;
  }
> = {
  hub: {
    initial: { opacity: 0, scale: 0.96, rotateX: 6, y: 16 },
    animate: { opacity: 1, scale: 1, rotateX: 0, y: 0 },
    exit: { opacity: 0, scale: 0.97, rotateX: -4, y: -12 },
  },
  'url-qr': {
    initial: { opacity: 0, x: 28, rotateY: -6 },
    animate: { opacity: 1, x: 0, rotateY: 0 },
    exit: { opacity: 0, x: -24, rotateY: 5 },
  },
  vault: {
    initial: { opacity: 0, scale: 0.97, y: 18 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 1.02, y: -14 },
  },
  scanner: {
    initial: { opacity: 0, y: 22, rotateX: 5 },
    animate: { opacity: 1, y: 0, rotateX: 0 },
    exit: { opacity: 0, y: -18, rotateX: -5 },
  },
  results: {
    initial: { opacity: 0, x: -24, scale: 0.985 },
    animate: { opacity: 1, x: 0, scale: 1 },
    exit: { opacity: 0, x: 24, scale: 0.985 },
  },
  'threat-lab': {
    initial: { opacity: 0, scale: 0.96, rotateX: 7, y: 16 },
    animate: { opacity: 1, scale: 1, rotateX: 0, y: 0 },
    exit: { opacity: 0, scale: 0.97, rotateX: -5, y: -12 },
  },
  'cyber-cinema': {
    initial: { opacity: 0, x: 32, scale: 0.97, rotateY: -7 },
    animate: { opacity: 1, x: 0, scale: 1, rotateY: 0 },
    exit: { opacity: 0, x: -28, scale: 0.97, rotateY: 6 },
  },
  'threat-graph': {
    initial: { opacity: 0, scale: 0.94, rotateX: 9, y: 20 },
    animate: { opacity: 1, scale: 1, rotateX: 0, y: 0 },
    exit: { opacity: 0, scale: 0.95, rotateX: -7, y: -16 },
  },
  reports: {
    initial: { opacity: 0, y: 16, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -14, scale: 0.985 },
  },
};

interface AtelierFrameTransitionProps {
  frameKey: AtelierFrameId;
  children: React.ReactNode;
}

export const AtelierFrameTransition: React.FC<AtelierFrameTransitionProps> = ({
  frameKey,
  children,
}) => {
  const variant = STUDIO_TRANSITIONS[frameKey] || STUDIO_TRANSITIONS.hub;

  return (
    <div style={{ perspective: '1400px' }} className="relative">
      {/* Optical Cyber Laser Sweep across every stage transition */}
      <motion.div
        key={`laser-${frameKey}`}
        initial={{ top: '0%', opacity: 0.95 }}
        animate={{ top: '100%', opacity: 0 }}
        transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#9CC9B5] to-[#C9A96E] shadow-[0_0_16px_#9CC9B5] z-30"
      />

      <motion.div
        key={frameKey}
        initial={variant.initial}
        animate={variant.animate}
        exit={variant.exit}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {children}
      </motion.div>
    </div>
  );
};