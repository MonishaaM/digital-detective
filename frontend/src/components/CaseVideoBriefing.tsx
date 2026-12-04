import { CyberProgressVisualizer } from './holographic/CyberProgressVisualizer';
import React, { useEffect, useRef, useState } from 'react';
import { Film, Download, RefreshCw, Play, Sparkles, Box } from 'lucide-react';

interface TamperItem {
  filename: string;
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
}

interface Props {
  caseTitle: string;
  caseId: string;
  riskScore: number;
  riskLevel: string;
  tamperAnalyses: TamperItem[];
  redirectTraces: RedirectTrace[];
  killChain: MitreTechnique[];
}

// Helper: Draw a 3D Rotating Wireframe Cube + Radar Core on 2D Canvas
function draw3DHologramCube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angleX: number,
  angleY: number,
  accentColor: string
) {
  const vertices = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1],  [1, -1, 1],  [1, 1, 1],  [-1, 1, 1],
  ];
  const edges = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const projected = vertices.map(([vx, vy, vz]) => {
    // Rotate Y
    const x1 = vx * Math.cos(angleY) - vz * Math.sin(angleY);
    const z1 = vx * Math.sin(angleY) + vz * Math.cos(angleY);
    // Rotate X
    const y2 = vy * Math.cos(angleX) - z1 * Math.sin(angleX);
    const z2 = vy * Math.sin(angleX) + z1 * Math.cos(angleX);
    const fov = 3.2 / (3.2 + z2);
    return [cx + x1 * size * fov, cy + y2 * size * fov];
  });

  // Outer 3D Orbital Ring
  ctx.save();
  ctx.strokeStyle = 'rgba(156, 201, 181, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 1.65, size * 0.55, angleY * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  // Cube Edges
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  edges.forEach(([a, b]) => {
    ctx.beginPath();
    ctx.moveTo(projected[a][0], projected[a][1]);
    ctx.lineTo(projected[b][0], projected[b][1]);
    ctx.stroke();
  });

  // Glowing Vertex Nodes
  projected.forEach(([px, py]) => {
    ctx.fillStyle = '#F1E9D8';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.restore();
}

export const CaseVideoBriefing: React.FC<Props> = ({
  caseTitle,
  caseId,
  riskScore,
  riskLevel,
  tamperAnalyses,
  redirectTraces,
  killChain,
}) => {
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const urlRef = useRef<string | null>(null);

  const normalizedLevel = (riskLevel || 'MODERATE').toUpperCase();
  const accentColor =
    riskScore >= 70 || normalizedLevel === 'CRITICAL' || normalizedLevel === 'HIGH'
      ? '#E77B68'
      : riskScore >= 35 || normalizedLevel === 'MODERATE'
      ? '#E8A838'
      : '#9CC9B5';

  const synthesizeCaseVideo = async () => {
    if (rendering) return;
    setRendering(true);
    setProgress(0);

    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setRendering(false);
      return;
    }

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';

    const stream = canvas.captureStream(30);
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 });
    const chunks: BlobPart[] = [];

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    const donePromise = new Promise<string>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        resolve(URL.createObjectURL(blob));
      };
    });

    recorder.start();

    const totalFrames = 240; // 8 seconds @ 30fps (4 scenes x 2s each)
    const frameIntervalMs = 1000 / 30;

    for (let frame = 0; frame <= totalFrames; frame++) {
      const t = frame / totalFrames;
      const sceneFloat = t * 4;
      const sceneIdx = Math.min(3, Math.floor(sceneFloat));
      const sceneLocal = sceneFloat - sceneIdx;
      setProgress(Math.round(t * 100));

      const easeIn = Math.min(1, sceneLocal / 0.18);
      const easeOut = sceneLocal > 0.85 ? Math.max(0, (1 - sceneLocal) / 0.15) : 1;
      const sceneAlpha = Math.min(easeIn, easeOut);
      const slideOffset = (1 - easeIn) * 42;

      // Deep 3D Atmospheric Radial Backdrop
      const bgGrad = ctx.createRadialGradient(640, 360, 60, 640, 360, 780);
      bgGrad.addColorStop(0, '#12201B');
      bgGrad.addColorStop(1, '#050807');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1280, 720);

      // 3D Vanishing-Point Floor Grid
      ctx.strokeStyle = 'rgba(156, 201, 181, 0.11)';
      ctx.lineWidth = 1;
      const horizonY = 470;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(640 + i * 45, horizonY);
        ctx.lineTo(640 + i * 165, 720);
        ctx.stroke();
      }
      const gridShift = (frame * 3) % 36;
      for (let gy = horizonY; gy < 720; gy += 36) {
        const yLine = gy + gridShift;
        if (yLine < 720) {
          ctx.beginPath();
          ctx.moveTo(0, yLine);
          ctx.lineTo(1280, yLine);
          ctx.stroke();
        }
      }

      // Animated Cyber Particle Streams & Data Ribbons
      for (let p = 0; p < 28; p++) {
        const px = (p * 89 + frame * (2.2 + (p % 3) * 0.7)) % 1280;
        const py = (p * 53 + Math.sin(frame * 0.05 + p) * 34 + 720) % 720;
        ctx.fillStyle = p % 3 === 0 ? 'rgba(201, 169, 110, 0.38)' : 'rgba(156, 201, 181, 0.32)';
        ctx.beginPath();
        ctx.arc(px, py, (p % 2) + 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Persistent Top Case Telemetry Bar with 3D Extruded Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(50, 34, 1192, 74);
      ctx.fillStyle = 'rgba(15, 22, 19, 0.94)';
      ctx.fillRect(44, 28, 1192, 74);
      ctx.strokeStyle = 'rgba(201, 169, 110, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(44, 28, 1192, 74);

      ctx.fillStyle = '#9CC9B5';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`DIGITAL DETECTIVE // 3D CASE TELEMETRY CINEMA  •  DOSSIER`, 66, 54);

      ctx.fillStyle = '#F1E9D8';
      ctx.font = 'bold 24px Georgia, serif';
      ctx.fillText(caseTitle.slice(0, 50), 66, 84);

      const sceneLabels = ['01 3D RISK CORE', '02 ELA TAMPER', '03 REDIRECT TRACE', '04 MITRE 3D CHAIN'];
      sceneLabels.forEach((lbl, idx) => {
        const pillX = 676 + idx * 136;
        const active = idx === sceneIdx;
        ctx.fillStyle = active ? accentColor : 'rgba(26, 36, 32, 0.9)';
        ctx.fillRect(pillX, 46, 128, 36);
        ctx.fillStyle = active ? '#080C0A' : '#A7AEA1';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(lbl, pillX + 8, 68);
      });

      // Apply Scene 3D Slide & Alpha Transition
      ctx.save();
      ctx.globalAlpha = sceneAlpha;
      ctx.translate(slideOffset, 0);

      if (sceneIdx === 0) {
        // SCENE 1: 3D Rotating Hologram Threat Cube + Calibrated Risk Dial
        ctx.fillStyle = 'rgba(12, 19, 16, 0.9)';
        ctx.fillRect(44, 128, 1192, 536);
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(44, 128, 1192, 536);

        ctx.fillStyle = '#C9A96E';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('SCENE 01 // 3D THREAT CORE & DETERMINISTIC RISK CALIBRATION', 76, 168);

        // Animated 3D Rotating Wireframe Cube
        draw3DHologramCube(ctx, 270, 385, 76, frame * 0.035, frame * 0.048, accentColor);

        const animatedScore = Math.min(riskScore, Math.round(riskScore * Math.min(1, sceneLocal * 1.6)));
        ctx.fillStyle = '#F1E9D8';
        ctx.font = 'bold 54px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${animatedScore}/100`, 270, 540);
        ctx.fillStyle = accentColor;
        ctx.font = 'bold 15px monospace';
        ctx.fillText(`${normalizedLevel} THREAT VECTOR`, 270, 568);
        ctx.textAlign = 'left';

        ctx.fillStyle = '#F1E9D8';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText('3D Multi-Signal Case Summary', 510, 250);

        const summaryLines = [
          `• Assessed Posture: ${normalizedLevel} (${riskScore}/100 calibrated index)`,
          `• Visual Artifacts: ${tamperAnalyses.length} specimen(s) scanned for pixel tampering`,
          `• Redirect Sandbox: ${redirectTraces.length} extracted URI(s) traced safely`,
          `• Adversarial Stages: ${killChain.length} MITRE ATT&CK kill-chain steps mapped`,
        ];
        summaryLines.forEach((line, i) => {
          ctx.fillStyle = i === 0 ? accentColor : '#C8D3CD';
          ctx.font = '18px monospace';
          ctx.fillText(line, 510, 315 + i * 54);
        });
      } else if (sceneIdx === 1) {
        // SCENE 2: 3D Extruded ELA Pixel Tamper Cards
        ctx.fillStyle = 'rgba(12, 19, 16, 0.9)';
        ctx.fillRect(44, 128, 1192, 536);
        ctx.strokeStyle = 'rgba(201, 169, 110, 0.45)';
        ctx.strokeRect(44, 128, 1192, 536);

        ctx.fillStyle = '#C9A96E';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('SCENE 02 // 3D ERROR LEVEL ANALYSIS (ELA) PIXEL TAMPER SCAN', 76, 168);

        const specs = tamperAnalyses.slice(0, 3);
        if (specs.length === 0) {
          ctx.fillStyle = '#A7AEA1';
          ctx.font = '20px monospace';
          ctx.fillText('URL-only investigation — no visual QR specimens attached.', 76, 260);
        } else {
          specs.forEach((sp, idx) => {
            const floatY = Math.sin(frame * 0.08 + idx) * 6;
            const cardX = 76 + idx * 384;
            const cardY = 204 + floatY;

            // 3D Extruded Card Shadow
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(cardX + 10, cardY + 12, 356, 400);

            ctx.fillStyle = '#131D19';
            ctx.fillRect(cardX, cardY, 356, 400);
            ctx.strokeStyle = sp.tamper_score >= 60 ? '#E77B68' : '#9CC9B5';
            ctx.lineWidth = 1.6;
            ctx.strokeRect(cardX, cardY, 356, 400);

            ctx.fillStyle = '#F1E9D8';
            ctx.font = 'bold 16px monospace';
            ctx.fillText(sp.filename.slice(0, 26), cardX + 22, cardY + 42);

            ctx.fillStyle = sp.tamper_score >= 60 ? '#E77B68' : '#9CC9B5';
            ctx.font = 'bold 44px Georgia, serif';
            ctx.fillText(`${sp.tamper_score}/100`, cardX + 22, cardY + 115);

            ctx.font = 'bold 13px monospace';
            ctx.fillText(sp.verdict, cardX + 22, cardY + 154);

            const barW = Math.min(312, ((312 * sp.tamper_score) / 100) * Math.min(1, sceneLocal * 1.8));
            ctx.fillStyle = '#1E2B25';
            ctx.fillRect(cardX + 22, cardY + 184, 312, 14);
            ctx.fillStyle = sp.tamper_score >= 60 ? '#E77B68' : '#9CC9B5';
            ctx.fillRect(cardX + 22, cardY + 184, barW, 14);

            draw3DHologramCube(ctx, cardX + 178, cardY + 305, 34, frame * 0.04 + idx, frame * 0.05, sp.tamper_score >= 60 ? '#E77B68' : '#9CC9B5');
          });
        }
      } else if (sceneIdx === 2) {
        // SCENE 3: Zero-Execution Redirect De-Cloaker with Traveling Signal Pulses
        ctx.fillStyle = 'rgba(12, 19, 16, 0.9)';
        ctx.fillRect(44, 128, 1192, 536);
        ctx.strokeStyle = 'rgba(156, 201, 181, 0.45)';
        ctx.strokeRect(44, 128, 1192, 536);

        ctx.fillStyle = '#9CC9B5';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('SCENE 03 // ZERO-EXECUTION REDIRECT CHAIN DE-CLOAKER', 76, 168);

        const traces = redirectTraces.slice(0, 4);
        if (traces.length === 0) {
          ctx.fillStyle = '#A7AEA1';
          ctx.font = '20px monospace';
          ctx.fillText('No HTTP/HTTPS URIs extracted for redirect hop probing.', 76, 260);
        } else {
          traces.forEach((tr, idx) => {
            const rowY = 204 + idx * 108;
            const lastHop = tr.hops[tr.hops.length - 1];
            const isThreat =
              tr.domain_shifted ||
              Boolean(lastHop?.status.includes('NXDOMAIN')) ||
              tr.initial_url.includes('-50') ||
              tr.initial_url.includes('duckdns');

            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(82, rowY + 6, 1128, 88);
            ctx.fillStyle = '#131C18';
            ctx.fillRect(76, rowY, 1128, 88);
            ctx.strokeStyle = isThreat ? '#E77B68' : '#9CC9B5';
            ctx.strokeRect(76, rowY, 1128, 88);

            // Animated Signal Packet Pulse along row
            const pulseX = 76 + ((frame * 14 + idx * 190) % 1128);
            ctx.fillStyle = isThreat ? '#E77B68' : '#9CC9B5';
            ctx.beginPath();
            ctx.arc(pulseX, rowY, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = 'bold 14px monospace';
            ctx.fillText(`[${lastHop?.status || 'TRACED'}]  •  ${tr.hop_count} HOP(S)`, 98, rowY + 32);

            ctx.fillStyle = '#F1E9D8';
            ctx.font = '15px monospace';
            ctx.fillText(tr.initial_url.slice(0, 88), 98, rowY + 62);
          });
        }
      } else {
        // SCENE 4: 3D MITRE ATT&CK Kill-Chain Cascade
        ctx.fillStyle = 'rgba(12, 19, 16, 0.9)';
        ctx.fillRect(44, 128, 1192, 536);
        ctx.strokeStyle = 'rgba(116, 117, 166, 0.55)';
        ctx.strokeRect(44, 128, 1192, 536);

        ctx.fillStyle = '#7475A6';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('SCENE 04 // 3D MITRE ATT&CK ADVERSARIAL KILL-CHAIN', 76, 168);

        killChain.slice(0, 4).forEach((step, idx) => {
          const boxX = 76 + idx * 286;
          const highlighted = idx <= Math.floor(sceneLocal * 4);
          const liftY = highlighted ? -8 : 0;

          ctx.fillStyle = 'rgba(0,0,0,0.6)';
          ctx.fillRect(boxX + 8, 220 + liftY, 264, 385);
          ctx.fillStyle = highlighted ? '#182621' : '#111815';
          ctx.fillRect(boxX, 212 + liftY, 264, 385);
          ctx.strokeStyle = highlighted ? accentColor : 'rgba(116, 117, 166, 0.35)';
          ctx.lineWidth = highlighted ? 2.2 : 1;
          ctx.strokeRect(boxX, 212 + liftY, 264, 385);

          ctx.fillStyle = highlighted ? accentColor : '#C9A96E';
          ctx.font = 'bold 15px monospace';
          ctx.fillText(`STAGE 0${idx + 1} • ${step.technique_id}`, boxX + 20, 254 + liftY);

          ctx.fillStyle = '#F1E9D8';
          ctx.font = 'bold 20px Georgia, serif';
          ctx.fillText(step.tactic.slice(0, 20), boxX + 20, 296 + liftY);

          ctx.fillStyle = '#C8D3CD';
          ctx.font = '14px sans-serif';
          const words = step.name.split(' ');
          let line = '';
          let ly = 342 + liftY;
          words.forEach((w) => {
            if ((line + w).length > 26) {
              ctx.fillText(line.trim(), boxX + 20, ly);
              line = w + ' ';
              ly += 22;
            } else {
              line += w + ' ';
            }
          });
          if (line.trim()) ctx.fillText(line.trim(), boxX + 20, ly);
        });
      }

      ctx.restore();

      // Optical Laser Wipe Across Scene Transitions
      if (sceneLocal < 0.14) {
        const wipeProgress = 1 - sceneLocal / 0.14;
        ctx.fillStyle = accentColor;
        ctx.fillRect(1280 * (1 - wipeProgress), 128, 1280 * wipeProgress, 4);
      }

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(44, 686, 1192, 6);
      ctx.fillStyle = accentColor;
      ctx.fillRect(44, 686, 1192 * t, 6);

      await new Promise((r) => setTimeout(r, frameIntervalMs));
    }

    recorder.stop();
    const generatedUrl = await donePromise;
    urlRef.current = generatedUrl;
    setVideoUrl(generatedUrl);
    setRendering(false);
  };

  useEffect(() => {
    void synthesizeCaseVideo();
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, [caseId, riskScore, riskLevel]);

  return (
    <div className="rounded-2xl bg-[#0B100E] border border-[#C9A96E]/35 p-5 space-y-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#1A2420] border border-[#C9A96E]/40 flex items-center justify-center text-[#C9A96E]">
            <Box className="w-4 h-4 animate-spin" style={{ animationDuration: '9s' }} />
          </div>
          <div>
            <span className="text-[10px] font-mono-code uppercase tracking-widest text-[#C9A96E] flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" /> 3D CASE-ADAPTIVE CINEMA ENGINE // 4-SCENE HOLOGRAPHIC TRANSITIONS
            </span>
            <h4 className="font-editorial text-lg text-[#F1E9D8]">
              Automated 3D Telemetry Video — &ldquo;{caseTitle}&rdquo;
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void synthesizeCaseVideo()}
            disabled={rendering}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A2420] border border-[#9CC9B5]/40 text-xs font-mono-code text-[#9CC9B5] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${rendering ? 'animate-spin' : ''}`} />
            {rendering ? `Rendering 3D ${progress}%…` : 'Re-Render 3D Cinema'}
          </button>

          {videoUrl && (
            <a
              href={videoUrl}
              download={`DigitalDetective-${caseId.slice(0, 8)}-3DCinema.webm`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A96E] text-[#0D1311] font-mono-code font-semibold text-xs hover:brightness-110 transition"
            >
              <Download className="w-3.5 h-3.5" />
              Download .WEBM
            </a>
          )}
        </div>
      </div>

      {rendering && !videoUrl ? (
        <CyberProgressVisualizer title={`Synthesizing 3D Case Cinema — ${normalizedLevel}`} subtitle="Rendering 4-scene holographic telemetry frames and optical transitions" progress={progress} />
      ) : (
        videoUrl && (
          <video
            key={videoUrl}
            src={videoUrl}
            controls
            autoPlay
            loop
            muted
            playsInline
            className="w-full rounded-xl border border-[#9CC9B5]/35 bg-black shadow-2xl max-h-[460px]"
          />
        )
      )}
    </div>
  );
};