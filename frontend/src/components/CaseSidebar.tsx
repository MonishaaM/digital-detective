import { useState, type FormEvent } from 'react';
import { FolderPlus, Search, FolderOpen, LogOut, ShieldAlert } from 'lucide-react';
import type { InvestigationSummary, UserProfile } from '../types/forensics';

interface Props {
  user: UserProfile;
  cases: InvestigationSummary[];
  selectedCaseId: string | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectCase: (id: string) => void;
  onCreateCase: (title: string, caseType: string) => Promise<void>;
  onLogout: () => void;
}

const RISK_BADGE: Record<string, string> = {
  CRITICAL: 'bg-red-500/20 text-red-300 border-red-500/40',
  HIGH: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  MODERATE: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  LOW: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
};

export function CaseSidebar({
  user,
  cases,
  selectedCaseId,
  searchQuery,
  onSearchChange,
  onSelectCase,
  onCreateCase,
  onLogout,
}: Props) {
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [caseType, setCaseType] = useState('multi_evidence');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      await onCreateCase(title.trim(), caseType);
      setTitle('');
      setShowNew(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <aside className="w-full lg:w-80 shrink-0 bg-[#060b18] border-b lg:border-b-0 lg:border-r border-slate-800/90 flex flex-col">
      <div className="p-4 border-b border-slate-800/80 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-400">
            Active Analyst
          </p>
          <p className="text-sm font-semibold text-white truncate max-w-[180px]">{user.username}</p>
        </div>
        <button
          onClick={onLogout}
          title="Sign out"
          className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-red-300 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-3 border-b border-slate-800/80">
        <button
          onClick={() => setShowNew((v) => !v)}
          className="w-full py-2.5 px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-mono uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" />
          New Investigation Case
        </button>

        {showNew && (
          <form onSubmit={(e) => void handleCreate(e)} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
            <input
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., UPI QR Invoice Phishing"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-cyan-400 focus:outline-none"
            />
            <select
              value={caseType}
              onChange={(e) => setCaseType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="multi_evidence">Multi-Evidence Case</option>
              <option value="url">URL / Domain Investigation</option>
              <option value="qr">QR Code / Quishing</option>
              <option value="pdf">PDF Document Forensics</option>
              <option value="screenshot">Screenshot / Phishing Lure</option>
              <option value="image">Image Metadata / Tampering</option>
            </select>
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Case'}
            </button>
          </form>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter cases..."
            className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:border-cyan-500/50 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[65vh] lg:max-h-none">
        {cases.length === 0 ? (
          <div className="text-center py-8 px-4 text-xs text-slate-500">
            <ShieldAlert className="w-6 h-6 mx-auto mb-2 text-slate-600" />
            No investigations yet. Create your first case above.
          </div>
        ) : (
          cases.map((c) => {
            const active = c.id === selectedCaseId;
            return (
              <button
                key={c.id}
                onClick={() => onSelectCase(c.id)}
                className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                  active
                    ? 'bg-cyan-500/10 border-cyan-400/50 shadow-sm'
                    : 'bg-slate-950/60 hover:bg-slate-900/80 border-slate-800/80'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100 line-clamp-1 flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    {c.title}
                  </span>
                  {c.risk_level && (
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${
                        RISK_BADGE[c.risk_level] || 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {c.risk_level}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>{c.case_type}</span>
                  <span>{c.numeric_score !== null && c.numeric_score !== undefined ? `${c.numeric_score}/100` : c.status}</span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}