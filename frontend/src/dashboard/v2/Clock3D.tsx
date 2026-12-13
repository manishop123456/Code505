import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import type { Group } from 'three';

/** Rotatable Doomsday Clock. `minutesToMidnight` = 2 + 13 * diversion_rate (the project's visual metaphor). */
function Dial({ minutesToMidnight, color }: { minutesToMidnight: number; color: string }) {
  const hand = useRef<Group>(null);
  // Seen from above, +z rotation of this (x-rotated) group turns the hand anticlockwise from 12,
  // matching the 2D clock: the hand sits (minutes to midnight) before 12.
  const target = (minutesToMidnight / 60) * Math.PI * 2;
  useFrame((_, dt) => {
    if (!hand.current) return;
    const k = 1 - Math.exp(-dt * 3);
    hand.current.rotation.z += (target - hand.current.rotation.z) * k;
  });
  const ticks = Array.from({ length: 60 }, (_, i) => i);
  return (
    <group>
      <mesh>
        <cylinderGeometry args={[1.5, 1.5, 0.22, 64]} />
        <meshStandardMaterial color="#0a0c0e" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
        <torusGeometry args={[1.5, 0.04, 16, 96]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} />
      </mesh>
      <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0.125, 0]}>
        {ticks.map((i) => {
          const a = (i / 60) * Math.PI * 2;
          const major = i % 5 === 0;
          const r = 1.32;
          return (
            <mesh key={i} position={[Math.sin(a) * r, Math.cos(a) * r, 0]} rotation={[0, 0, -a]}>
              <boxGeometry args={[major ? 0.045 : 0.02, major ? 0.16 : 0.08, 0.02]} />
              <meshStandardMaterial color={i === 0 ? '#ffffff' : major ? '#cfd8d2' : '#5f6a64'} emissive={i === 0 ? '#ffffff' : '#000000'} />
            </mesh>
          );
        })}
        <group ref={hand}>
          <mesh position={[0, 0.55, 0.03]}>
            <boxGeometry args={[0.05, 1.1, 0.03]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
          </mesh>
          <mesh position={[0, 1.12, 0.03]}>
            <sphereGeometry args={[0.07, 16, 16]} />
            <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} />
          </mesh>
        </group>
        <mesh position={[0, 0, 0.05]}>
          <sphereGeometry args={[0.1, 16, 16]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
      </group>
    </group>
  );
}

export default function Clock3D({ minutesToMidnight, color }: { minutesToMidnight: number; color: string }) {
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio || 1, 1.75));
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 2.6, 3.4], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ touchAction: 'pan-y' }}
      aria-label="3D Doomsday Clock, a visual metaphor. Drag to rotate."
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <pointLight position={[0, 1.5, 0]} intensity={4} color={color} distance={5} />
      <Dial minutesToMidnight={minutesToMidnight} color={color} />
      <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.2} maxPolarAngle={1.7} />
    </Canvas>
  );
}
