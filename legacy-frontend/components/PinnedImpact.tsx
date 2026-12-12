"use client";
import { useEffect, useRef } from "react";
import { CAT, CATEGORIES } from "@/lib/theme";
import type { Metrics } from "@/lib/types";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** Scroll-pinned story: three rings (sized by category count) stay fixed while the text crossfades.
 *  Phases: diversion rate -> category counts -> CO2 (estimate). Uses refs, not state, so scrolling never re-renders React. */
export default function PinnedImpact({ m }: { m: Metrics }) {
  const wrap = useRef<HTMLDivElement>(null);
  const phases = useRef<(HTMLDivElement | null)[]>([]);
  const hint = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let scroller: HTMLElement | Window = window;   // nearest scrolling ancestor (the app's <main>)
    for (let p = el.parentElement; p; p = p.parentElement) {
      const oy = getComputedStyle(p).overflowY;
      if (oy === "auto" || oy === "scroll") { scroller = p; break; }
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const viewH = scroller === window ? window.innerHeight : (scroller as HTMLElement).clientHeight;
      const top = scroller === window ? 0 : (scroller as HTMLElement).getBoundingClientRect().top;
      const p = clamp((top - r.top) / Math.max(1, r.height - viewH));
      const seg = p * 3;
      phases.current.forEach((n, i) => {
        if (!n) return;
        // first/last phase stay fully visible at the ends of the scroll range
        const dist = i === 0 ? Math.max(0, seg - 0.5) : i === 2 ? Math.max(0, 2.5 - seg) : Math.abs(seg - 1.5);
        const o = clamp(1.6 - dist * 2.4);
        n.style.opacity = String(o);
        n.style.transform = `translateY(${clamp(seg - (i + 0.5), -1, 1) * -14}px)`;
        n.style.pointerEvents = o > 0.5 ? "auto" : "none";
      });
      if (hint.current) hint.current.style.opacity = String(1 - clamp(p * 6));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => { scroller.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  const max = Math.max(1, ...CATEGORIES.map((c) => m.totals[c]));
  const pct = Math.round(m.diversion_rate * 100);

  return (
    <div ref={wrap} className="relative -mx-4 h-[260dvh] md:mx-0" aria-label="Impact summary">
      <div className="sticky top-0 flex h-[86dvh] items-center justify-center overflow-hidden">
        {/* rings: one per category, diameter scales with sqrt(count / max) */}
        <div className="absolute aspect-square w-[min(88vw,420px)]" aria-hidden>
          {CATEGORIES.map((c, i) => {
            const d = m.totals[c] === 0 ? 0 : 38 + 62 * Math.sqrt(m.totals[c] / max);
            return (
              <div key={c} className="orbit absolute left-1/2 top-1/2 rounded-full"
                style={{ width: `${d}%`, height: `${d}%`, marginLeft: `-${d / 2}%`, marginTop: `-${d / 2}%`, border: `1px solid ${CAT[c].color}`, boxShadow: `0 0 28px ${CAT[c].color}22`,
                  animationDuration: `${22 + i * 9}s`, animationDirection: i % 2 ? "reverse" : "normal", opacity: d === 0 ? 0 : 0.8 }}>
                <span className="absolute left-1/2 top-0 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: CAT[c].color, boxShadow: `0 0 12px ${CAT[c].color}` }} />
              </div>
            );
          })}
          <div className="absolute left-1/2 top-1/2 h-[22%] w-[22%] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ background: "radial-gradient(circle, rgba(217,222,219,.35), transparent 70%)" }} />
        </div>

        <div className="relative z-10 w-full px-6 text-center">
          <div ref={(n) => { phases.current[0] = n; }} className="absolute inset-x-6 top-1/2 -translate-y-1/2">
            <p className="eyebrow">Diversion rate</p>
            <p className="serif text-[7.5rem] font-medium italic leading-none text-[#6FBF73] md:text-[9rem]">{pct}%</p>
            <p className="mx-auto mt-2 max-w-xs text-sm text-muted">Share of logged items that were organic or recyclable instead of non-recyclable.</p>
          </div>
          <div ref={(n) => { phases.current[1] = n; }} className="absolute inset-x-6 top-1/2 -translate-y-1/2 opacity-0">
            <p className="eyebrow">{m.total_items} items logged</p>
            <div className="mt-4 flex justify-center gap-7">
              {CATEGORIES.map((c) => (
                <div key={c}>
                  <p className="serif text-6xl font-medium italic leading-none" style={{ color: CAT[c].color }}>{m.totals[c]}</p>
                  <p className="eyebrow mt-2">{CAT[c].label}</p>
                </div>
              ))}
            </div>
          </div>
          <div ref={(n) => { phases.current[2] = n; }} className="absolute inset-x-6 top-1/2 -translate-y-1/2 opacity-0">
            <p className="eyebrow">Estimated CO₂ saved</p>
            <p className="serif text-7xl font-medium italic leading-none">{m.co2_saved_kg_estimate.toFixed(2)}<span className="text-3xl"> kg</span></p>
            <p className="mt-3"><span className="rounded-full border border-border px-2.5 py-0.5 text-xs text-muted">(estimate)</span></p>
            <p className="mx-auto mt-3 max-w-xs text-xs text-muted">Placeholder emission factors, not audited figures.</p>
          </div>
        </div>
        <p ref={hint} className="eyebrow absolute bottom-4 left-1/2 -translate-x-1/2">Scroll ↓</p>
      </div>
    </div>
  );
}
