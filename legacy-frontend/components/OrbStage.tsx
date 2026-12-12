"use client";
import { Component, useState, type ReactNode } from "react";
import OrbScene, { type OrbMode } from "./OrbScene";

/** CSS-only stand-in used when WebGL is unavailable, errors, or is too slow on this device. */
function Fallback({ mode, color }: { mode: OrbMode; color: string }) {
  const c = mode === "result" ? color : "#d9dedb";
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className={`h-36 w-36 rounded-full transition-all duration-700 ${mode === "clarify" || mode === "loading" ? "animate-pulse" : ""}`}
        style={{ background: `radial-gradient(circle, ${c}55 0%, ${c}18 45%, transparent 70%)`, boxShadow: `0 0 80px ${c}33`, border: `1px solid ${c}55` }} />
    </div>
  );
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

function webglOk() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

export default function OrbStage({ mode, color }: { mode: OrbMode; color: string }) {
  // level 0 = full quality, 1 = reduced particles/dpr after a perf decline, 2 = give up on WebGL (CSS fallback)
  const [level, setLevel] = useState<0 | 1 | 2>(0);
  const [disabled] = useState(() =>
    process.env.NEXT_PUBLIC_DISABLE_3D === "true" || new URLSearchParams(window.location.search).has("no3d") || !webglOk());
  const fb = <Fallback mode={mode} color={color} />;
  if (disabled || level === 2) return fb;
  return (
    <Boundary fallback={fb}>
      <OrbScene mode={mode} color={color} level={level as 0 | 1} onDegrade={() => setLevel((l) => (l === 0 ? 1 : 2))} />
    </Boundary>
  );
}
