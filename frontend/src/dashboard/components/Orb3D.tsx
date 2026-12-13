import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { MeshDistortMaterial, PerformanceMonitor } from '@react-three/drei';
import { Color, type Group } from 'three';
import type { OrbState } from './ScannerOrb';

interface Orb3DProps {
  state: OrbState;
  core: string;
  onFail: () => void;
}

// How the orb behaves in each state: spin speed, surface distortion, base scale.
const MOTION: Record<OrbState, { spin: number; distort: number; speed: number; scale: number }> = {
  idle: { spin: 0.25, distort: 0.15, speed: 1, scale: 1 },
  analyzing: { spin: 2.6, distort: 0.5, speed: 5, scale: 1.08 },
  resolved: { spin: 0.4, distort: 0.12, speed: 1.2, scale: 1.04 },
  unsure: { spin: 0.7, distort: 0.36, speed: 2.4, scale: 0.96 },
};

function Orb({ state, core }: { state: OrbState; core: string }) {
  const group = useRef<Group>(null);
  // three's material type for the distort material is loose, so only the fields we touch are named
  const mat = useRef<{ color: Color; emissive: Color; distort: number } | null>(null);
  const target = useRef(new Color(core));
  target.current.set(core);
  const m = MOTION[state];
  const pop = useRef(0);
  const prev = useRef(state);
  if (prev.current !== state) {
    prev.current = state;
    pop.current = 1; // squash-and-stretch as the orb morphs into the new colour
  }

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const k = 1 - Math.exp(-dt * 6);
    pop.current = Math.max(0, pop.current - dt * 2.2);
    const p = Math.sin(pop.current * Math.PI) * 0.35;
    if (group.current) {
      group.current.rotation.y += dt * m.spin;
      group.current.rotation.x += dt * m.spin * 0.35;
      const base = group.current.scale.x + (m.scale - group.current.scale.x) * k;
      group.current.scale.set(base * (1 + p), base * (1 - p * 0.6), base * (1 + p));
    }
    if (mat.current) {
      mat.current.color.lerp(target.current, k);
      mat.current.emissive.lerp(target.current, k);
      mat.current.distort += (m.distort - mat.current.distort) * k;
    }
  });

  return (
    <group ref={group} scale={0.6}>
      <mesh>
        <icosahedronGeometry args={[1, 12]} />
        <MeshDistortMaterial
          ref={mat as never}
          speed={m.speed}
          roughness={0.28}
          metalness={0.35}
          emissiveIntensity={0.22}
        />
      </mesh>
      <mesh scale={1.35}>
        <icosahedronGeometry args={[1, 1]} />
        <meshBasicMaterial color={core} wireframe transparent opacity={0.28} />
      </mesh>
    </group>
  );
}

export default function Orb3D({ state, core, onFail }: Orb3DProps) {
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio || 1, 1.75));
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 0, 4], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {/* Slow device: halve the resolution first, then hand back to the CSS orb. */}
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} onFallback={onFail}>
        <ambientLight intensity={0.9} />
        <directionalLight position={[-3, 4, 5]} intensity={2.6} />
        <pointLight position={[3, -2, 3]} intensity={10} color={core} />
        <Orb state={state} core={core} />
      </PerformanceMonitor>
    </Canvas>
  );
}
