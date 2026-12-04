import React, { useEffect, useState } from 'react';
import { RefreshCw, Network } from 'lucide-react';
import { http } from '../services/apiClient';
import { CyberKillChainGraph } from './CyberKillChainGraph';

interface Props {
  investigationId: string;
}

export const ThreatGraphFrame: React.FC<Props> = ({ investigationId }) => {
  const [data, setData] = useState<any | null>(null);
  const [evidenceItems, setEvidenceItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadGraphData = async () => {
    setLoading(true);
    try {
      const [labRes, invRes] = await Promise.all([
        http.post(`/investigations/${investigationId}/threat-lab`),
        http.get(`/investigations/${investigationId}`).catch(() => ({ data: null })),
      ]);
      setData(labRes.data);
      const items =
        invRes.data?.evidence_items ||
        invRes.data?.evidence ||
        invRes.data?.artifacts ||
        [];
      setEvidenceItems(Array.isArray(items) ? items : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (investigationId) void loadGraphData();
  }, [investigationId]);

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-[#9CC9B5]/30 bg-[#111815]/95 p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1A2420] border border-[#9CC9B5]/45 flex items-center justify-center text-[#9CC9B5]">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#9CC9B5]">
              3D SPATIAL TOPOLOGY // INTERACTIVE NODE CONSTELLATION
            </span>
            <h2 className="font-editorial text-2xl text-[#F1E9D8]">
              3D Force-Directed Attack Graph &amp; Kill-Chain Simulator
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadGraphData()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1A2420] border border-[#C9A96E]/40 text-xs font-mono-code text-[#C9A96E] cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {loading ? 'Refreshing Graph...' : 'Refresh 3D Topology'}
        </button>
      </div>

      {data && (
        <CyberKillChainGraph
          tamperAnalyses={data.tamper_analyses || []}
          evidenceItems={evidenceItems}
          redirectTraces={data.redirect_traces || []}
          killChain={data.mitre_intel?.kill_chain || []}
        />
      )}
    </section>
  );
};