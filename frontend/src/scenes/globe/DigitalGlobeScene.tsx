import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { WebGLBoundary } from '../../components/feedback/WebGLBoundary';
import type { InvestigationSummary } from '../../types/forensics';

interface Props {
  cases?: InvestigationSummary[];
  interactive?: boolean;
  onSelectCase?: (id: string) => void;
}

const ARC_A: [number, number, number][] = [
  [-1.65, 0.5, 0.4],
  [-0.5, 1.45, 1.15],
  [1.2, 0.95, 1.1],
  [1.7, -0.35, 0.3],
];

const ARC_B: [number, number, number][] = [
  [1.55, 0.65, -0.6],
  [0.2, 1.35, -1.25],
  [-1.35, 0.4, -0.95],
  [-1.55, -0.7, -0.35],
];

function ArchiveGlobeMesh({
  cases = [],
  onSelectCase,
}: {
  cases: InvestigationSummary[];
  onSelectCase?: (id: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useFrame((_, delta) => {
    if (groupRef.current && !hoveredId) {
      groupRef.current.rotation.y += delta * 0.12;
    }
  });

  const markers = cases.slice(0, 8).map((c, idx) => {
    const phi = Math.acos(-1 + (2 * (idx + 1)) / (Math.min(cases.length, 8) + 1));
    const theta = Math.sqrt(Math.min(cases.length, 8) * Math.PI) * phi;
    const r = 1.62;
    return {
      item: c,
      pos: [
        r * Math.cos(theta) * Math.sin(phi),
        r * Math.cos(phi),
        r * Math.sin(theta) * Math.sin(phi),
      ] as [number, number, number],
    };
  });

  return (
    <group ref={groupRef}>
      {/* Low-Poly Moss-Ink Sphere */}
      <mesh>
        <icosahedronGeometry args={[1.55, 2]} />
        <meshStandardMaterial color="#16211D" roughness={0.85} metalness={0.15} />
      </mesh>

      {/* Fine Archive Brass Meridians */}
      <mesh>
        <icosahedronGeometry args={[1.565, 2]} />
        <meshBasicMaterial color="#C9A96E" wireframe transparent opacity={0.22} />
      </mesh>

      {/* Outer Equator Brass Ring */}
      <mesh rotation={[Math.PI / 2.3, 0.2, 0]}>
        <torusGeometry args={[2.02, 0.008, 12, 96]} />
        <meshBasicMaterial color="#C9A96E" transparent opacity={0.35} />
      </mesh>

      {/* Ivory Constellation Arcs */}
      <Line points={ARC_A} color="#F1E9D8" lineWidth={1} transparent opacity={0.28} />
      <Line points={ARC_B} color="#9CC9B5" lineWidth={1} transparent opacity={0.28} />

      {/* Real Investigation Nodes */}
      {markers.map(({ item, pos }) => {
        const isHigh = item.risk_level === 'CRITICAL' || item.risk_level === 'HIGH';
        const isHovered = hoveredId === item.id;
        return (
          <group key={item.id} position={pos}>
            <mesh
              onPointerOver={() => setHoveredId(item.id)}
              onPointerOut={() => setHoveredId(null)}
              onClick={() => onSelectCase?.(item.id)}
            >
              <sphereGeometry args={[isHovered ? 0.085 : 0.06, 16, 16]} />
              <meshBasicMaterial color={isHigh ? '#E77B68' : '#9CC9B5'} />
            </mesh>
            {isHovered && (
              <Html distanceFactor={7}>
                <div className="px-2.5 py-1.5 rounded-lg bg-[#1A2420] border border-[#C9A96E]/60 text-[11px] text-[#F1E9D8] whitespace-nowrap shadow-lg pointer-events-none">
                  <p className="font-semibold">{item.title}</p>
                  <p className="font-mono-code text-[10px] text-[#C9A96E]">
                    {item.risk_level || item.status}
                  </p>
                </div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}

export function DigitalGlobeScene({ cases = [], interactive = true, onSelectCase }: Props) {
  return (
    <WebGLBoundary
      fallback={
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#141C19] text-[#A7AEA1]">
          <div className="w-24 h-24 rounded-full border border-[#C9A96E]/50 flex items-center justify-center mb-3">
            <div className="w-12 h-12 rounded-full border border-[#9CC9B5]/50" />
          </div>
          <p className="font-editorial text-base text-[#F1E9D8]">Archive Constellation (2D Mode)</p>
          <p className="text-xs mt-1 max-w-xs">
            WebGL rendering is unavailable on this device. Use the text constellation list to inspect case nodes.
          </p>
        </div>
      }
    >
      <Canvas camera={{ position: [0, 0.4, 4.35], fov: 44 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#111815']} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[4, 5, 4]} intensity={1.1} color="#F1E9D8" />
        <pointLight position={[-4, -3, -2]} intensity={0.5} color="#9CC9B5" />
        <ArchiveGlobeMesh cases={cases} onSelectCase={onSelectCase} />
        {interactive && <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.55} />}
      </Canvas>
    </WebGLBoundary>
  );
}

export default DigitalGlobeScene;