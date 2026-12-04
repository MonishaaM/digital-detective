import React, { useEffect, useState } from 'react';
import { ShieldAlert, Flame, GitBranch, Crosshair, Copy, Check, RefreshCw } from 'lucide-react';
import { http } from '../services/apiClient';

interface TamperItem {
  evidence_id: string;
  filename: string;
  heatmap_data_url: string;
  tamper_score: number;
  verdict: string;
  mean_error_energy: number;
  hotspot_percentage: number;
  explanation: string;
}

interface RedirectHop {
  hop: number;
  url: string;
  status: string;
  host: string;
  note: string;
}

interface RedirectTrace {
  initial_url: string;
  final_url: string;
  hop_count: number;
  domain_shifted: boolean;
  hops: RedirectHop[];
}

interface MitreTechnique {
  tactic: string;
  technique_id: string;
  name: string;
  confidence: string;
  detail: string;
}

interface ThreatLabData {
  investigation_id: string;
  tamper_analyses: TamperItem[];
  redirect_traces: RedirectTrace[];
  mitre_intel: {
    kill_chain: MitreTechnique[];
    sigma_rule: string;
    stix_json: string;
  };
}

interface Props {
  investigationId: string;
  caseTitle?: string;
  riskScore?: number;
  riskLevel?: string;
}

export const ThreatLabPanel: React.FC<Props> = ({ investigationId, caseTitle = 'Active Investigation', riskScore = 0, riskLevel = 'MODERATE' }) => {
  const [data, setData] = useState<ThreatLabData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ruleFormat, setRuleFormat] = useState<'sigma' | 'stix'>('sigma');
  const [copied, setCopied] = useState(false);

  const runThreatLab = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: json } = await http.post<ThreatLabData>(`/investigations/${investigationId}/threat-lab`);
      setData(json);
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setError(typeof detail === 'string' ? detail : err instanceof Error ? err.message : 'Unable to run Threat Lab diagnostics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (investigationId) void runThreatLab();
  }, [investigationId]);

  const handleCopyRule = () => {
    if (!data) return;
    const text = ruleFormat === 'sigma' ? data.mitre_intel.sigma_rule : data.mitre_intel.stix_json;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="rounded-2xl border border-[#9CC9B5]/30 bg-[#111815]/95 p-6 space-y-6 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#9CC9B5]/15 pb-4">
        <div>
          <span className="text-[11px] font-mono-code uppercase tracking-widest text-[#9CC9B5]">
            BREAKTHROUGH FORENSIC SUITE // ACTIVE SANDBOX
          </span>
          <h3 className="font-editorial text-2xl text-[#F1E9D8] mt-0.5">
            Deep Threat Lab: Pixel Tamper, Redirect De-Cloaker &amp; MITRE Kill-Chain
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void runThreatLab()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/45 hover:border-[#9CC9B5] text-xs font-mono-code text-[#9CC9B5] cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Probing Artifacts…' : 'Re-Run Deep Lab'}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-[#E77B68]/15 border border-[#E77B68]/40 text-xs text-[#E77B68]">
          {error}
        </div>
      )}

      {data && (
        <div className="space-y-6">
          {/* 1. QR Sticker-Swap & Pixel Tamper ELA Heatmaps */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-code uppercase tracking-wider text-[#C9A96E]">
              <Flame className="w-4 h-4 text-[#E77B68]" />
              <span>1. QR Sticker-Swap &amp; Pixel Tamper Heatmap (Error Level Analysis)</span>
            </div>
            {data.tamper_analyses.length === 0 ? (
              <p className="text-xs text-[#A7AEA1] bg-[#0D1311] p-4 rounded-xl border border-[#C9A96E]/15">
                Upload a QR image or screenshot in 03. Vault to inspect pixel-level compression splice heatmaps.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.tamper_analyses.map((item) => (
                  <div
                    key={item.evidence_id}
                    className="rounded-xl bg-[#0D1311] border border-[#C9A96E]/25 p-4 flex flex-col sm:flex-row gap-4 items-center"
                  >
                    <img
                      src={item.heatmap_data_url}
                      alt={`ELA Heatmap for ${item.filename}`}
                      className="w-36 h-36 rounded-lg object-contain border border-[#9CC9B5]/35 bg-black shrink-0"
                    />
                    <div className="space-y-1.5 min-w-0">
                      <p className="text-xs font-mono-code text-[#F1E9D8] truncate">{item.filename}</p>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono-code font-semibold ${
                          item.tamper_score >= 60
                            ? 'bg-[#E77B68]/20 text-[#E77B68]'
                            : 'bg-[#9CC9B5]/20 text-[#9CC9B5]'
                        }`}
                      >
                        {item.verdict} ({item.tamper_score}/100)
                      </span>
                      <p className="text-[11px] text-[#A7AEA1] leading-relaxed">{item.explanation}</p>
                      <p className="text-[10px] font-mono-code text-[#C9A96E]">
                        Hotspot Pixels: {item.hotspot_percentage}% &bull; Mean Energy: {item.mean_error_energy}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. Live QR Redirect Chain De-Cloaker */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-code uppercase tracking-wider text-[#9CC9B5]">
              <GitBranch className="w-4 h-4 text-[#9CC9B5]" />
              <span>2. Live QR De-Cloaker &amp; Zero-Execution Redirect Sandbox</span>
            </div>
            {data.redirect_traces.length === 0 ? (
              <p className="text-xs text-[#A7AEA1] bg-[#0D1311] p-4 rounded-xl border border-[#9CC9B5]/15">
                No HTTP/HTTPS URIs extracted yet—seal a URL or run Analysis on a QR specimen to trace redirect hops.
              </p>
            ) : (
              <div className="space-y-3">
                {data.redirect_traces.map((trace, i) => (
                  <div key={i} className="rounded-xl bg-[#0D1311] border border-[#9CC9B5]/25 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono-code text-[#F1E9D8] break-all">
                        Seed URI: {trace.initial_url}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono-code ${
                          trace.domain_shifted
                            ? 'bg-[#E77B68]/20 text-[#E77B68]'
                            : 'bg-[#9CC9B5]/15 text-[#9CC9B5]'
                        }`}
                      >
                        {trace.domain_shifted ? 'CROSS-DOMAIN REDIRECT DETECTED' : `${trace.hop_count} HOP(S) TRACED`}
                      </span>
                    </div>
                    <div className="space-y-1.5 pl-3 border-l-2 border-[#9CC9B5]/35">
                      {trace.hops.map((h) => (
                        <div key={h.hop} className="text-[11px] font-mono-code flex flex-wrap items-center gap-2">
                          <span className="text-[#C9A96E]">[Hop {h.hop}]</span>
                          <span className="px-1.5 py-0.5 rounded bg-[#1A2420] text-[#9CC9B5]">{h.status}</span>
                          <span className="text-[#F1E9D8] break-all">{h.url}</span>
                          <span className="text-[#A7AEA1]">— {h.note}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Interactive MITRE ATT&CK Kill-Chain & Sigma / STIX 2.1 Generator */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono-code uppercase tracking-wider text-[#7475A6]">
              <Crosshair className="w-4 h-4 text-[#7475A6]" />
              <span>3. MITRE ATT&amp;CK Kill-Chain Simulator &amp; SOC Rule Export</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {data.mitre_intel.kill_chain.map((step, idx) => (
                <div key={step.technique_id} className="rounded-xl bg-[#0D1311] border border-[#7475A6]/30 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono-code">
                    <span className="text-[#C9A96E]">0{idx + 1}. {step.tactic}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#7475A6]/20 text-[#9CC9B5]">{step.technique_id}</span>
                  </div>
                  <p className="text-xs font-semibold text-[#F1E9D8]">{step.name}</p>
                  <p className="text-[11px] text-[#A7AEA1] leading-relaxed">{step.detail}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#0D1311] border border-[#7475A6]/30 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-[#9CC9B5]" />
                  <span className="text-xs font-mono-code text-[#F1E9D8]">Auto-Generated Defense Rule:</span>
                  <button
                    type="button"
                    onClick={() => setRuleFormat('sigma')}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-code cursor-pointer ${
                      ruleFormat === 'sigma' ? 'bg-[#9CC9B5] text-[#0D1311] font-bold' : 'bg-[#1A2420] text-[#A7AEA1]'
                    }`}
                  >
                    Sigma YAML
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuleFormat('stix')}
                    className={`px-2 py-0.5 rounded text-[11px] font-mono-code cursor-pointer ${
                      ruleFormat === 'stix' ? 'bg-[#9CC9B5] text-[#0D1311] font-bold' : 'bg-[#1A2420] text-[#A7AEA1]'
                    }`}
                  >
                    STIX 2.1 JSON
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRule}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#1A2420] border border-[#9CC9B5]/35 text-[11px] font-mono-code text-[#9CC9B5] cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Rule'}
                </button>
              </div>
              <pre className="text-[11px] font-mono-code text-[#C8D3CD] bg-[#080C0A] p-3 rounded-lg overflow-x-auto max-h-48">
                {ruleFormat === 'sigma' ? data.mitre_intel.sigma_rule : data.mitre_intel.stix_json}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};