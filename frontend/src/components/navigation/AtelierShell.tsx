import { useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Film, Network,
  Compass,
  Link2,
  Archive,
  Disc,
  Scale,
  FileText,
  FolderOpen,
  Search,
  Plus,
  Command,
  LogOut,
  X,
  ArrowRight,
  Home,
} from 'lucide-react';
import type { CaseDossier, InvestigationSummary, UserProfile } from '../../types/forensics';

export type AtelierFrameId = 'hub' | 'url-qr' | 'vault' | 'scanner' | 'results' | 'threat-lab' | 'cyber-cinema' | 'threat-graph' | 'reports';

export interface AtelierFrameConfig {
  id: AtelierFrameId;
  num: string;
  label: string;
  title: string;
  context: string;
  icon: typeof Compass;
}

export const ATELIER_FRAMES: AtelierFrameConfig[] = [
  {
    id: 'hub',
    num: '01',
    label: 'Constellation',
    title: 'Case constellation',
    context: 'Spatial overview of the active investigation, orbiting artifacts, and deterministic risk posture.',
    icon: Compass,
  },
  {
    id: 'url-qr',
    num: '02',
    label: 'Signal Lab',
    title: 'Inspect a signal',
    context: 'Normalize suspicious URLs, inspect punycode anatomy, or stage QR code images before scanning.',
    icon: Link2,
  },
  {
    id: 'vault',
    num: '03',
    label: 'Vault',
    title: 'Evidence, sealed',
    context: 'Chain-of-custody specimen ledger with SHA-256 digests, magic-byte validation, and integrity checks.',
    icon: Archive,
  },
  {
    id: 'scanner',
    num: '04',
    label: 'Examination',
    title: 'The examination',
    context: 'Six-stage deterministic forensic pipeline across URL, PDF, image metadata, and QR analyzers.',
    icon: Disc,
  },
  {
    id: 'results',
    num: '05',
    label: 'Findings',
    title: 'Show your working',
    context: 'Calibrated risk dial, evidence-to-finding provenance links, and explainable remediation guidance.',
    icon: Scale,
  },
  {
    id: 'threat-lab',
    num: '06',
    label: 'Threat Lab',
    title: 'Breakthrough Threat Lab',
    context: 'Pixel-level ELA QR tamper heatmaps, zero-execution redirect de-cloaker, and MITRE ATT&CK kill-chain simulator.',
    icon: Flame,
  },
  {
    id: 'cyber-cinema',
    num: '07',
    label: 'Cyber Cinema',
    title: 'Case Video & 3D Topology',
    context: 'Automated HD case briefing video with cinematic transitions and interactive 3D signal attack graph.',
    icon: Film,
  },
  {
    id: 'threat-graph',
    num: '08',
    label: 'Threat Graph',
    title: '3D Attack Topology',
    context: 'Full-viewport 3D interactive signal constellation with embedded specimen images and kill-chain player.',
    icon: Network,
  },
  {
    id: 'reports',
    num: '09',
    label: 'Record',
    title: 'A record that travels',
    context: 'Export hash-sealed Markdown or JSON dossiers and inspect the immutable case audit chronology.',
    icon: FileText,
  },
];

interface Props {
  user: UserProfile;
  cases: InvestigationSummary[];
  selectedCaseId: string | null;
  dossier: CaseDossier | null;
  activeFrame: AtelierFrameId;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectFrame: (id: AtelierFrameId) => void;
  onSelectCase: (id: string) => void;
  onCreateCase: (title: string, caseType: string) => Promise<void>;
  onOpenPalette: () => void;
  onReturnLanding: () => void;
  onLogout: () => void;
  children: ReactNode;
}

function getRiskSealStyle(level?: string | null) {
  switch (level) {
    case 'CRITICAL':
    case 'HIGH':
      return {
        text: level === 'CRITICAL' ? 'Critical Risk' : 'High Risk',
        classes: 'border-[#E77B68]/60 bg-[#E77B68]/15 text-[#E77B68]',
      };
    case 'MODERATE':
      return {
        text: 'Medium Risk',
        classes: 'border-[#C9A96E]/60 bg-[#C9A96E]/15 text-[#C9A96E]',
      };
    case 'LOW':
      return {
        text: 'Safe / Low Risk',
        classes: 'border-[#9CC9B5]/60 bg-[#9CC9B5]/15 text-[#9CC9B5]',
      };
    default:
      return {
        text: 'Unassessed',
        classes: 'border-[#A7AEA1]/35 bg-[#1A2420] text-[#A7AEA1]',
      };
  }
}

export function AtelierShell({
  user,
  cases,
  selectedCaseId,
  dossier,
  activeFrame,
  searchQuery,
  onSearchChange,
  onSelectFrame,
  onSelectCase,
  onCreateCase,
  onOpenPalette,
  onReturnLanding,
  onLogout,
  children,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState('multi_evidence');
  const [creating, setCreating] = useState(false);

  const currentFrameMeta = ATELIER_FRAMES.find((f) => f.id === activeFrame) || ATELIER_FRAMES[0];
  const riskSeal = getRiskSealStyle(dossier?.risk_assessment?.risk_level || dossier?.investigation.risk_level);

  // Context-aware "Next Best Step" guidance (Practical Improvement #2)
  const nextGuidance = !dossier
    ? { label: 'Open Case Drawer to create your first investigation', action: () => setDrawerOpen(true), cta: 'Open Drawer' }
    : dossier.evidence.length === 0
      ? { label: 'No artifacts sealed yet — add a URL, PDF, QR code, or screenshot', action: () => onSelectFrame('vault'), cta: 'Add Evidence' }
      : !dossier.risk_assessment
        ? { label: `${dossier.evidence.length} artifact(s) sealed — ready for six-stage examination`, action: () => onSelectFrame('scanner'), cta: 'Run Examination' }
        : { label: `Assessment complete (${dossier.risk_assessment.numeric_score}/100) — review findings or export record`, action: () => onSelectFrame('reports'), cta: 'Export Record' };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      await onCreateCase(newTitle.trim(), newType);
      setNewTitle('');
      setDrawerOpen(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111815] text-[#F1E9D8] atelier-grain flex flex-col md:flex-row">
      {/* Slim Left Navigation Rail (Desktop & Tablet) */}
      <aside className="hidden md:flex md:w-20 lg:w-56 shrink-0 flex-col justify-between bg-[#0E1412] border-r border-[#C9A96E]/20 py-5 px-3 select-none">
        <div className="space-y-6">
          {/* Atelier Brand Mark */}
          <button
            type="button"
            onClick={onReturnLanding}
            className="w-full flex items-center gap-3 px-2 py-1.5 text-left group cursor-pointer"
            title="Return to Landing"
          >
            <div className="w-8 h-8 rounded-full border border-[#C9A96E]/60 flex items-center justify-center shrink-0 bg-[#1A2420]">
              <div className="w-2.5 h-2.5 rounded-full bg-[#9CC9B5] group-hover:scale-110 transition-transform" />
            </div>
            <div className="hidden lg:block min-w-0">
              <p className="font-editorial text-base leading-tight text-[#F1E9D8] truncate">Digital Detective</p>
              <p className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">Field Atelier</p>
            </div>
          </button>

          {/* Numbered Progress Spine & Six Frame Destinations */}
          <nav aria-label="Laboratory frames" className="space-y-1">
            {ATELIER_FRAMES.map((frame) => {
              const Icon = frame.icon;
              const isCurrent = frame.id === activeFrame;
              return (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => onSelectFrame(frame.id)}
                  className={`relative w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                    isCurrent
                      ? 'bg-[#1A2420] text-[#F1E9D8]'
                      : 'text-[#A7AEA1] hover:text-[#F1E9D8] hover:bg-[#1A2420]/50'
                  }`}
                >
                  {/* Narrow Brass Line Drawing Down Active Rail */}
                  {isCurrent && (
                    <motion.span
                      layoutId="atelierBrassRail"
                      transition={{ duration: 0.22 }}
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#C9A96E]"
                    />
                  )}
                  <span className="text-[10px] font-mono-code text-[#C9A96E] w-4 shrink-0">{frame.num}</span>
                  <Icon className={`w-4 h-4 shrink-0 ${isCurrent ? 'text-[#9CC9B5]' : 'text-[#A7AEA1]'}`} />
                  <span className="hidden lg:inline text-xs font-medium truncate">{frame.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Rail Controls */}
        <div className="space-y-2 pt-4 border-t border-[#C9A96E]/15">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl bg-[#1A2420] hover:border-[#C9A96E]/50 border border-[#C9A96E]/25 text-xs text-[#F1E9D8] cursor-pointer"
          >
            <FolderOpen className="w-4 h-4 text-[#C9A96E] shrink-0" />
            <span className="hidden lg:inline truncate">Cases ({cases.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenPalette}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-[#A7AEA1] hover:text-[#F1E9D8] hover:bg-[#1A2420]/60 cursor-pointer"
          >
            <span className="flex items-center gap-3">
              <Command className="w-4 h-4 text-[#C9A96E] shrink-0" />
              <span className="hidden lg:inline">Index</span>
            </span>
            <kbd className="hidden lg:inline text-[10px] font-mono-code px-1.5 py-0.5 rounded bg-[#111815] border border-[#C9A96E]/25 text-[#A7AEA1]">
              Ctrl+K
            </kbd>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs text-[#A7AEA1] hover:text-[#E77B68] cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline truncate">{user.username}</span>
          </button>
        </div>
      </aside>

      {/* Main Dossier Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        {/* Compact Dossier Case Header */}
        <header className="px-5 lg:px-8 py-4 bg-[#111815]/95 border-b border-[#C9A96E]/20 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A2420] border border-[#C9A96E]/35 hover:border-[#C9A96E] text-xs text-[#F1E9D8] cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-[#C9A96E]" />
                <span>Case Dossier</span>
              </button>

              {dossier ? (
                <>
                  
                  <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${riskSeal.classes}`}>
                    {riskSeal.text}
                  </span>
                  <span className="hidden sm:inline text-[11px] font-mono-code text-[#A7AEA1]">
                    Updated {dossier.investigation.updated_at}
                  </span>
                </>
              ) : (
                <span className="text-xs text-[#A7AEA1]">No active case selected</span>
              )}
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <h1 className="font-editorial text-2xl sm:text-[28px] text-[#F1E9D8] tracking-tight">
                {dossier ? dossier.investigation.title : currentFrameMeta.title}
              </h1>
              <span className="text-xs text-[#A7AEA1]">
                &mdash; {currentFrameMeta.num}. {currentFrameMeta.title}: {currentFrameMeta.context}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenPalette}
              className="md:hidden p-2 rounded-lg bg-[#1A2420] border border-[#C9A96E]/30 text-[#F1E9D8]"
              aria-label="Open command index"
            >
              <Command className="w-4 h-4 text-[#C9A96E]" />
            </button>
            <button
              type="button"
              onClick={onReturnLanding}
              className="p-2 rounded-lg bg-[#1A2420] border border-[#C9A96E]/25 hover:border-[#C9A96E]/60 text-[#A7AEA1] hover:text-[#F1E9D8] cursor-pointer"
              title="Landing Atelier"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Guided Next-Step Strip */}
        <div className="px-5 lg:px-8 py-2.5 bg-[#1A2420]/75 border-b border-[#C9A96E]/15 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[#A7AEA1]">
            <strong className="text-[#C9A96E] font-mono-code uppercase mr-2">Next Step:</strong>
            {nextGuidance.label}
          </span>
          <button
            type="button"
            onClick={nextGuidance.action}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9CC9B5] hover:underline cursor-pointer"
          >
            {nextGuidance.cta}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Frame Viewport */}
        <main className="flex-1 px-5 lg:px-8 py-6 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0E1412]/95 border-t border-[#C9A96E]/25 flex justify-around py-2 px-1"
      >
        {ATELIER_FRAMES.map((frame) => {
          const Icon = frame.icon;
          const isCurrent = frame.id === activeFrame;
          return (
            <button
              key={frame.id}
              type="button"
              onClick={() => onSelectFrame(frame.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] ${
                isCurrent ? 'text-[#9CC9B5]' : 'text-[#A7AEA1]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{frame.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Collapsible Archival Case Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="fixed inset-0 z-50 bg-black/65 flex">
            <motion.aside
              initial={{ x: -320, opacity: 0.6 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -320, opacity: 0.6 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-sm bg-[#141C19] border-r border-[#C9A96E]/35 h-full flex flex-col p-5 space-y-4 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#C9A96E]/20">
                <div>
                  <p className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">
                    Case Archive
                  </p>
                  <h2 className="font-editorial text-xl text-[#F1E9D8]">Investigation Dossiers</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg bg-[#1A2420] text-[#A7AEA1] hover:text-[#F1E9D8] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Create New Case Form */}
              <form onSubmit={(e) => void handleCreateSubmit(e)} className="p-3.5 rounded-xl bg-[#1A2420] border border-[#C9A96E]/25 space-y-2.5">
                <p className="text-[11px] font-mono-code uppercase text-[#C9A96E]">Open New Dossier</p>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., Q4 Executive Phishing Lure"
                  className="w-full px-3 py-2 rounded-lg bg-[#111815] border border-[#C9A96E]/25 text-xs text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-lg bg-[#111815] border border-[#C9A96E]/25 text-xs text-[#F1E9D8]"
                  >
                    <option value="multi_evidence">Multi-Evidence</option>
                    <option value="url_phishing">URL / Phishing</option>
                    <option value="document_forensics">Document / PDF</option>
                    <option value="qr_quishing">QR Quishing</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-3.5 py-2 rounded-lg bg-[#C9A96E] hover:bg-[#d7b87e] text-[#111815] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {creating ? 'Opening...' : 'Open'}
                  </button>
                </div>
              </form>

              {/* Search Filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#A7AEA1] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter dossiers..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#111815] border border-[#C9A96E]/20 text-xs text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
                />
              </div>

              {/* Case List */}
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {cases.map((c) => {
                  const selected = c.id === selectedCaseId;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        onSelectCase(c.id);
                        setDrawerOpen(false);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                        selected
                          ? 'bg-[#1A2420] border-[#9CC9B5]/60'
                          : 'bg-[#111815]/80 border-[#C9A96E]/15 hover:border-[#C9A96E]/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#F1E9D8] truncate">{c.title}</p>
                        <span className="text-[10px] font-mono-code text-[#C9A96E]">
                          {c.risk_level || c.status}
                        </span>
                      </div>
                      <p className="text-[10px] font-mono-code text-[#A7AEA1] mt-1">
                         &bull; {c.case_type}
                      </p>
                    </button>
                  );
                })}
              </div>
            </motion.aside>
            <div className="flex-1" onClick={() => setDrawerOpen(false)} />
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}