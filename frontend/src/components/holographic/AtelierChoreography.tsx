import React from 'react';
import { motion } from 'framer-motion';

interface FrameProps {
  frameId: string;
  children: React.ReactNode;
}

interface RevealProps {
  order?: number;
  delay?: number;
  className?: string;
  children: React.ReactNode;
}

interface PageProps {
  pageKey?: string;
  variant?: string;
  className?: string;
  children: React.ReactNode;
}

export const AtelierPageTransition: React.FC<PageProps> = ({ pageKey, variant, className = '', children }) => {
  const initialTilt = variant === 'auth' ? { rotateY: -3, rotateX: 1.5 } : { rotateX: 2.5, rotateY: 0 };

  return (
    <div style={{ perspective: '1600px', transformStyle: 'preserve-3d' }} className={className}>
      <motion.div
        key={pageKey}
        initial={{ opacity: 0, ...initialTilt, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, rotateX: 0, rotateY: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, rotateX: -2, y: -12, scale: 0.985 }}
        transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.div>
    </div>
  );
};

export const AtelierFrameTransition: React.FC<FrameProps> = ({ frameId, children }) => {
  return (
    <div style={{ perspective: '1400px', transformStyle: 'preserve-3d' }} className="relative">
      <motion.div
        key={frameId}
        initial={{ opacity: 0, rotateY: 3.5, rotateX: 1.5, y: 14, scale: 0.985 }}
        animate={{ opacity: 1, rotateY: 0, rotateX: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, rotateY: -3.5, y: -10, scale: 0.985 }}
        transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
        {/* Single Optical Verification Laser Sweep */}
        <motion.div
          initial={{ scaleX: 0, opacity: 0.9 }}
          animate={{ scaleX: 1, opacity: 0 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          style={{ transformOrigin: 'left center' }}
          className="pointer-events-none absolute -top-2 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#9CC9B5] to-transparent z-30"
        />
        {children}
      </motion.div>
    </div>
  );
};

export const AtelierTextReveal: React.FC<RevealProps> = ({ order = 0, delay, className = '', children }) => {
  const computedDelay = delay !== undefined ? delay : Math.min(order * 0.08, 0.36);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, rotateX: 2 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.38, delay: computedDelay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const AtelierMediaReveal: React.FC<RevealProps> = ({ order = 0, delay, className = '', children }) => {
  const computedDelay = delay !== undefined ? delay : Math.min(order * 0.08, 0.32);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, rotateY: 2.5 }}
      animate={{ opacity: 1, scale: 1, rotateY: 0 }}
      transition={{ duration: 0.48, delay: computedDelay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};