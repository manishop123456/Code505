import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { CAT_COLOR, COLORS, WASTE_ITEMS, WasteItem, Shape } from './theme';

export interface ScrollState {
  /** 0 = orbiting ring, 1 = chaos (threat), 2 = three sorted streams (protocol) */
  s: number;
}

interface SceneProps {
  scroll: React.MutableRefObject<ScrollState>;
  active: boolean;
  phone: boolean;
  onPick: (item: WasteItem) => void;
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

function geometryFor(shape: Shape): THREE.BufferGeometry {
  switch (shape) {
    case 'ico':
      return new THREE.IcosahedronGeometry(0.085, 0);
    case 'oct':
      return new THREE.OctahedronGeometry(0.09, 0);
    case 'cyl':
      return new THREE.CylinderGeometry(0.045, 0.045, 0.18, 6);
    case 'carton':
      return new THREE.BoxGeometry(0.15, 0.11, 0.11);
    case 'box':
      return new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8);
    case 'tet':
      return new THREE.TetrahedronGeometry(0.1, 0);
    case 'cone':
      return new THREE.ConeGeometry(0.07, 0.15, 5);
  }
}

const TILT = [0.35, -0.2, 0.6];

function Earth() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#06121b';
    g.fillRect(0, 0, 1024, 512);
    const r = rng(505);
    for (let i = 0; i < 170; i++) {
      const x = r() * 1024;
      const y = 60 + r() * 392;
      const rad = 14 + r() * 58;
      g.fillStyle = r() > 0.5 ? 'rgba(28,58,40,0.85)' : 'rgba(40,70,52,0.7)';
      for (const dx of [-1024, 0, 1024]) {
        g.beginPath();
        g.ellipse(x + dx, y, rad, rad * (0.5 + r() * 0.5), r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.fillStyle = 'rgba(229,50,45,0.55)';
    for (let i = 0; i < 90; i++) {
      g.beginPath();
      g.arc(r() * 1024, 90 + r() * 330, 1 + r() * 2, 0, Math.PI * 2);
      g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  const grp = useRef<THREE.Group>(null);
  const red = useMemo(() => new THREE.Color(COLORS.hazard), []);
  const green = useMemo(() => new THREE.Color(COLORS.organic), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt) => {
    if (grp.current) grp.current.rotation.y += dt * 0.05;
  });
  useFrame(({ scene }) => {
    const s = (scene.userData.scrollS as number) ?? 0;
    tmp.copy(red).lerp(green, smooth(clamp01(s - 1)));
    if (glow.current) glow.current.color.copy(tmp);
  });
  return (
    <group ref={grp}>
      <mesh>
        <sphereGeometry args={[1.6, 48, 32]} />
        <meshStandardMaterial map={tex} roughness={0.9} metalness={0.05} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.62, 24, 16]} />
        <meshBasicMaterial color="#4FA8D8" wireframe transparent opacity={0.07} />
      </mesh>
      <mesh>
        <sphereGeometry args={[1.82, 40, 24]} />
        <meshBasicMaterial ref={glow} color={COLORS.hazard} transparent opacity={0.1} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Waste({ count, scroll, onPick }: { count: number; scroll: SceneProps['scroll']; onPick: SceneProps['onPick'] }) {
  const meshes = useRef<(THREE.InstancedMesh | null)[]>([]);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const lastS = useRef(-1);
  const per = Math.floor(count / WASTE_ITEMS.length);
  // New instanced meshes (after a quality-tier change) have no colours yet.
  useEffect(() => {
    lastS.current = -1;
  }, [count]);

  const geoms = useMemo(() => WASTE_ITEMS.map((w) => geometryFor(w.shape)), []);
  useEffect(() => () => geoms.forEach((g) => g.dispose()), [geoms]);

  const data = useMemo(() => {
    const r = rng(1337 + count);
    const perCat: Record<string, number> = { ORGANIC: 0, RECYCLABLE: 0, NON_RECYCLABLE: 0 };
    WASTE_ITEMS.forEach((w) => (perCat[w.cat] += per));
    const seen: Record<string, number> = { ORGANIC: 0, RECYCLABLE: 0, NON_RECYCLABLE: 0 };
    return WASTE_ITEMS.map((w) => {
      const items = [];
      for (let j = 0; j < per; j++) {
        const k = seen[w.cat]++;
        const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
        const chaosR = 2.3 + Math.pow(r(), 0.7) * 3.4;
        items.push({
          ringA: r() * Math.PI * 2,
          ringR: 2.75 + (r() - 0.5) * 0.55,
          ringY: (r() - 0.5) * 0.3,
          chaos: dir.multiplyScalar(chaosR),
          phase: r() * 10,
          spin: 0.2 + r() * 0.9,
          scale: 0.8 + r() * 0.7,
          sA: (k / perCat[w.cat]) * Math.PI * 2,
          tint: 0.82 + r() * 0.3,
        });
      }
      return items;
    });
  }, [count, per]);

  const colors = useMemo(
    () => ({
      grey: new THREE.Color('#7b8087'),
      red: new THREE.Color(COLORS.hazard),
      tmp: new THREE.Color(),
    }),
    []
  );

  useFrame(({ clock, scene }) => {
    const s = scroll.current.s;
    scene.userData.scrollS = s;
    const t = clock.elapsedTime;
    const e1 = smooth(clamp01(s));
    const e2 = smooth(clamp01(s - 1));
    const recolor = Math.abs(s - lastS.current) > 0.003 || lastS.current < 0 || (Math.floor(t * 4) % 8 === 0 && s !== lastS.current);
    if (recolor) lastS.current = s;
    WASTE_ITEMS.forEach((w, ti) => {
      const m = meshes.current[ti];
      if (!m) return;
      const catIdx = w.cat === 'ORGANIC' ? 0 : w.cat === 'RECYCLABLE' ? 1 : 2;
      const tilt = TILT[catIdx];
      const base = new THREE.Color(CAT_COLOR[w.cat]);
      const arr = data[ti];
      for (let j = 0; j < arr.length; j++) {
        const d = arr[j];
        const a = d.ringA + t * 0.07;
        const rx = Math.cos(a) * d.ringR;
        const rz = Math.sin(a) * d.ringR;
        const ry = d.ringY;
        const cx = d.chaos.x + Math.sin(t * 0.3 + d.phase) * 0.18;
        const cy = d.chaos.y + Math.cos(t * 0.25 + d.phase) * 0.18;
        const cz = d.chaos.z + Math.sin(t * 0.2 + d.phase * 2) * 0.18;
        const sa = d.sA + t * (catIdx % 2 ? 0.09 : -0.07);
        const sr = 2.55 + catIdx * 0.6;
        const lx = Math.cos(sa) * sr;
        const lz = Math.sin(sa) * sr;
        const ly = Math.sin(d.phase) * 0.05;
        const sx = lx;
        const sy = ly * Math.cos(tilt) - lz * Math.sin(tilt);
        const sz = ly * Math.sin(tilt) + lz * Math.cos(tilt);
        const x = (rx + (cx - rx) * e1) * (1 - e2) + sx * e2;
        const y = (ry + (cy - ry) * e1) * (1 - e2) + sy * e2;
        const z = (rz + (cz - rz) * e1) * (1 - e2) + sz * e2;
        dummy.position.set(x, y, z);
        dummy.rotation.set(t * d.spin + d.phase, t * d.spin * 0.7, d.phase);
        dummy.scale.setScalar(d.scale);
        dummy.updateMatrix();
        m.setMatrixAt(j, dummy.matrix);
        if (recolor) {
          const c = colors.tmp.copy(colors.grey).lerp(colors.red, e1 * 0.6).lerp(base, e2);
          c.multiplyScalar(d.tint);
          m.setColorAt(j, c);
        }
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor && !m.userData.colorInit) {
        m.userData.colorInit = true;
        (m.material as THREE.Material).needsUpdate = true;
      }
      if (recolor && m.instanceColor) m.instanceColor.needsUpdate = true;
    });
  });

  return (
    <>
      {WASTE_ITEMS.map((w, ti) => (
        <instancedMesh
          key={`${w.name}-${count}`}
          ref={(el) => {
            meshes.current[ti] = el;
          }}
          args={[geoms[ti], undefined, per]}
          onClick={(e) => {
            e.stopPropagation();
            onPick(w);
          }}
        >
          <meshStandardMaterial flatShading roughness={0.65} metalness={0.1} />
        </instancedMesh>
      ))}
    </>
  );
}

function Rig({ children, scroll }: { children: React.ReactNode; scroll: SceneProps['scroll'] }) {
  const grp = useRef<THREE.Group>(null);
  const { size } = useThree();
  const wide = size.width / size.height > 1.1;
  useFrame(({ pointer }, dt) => {
    const g = grp.current;
    if (!g) return;
    const k = 1 - Math.exp(-dt * 3);
    g.rotation.y += (pointer.x * 0.35 - g.rotation.y) * k;
    g.rotation.x += (-pointer.y * 0.2 - g.rotation.x) * k;
    const s = scroll.current.s;
    const tx = wide ? 2.7 - smooth(clamp01(s - 1)) * 2.7 : 0;
    const ty = wide ? 0 : 1.1 - smooth(clamp01(s - 1)) * 1.1;
    g.position.x += (tx - g.position.x) * k;
    g.position.y += (ty - g.position.y) * k;
    const sc = 1 - 0.28 * smooth(clamp01(s - 1)) - (wide ? 0 : 0.1);
    g.scale.setScalar(g.scale.x + (sc - g.scale.x) * k);
  });
  return <group ref={grp}>{children}</group>;
}

const TIERS_DESKTOP = [1470, 1050, 700];
const TIERS_PHONE = [800, 600, 400];

export default function Scene({ scroll, active, phone, onPick }: SceneProps) {
  const [tier, setTier] = useState(0);
  const [dpr, setDpr] = useState(phone ? 1.25 : 1.5);
  const count = (phone ? TIERS_PHONE : TIERS_DESKTOP)[tier];
  return (
    <Canvas
      flat
      frameloop={active ? 'always' : 'never'}
      dpr={[1, dpr]}
      camera={{ position: [0, 0.9, 8.5], fov: 45 }}
      gl={{ antialias: !phone, powerPreference: 'high-performance', alpha: true }}
      style={{ touchAction: 'pan-y' }}
      aria-label="3D Earth surrounded by waste items"
    >
      <PerformanceMonitor
        onDecline={() => {
          setTier((t) => Math.min(t + 1, 2));
          setDpr((d) => Math.max(1, d - 0.25));
        }}
      />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 4, 5]} intensity={1.0} />
      <pointLight position={[-6, -2, -3]} intensity={30} color={COLORS.recyclable} />
      <Rig scroll={scroll}>
        <Earth />
        <Waste count={count} scroll={scroll} onPick={onPick} />
      </Rig>
      <OrbitControls
        enableZoom={false}
        enablePan={false}
        enableDamping
        rotateSpeed={0.5}
        minPolarAngle={Math.PI * 0.3}
        maxPolarAngle={Math.PI * 0.7}
      />
    </Canvas>
  );
}
