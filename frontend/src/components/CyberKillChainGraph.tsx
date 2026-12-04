import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  FastForward,
  Radio,
  Box,
  ZoomIn,
  ZoomOut,
  Move,
  Sparkles,
  Crosshair,
  ShieldAlert,
  Globe,
  QrCode,
  Cpu,
} from 'lucide-react';

interface TamperItem {
  evidence_id: string;
  filename: string;
  heatmap_data_url?: string;
  tamper_score: number;
  verdict: string;
}

interface RedirectTrace {
  initial_url: string;
  final_url: string;
  hop_count: number;
  domain_shifted: boolean;
  hops: { hop: number; url: string; status: string; host: string; note: string }[];
}

interface MitreTechnique {
  tactic: string;
  technique_id: string;
  name: string;
  confidence: string;
  detail: string;
}

interface EvidenceArtifact {
  id?: string;
  evidence_id?: string;
  filename?: string;
  original_filename?: string;
  evidence_type?: string;
  source_url?: string;
  risk_score?: number;
}

interface Props {
  tamperAnalyses: TamperItem[];
  evidenceItems?: EvidenceArtifact[];
  redirectTraces: RedirectTrace[];
  killChain: MitreTechnique[];
}

interface GraphNode {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  zDepth: number;
  type: 'specimen' | 'core' | 'domain' | 'mitre';
  risk: 'high' | 'medium' | 'safe';
  telemetry: string;
  imageUrl?: string;
}

export const CyberKillChainGraph: React.FC<Props> = ({
  tamperAnalyses,
  evidenceItems = [],
  redirectTraces,
  killChain,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('core-engine');
  const [activeStage, setActiveStage] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speedMs, setSpeedMs] = useState<number>(1700);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 16, ry: -7 });
  const [zoom, setZoom] = useState<number>(1.04);
  const [nodeOffsets, setNodeOffsets] = useState<Record<string, { dx: number; dy: number }>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; origDx: number; origDy: number }>({
    x: 0,
    y: 0,
    origDx: 0,
    origDy: 0,
  });

  useEffect(() => {
    if (!isPlaying || killChain.length === 0) return;
    const timer = window.setInterval(() => {
      setActiveStage((prev) => (prev + 1) % killChain.length);
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, killChain.length]);

  const { baseNodes, edges } = useMemo(() => {
    // Left Hemisphere: Vaulted Evidence Specimens (ELA Heatmaps + Uploaded Files/URLs)
    const nonImageSpecs: TamperItem[] = evidenceItems
      .filter((item) => {
        const name = item.filename || item.original_filename || item.source_url || '';
        return name && !tamperAnalyses.some((t) => t.filename === name);
      })
      .map((item, idx) => {
        const name =
          item.filename ||
          item.original_filename ||
          (item.source_url ? item.source_url.replace(/^https?:\/\//, '').slice(0, 22) : `artifact-${idx + 1}`);
        const score = typeof item.risk_score === 'number' ? Math.round(item.risk_score) : 45;
        return {
          evidence_id: String(item.evidence_id || item.id || `ev-${idx}`),
          filename: name,
          tamper_score: score,
          verdict: (item.evidence_type || 'ARTIFACT').toUpperCase(),
        };
      });

    const specs = [...tamperAnalyses, ...nonImageSpecs];

    const builtNodes: GraphNode[] = [
      {
        id: 'core-engine',
        label: 'ZERO-TRUST CORE',
        sublabel: '3D Signal Fusion Engine',
        x: 560,
        y: 310,
        zDepth: 48,
        type: 'core',
        risk: 'medium',
        telemetry: `Fusing ${specs.length} evidence artifact(s), ${redirectTraces.length} URI route(s), and ${killChain.length} MITRE stages.`,
      },
    ];

    const builtEdges: { from: string; to: string; danger: boolean; label: string }[] = [];

    specs.slice(0, 4).forEach((s, idx) => {
      const id = `spec-${s.evidence_id}`;
      const y = specs.length === 1 ? 310 : 120 + idx * (380 / Math.max(specs.length - 1, 1));
      const isHigh = s.tamper_score >= 60;
      builtNodes.push({
        id,
        label: s.filename.slice(0, 22),
        sublabel: `ELA ${s.tamper_score}/100`,
        x: 155,
        y,
        zDepth: 32,
        type: 'specimen',
        risk: isHigh ? 'high' : 'safe',
        telemetry: `Artifact "${s.filename}": ${s.verdict} (${s.tamper_score}/100 pixel variance).`,
        imageUrl: s.heatmap_data_url,
      });
      builtEdges.push({
        from: id,
        to: 'core-engine',
        danger: isHigh,
        label: `ELA ${s.tamper_score}%`,
      });
    });

    // Right Hemisphere: Extracted Domains & Redirect Targets
    const traces = redirectTraces.slice(0, 4);
    traces.forEach((t, idx) => {
      const id = `dom-${idx}`;
      const lastHop = t.hops[t.hops.length - 1];
      const host = lastHop?.host || t.initial_url.slice(0, 26);
      const isDanger =
        t.domain_shifted ||
        Boolean(lastHop?.status.includes('NXDOMAIN')) ||
        host.includes('-50') ||
        host.includes('duckdns');
      const y = traces.length === 1 ? 310 : 110 + idx * (400 / Math.max(traces.length - 1, 1));
      builtNodes.push({
        id,
        label: host.slice(0, 26),
        sublabel: lastHop?.status || `${t.hop_count} hop(s)`,
        x: 965,
        y,
        zDepth: 36,
        type: 'domain',
        risk: isDanger ? 'high' : 'safe',
        telemetry: `${t.initial_url} Ã¢â€ â€™ ${lastHop?.note || 'Traced safely'}`,
      });
      builtEdges.push({
        from: 'core-engine',
        to: id,
        danger: isDanger,
        label: `${t.hop_count} HOP`,
      });
    });

    // Bottom Orbit: MITRE ATT&CK Tactics linked to Core
    killChain.slice(0, 4).forEach((step, idx) => {
      const id = `mitre-${step.technique_id}`;
      const x = 275 + idx * 190;
      builtNodes.push({
        id,
        label: step.technique_id,
        sublabel: step.tactic.slice(0, 20),
        x,
        y: 555,
        zDepth: 24,
        type: 'mitre',
        risk: idx === activeStage ? 'high' : 'medium',
        telemetry: `${step.technique_id} (${step.tactic}): ${step.detail}`,
      });
      builtEdges.push({
        from: 'core-engine',
        to: id,
        danger: idx === activeStage,
        label: `STAGE 0${idx + 1}`,
      });
    });

    return { baseNodes: builtNodes, edges: builtEdges };
  }, [tamperAnalyses, redirectTraces, killChain, activeStage]);

  const nodes = useMemo(
    () =>
      baseNodes.map((n) => {
        const off = nodeOffsets[n.id] || { dx: 0, dy: 0 };
        return { ...n, x: n.x + off.dx, y: n.y + off.dy };
      }),
    [baseNodes, nodeOffsets]
  );

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || nodes[0];

  const handlePointerDown = (e: React.PointerEvent, nodeId: string) => {
    e.stopPropagation();
    setSelectedNodeId(nodeId);
    setDraggingId(nodeId);
    const currentOff = nodeOffsets[nodeId] || { dx: 0, dy: 0 };
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origDx: currentOff.dx,
      origDy: currentOff.dy,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId) return;
    const dx = dragStartRef.current.origDx + (e.clientX - dragStartRef.current.x) / zoom;
    const dy = dragStartRef.current.origDy + (e.clientY - dragStartRef.current.y) / zoom;
    setNodeOffsets((prev) => ({ ...prev, [draggingId]: { dx, dy } }));
  };

  return (
    <div className="space-y-6">
      {/* FULL-SIZE 3D INTERACTIVE SIGNAL & ATTACK TOPOLOGY STAGE */}
      <div className="rounded-2xl bg-[#080D0B] border border-[#9CC9B5]/40 p-6 space-y-4 shadow-[0_28px_70px_rgba(0,0,0,0.75)] relative overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#9CC9B5]/15 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#14201B] border border-[#9CC9B5]/50 flex items-center justify-center text-[#9CC9B5] shadow-[0_0_20px_rgba(156,201,181,0.25)]">
              <Box className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#9CC9B5] flex items-center gap-1.5">
                <Radio className="w-3 h-3" /> 3D SPATIAL THREAT CONSTELLATION // DRAG NODES, TILT CAMERA &amp; INSPECT SPECIMENS
              </span>
              <h3 className="font-editorial text-2xl text-[#F1E9D8]">
                Full-Scale 3D Attack Topology &amp; Visual Evidence Matrix
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setTilt({ rx: 18, ry: -8 })}
              className="px-3 py-1.5 rounded-lg bg-[#141D1A] border border-[#C9A96E]/40 text-xs font-mono-code text-[#C9A96E] hover:border-[#C9A96E] cursor-pointer"
            >
              3D Isometric
            </button>
            <button
              type="button"
              onClick={() => setTilt({ rx: 0, ry: 0 })}
              className="px-3 py-1.5 rounded-lg bg-[#141D1A] border border-[#9CC9B5]/40 text-xs font-mono-code text-[#9CC9B5] hover:border-[#9CC9B5] cursor-pointer"
            >
              Flat Tactical
            </button>
            <button
              type="button"
              onClick={() => setTilt({ rx: 24, ry: 10 })}
              className="px-3 py-1.5 rounded-lg bg-[#141D1A] border border-[#7475A6]/50 text-xs font-mono-code text-[#F1E9D8] hover:border-[#7475A6] cursor-pointer"
            >
              Deep Orbit
            </button>

            <div className="h-5 w-px bg-[#9CC9B5]/20 mx-1" />

            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg bg-[#141D1A] border border-[#9CC9B5]/35 text-[#9CC9B5] cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono-code text-[#C8D3CD] w-11 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded-lg bg-[#141D1A] border border-[#9CC9B5]/35 text-[#9CC9B5] cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setNodeOffsets({});
                setZoom(1.04);
                setTilt({ rx: 16, ry: -7 });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#141D1A] border border-[#E77B68]/40 text-xs font-mono-code text-[#E77B68] cursor-pointer"
            >
              Reset 3D View
            </button>
          </div>
        </div>

        {/* Oversized 660px 3D Interactive Canvas */}
        <div
          style={{ perspective: '1600px' }}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
          className="rounded-2xl bg-[radial-gradient(circle_at_center,#13221C_0%,#050807_100%)] border border-[#C9A96E]/30 p-4 overflow-hidden relative"
        >
          <div className="absolute top-4 left-4 z-10 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B100E]/90 border border-[#9CC9B5]/35 text-[11px] font-mono-code text-[#9CC9B5]">
            <Move className="w-3.5 h-3.5" /> Drag any 3D node to rearrange attack topology
          </div>
          <div className="absolute top-4 right-4 z-10 flex items-center gap-4 px-3 py-1.5 rounded-lg bg-[#0B100E]/90 border border-[#C9A96E]/35 text-[11px] font-mono-code">
            <span className="inline-flex items-center gap-1.5 text-[#E77B68]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E77B68] animate-ping" /> Hostile IOC
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#9CC9B5]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#9CC9B5]" /> Verified Specimen
            </span>
          </div>

          <div
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${zoom})`,
              transformStyle: 'preserve-3d',
              transition: draggingId ? 'none' : 'transform 0.5s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <svg viewBox="0 0 1120 640" className="w-full h-[640px] select-none">
              <defs>
                <pattern id="cyber3dGridBig" width="36" height="36" patternUnits="userSpaceOnUse">
                  <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#1A2E25" strokeWidth="1" />
                </pattern>
                <radialGradient id="coreHaloBig" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#C9A96E" stopOpacity="0.48" />
                  <stop offset="55%" stopColor="#9CC9B5" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#050807" stopOpacity="0" />
                </radialGradient>
                <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <clipPath id="specimenClipBig">
                  <rect x="-34" y="-34" width="68" height="68" rx="12" />
                </clipPath>
              </defs>

              <rect width="1120" height="640" fill="url(#cyber3dGridBig)" />

              {/* 3D Concentric Holographic Radar Rings */}
              {(() => {
                const core = nodes.find((n) => n.id === 'core-engine') || { x: 560, y: 310 };
                return (
                  <g>
                    <circle cx={core.x} cy={core.y} r="185" fill="url(#coreHaloBig)" />
                    <ellipse
                      cx={core.x}
                      cy={core.y}
                      rx="260"
                      ry="120"
                      fill="none"
                      stroke="#9CC9B5"
                      strokeOpacity="0.22"
                      strokeWidth="1.2"
                      strokeDasharray="8 6"
                    />
                    <ellipse
                      cx={core.x}
                      cy={core.y}
                      rx="410"
                      ry="195"
                      fill="none"
                      stroke="#C9A96E"
                      strokeOpacity="0.18"
                      strokeWidth="1.2"
                      strokeDasharray="4 10"
                    />
                  </g>
                );
              })()}

              {/* 3D Curved Attack Vectors & Dual Data Packets */}
              {edges.map((edge, i) => {
                const src = nodes.find((n) => n.id === edge.from);
                const dst = nodes.find((n) => n.id === edge.to);
                if (!src || !dst) return null;
                const midX = (src.x + dst.x) / 2;
                const midY = (src.y + dst.y) / 2 + (i % 2 === 0 ? -34 : 34);
                const pathD = `M ${src.x} ${src.y} Q ${midX} ${midY} ${dst.x} ${dst.y}`;
                const strokeColor = edge.danger ? '#E77B68' : '#9CC9B5';
                const isConnected = edge.from === selectedNode.id || edge.to === selectedNode.id;

                return (
                  <g key={`${edge.from}-${edge.to}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke={strokeColor}
                      strokeOpacity={isConnected ? 0.9 : 0.4}
                      strokeWidth={isConnected ? 3 : 1.8}
                      strokeDasharray={edge.danger ? '7 4' : 'none'}
                      filter={isConnected ? 'url(#neonGlow)' : undefined}
                    />
                    <circle r={isConnected ? 5 : 3.6} fill={strokeColor} filter="url(#neonGlow)">
                      <animateMotion
                        dur={`${1.8 + (i % 3) * 0.4}s`}
                        repeatCount="indefinite"
                        path={pathD}
                      />
                    </circle>
                    <rect
                      x={midX - 28}
                      y={midY - 18}
                      width="56"
                      height="16"
                      rx="4"
                      fill="#0B100E"
                      stroke={strokeColor}
                      strokeOpacity="0.45"
                    />
                    <text
                      x={midX}
                      y={midY - 7}
                      textAnchor="middle"
                      fill={strokeColor}
                      fontSize="9.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {edge.label}
                    </text>
                  </g>
                );
              })}

              {/* 3D Extruded Nodes with Embedded Specimen Images & Cyber Icons */}
              {nodes.map((node) => {
                const isSelected = node.id === selectedNode.id;
                const ringColor =
                  node.type === 'core'
                    ? '#C9A96E'
                    : node.risk === 'high'
                    ? '#E77B68'
                    : node.type === 'mitre'
                    ? '#7475A6'
                    : '#9CC9B5';

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onPointerDown={(e) => handlePointerDown(e, node.id)}
                    className="cursor-grab active:cursor-grabbing"
                  >
                    {/* 3D Ground Shadow */}
                    <ellipse
                      cx="0"
                      cy={node.type === 'specimen' ? 46 : 38}
                      rx={node.type === 'core' ? 38 : 30}
                      ry="9"
                      fill="rgba(0,0,0,0.75)"
                    />

                    {/* 3D Extruded Base Pedestal */}
                    <circle
                      cx="0"
                      cy="6"
                      r={node.type === 'core' ? 40 : 30}
                      fill="#070B09"
                      stroke={ringColor}
                      strokeOpacity="0.4"
                      strokeWidth="1.5"
                    />

                    {/* Rotating Selection Reticle */}
                    {isSelected && (
                      <circle
                        cx="0"
                        cy="0"
                        r={node.type === 'core' ? 54 : 44}
                        fill="none"
                        stroke={ringColor}
                        strokeWidth="2"
                        strokeDasharray="8 5"
                        filter="url(#neonGlow)"
                      >
                        <animateTransform
                          attributeName="transform"
                          type="rotate"
                          from="0 0 0"
                          to="360 0 0"
                          dur="8s"
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Specimen Nodes Display Real QR / ELA Heatmap Images */}
                    {node.type === 'specimen' && node.imageUrl ? (
                      <g>
                        <rect
                          x="-36"
                          y="-36"
                          width="72"
                          height="72"
                          rx="14"
                          fill="#111815"
                          stroke={ringColor}
                          strokeWidth={isSelected ? 3 : 2}
                        />
                        <image
                          href={node.imageUrl}
                          x="-34"
                          y="-34"
                          width="68"
                          height="68"
                          preserveAspectRatio="xMidYMid slice"
                          clipPath="url(#specimenClipBig)"
                        />
                      </g>
                    ) : (
                      <g>
                        <circle
                          cx="0"
                          cy="0"
                          r={node.type === 'core' ? 40 : 30}
                          fill="#101915"
                          stroke={ringColor}
                          strokeWidth={isSelected ? 3.2 : 2}
                          filter={isSelected ? 'url(#neonGlow)' : undefined}
                        />
                        <text
                          x="0"
                          y="4"
                          textAnchor="middle"
                          fill="#F1E9D8"
                          fontSize={node.type === 'core' ? '11.5' : '10'}
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {node.type === 'core'
                            ? 'FUSION'
                            : node.type === 'specimen'
                            ? 'QR IMG'
                            : node.type === 'mitre'
                            ? 'MITRE'
                            : 'HOST'}
                        </text>
                      </g>
                    )}

                    {/* 3D Floating Label Plate */}
                    <rect
                      x="-76"
                      y={node.type === 'specimen' ? 44 : 38}
                      width="152"
                      height="34"
                      rx="8"
                      fill="rgba(10, 15, 13, 0.94)"
                      stroke={ringColor}
                      strokeOpacity="0.55"
                    />
                    <text
                      x="0"
                      y={node.type === 'specimen' ? 58 : 52}
                      textAnchor="middle"
                      fill="#F1E9D8"
                      fontSize="10.5"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {node.label}
                    </text>
                    <text
                      x="0"
                      y={node.type === 'specimen' ? 71 : 65}
                      textAnchor="middle"
                      fill={ringColor}
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      {node.sublabel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected 3D Node Telemetry Inspector with Specimen Preview */}
        {selectedNode && (
          <div className="p-4 rounded-xl bg-[#111815] border border-[#C9A96E]/40 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {selectedNode.imageUrl ? (
                <img
                  src={selectedNode.imageUrl}
                  alt={selectedNode.label}
                  className="w-14 h-14 rounded-xl object-cover border-2 border-[#9CC9B5]/50 shadow-lg"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-[#1A2420] border border-[#C9A96E]/45 flex items-center justify-center text-[#C9A96E]">
                  {selectedNode.type === 'core' ? (
                    <Cpu className="w-6 h-6" />
                  ) : selectedNode.type === 'domain' ? (
                    <Globe className="w-6 h-6" />
                  ) : selectedNode.type === 'specimen' ? (
                    <QrCode className="w-6 h-6" />
                  ) : (
                    <Crosshair className="w-6 h-6" />
                  )}
                </div>
              )}
              <div>
                <span className="text-[10px] font-mono-code uppercase tracking-wider text-[#C9A96E] block">
                  3D NODE INSPECTOR // {selectedNode.label}
                </span>
                <p className="text-xs font-mono-code text-[#F1E9D8] mt-1">{selectedNode.telemetry}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/35 text-[11px] font-mono-code text-[#9CC9B5]">
                Z-Elevation: +{selectedNode.zDepth}px
              </span>
            </div>
          </div>
        )}
      </div>

      {/* PLAYABLE MITRE ATT&CK KILL-CHAIN TIMELINE BAR */}
      <div className="rounded-2xl bg-[#0B100E] border border-[#7475A6]/40 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#7475A6]" />
            <span className="text-xs font-mono-code uppercase tracking-wider text-[#7475A6]">
              Interactive MITRE ATT&amp;CK Kill-Chain Timeline Player
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/40 text-xs font-mono-code text-[#9CC9B5] cursor-pointer"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => setActiveStage(0)}
              className="p-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/30 text-[#C9A96E] cursor-pointer"
              title="Restart"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSpeedMs((s) => (s === 1700 ? 850 : 1700))}
              className="px-2.5 py-1.5 rounded-lg bg-[#1A2420] border border-[#7475A6]/40 text-xs font-mono-code text-[#F1E9D8] inline-flex items-center gap-1 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#9CC9B5]" />
              {speedMs === 850 ? '2x Speed' : '1x Speed'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5">
          {killChain.map((step, idx) => {
            const isCurrent = idx === activeStage;
            return (
              <div
                key={step.technique_id}
                onClick={() => {
                  setActiveStage(idx);
                  setIsPlaying(false);
                }}
                className={`p-4 rounded-xl border transition-all cursor-pointer ${
                  isCurrent
                    ? 'bg-[#16221D] border-[#9CC9B5] shadow-[0_0_24px_rgba(156,201,181,0.2)] -translate-y-1'
                    : 'bg-[#0E1412] border-[#7475A6]/25 opacity-75 hover:opacity-100'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-mono-code">
                  <span className={isCurrent ? 'text-[#9CC9B5] font-bold' : 'text-[#C9A96E]'}>
                    0{idx + 1}. {step.tactic}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#1A2420] text-[#F1E9D8]">
                    {step.technique_id}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#F1E9D8] mt-1.5">{step.name}</p>
                <p className="text-[11px] text-[#A7AEA1] mt-1 leading-relaxed">{step.detail}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};