import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Sparkles, GitBranch, Network } from 'lucide-react';
import { generateCaseNarrative } from '../services/apiClient';
import { AtelierFrameArtwork } from './ui/AtelierFrameArtwork';
import type { CaseDossier } from '../types/forensics';

interface Props {
  dossier: CaseDossier;
  onError: (msg: string) => void;
}

const DIAL_STYLE: Record<string, { stroke: string; badge: string; label: string }> = {
  CRITICAL: {
    stroke: '#E77B68', // Signal Coral
    badge: 'border-[#E77B68]/60 bg-[#E77B68]/15 text-[#E77B68]',
    label: 'CRITICAL THREAT',
  },
  HIGH: {
    stroke: '#E77B68',
    badge: 'border-[#E77B68]/60 bg-[#E77B68]/15 text-[#E77B68]',
    label: 'HIGH RISK',
  },
  MODERATE: {
    stroke: '#C9A96E', // Archive Brass
    badge: 'border-[#C9A96E]/60 bg-[#C9A96E]/15 text-[#C9A96E]',
    label: 'MEDIUM RISK',
  },
  LOW: {
    stroke: '#9CC9B5', // Glacier Mint
    badge: 'border-[#9CC9B5]/60 bg-[#9CC9B5]/15 text-[#9CC9B5]',
    label: 'SAFE / LOW RISK',
  },
};

export function ForensicResults({ dossier, onError }: Props) {
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [whyScoreOpen, setWhyScoreOpen] = useState(false);
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);

  const [consented, setConsented] = useState(false);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [narrative, setNarrative] = useState<{
    provider: string;
    model_name: string;
    sanitized_prompt_hash: string;
    explanation_text: string;
  } | null>(null);

  const risk = dossier.risk_assessment;

  useEffect(() => {
    if (!narrative) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNarrative(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [narrative]);
  const handleGenerateBrief = async () => {
    setGeneratingBrief(true);
    try {
      const res = await generateCaseNarrative(dossier.investigation.id, consented);
      setNarrative(res);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to synthesize executive briefing');
    } finally {
      setGeneratingBrief(false);
    }
  };

  if (!risk) {
    return (
      <div className="p-8 rounded-2xl bg-[#111815] border border-[#C9A96E]/20 text-center space-y-2">
        <p className="font-editorial text-lg text-[#F1E9D8]">No examination verdict recorded yet</p>
        <p className="text-xs text-[#A7AEA1]">
          Seal at least one specimen in the Vault and execute the Six-Stage Examination to populate calibrated findings.
        </p>
      </div>
    );
  }

  const dial = DIAL_STYLE[risk.risk_level] || DIAL_STYLE.LOW;
  const circumference = 2 * Math.PI * 44;
  const dashOffset = circumference - (Math.min(100, Math.max(0, risk.numeric_score)) / 100) * circumference;

  const evidenceLookup = new Map(
    dossier.evidence.map((ev) => [ev.id, ev.raw_url || ev.original_filename || ev.id.slice(0, 8)])
  );

  const filteredFindings =
    severityFilter === 'all'
      ? dossier.findings
      : dossier.findings.filter((f) => f.severity.toLowerCase() === severityFilter);

  return (
    <div className="space-y-6">
      {/* Top Row: Calibrated Risk Instrument Dial + "Why this score?" */}
      <div className="p-5 rounded-2xl bg-[#111815] border border-[#C9A96E]/30 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90">
                <circle cx="50" cy="50" r="44" stroke="#24312C" strokeWidth="7" fill="none" />
                <motion.circle
                  cx="50"
                  cy="50"
                  r="44"
                  stroke={dial.stroke}
                  strokeWidth="7"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: dashOffset }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-code text-xl font-bold text-[#F1E9D8]">{risk.numeric_score}</span>
                <span className="font-mono-code text-[9px] text-[#A7AEA1]">/ 100</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[11px] font-mono-code font-semibold px-2.5 py-0.5 rounded-full border ${dial.badge}`}>
                  {dial.label}
                </span>
                <span className="text-[11px] font-mono-code text-[#C9A96E]">Engine {risk.engine_version}</span>
              </div>
              <h3 className="font-editorial text-xl text-[#F1E9D8]">
                {dossier.findings.length} Finding{dossier.findings.length === 1 ? '' : 's'} &bull;{' '}
                {dossier.correlations.length} Correlation{dossier.correlations.length === 1 ? '' : 's'}
              </h3>
              <p className="text-xs text-[#A7AEA1]">
                Base rule weight: <strong className="text-[#F1E9D8]">{risk.score_breakdown_json.raw_finding_points} pts</strong>{' '}
                + Cross-evidence correlation bonus:{' '}
                <strong className="text-[#9CC9B5]">+{risk.score_breakdown_json.correlation_bonus_points} pts</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWhyScoreOpen((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-[#1A2420] border border-[#C9A96E]/35 text-xs text-[#F1E9D8] inline-flex items-center gap-1.5 self-start cursor-pointer"
          >
            <span>Why this score?</span>
            <ChevronDown className={`w-3.5 h-3.5 text-[#C9A96E] transition-transform ${whyScoreOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {whyScoreOpen && (
          <div className="pt-3 border-t border-[#C9A96E]/20 flex flex-wrap gap-2">
            {risk.score_breakdown_json.contributions.map((c, idx) => (
              <span
                key={`${c.finding_code}-${idx}`}
                className="text-[11px] font-mono-code px-2.5 py-1 rounded-lg bg-[#1A2420] border border-[#C9A96E]/25 text-[#F1E9D8]"
              >
                {c.finding_code}: <strong className="text-[#C9A96E]">+{c.points_added} pts</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Two-Column Evidence-to-Finding Provenance Map & Cross-Evidence Correlations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-[#111815] border border-[#C9A96E]/25 space-y-3">
          <h4 className="text-xs font-mono-code uppercase tracking-wider text-[#C9A96E] flex items-center gap-2">
            <Network className="w-3.5 h-3.5" />
            Evidence-to-Finding Provenance Map
          </h4>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {dossier.findings.map((f) => {
              const isHigh = f.severity === 'critical' || f.severity === 'high';
              const isSelected = selectedFindingId === f.id;
              return (
                <button
                  key={`prov-${f.id}`}
                  type="button"
                  onClick={() => setSelectedFindingId(isSelected ? null : f.id)}
                  className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#1A2420] border-[#9CC9B5]'
                      : 'bg-[#1A2420]/50 border-[#C9A96E]/20 hover:border-[#C9A96E]/45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono-code">
                    <span className="text-[#A7AEA1] truncate">
                      {(f.evidence_refs_json || [])
                        .map((id) => evidenceLookup.get(id) || id.slice(0, 8))
                        .join(', ') || 'Case Specimen'}
                    </span>
                    <span className={isHigh ? 'text-[#E77B68]' : 'text-[#C9A96E]'}>&rarr; {f.finding_code}</span>
                  </div>
                  <p className="text-xs text-[#F1E9D8] mt-1">{f.title}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111815] border border-[#C9A96E]/25 space-y-3">
          <AtelierFrameArtwork slug="evidence-map" alt="Evidence to finding provenance map" aspectClass="h-36" />
          <h4 className="text-xs font-mono-code uppercase tracking-wider text-[#C9A96E] flex items-center gap-2">
            <GitBranch className="w-3.5 h-3.5" />
            Cross-Evidence Signal Correlations ({dossier.correlations.length})
          </h4>
          {dossier.correlations.length === 0 ? (
            <p className="text-xs text-[#A7AEA1]">
              No duplicate indicators shared across separate artifacts in this case.
            </p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {dossier.correlations.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-[#1A2420] border border-[#9CC9B5]/30 text-xs">
                  <p className="font-mono-code text-[#9CC9B5] break-all">{c.shared_indicator}</p>
                  <p className="text-[#F1E9D8] mt-1">{c.explanation}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Expandable Finding Folios with Severity Filter */}
      <div className="p-5 rounded-2xl bg-[#111815] border border-[#C9A96E]/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-editorial text-lg text-[#F1E9D8]">
            Explainable Findings ({filteredFindings.length})
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'critical', 'high', 'medium', 'low', 'info'].map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setSeverityFilter(sev)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-code uppercase border cursor-pointer ${
                  severityFilter === sev
                    ? 'bg-[#1A2420] border-[#9CC9B5] text-[#9CC9B5]'
                    : 'bg-transparent border-[#C9A96E]/20 text-[#A7AEA1] hover:text-[#F1E9D8]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredFindings.map((f) => {
            const isDanger = f.severity === 'critical' || f.severity === 'high';
            return (
              <div
                key={f.id}
                className={`p-4 rounded-xl border space-y-2 ${
                  isDanger
                    ? 'bg-[#E77B68]/10 border-[#E77B68]/45'
                    : 'bg-[#1A2420] border-[#C9A96E]/25'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-mono-code uppercase px-2 py-0.5 rounded border ${
                        isDanger
                          ? 'border-[#E77B68] text-[#E77B68]'
                          : 'border-[#C9A96E]/50 text-[#C9A96E]'
                      }`}
                    >
                      {f.severity}
                    </span>
                    <span className="text-xs font-semibold text-[#F1E9D8]">{f.title}</span>
                  </div>
                  <span className="text-[11px] font-mono-code text-[#A7AEA1]">
                    {f.finding_code} &bull; Confidence {Math.round(f.confidence * 100)}%
                  </span>
                </div>
                <p className="text-xs text-[#F1E9D8]/90">{f.description}</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-[#C9A96E]/15 text-[11px] text-[#A7AEA1]">
                  <div>
                    <strong className="text-[#F1E9D8]">Method:</strong> {f.detection_method}
                  </div>
                  <div>
                    <strong className="text-[#F1E9D8]">Remediation:</strong> {f.recommendation}
                  </div>
                  <div>
                    <strong className="text-[#F1E9D8]">Limitations:</strong> {f.limitations}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Visually Separate Opt-In Executive Narrative Synthesizer */}
      <div className="p-5 rounded-2xl bg-[#141C19] border border-[#7475A6]/40 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-mono-code uppercase tracking-wider text-[#7475A6] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Optional Executive Narrative (Non-Authoritative)
            </h4>
            <p className="text-xs text-[#A7AEA1] mt-1">
              Synthesizes a sanitized summary from deterministic findings only. Raw artifacts are never transmitted.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#F1E9D8] cursor-pointer">
              <input
                type="checkbox"
                checked={consented}
                onChange={(e) => setConsented(e.target.checked)}
                className="accent-[#9CC9B5]"
              />
              <span>Analyst Consent</span>
            </label>
            <button
              type="button"
              disabled={!consented || generatingBrief}
              onClick={() => void handleGenerateBrief()}
              className="px-3.5 py-2 rounded-lg bg-[#1A2420] border border-[#7475A6]/60 text-xs font-semibold text-[#F1E9D8] cursor-pointer disabled:opacity-40"
            >
              {generatingBrief ? 'Synthesizing…' : 'Generate Briefing'}
            </button>
          </div>
        </div>

        {narrative && (
          <div className="p-4 rounded-xl bg-[#111815] border border-[#7475A6]/45 space-y-3 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#7475A6]/20">
              <p className="text-[11px] font-mono-code text-[#7475A6]">
                Provider: {narrative.provider} ({narrative.model_name}) &bull; Prompt SHA-256:{' '}
                {(narrative.sanitized_prompt_hash || '0000000000000000').slice(0, 16)}…
              </p>
              <button
                type="button"
                onClick={() => setNarrative(null)}
                title="Close briefing (ESC)"
                className="px-2.5 py-1 rounded-md bg-[#1A2420] border border-[#7475A6]/40 hover:border-[#E77B68] hover:text-[#E77B68] text-[11px] font-mono-code text-[#F1E9D8] transition cursor-pointer"
              >
                ✕ Close Briefing [ESC]
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-[#F1E9D8] leading-relaxed">
              {narrative.explanation_text}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}