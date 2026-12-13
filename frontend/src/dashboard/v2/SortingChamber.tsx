import { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import type { Group, Mesh } from 'three';
import * as THREE from 'three';
import { CAT_HEX } from './env';

export type BinCategory = 'ORGANIC' | 'RECYCLABLE' | 'NON-RECYCLABLE';
export interface ChamberItem {
  id: string;
  category: BinCategory;
  /** logged items fall into their bin; analysed-only items hover above as outlines */
  logged: boolean;
}

const BIN_X: Record<BinCategory, number> = { ORGANIC: -2.4, RECYCLABLE: 0, 'NON-RECYCLABLE': 2.4 };
const MAX_PER_BIN = 24;

function Bin({ cat, count }: { cat: BinCategory; count: number }) {
  const glow = useRef<Mesh>(null);
  const color = CAT_HEX[cat];
  const edgeGeo = useMemo(() => new THREE.BoxGeometry(1.7, 1.8, 1.7), []);
  useFrame(({ clock }) => {
    if (glow.current) {
      const m = glow.current.material as unknown as { emissiveIntensity: number };
      m.emissiveIntensity = 0.5 + Math.sin(clock.elapsedTime * 1.6 + BIN_X[cat]) * 0.18 + Math.min(count, 12) * 0.03;
    }
  });
  return (
    <group position={[BIN_X[cat], 0, 0]}>
      {/* glass walls */}
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[1.7, 1.8, 1.7]} />
        <meshPhysicalMaterial color={color} transparent opacity={0.1} roughness={0.1} side={2} depthWrite={false} />
      </mesh>
      {/* glowing rim + base */}
      <mesh ref={glow} position={[0, 0.04, 0]}>
        <boxGeometry args={[1.8, 0.08, 1.8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} />
      </mesh>
      <lineSegments position={[0, 0.9, 0]}>
        <edgesGeometry args={[edgeGeo]} />
        <lineBasicMaterial color={color} transparent opacity={0.8} />
      </lineSegments>
      <pointLight position={[0, 1.2, 0]} color={color} intensity={Math.min(2 + count * 0.4, 9)} distance={4.5} />
    </group>
  );
}

function FallingItem({ cat, slot, delay, logged }: { cat: BinCategory; slot: number; delay: number; logged: boolean }) {
  const ref = useRef<Mesh>(null);
  const t0 = useRef<number | null>(null);
  const color = CAT_HEX[cat];
  // deterministic scatter inside the bin footprint
  const pos = useMemo(() => {
    const col = slot % 3;
    const row = Math.floor(slot / 3) % 3;
    const layer = Math.floor(slot / 9);
    return [BIN_X[cat] + (col - 1) * 0.42, 0.22 + layer * 0.34, (row - 1) * 0.42] as const;
  }, [cat, slot]);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    if (!logged) {
      // analysed but not confirmed: hovers above its bin
      m.position.set(BIN_X[cat] + (slot % 3 - 1) * 0.4, 2.7 + Math.sin(clock.elapsedTime * 1.4 + slot) * 0.12, 0);
      m.rotation.y = clock.elapsedTime * 0.8;
      return;
    }
    if (t0.current === null) t0.current = clock.elapsedTime + delay;
    const t = clock.elapsedTime - t0.current;
    if (t < 0) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const k = Math.min(t / 0.9, 1);
    const ease = k * k; // gravity
    const startY = 4.2;
    const bounce = k >= 1 ? Math.max(0, Math.sin((t - 0.9) * 14) * 0.08 * Math.exp(-(t - 0.9) * 5)) : 0;
    m.position.set(pos[0], startY + (pos[1] - startY) * ease + bounce, pos[2]);
    m.rotation.set(t * 3 * (1 - k), t * 2 * (1 - k), 0);
  });

  return (
    <mesh ref={ref} position={[pos[0], 4.2, pos[2]]} visible={false}>
      <boxGeometry args={[0.3, 0.3, 0.3]} />
      {logged ? (
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.7} roughness={0.35} />
      ) : (
        <meshBasicMaterial color={color} wireframe />
      )}
    </mesh>
  );
}

function Scene({ items, counts }: { items: ChamberItem[]; counts: Record<BinCategory, number> }) {
  const group = useRef<Group>(null);
  const slots = useMemo(() => {
    const used: Record<BinCategory, number> = { ORGANIC: 0, RECYCLABLE: 0, 'NON-RECYCLABLE': 0 };
    return items.map((it, i) => {
      const s = it.logged ? used[it.category]++ : i;
      return { ...it, slot: s, delay: Math.min(s, 20) * 0.18 };
    });
  }, [items]);
  return (
    <group ref={group} position={[0, -0.7, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <circleGeometry args={[5.2, 64]} />
        <meshStandardMaterial color="#0b0d10" roughness={0.6} metalness={0.4} />
      </mesh>
      <gridHelper args={[10, 20, '#1b2a22', '#111a15']} position={[0, 0, 0]} />
      {(Object.keys(BIN_X) as BinCategory[]).map((c) => (
        <Bin key={c} cat={c} count={counts[c]} />
      ))}
      {slots
        .filter((s) => !s.logged || s.slot < MAX_PER_BIN)
        .map((s) => (
          <FallingItem key={s.id} cat={s.category} slot={s.slot} delay={s.delay} logged={s.logged} />
        ))}
    </group>
  );
}

export default function SortingChamber({ items }: { items: ChamberItem[] }) {
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio || 1, 1.75));
  const counts = useMemo(() => {
    const c: Record<BinCategory, number> = { ORGANIC: 0, RECYCLABLE: 0, 'NON-RECYCLABLE': 0 };
    items.forEach((i) => i.logged && c[i.category]++);
    return c;
  }, [items]);
  return (
    <Canvas
      dpr={dpr}
      camera={{ position: [0, 3.0, 6.6], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
      style={{ touchAction: 'pan-y' }}
      aria-label="3D sorting chamber. Drag to rotate."
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 6, 4]} intensity={1.4} />
      <Scene items={items} counts={counts} />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={0.9}
        maxPolarAngle={1.45}
        autoRotate
        autoRotateSpeed={0.5}
      />
    </Canvas>
  );
}
