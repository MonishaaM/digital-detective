import { useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { AtelierMediaReveal } from '../holographic/AtelierChoreography';
import { MacroEvidenceLensPlate } from './AtelierArtPlates';

export type AtelierAssetSlug =
  | 'evidence-constellation'
  | 'specimen-lens'
  | 'sealed-archival-tray'
  | 'examination-dial'
  | 'evidence-map'
  | 'document-chronicle';

interface Props {
  slug: AtelierAssetSlug;
  alt: string;
  aspectClass?: string;
  fit?: 'contain' | 'cover';
  delay?: number;
  fallback?: ReactNode;
  children?: ReactNode;
}

const EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

export function AtelierFrameArtwork({
  slug,
  alt,
  aspectClass = 'max-h-[360px]',
  fit = 'contain',
  delay = 0.34,
  fallback,
  children,
}: Props) {
  const [extIndex, setExtIndex] = useState(0);
  const candidates = EXTENSIONS.map((ext) => `/atelier/${slug}${ext}`);
  const exhausted = extIndex >= candidates.length;

  return (
    <AtelierMediaReveal delay={delay}>
      <motion.div
        animate={{
          rotateY: [-2.8, 2.8, -2.8],
          rotateX: [1.8, -1.8, 1.8],
        }}
        transition={{
          duration: 11,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative w-full overflow-hidden rounded-xl bg-[#111815] border border-[#C9A96E]/35 shadow-[0_20px_45px_-15px_rgba(0,0,0,0.85)] flex items-center justify-center ${
          fit === 'cover' ? aspectClass : ''
        }`}
      >
        {exhausted ? (
          fallback || <MacroEvidenceLensPlate className="w-full h-auto" />
        ) : (
          <img
            src={`${candidates[extIndex]}?v=8`}
            alt={alt}
            onError={() => setExtIndex((i) => i + 1)}
            className={
              fit === 'contain'
                ? `w-full h-auto ${aspectClass} object-contain block select-none mx-auto`
                : 'w-full h-full object-cover block select-none'
            }
          />
        )}

        {/* Counter-rotating 3D brass & mint orbital reticle rings */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 42, repeat: Infinity, ease: 'linear' }}
          style={{ transform: 'translateZ(24px)' }}
          className="pointer-events-none absolute w-56 h-56 rounded-full border border-dashed border-[#C9A96E]/25"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 58, repeat: Infinity, ease: 'linear' }}
          style={{ transform: 'translateZ(36px)' }}
          className="pointer-events-none absolute w-40 h-40 rounded-full border border-[#9CC9B5]/20"
        />

        {children}
      </motion.div>
    </AtelierMediaReveal>
  );
}