"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";

export type OrbMode = "idle" | "loading" | "result" | "clarify";
export interface OrbProps { mode: OrbMode; color: string; level: 0 | 1; onDegrade: () => void }

function mulberry32(a: number) {   // deterministic PRNG: same orb every load, no impure calls during render
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const NEUTRAL = new THREE.Color("#d9dedb");

const VERT = /* glsl */ `
  uniform float uSize; uniform float uTime;
  attribute float aRand; varying float vA;
  void main() {
    vec3 p = position * (1.0 + 0.025 * sin(uTime * 1.4 + aRand * 6.2831));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = uSize * (0.55 + aRand * 0.9) / -mv.z;
    gl_Position = projectionMatrix * mv;
    vA = 0.12 + 0.88 * smoothstep(5.5, 2.9, -mv.z);   // dim the far side for depth
  }`;
const FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(uColor, a * a * vA * uOpacity);
  }`;
const HALO_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = pow(clamp(1.0 - d, 0.0, 1.0), 2.2);
    gl_FragColor = vec4(uColor, a * uOpacity);
  }`;
const HALO_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

function Orb({ mode, color, level }: Omit<OrbProps, "onDegrade">) {
  const group = useRef<THREE.Group>(null);
  const pts = useRef<THREE.ShaderMaterial>(null);
  const halo = useRef<THREE.ShaderMaterial>(null);
  const ring = useRef<THREE.Mesh>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const cur = useRef(NEUTRAL.clone());
  const target = useMemo(() => new THREE.Color(), []);
  const ringT = useRef(0);
  const spin = useRef(0);

  const count = level === 0 ? 3200 : 1400;
  const { positions, rand } = useMemo(() => {
    const pos = new Float32Array(count * 3), r = new Float32Array(count);
    const rnd = mulberry32(505);
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < count; i++) {          // fibonacci sphere, slight radial jitter
      const y = 1 - (i / (count - 1)) * 2, rad = Math.sqrt(1 - y * y), th = golden * i;
      const R = 1.25 * (1 + (rnd() - 0.5) * 0.06);
      pos.set([Math.cos(th) * rad * R, y * R, Math.sin(th) * rad * R], i * 3);
      r[i] = rnd();
    }
    return { positions: pos, rand: r };
  }, [count]);

  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useFrame((state, dt) => {
    const real = Math.min(dt, 0.5);   // colour/ring fades follow real time even on slow devices
    dt = Math.min(dt, 0.05);          // motion uses a capped step so spin never jumps
    const t = state.clock.elapsedTime;
    // colour: neutral unless a result is shown; ~exp(-5t) settles in roughly 600ms
    target.set(mode === "result" ? color : "#d9dedb");
    cur.current.lerp(target, 1 - Math.exp(-real * 5));

    const speed = (reduced ? 0.04 : mode === "loading" ? 0.9 : 0.16);
    spin.current += dt * speed;
    let scale = 1, opacity = 0.9;
    if (mode === "clarify") { const w = (Math.sin(t * 2.4) + 1) / 2; scale = 1 + w * 0.05; opacity = 0.55 + w * 0.4; }
    if (mode === "loading") { scale = 1 + Math.sin(t * 5) * 0.015; }
    if (group.current) {
      // gentle pointer/tilt parallax
      const px = state.pointer.x, py = state.pointer.y;
      group.current.rotation.y = spin.current;
      group.current.rotation.x += (py * -0.25 + 0.15 - group.current.rotation.x) * Math.min(1, dt * 3);
      group.current.position.x += (px * 0.18 - group.current.position.x) * Math.min(1, dt * 3);
      group.current.scale.setScalar(scale);
    }
    if (pts.current) { pts.current.uniforms.uColor.value.copy(cur.current); pts.current.uniforms.uTime.value = t; pts.current.uniforms.uOpacity.value = opacity; }
    if (halo.current) { halo.current.uniforms.uColor.value.copy(cur.current); halo.current.uniforms.uOpacity.value = mode === "result" ? 0.28 : mode === "clarify" ? 0.08 + 0.1 * opacity : 0.1; }
    ringT.current += ((mode === "result" ? 1 : 0) - ringT.current) * Math.min(1, real * 4.5);
    if (ring.current && ringMat.current) {
      ring.current.scale.setScalar(0.6 + ringT.current * 0.4);
      ring.current.rotation.z += dt * 0.35;
      ringMat.current.opacity = ringT.current * 0.75;
      ringMat.current.color.copy(cur.current);
      ring.current.visible = ringT.current > 0.01;
    }
  });

  return (
    <>
      <mesh position={[0, 0, -0.5]}>
        <planeGeometry args={[6.5, 6.5]} />
        <shaderMaterial ref={halo} transparent depthWrite={false} blending={THREE.AdditiveBlending}
          uniforms={{ uColor: { value: new THREE.Color() }, uOpacity: { value: 0.1 } }} vertexShader={HALO_VERT} fragmentShader={HALO_FRAG} />
      </mesh>
      <group ref={group}>
        <points key={count}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[positions, 3]} />
            <bufferAttribute attach="attributes-aRand" args={[rand, 1]} />
          </bufferGeometry>
          <shaderMaterial ref={pts} transparent depthWrite={false} blending={THREE.AdditiveBlending}
            uniforms={{ uSize: { value: level === 0 ? 24 : 30 }, uTime: { value: 0 }, uColor: { value: new THREE.Color() }, uOpacity: { value: 0.9 } }}
            vertexShader={VERT} fragmentShader={FRAG} />
        </points>
      </group>
      <mesh ref={ring} rotation={[1.25, 0.2, 0]} visible={false}>
        <torusGeometry args={[1.85, 0.007, 6, 180]} />
        <meshBasicMaterial ref={ringMat} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </>
  );
}

export default function OrbScene({ mode, color, level, onDegrade }: OrbProps) {
  return (
    <Canvas dpr={level === 0 ? [1, 1.75] : 1} camera={{ position: [0, 0, 4], fov: 45 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }} style={{ touchAction: "pan-y" }}>
      <PerformanceMonitor onDecline={onDegrade} flipflops={2} />
      <Orb mode={mode} color={color} level={level} />
    </Canvas>
  );
}
