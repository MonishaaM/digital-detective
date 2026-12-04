import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock, Loader2, HelpCircle } from 'lucide-react';
import { AtelierFrameArtwork } from '../../components/ui/AtelierFrameArtwork';

interface Props {
  isAnalyzing: boolean;
  isCompleted: boolean;
  evidenceCount: number;
  aiExternalEnabled: boolean;
}

const EXAMINATION_STAGES = [
  {
    id: 1,
    name: 'Receiving Evidence',
    purpose: 'Confirms SHA-256 digests and isolated storage paths for all sealed specimens.',
    checks: 'Verifies file existence on disk, size bounds, and database ownership keys before opening streams.',
  },
  {
    id: 2,
    name: 'Extracting Information',
    purpose: 'Parses URLs, PDF objects, image dimensions, and QR code payloads.',
    checks: 'Extracts raw hyperlinks, PDF catalog actions, QR decoded strings, and embedded text tokens.',
  },
  {
    id: 3,
    name: 'Analyzing Metadata',
    purpose: 'Inspects EXIF/XMP headers, IDNA punycode labels, and trailing EOF bytes.',
    checks: 'Flags suspicious authoring tools, homograph domains, and appended payloads past image EOF markers.',
  },
  {
    id: 4,
    name: 'Checking Threat Intelligence',
    purpose: 'Applies SSRF IP guards, TLD heuristics, and optional DNS A/MX resolution.',
    checks: 'Blocks private/loopback IP ranges and checks domain age/mail-exchanger posture when Live DNS is active.',
  },
  {
    id: 5,
    name: 'Rule-Based or Optional AI Analysis',
    purpose: 'Executes deterministic forensic rules; optional LLM remains skipped unless enabled.',
    checks: 'Produces reproducible findings with documented confidence and limitations without external API dependency.',
  },
  {
    id: 6,
    name: 'Generating Findings',
    purpose: 'Correlates shared indicators across artifacts and computes the 0–100 risk score.',
    checks: 'Links duplicate domains/hashes across separate files and applies deterministic severity weights.',
  },
];

export function ScanningRadarEnvironment({
  isAnalyzing,
  isCompleted,
  evidenceCount,
  aiExternalEnabled,
}: Props) {
  const [expandedStage, setExpandedStage] = useState<number | null>(null);

  const overallStateLabel = isAnalyzing
    ? `Running examination across ${evidenceCount} artifact(s)…`
    : isCompleted
      ? 'Examination complete — all stages verified'
      : 'Queued — awaiting analyst trigger';

  return (
    <div className="space-y-5">
      <div className="p-3.5 rounded-xl bg-[#111815] border border-[#C9A96E]/25 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#F1E9D8]">{overallStateLabel}</span>
        <span className="font-mono-code text-[11px] text-[#C9A96E]">
          6-Stage Forensic Analysis Telemetry
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Left 4-Column Instrument Chamber fitted to examination-dial aspect ratio */}
        <div className="lg:col-span-4 flex flex-col items-center justify-center">
          <AtelierFrameArtwork
            slug="examination-dial"
            alt="Six-stop engraved brass forensic examination dial"
            aspectClass="aspect-square max-w-[280px] mx-auto rounded-2xl"
          >
            {isAnalyzing && (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
                className="pointer-events-none absolute inset-4 rounded-full border-t-2 border-[#9CC9B5]/85"
              />
            )}
            <div className="absolute inset-x-3 bottom-3 px-3 py-1.5 rounded-lg bg-[#111815]/90 border border-[#C9A96E]/40 flex items-center justify-between text-[10px] font-mono-code">
              <span className="text-[#C9A96E]">
                {isAnalyzing ? 'EXAMINING' : isCompleted ? 'VERIFIED' : 'CALIBRATED'}
              </span>
              <span className="text-[#F1E9D8]">
                {evidenceCount} Specimen{evidenceCount === 1 ? '' : 's'}
              </span>
            </div>
          </AtelierFrameArtwork>
        </div>

        {/* Right 8-Column Six-Stage Checklist */}
        <div className="lg:col-span-8 space-y-2">
          {EXAMINATION_STAGES.map((stage) => {
            const isOpen = expandedStage === stage.id;
            const isAiStage = stage.id === 5;
            return (
              <div
                key={stage.id}
                className="p-3 rounded-xl bg-[#111815] border border-[#C9A96E]/20 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {isAnalyzing ? (
                      <Loader2 className="w-4 h-4 text-[#C9A96E] animate-spin shrink-0" />
                    ) : isCompleted ? (
                      <Check className="w-4 h-4 text-[#9CC9B5] shrink-0" />
                    ) : (
                      <Clock className="w-4 h-4 text-[#A7AEA1] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#F1E9D8]">
                        <span className="font-mono-code text-[#C9A96E] mr-1.5">0{stage.id}.</span>
                        {stage.name}
                      </p>
                      <p className="text-[11px] text-[#A7AEA1] truncate">{stage.purpose}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAiStage && !aiExternalEnabled && (
                      <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-[#1A2420] border border-[#C9A96E]/30 text-[#C9A96E]">
                        Optional AI Skipped (Rule Engine Active)
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedStage(isOpen ? null : stage.id)}
                      className="text-[11px] text-[#9CC9B5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Details</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <p className="mt-2 pt-2 border-t border-[#C9A96E]/15 text-[11px] text-[#A7AEA1]">
                    {stage.checks}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}