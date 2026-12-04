import { lazy, Suspense, useState, type MouseEvent } from 'react';
import { ShieldCheck, Search, FileText, Globe2 } from 'lucide-react';
import { AtelierMediaReveal, AtelierTextReveal } from '../../components/holographic/AtelierChoreography';
import { OpticalLensArtwork } from '../../components/ui/OpticalLensArtwork';
import type { SystemHealthResponse } from '../../types/forensics';

const DigitalGlobeScene = lazy(() => import('../../scenes/globe/DigitalGlobeScene'));

interface Props {
  health: SystemHealthResponse | null;
  onStartInvestigation: () => void;
}

const ATELIER_PILLARS = [
  {
    key: 'seal',
    label: 'Seal',
    cardTitle: 'Secure Evidence',
    detail: 'Magic-byte validation, isolated UUIDv4 vault keys, and SHA-256 chain-of-custody seals on ingestion.',
    icon: ShieldCheck,
  },
  {
    key: 'examine',
    label: 'Examine',
    cardTitle: 'AI Analysis',
    detail: 'Deterministic URL, PDF, EXIF, and QR analyzers with optional, consent-gated narrative synthesis.',
    icon: Search,
  },
  {
    key: 'explain',
    label: 'Explain',
    cardTitle: 'Clear Reporting',
    detail: 'Calibrated 0–100 risk scoring, provenance graphs, and tamper-evident Markdown/JSON exports.',
    icon: FileText,
  },
];

export function LandingHero({ health, onStartInvestigation }: Props) {
  const [activeStep, setActiveStep] = useState(0);
  const [show3DGlobe, setShow3DGlobe] = useState(false);
  const [sweepPos, setSweepPos] = useState({ x: 50, y: 50, active: false });

  const handlePointerMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setSweepPos({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
      active: true,
    });
  };

  return (
    <div className="min-h-screen bg-[#111815] text-[#F1E9D8] atelier-grain flex flex-col justify-between">
      <header className="max-w-7xl w-full mx-auto px-6 lg:px-10 pt-6 pb-4 flex items-center justify-between border-b border-[#C9A96E]/20">
        <div className="flex items-center gap-3.5">
          <div className="w-8 h-8 rounded-lg border border-[#C9A96E]/55 bg-[#1A2420] flex items-center justify-center">
            <div className="w-3 h-3 rounded-full border border-[#C9A96E] bg-[#9CC9B5]/30" />
          </div>
          <span className="font-editorial text-xl tracking-tight text-[#F1E9D8]">AI Digital Detective</span>
          <span className="hidden sm:inline-block text-[10px] font-mono-code uppercase tracking-[0.18em] text-[#A7AEA1] leading-tight border-l border-[#C9A96E]/25 pl-3">
            Forensic Field
            <br />
            Atelier
          </span>
        </div>

        <nav className="flex items-center gap-6 text-xs text-[#A7AEA1]">
          <button
            type="button"
            onClick={() => setActiveStep(0)}
            className={`hidden md:inline cursor-pointer pb-1 ${activeStep === 0 ? 'text-[#F1E9D8] border-b border-[#C9A96E]' : 'hover:text-[#F1E9D8]'}`}
          >
            Evidence
          </button>
          <button
            type="button"
            onClick={() => setActiveStep(1)}
            className={`hidden md:inline cursor-pointer pb-1 ${activeStep === 1 ? 'text-[#F1E9D8] border-b border-[#C9A96E]' : 'hover:text-[#F1E9D8]'}`}
          >
            Methods
          </button>
          <button
            type="button"
            onClick={() => setShow3DGlobe((prev) => !prev)}
            className="hidden md:inline-flex items-center gap-1.5 hover:text-[#F1E9D8] cursor-pointer"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#C9A96E]" />
            <span>{show3DGlobe ? 'Optical Lens' : 'Constellation'}</span>
          </button>
          <button
            type="button"
            onClick={onStartInvestigation}
            className="px-4 py-2 rounded-lg bg-[#1A2420] hover:border-[#C9A96E] border border-[#C9A96E]/45 text-[#F1E9D8] font-medium transition cursor-pointer"
          >
            Open an investigation
          </button>
        </nav>
      </header>

      <main className="max-w-7xl w-full mx-auto px-6 lg:px-10 py-8 lg:py-10 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column: Sequential Text Reveals (Orders 1, 2, 3, 4) */}
          <div className="lg:col-span-6 space-y-6">
            <AtelierTextReveal order={1} className="space-y-2">
              <p className="text-[11px] font-mono-code uppercase tracking-[0.22em] text-[#C9A96E]">
                Digital Forensics for a Clearer Tomorrow
              </p>
              <div className="w-12 h-[1.5px] bg-[#C9A96E]/60" />
            </AtelierTextReveal>

            <AtelierTextReveal order={2}>
              <h1 className="font-editorial text-5xl sm:text-6xl leading-[1.04] tracking-tight text-[#F1E9D8]">
                The case begins
                <br />
                with a signal
              </h1>
            </AtelierTextReveal>

            <AtelierTextReveal order={3}>
              <p className="text-sm sm:text-base text-[#A7AEA1] max-w-md leading-relaxed">
                Deterministic forensic tools to collect, analyze, and explain digital evidence.
              </p>
            </AtelierTextReveal>

            <AtelierTextReveal order={4} className="space-y-3 pt-1">
              <div className="grid grid-cols-3 gap-3">
                {ATELIER_PILLARS.map((pillar, idx) => {
                  const Icon = pillar.icon;
                  const active = activeStep === idx;
                  return (
                    <button
                      key={pillar.key}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`p-4 rounded-xl text-left transition cursor-pointer border ${
                        active
                          ? 'bg-[#1D2823] border-[#C9A96E]/60'
                          : 'bg-[#161F1B] border-[#C9A96E]/20 hover:border-[#C9A96E]/40'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-full border border-[#C9A96E]/35 bg-[#111815] flex items-center justify-center mb-3">
                        <Icon className={`w-4 h-4 ${active ? 'text-[#9CC9B5]' : 'text-[#C9A96E]'}`} />
                      </div>
                      <p className="font-editorial text-sm text-[#F1E9D8] leading-snug">
                        {pillar.cardTitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-[#A7AEA1] bg-[#161F1B] border border-[#C9A96E]/20 rounded-xl px-4 py-3">
                <strong className="text-[#C9A96E] font-mono-code uppercase mr-2">
                  {ATELIER_PILLARS[activeStep].label}:
                </strong>
                {ATELIER_PILLARS[activeStep].detail}
              </p>
            </AtelierTextReveal>
          </div>

          {/* Right Column: Artwork Arrives First (Beat 1: delay 0.12s) */}
          <AtelierMediaReveal delay={0.12} className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 text-xs font-editorial text-[#C9A96E]">
                {ATELIER_PILLARS.map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setActiveStep(i)}
                    className={`cursor-pointer ${activeStep === i ? 'text-[#F1E9D8] underline underline-offset-4' : 'text-[#A7AEA1]'}`}
                  >
                    {p.label}
                    {i < 2 ? ' • ' : ''}
                  </button>
                ))}
              </div>
              <span className="text-[10px] font-mono-code text-[#A7AEA1]">
                {health?.status === 'ok' ? 'MYSQL VAULT ONLINE' : 'STUDIO STANDBY'}
              </span>
            </div>

            <div
              onMouseMove={handlePointerMove}
              onMouseLeave={() => setSweepPos((p) => ({ ...p, active: false }))}
              className="relative rounded-2xl atelier-panel p-2.5 overflow-hidden"
            >
              {sweepPos.active && !show3DGlobe && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(220px circle at ${sweepPos.x}% ${sweepPos.y}%, rgba(201,169,110,0.14), transparent 70%)`,
                  }}
                />
              )}
              {show3DGlobe ? (
                <div className="h-[340px] rounded-xl overflow-hidden">
                  <Suspense fallback={<div className="h-full flex items-center justify-center text-xs font-mono-code text-[#9CC9B5]">Loading Constellation…</div>}>
                    <DigitalGlobeScene interactive />
                  </Suspense>
                </div>
              ) : (
                <OpticalLensArtwork activeStep={activeStep} />
              )}
            </div>
          </AtelierMediaReveal>
        </div>

        {/* Bottom Editorial Strip (Order 5) */}
        <AtelierTextReveal order={5} className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2">
          <div className="md:col-span-5 p-5 rounded-2xl atelier-panel flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl border border-[#C9A96E]/45 bg-[#111815] flex items-center justify-center shrink-0">
              <div className="w-4 h-4 rounded-full border-2 border-[#C9A96E]" />
            </div>
            <div>
              <h2 className="font-editorial text-lg text-[#F1E9D8]">For the truth that remains</h2>
              <p className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E] mt-0.5">
                Forensic Field Atelier
              </p>
              <p className="text-xs text-[#A7AEA1] mt-1">
                Methodical tools for a more accountable tomorrow. Built by practitioners, for practitioners.
              </p>
            </div>
          </div>

          <div className="md:col-span-3 p-5 rounded-2xl atelier-panel flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">
                Signal Lock
              </span>
              <span className="w-2 h-2 rounded-full bg-[#9CC9B5]" />
            </div>
            <div className="mt-3">
              <p className="text-xs text-[#F1E9D8]">Deterministic rules &amp; SHA-256 chain of custody.</p>
              <p className="text-[11px] font-mono-code text-[#A7AEA1] mt-1">Zero fabricated telemetry</p>
            </div>
          </div>

          <div className="md:col-span-4 p-5 rounded-2xl atelier-panel flex flex-col justify-between">
            <div className="w-8 h-[1.5px] bg-[#9CC9B5]/60" />
            <blockquote className="font-editorial italic text-sm text-[#F1E9D8] mt-2">
              “The digital world remembers everything. We help you make sense of it.”
            </blockquote>
            <p className="text-[11px] font-mono-code text-[#A7AEA1] mt-1">&mdash; AI Digital Detective</p>
          </div>
        </AtelierTextReveal>
      </main>
    </div>
  );
}