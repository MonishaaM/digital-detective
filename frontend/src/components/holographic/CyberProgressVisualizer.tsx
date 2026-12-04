import React from 'react';
import { Shield, Cpu, Radar, CheckCircle2 } from 'lucide-react';

interface Props {
  title?: string;
  subtitle?: string;
  progress?: number; // 0..100 optional
  stages?: string[];
}

export const CyberProgressVisualizer: React.FC<Props> = ({
  title = 'Synthesizing Forensic Telemetry',
  subtitle = 'Zero-trust optical buffer & cryptographic verification active',
  progress,
  stages = ['01. Specimen Matrix', '02. 3D Hologram Mesh', '03. Redirect Telemetry', '04. Stream Seal'],
}) => {
  const pct = typeof progress === 'number' ? Math.min(100, Math.max(5, progress)) : 68;
  const activeStageIdx = Math.min(stages.length - 1, Math.floor((pct / 100) * stages.length));

  return (
    <div className="rounded-2xl bg-[radial-gradient(circle_at_center,#13211B_0%,#080C0A_100%)] border border-[#9CC9B5]/35 p-6 space-y-5 shadow-inner relative overflow-hidden">
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Animated Concentric Radar Ring */}
        <div className="relative w-20 h-20 flex items-center justify-center shrink-0">
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#9CC9B5]/45 animate-spin" style={{ animationDuration: '6s' }} />
          <div className="absolute inset-2 rounded-full border border-[#C9A96E]/55 animate-ping" style={{ animationDuration: '2.4s' }} />
          <div className="w-11 h-11 rounded-full bg-[#14201B] border border-[#9CC9B5] flex items-center justify-center text-[#9CC9B5] shadow-[0_0_20px_rgba(156,201,181,0.35)]">
            <Radar className="w-5 h-5 animate-pulse" />
          </div>
        </div>

        <div className="flex-1 space-y-2 text-center sm:text-left w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E] inline-flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> LIVE TELEMETRY PIPELINE
            </span>
            <span className="text-xs font-mono-code font-bold text-[#9CC9B5]">
              {typeof progress === 'number' ? `${pct}% COMPLETE` : 'PROCESSING STREAM'}
            </span>
          </div>
          <h4 className="font-editorial text-lg text-[#F1E9D8]">{title}</h4>
          <p className="text-xs text-[#A7AEA1]">{subtitle}</p>

          {/* Segmented Cyber Telemetry Bar */}
          <div className="grid grid-cols-12 gap-1 pt-1">
            {Array.from({ length: 12 }).map((_, idx) => {
              const filled = ((idx + 1) / 12) * 100 <= pct;
              return (
                <div
                  key={idx}
                  className={`h-2 rounded-sm transition-all duration-300 ${
                    filled
                      ? 'bg-gradient-to-r from-[#9CC9B5] to-[#C9A96E] shadow-[0_0_8px_rgba(156,201,181,0.45)]'
                      : 'bg-[#182420]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Stage Stepper Pills */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[#9CC9B5]/15">
        {stages.map((st, idx) => {
          const done = idx < activeStageIdx;
          const current = idx === activeStageIdx;
          return (
            <div
              key={st}
              className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-mono-code flex items-center gap-1.5 ${
                current
                  ? 'bg-[#172620] border-[#9CC9B5] text-[#9CC9B5]'
                  : done
                  ? 'bg-[#111815] border-[#C9A96E]/35 text-[#C9A96E]'
                  : 'bg-[#0B100E] border-[#7475A6]/20 text-[#A7AEA1]'
              }`}
            >
              {done ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Shield className="w-3 h-3 shrink-0" />}
              <span className="truncate">{st}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};