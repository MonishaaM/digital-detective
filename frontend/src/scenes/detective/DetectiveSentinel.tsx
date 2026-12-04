import { motion } from 'framer-motion';
import type { CaseDossier } from '../../types/forensics';

export type SentinelState = 'idle' | 'listening' | 'processing' | 'responding';

interface Props {
  state: SentinelState;
  dossier?: CaseDossier | null;
  aiExternalEnabled?: boolean;
}

const STATE_META: Record<
  SentinelState,
  { badge: string; ring: string; dot: string; guidance: string }
> = {
  idle: {
    badge: 'STANDBY // OBSERVING',
    ring: 'border-[#C9A96E]/55',
    dot: 'bg-[#C9A96E]',
    guidance:
      'Optical aperture calibrated. Stage evidence artifacts or inspect signals before initiating deterministic examination.',
  },
  listening: {
    badge: 'INGESTION // LISTENING',
    ring: 'border-[#9CC9B5]',
    dot: 'bg-[#9CC9B5]',
    guidance:
      'Receiving artifact input. Magic-byte verification, SSRF guards, and SHA-256 sealing will execute on submission.',
  },
  processing: {
    badge: 'EXAMINATION // ACTIVE',
    ring: 'border-[#9CC9B5]',
    dot: 'bg-[#9CC9B5]',
    guidance:
      'Running deterministic URL, PDF, image metadata, and QR analyzers across all sealed case specimens.',
  },
  responding: {
    badge: 'DOSSIER // EXPLAINING',
    ring: 'border-[#9CC9B5]',
    dot: 'bg-[#9CC9B5]',
    guidance:
      'Deterministic assessment ready. Review the calibrated risk dial, provenance links, and documented limitations.',
  },
};

export function DetectiveSentinel({ state, dossier, aiExternalEnabled }: Props) {
  const meta = STATE_META[state];

  const contextualNote =
    state === 'responding' && dossier?.risk_assessment
      ? `Calibrated score ${dossier.risk_assessment.numeric_score}/100 (${dossier.risk_assessment.risk_level}) derived from ${dossier.findings.length} finding(s) and ${dossier.correlations.length} cross-evidence correlation(s).`
      : meta.guidance;

  return (
    <aside
      aria-label="Field guide status"
      className="rounded-2xl atelier-panel px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        {/* Evidence Aperture Emblem */}
        <div className={`relative w-10 h-10 rounded-full border ${meta.ring} bg-[#111815] flex items-center justify-center shrink-0`}>
          <motion.div
            animate={state === 'processing' ? { scale: [1, 1.25, 1] } : { scale: 1 }}
            transition={{ duration: 1.6, repeat: state === 'processing' ? Infinity : 0 }}
            className={`w-3 h-3 rounded-full ${meta.dot}`}
          />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">
              {meta.badge}
            </span>
            <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-[#111815] border border-[#C9A96E]/25 text-[#A7AEA1]">
              {aiExternalEnabled ? 'Opt-In AI Available' : 'Deterministic Guide Mode'}
            </span>
          </div>
          <p className="text-xs text-[#F1E9D8] mt-1 leading-relaxed">{contextualNote}</p>
        </div>
      </div>
    </aside>
  );
}