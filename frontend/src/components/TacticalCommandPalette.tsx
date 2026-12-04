import React, { useEffect, useState } from 'react';
import { Search, Terminal, FolderOpen, ArrowRight } from 'lucide-react';
import type { AtelierFrameId } from './navigation/AtelierShell';
import type { InvestigationSummary } from '../types/forensics';

interface Props {
  cases: InvestigationSummary[];
  onSelectFrame: (frame: AtelierFrameId) => void;
  onSelectCase: (caseId: string) => void;
}

const FRAME_COMMANDS: { id: AtelierFrameId; label: string; hint: string }[] = [
  { id: 'hub', label: '01. Constellation & Multi-Case Radar', hint: 'Switch cases, view campaigns & batch triage' },
  { id: 'url-qr', label: '02. Signal Lab (URL & QR Tray)', hint: 'Inspect suspicious links or decode QR codes' },
  { id: 'vault', label: '03. SHA-256 Evidence Vault', hint: 'Upload files and inspect chain-of-custody hashes' },
  { id: 'scanner', label: '04. Six-Stage Deterministic Scanner', hint: 'Run forensic examination rules' },
  { id: 'results', label: '05. Findings & Risk Calibration', hint: 'View calibrated risk score & executive briefing' },
  { id: 'threat-lab', label: '06. Deep Threat Lab (ELA & Sandbox)', hint: 'Pixel tamper heatmaps, redirects & Sigma rules' },
  { id: 'cyber-cinema', label: '07. Cyber Cinema (Case Video)', hint: 'Watch & download 4-scene case telemetry video' },
  { id: 'threat-graph', label: '08. 3D Threat Graph Constellation', hint: 'Explore 3D interactive specimen & IOC topology' },
  { id: 'reports', label: '09. Record, PDF Export & Takedown Kit', hint: 'Export PDF dossier, IOC CSV & abuse notice' },
];

export const TacticalCommandPalette: React.FC<Props> = ({
  cases,
  onSelectFrame,
  onSelectCase,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery('');
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedFrames = FRAME_COMMANDS.filter(
    (f) => !q || f.label.toLowerCase().includes(q) || f.hint.toLowerCase().includes(q)
  );
  const matchedCases = cases.filter(
    (c) => !q || c.title.toLowerCase().includes(q) || c.case_type.toLowerCase().includes(q)
  );

  return (
    <div
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl bg-[#0E1412] border border-[#9CC9B5]/45 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#C9A96E]/25">
          <Terminal className="w-4 h-4 text-[#9CC9B5]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to workspace stage or switch investigation dossier… (ESC to close)"
            className="w-full bg-transparent text-sm text-[#F1E9D8] placeholder-[#A7AEA1] focus:outline-none"
          />
          <span className="text-[10px] font-mono-code px-2 py-0.5 rounded bg-[#1A2420] text-[#C9A96E]">
            CTRL+K
          </span>
        </div>

        <div className="max-h-96 overflow-y-auto p-2.5 space-y-3">
          {matchedFrames.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                Atelier Stages
              </p>
              {matchedFrames.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onSelectFrame(f.id);
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#182420] flex items-center justify-between text-left transition cursor-pointer"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#F1E9D8]">{f.label}</p>
                    <p className="text-[11px] text-[#A7AEA1]">{f.hint}</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#9CC9B5]" />
                </button>
              ))}
            </div>
          )}

          {matchedCases.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono-code uppercase tracking-wider text-[#9CC9B5]">
                Switch Active Investigation Dossier ({matchedCases.length})
              </p>
              {matchedCases.slice(0, 6).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectCase(c.id);
                    setOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-[#182420] flex items-center justify-between text-left transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <FolderOpen className="w-3.5 h-3.5 text-[#C9A96E]" />
                    <div>
                      <p className="text-xs font-semibold text-[#F1E9D8]">{c.title}</p>
                      <p className="text-[10px] font-mono-code text-[#A7AEA1]">
                        {c.case_type} • {c.risk_level || 'PENDING'}
                      </p>
                    </div>
                  </div>
                  <Search className="w-3.5 h-3.5 text-[#C9A96E]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};