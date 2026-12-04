import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Lock, Radar, Cpu, Activity, Fingerprint } from 'lucide-react';

export const CyberEntrySweep: React.FC = () => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 2300);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <>
      {/* Left-to-Right Cryptographic Scanner Sweep on Website Entry */}
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ x: '-105%' }}
            animate={{ x: '105%' }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.8, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed inset-y-0 left-0 w-full z-50 flex items-center"
          >
            <div className="h-full w-full bg-gradient-to-r from-transparent via-[#9CC9B5]/14 to-[#C9A96E]/28 backdrop-blur-[1px] border-r-2 border-[#9CC9B5] relative flex items-center justify-end pr-8">
              <div className="px-4 py-3 rounded-xl bg-[#0D1311]/95 border border-[#9CC9B5]/65 shadow-[0_0_35px_rgba(156,201,181,0.4)] flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#9CC9B5] animate-pulse" />
                <div className="font-mono-code text-[11px]">
                  <p className="text-[#9CC9B5] font-bold tracking-wider">ZERO-TRUST ATELIER HANDSHAKE</p>
                  <p className="text-[#C9A96E] text-[10px]">3D THREAT TOPOLOGY &amp; SHA-256 SANDBOX ACTIVE</p>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Continuous Moving Ambient Cyber Effects (Floating 3D Orbits, Radar & Data Pulses) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        {/* Moving Horizontal Optical Scan Beam */}
        <motion.div
          animate={{ y: ['0vh', '100vh', '0vh'] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#9CC9B5]/20 to-transparent"
        />

        {/* Floating 3D Rotating Radar Ring */}
        <motion.div
          animate={{ y: [0, -18, 0], rotate: [0, 360] }}
          transition={{
            y: { duration: 10, repeat: Infinity, ease: 'easeInOut' },
            rotate: { duration: 42, repeat: Infinity, ease: 'linear' },
          }}
          className="absolute top-20 right-14 text-[#9CC9B5]/20"
        >
          <Radar className="w-24 h-24 stroke-[1]" />
        </motion.div>

        {/* Floating Cryptographic Lock Emblem */}
        <motion.div
          animate={{ y: [0, 16, 0], x: [0, 8, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-24 left-72 text-[#C9A96E]/20"
        >
          <Lock className="w-16 h-16 stroke-[1]" />
        </motion.div>

        {/* Floating CPU & Fingerprint Telemetry Vectors */}
        <motion.div
          animate={{ y: [0, -14, 0], rotate: [0, -8, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-1/2 right-1/4 text-[#7475A6]/20"
        >
          <Cpu className="w-14 h-14 stroke-[1]" />
        </motion.div>

        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.14, 0.26, 0.14] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute bottom-16 right-16 text-[#9CC9B5]"
        >
          <Fingerprint className="w-20 h-20 stroke-[0.9]" />
        </motion.div>

        <motion.div
          animate={{ x: [-40, 40, -40], opacity: [0.12, 0.25, 0.12] }}
          transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute top-36 left-80 text-[#C9A96E]"
        >
          <Activity className="w-12 h-12 stroke-[1]" />
        </motion.div>
      </div>
    </>
  );
};