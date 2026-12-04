import { useEffect, useState } from 'react';
import { Command, Play, FileDown, FolderOpen, LogOut, Search, X, Compass } from 'lucide-react';
import type { InvestigationSummary } from '../../types/forensics';

interface Props {
  open: boolean;
  onClose: () => void;
  cases: InvestigationSummary[];
  hasActiveCase: boolean;
  canAnalyze: boolean;
  hasResults: boolean;
  onSelectCase: (id: string) => void;
  onRunAnalysis: () => void;
  onExportMarkdown: () => void;
  onExportJson: () => void;
  onToggleGlobeModal: () => void;
  onLogout: () => void;
}

export function CommandPalette({
  open,
  onClose,
  cases,
  hasActiveCase,
  canAnalyze,
  hasResults,
  onSelectCase,
  onRunAnalysis,
  onExportMarkdown,
  onExportJson,
  onToggleGlobeModal,
  onLogout,
}: Props) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const q = query.toLowerCase().trim();
  const actions = [
    {
      id: 'run',
      label: 'Execute Six-Stage Examination',
      hint: 'Alt+4',
      icon: Play,
      enabled: hasActiveCase && canAnalyze,
      run: () => {
        onRunAnalysis();
        onClose();
      },
    },
    {
      id: 'hub',
      label: 'Open Case Constellation (3D)',
      hint: 'Alt+1',
      icon: Compass,
      enabled: true,
      run: () => {
        onToggleGlobeModal();
        onClose();
      },
    },
    {
      id: 'md',
      label: 'Export Hash-Sealed Markdown Report (.md)',
      hint: 'Alt+6',
      icon: FileDown,
      enabled: hasResults,
      run: () => {
        onExportMarkdown();
        onClose();
      },
    },
    {
      id: 'json',
      label: 'Export Structured JSON Ledger (.json)',
      hint: 'Alt+6',
      icon: FileDown,
      enabled: hasResults,
      run: () => {
        onExportJson();
        onClose();
      },
    },
    {
      id: 'logout',
      label: 'Sign Out of Studio',
      hint: 'Esc',
      icon: LogOut,
      enabled: true,
      run: () => {
        onLogout();
        onClose();
      },
    },
  ].filter((a) => a.enabled && (!q || a.label.toLowerCase().includes(q)));

  const matchedCases = cases.filter((c) => !q || c.title.toLowerCase().includes(q)).slice(0, 5);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#1A2420] border border-[#C9A96E]/45 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-[#C9A96E]/20 flex items-center gap-2.5">
          <Command className="w-4 h-4 text-[#C9A96E]" />
          <Search className="w-4 h-4 text-[#A7AEA1]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to frame, export dossier, or switch case…"
            className="flex-1 bg-transparent text-xs text-[#F1E9D8] focus:outline-none"
          />
          <button type="button" onClick={onClose} className="text-[#A7AEA1] hover:text-[#F1E9D8] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-3">
          {actions.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                Atelier Actions
              </p>
              {actions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.run}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#111815] flex items-center justify-between text-xs text-[#F1E9D8] cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-3.5 h-3.5 text-[#9CC9B5]" />
                      {act.label}
                    </span>
                    <kbd className="text-[10px] font-mono-code text-[#A7AEA1]">{act.hint}</kbd>
                  </button>
                );
              })}
            </div>
          )}

          {matchedCases.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-mono-code uppercase tracking-wider text-[#9CC9B5]">
                Investigation Dossiers
              </p>
              {matchedCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectCase(c.id);
                    onClose();
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-[#111815] flex items-center justify-between text-xs text-[#F1E9D8] cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <FolderOpen className="w-3.5 h-3.5 text-[#C9A96E] shrink-0" />
                    {c.title}
                  </span>
                  <span className="text-[10px] font-mono-code text-[#A7AEA1]">{c.risk_level || c.status}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}