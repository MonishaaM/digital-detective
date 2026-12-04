import React, { useEffect, useState } from 'react';
import { Layers, Zap, Download, AlertTriangle, RefreshCw, ArrowUpRight } from 'lucide-react';
import { http } from '../services/apiClient';

interface Props {
  onSelectCase: (caseId: string) => void;
  onBatchTriageComplete: (newCaseId: string) => Promise<void>;
}

export const MultiCaseCampaignPanel: React.FC<Props> = ({
  onSelectCase,
  onBatchTriageComplete,
}) => {
  const [radar, setRadar] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [batchUrls, setBatchUrls] = useState('');
  const [batchTitle, setBatchTitle] = useState('');
  const [triaging, setTriaging] = useState(false);

  const fetchRadar = async () => {
    setLoading(true);
    try {
      const { data } = await http.get('/campaign-radar');
      setRadar(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchRadar();
  }, []);

  const handleRunAutopilotTriage = async (e: React.FormEvent) => {
    e.preventDefault();
    const urls = batchUrls
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('http://') || u.startsWith('https://') || u.startsWith('upi://'));
    if (urls.length === 0) return;

    setTriaging(true);
    try {
      const title = batchTitle.trim() || `Autopilot Triage (${urls.length} IOCs)`;
      const { data: created } = await http.post('/investigations', {
        title,
        case_type: 'phishing_campaign',
        summary: `Automated multi-IOC triage of ${urls.length} extracted URI(s).`,
      });
      for (const url of urls) {
        await http.post(`/investigations/${created.id}/evidence/url`, { url });
      }
      await http.post(`/investigations/${created.id}/analyze`, { live_dns: true });
      setBatchUrls('');
      setBatchTitle('');
      await fetchRadar();
      await onBatchTriageComplete(created.id);
    } finally {
      setTriaging(false);
    }
  };

  const exportGlobalIocCsv = () => {
    if (!radar?.global_iocs?.length) return;
    const csv = ['indicator,source_engine,status', ...radar.global_iocs.map((d: string) => `${d},DigitalDetective,ACTIVE_BLOCK`)].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'DigitalDetective-Global-IOC-Blocklist.csv';
    link.click();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* LEFT: One-Click Multi-URL Autopilot Triage */}
      <form
        onSubmit={(e) => void handleRunAutopilotTriage(e)}
        className="lg:col-span-6 rounded-2xl bg-[#111815]/95 border border-[#9CC9B5]/35 p-5 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-[#9CC9B5]" />
            <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#9CC9B5]">
              One-Click Autopilot Multi-IOC Triage
            </span>
          </div>
          <span className="text-[10px] font-mono-code text-[#A7AEA1]">CTRL+K for Quick Jump</span>
        </div>
        <p className="text-xs text-[#A7AEA1]">
          Paste one or multiple suspicious URLs (one per line) to automatically open a case, seal SHA-256 evidence, and run full deterministic analysis in one sweep.
        </p>
        <input
          type="text"
          value={batchTitle}
          onChange={(e) => setBatchTitle(e.target.value)}
          placeholder="Optional Campaign Title (e.g., UPI QR Phishing Wave #4)"
          className="w-full px-3 py-2 rounded-xl bg-[#0B100E] border border-[#C9A96E]/25 text-xs text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
        />
        <textarea
          rows={3}
          value={batchUrls}
          onChange={(e) => setBatchUrls(e.target.value)}
          placeholder={"https://steamcommunity-50.com/gift-card/43737189586162\nhttp://mobildeniz2025firsatlari.duckdns.org/"}
          className="w-full px-3 py-2 rounded-xl bg-[#0B100E] border border-[#C9A96E]/25 text-xs font-mono-code text-[#F1E9D8] focus:border-[#9CC9B5] focus:outline-none"
        />
        <button
          type="submit"
          disabled={triaging || !batchUrls.trim()}
          className="w-full py-2.5 rounded-xl bg-[#9CC9B5] text-[#0D1311] font-mono-code font-semibold text-xs hover:brightness-110 transition cursor-pointer disabled:opacity-45"
        >
          {triaging ? 'Executing Autopilot Seal & Analysis…' : '⚡ Run Autopilot Triage & Open Findings'}
        </button>
      </form>

      {/* RIGHT: Cross-Case Campaign Correlation Radar */}
      <div className="lg:col-span-6 rounded-2xl bg-[#111815]/95 border border-[#C9A96E]/35 p-5 flex flex-col justify-between space-y-3.5">
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#C9A96E]" />
              <span className="text-[11px] font-mono-code uppercase tracking-wider text-[#C9A96E]">
                Cross-Case IOC Campaign Radar ({radar?.total_cases ?? 0} Cases)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void fetchRadar()}
                className="p-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/30 text-[#C9A96E] cursor-pointer"
                title="Refresh Cross-Case Radar"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={exportGlobalIocCsv}
                disabled={!radar?.global_iocs?.length}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/40 text-[11px] font-mono-code text-[#9CC9B5] cursor-pointer disabled:opacity-40"
              >
                <Download className="w-3 h-3" /> Global IOC CSV ({radar?.global_iocs?.length ?? 0})
              </button>
            </div>
          </div>

          {radar?.campaigns?.length > 0 ? (
            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {radar.campaigns.map((camp: any) => (
                <div
                  key={camp.indicator}
                  className="p-3 rounded-xl bg-[#0B100E] border border-[#E77B68]/40 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono-code">
                    <span className="text-[#E77B68] font-bold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" /> {camp.indicator}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#E77B68]/15 text-[#E77B68] text-[10px]">
                      Linked in {camp.case_count} Cases
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {camp.linked_cases.map((lc: any) => (
                      <button
                        key={lc.id}
                        type="button"
                        onClick={() => onSelectCase(lc.id)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#182420] text-[11px] text-[#F1E9D8] hover:border-[#9CC9B5] border border-transparent cursor-pointer"
                      >
                        {lc.title} <ArrowUpRight className="w-3 h-3 text-[#9CC9B5]" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#0B100E] border border-[#C9A96E]/20 text-xs text-[#A7AEA1] space-y-1">
              <p className="text-[#F1E9D8] font-medium">No overlapping infrastructure detected yet.</p>
              <p>
                Whenever two or more dossiers share a domain, redirect host, or dynamic DNS infrastructure, DigitalDetective links them here as a coordinated campaign.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};