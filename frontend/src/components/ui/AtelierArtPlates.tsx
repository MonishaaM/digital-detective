interface PlateProps {
  className?: string;
  activeStep?: number;
}

/**
 * Custom Macro Evidence Lens & Archival Fingerprint Specimen Plate
 * Matches #111815 moss-ink background with #C9A96E brass aperture,
 * translucent amber filter, mint reflection, and folded specimen tag.
 */
export function MacroEvidenceLensPlate({ className = '', activeStep = 0 }: PlateProps) {
  return (
    <svg
      viewBox="0 0 560 440"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-auto select-none ${className}`}
      role="img"
      aria-label="Macro optical evidence lens inspecting digital artifact ridges and archival specimen tag"
    >
      <defs>
        <radialGradient id="atelierVignette" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#1E2C26" />
          <stop offset="68%" stopColor="#141D19" />
          <stop offset="100%" stopColor="#111815" />
        </radialGradient>
        <radialGradient id="amberOpticalFilter" cx="38%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#9CC9B5" stopOpacity="0.22" />
          <stop offset="52%" stopColor="#C9A96E" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#111815" stopOpacity="0.88" />
        </radialGradient>
        <linearGradient id="brassRim" x1="120" y1="70" x2="420" y2="370" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6CFA0" />
          <stop offset="50%" stopColor="#C9A96E" />
          <stop offset="100%" stopColor="#7C6338" />
        </linearGradient>
      </defs>

      {/* Deep Moss Tabletop Base */}
      <rect width="560" height="440" rx="24" fill="url(#atelierVignette)" />

      {/* Subtle Drafting Grid Rules */}
      <g stroke="#F1E9D8" strokeOpacity="0.05" strokeWidth="1">
        <line x1="40" y1="80" x2="520" y2="80" />
        <line x1="40" y1="220" x2="520" y2="220" />
        <line x1="40" y1="360" x2="520" y2="360" />
        <line x1="140" y1="30" x2="140" y2="410" />
        <line x1="270" y1="30" x2="270" y2="410" />
        <line x1="400" y1="30" x2="400" y2="410" />
      </g>

      {/* Folded Archival Evidence Tag (Bottom Right) */}
      <g transform="translate(365, 290) rotate(-6)">
        <path
          d="M0 16 L18 0 L138 0 L138 78 L0 78 Z"
          fill="#1D2823"
          stroke="#C9A96E"
          strokeOpacity="0.55"
          strokeWidth="1.2"
        />
        <circle cx="18" cy="18" r="4.5" fill="#111815" stroke="#C9A96E" strokeWidth="1.5" />
        <line x1="34" y1="16" x2="118" y2="16" stroke="#F1E9D8" strokeOpacity="0.5" strokeWidth="1.5" />
        <line x1="16" y1="36" x2="122" y2="36" stroke="#A7AEA1" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="16" y1="50" x2="96" y2="50" stroke="#9CC9B5" strokeOpacity="0.55" strokeWidth="1.2" />
        <text x="16" y="67" fill="#C9A96E" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
          SHA-256 // SEALED
        </text>
      </g>

      {/* Outer Orbital Traces */}
      <ellipse
        cx="270"
        cy="220"
        rx="196"
        ry="142"
        transform="rotate(-14 270 220)"
        stroke="#C9A96E"
        strokeOpacity="0.24"
        strokeDasharray="4 6"
      />
      <ellipse
        cx="270"
        cy="220"
        rx="172"
        ry="168"
        stroke="#9CC9B5"
        strokeOpacity="0.18"
      />

      {/* Macro Glass Evidence Aperture */}
      <circle cx="270" cy="220" r="134" fill="url(#amberOpticalFilter)" stroke="url(#brassRim)" strokeWidth="2.5" />
      <circle cx="270" cy="220" r="122" stroke="#F1E9D8" strokeOpacity="0.16" strokeWidth="1" />
      <circle cx="270" cy="220" r="96" stroke="#C9A96E" strokeOpacity="0.32" strokeDasharray="2 5" />

      {/* Precision Calibration Ticks around Aperture */}
      {Array.from({ length: 24 }).map((_, i) => {
        const angle = (i * 15 * Math.PI) / 180;
        const r1 = i % 2 === 0 ? 125 : 128;
        const r2 = 133;
        return (
          <line
            key={i}
            x1={270 + r1 * Math.cos(angle)}
            y1={220 + r1 * Math.sin(angle)}
            x2={270 + r2 * Math.cos(angle)}
            y2={220 + r2 * Math.sin(angle)}
            stroke="#C9A96E"
            strokeOpacity={i % 2 === 0 ? 0.65 : 0.3}
            strokeWidth="1.2"
          />
        );
      })}

      {/* Biometric / Digital Artifact Ridge Curves Inside Lens */}
      <g stroke="#9CC9B5" strokeOpacity="0.32" strokeWidth="1.25" strokeLinecap="round">
        <path d="M225 235 C225 190, 315 190, 315 235" />
        <path d="M236 244 C236 203, 304 203, 304 244" />
        <path d="M247 251 C247 216, 293 216, 293 251" />
        <path d="M258 256 C258 229, 282 229, 282 256" />
        <path d="M216 222 C222 175, 318 175, 324 222" strokeOpacity="0.18" />
      </g>

      {/* Optical Mint Specular Crescent Reflection */}
      <path
        d="M174 162 A112 112 0 0 1 258 110"
        stroke="#9CC9B5"
        strokeOpacity="0.65"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Three Orbiting Evidence Specimen Markers (Link, Document Corner, QR Tile) */}
      {/* Marker 1: URL Specimen */}
      <g transform="translate(106, 148)">
        <circle
          cx="0"
          cy="0"
          r="16"
          fill="#1A2420"
          stroke={activeStep === 0 ? '#9CC9B5' : '#C9A96E'}
          strokeWidth={activeStep === 0 ? '2' : '1.2'}
        />
        <text x="-9" y="3" fill="#F1E9D8" fontSize="8" fontFamily="JetBrains Mono, monospace">
          URL
        </text>
      </g>

      {/* Marker 2: Document Specimen */}
      <g transform="translate(426, 142)">
        <circle
          cx="0"
          cy="0"
          r="16"
          fill="#1A2420"
          stroke={activeStep === 1 ? '#9CC9B5' : '#C9A96E'}
          strokeWidth={activeStep === 1 ? '2' : '1.2'}
        />
        <text x="-9" y="3" fill="#F1E9D8" fontSize="8" fontFamily="JetBrains Mono, monospace">
          PDF
        </text>
      </g>

      {/* Marker 3: QR Specimen */}
      <g transform="translate(132, 314)">
        <circle
          cx="0"
          cy="0"
          r="16"
          fill="#1A2420"
          stroke={activeStep === 2 ? '#9CC9B5' : '#C9A96E'}
          strokeWidth={activeStep === 2 ? '2' : '1.2'}
        />
        <text x="-6" y="3" fill="#F1E9D8" fontSize="8" fontFamily="JetBrains Mono, monospace">
          QR
        </text>
      </g>

      {/* Center Reticle Crosshair */}
      <line x1="256" y1="220" x2="284" y2="220" stroke="#C9A96E" strokeOpacity="0.6" strokeWidth="1" />
      <line x1="270" y1="206" x2="270" y2="234" stroke="#C9A96E" strokeOpacity="0.6" strokeWidth="1" />
    </svg>
  );
}

/**
 * Custom Magnified URL Specimen Graphic (Frame 02 — URL & QR Threat Lab)
 */
export function UrlSpecimenPlate({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 92"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`w-full h-auto select-none ${className}`}
      role="img"
      aria-label="Optical reticle inspecting URL scheme, punycode host, and path segments"
    >
      <rect width="480" height="92" rx="14" fill="#141C19" stroke="#C9A96E" strokeOpacity="0.25" />
      {/* Typewriter Alignment Ruler */}
      {Array.from({ length: 32 }).map((_, idx) => (
        <line
          key={idx}
          x1={16 + idx * 14}
          y1="10"
          x2={16 + idx * 14}
          y2={idx % 4 === 0 ? '18' : '14'}
          stroke="#A7AEA1"
          strokeOpacity="0.35"
          strokeWidth="1"
        />
      ))}
      <text x="20" y="48" fill="#A7AEA1" fontSize="11" fontFamily="JetBrains Mono, monospace">
        scheme://
      </text>
      <text x="86" y="48" fill="#F1E9D8" fontSize="12" fontWeight="600" fontFamily="JetBrains Mono, monospace">
        xn--homograph-host.tld
      </text>
      <text x="262" y="48" fill="#9CC9B5" fontSize="11" fontFamily="JetBrains Mono, monospace">
        /auth/callback?token=...
      </text>

      {/* Optical Loupe Ring over Hostname */}
      <circle cx="168" cy="44" r="32" fill="#C9A96E" fillOpacity="0.06" stroke="#C9A96E" strokeWidth="1.5" />
      <line x1="191" y1="67" x2="206" y2="82" stroke="#C9A96E" strokeWidth="2.5" strokeLinecap="round" />
      <text x="20" y="76" fill="#C9A96E" fontSize="9" fontFamily="JetBrains Mono, monospace">
        SPECIMEN INSPECTION // IDNA &amp; SSRF BOUNDARY CHECK
      </text>
    </svg>
  );
}