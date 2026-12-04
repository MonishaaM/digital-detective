import React, { useEffect, useState } from 'react';
import { RefreshCw, Film } from 'lucide-react';
import { http } from '../services/apiClient';
import { CaseVideoBriefing } from './CaseVideoBriefing';

interface Props {
  investigationId: string;
  caseTitle: string;
  riskScore: number;
  riskLevel: string;
}

export const CyberCinemaFrame: React.FC<Props> = ({
  investigationId,
  caseTitle,
  riskScore,
  riskLevel,
}) => {
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  const loadTelemetry = async () => {
    setLoading(true);
    try {
      const { data: json } = await http.post(`/investigations/${investigationId}/threat-lab`);
      setData(json);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (investigationId) void loadTelemetry();
  }, [investigationId]);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-[#C9A96E]/30 bg-[#111815]/95 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1A2420] border border-[#C9A96E]/45 flex items-center justify-center text-[#C9A96E]">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E]">
              MOTION INTELLIGENCE // AUTOMATED CASE VIDEO SYNTHESIS
            </span>
            <h2 className="font-editorial text-2xl text-[#F1E9D8]">
              Case-Adaptive HD Telemetry Video Briefing
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadTelemetry()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/40 text-xs font-mono-code text-[#9CC9B5] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Syncing Telemetry…' : 'Sync Live Case Data'}
        </button>
      </div>

      {data && (
        <CaseVideoBriefing
          caseTitle={caseTitle}
          caseId={investigationId}
          riskScore={riskScore}
          riskLevel={riskLevel}
          tamperAnalyses={data.tamper_analyses || []}
          redirectTraces={data.redirect_traces || []}
          killChain={data.mitre_intel?.kill_chain || []}
        />
      )}
    </section>
  );
};