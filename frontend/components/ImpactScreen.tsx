"use client";
import { useCallback, useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { getMetrics } from "@/lib/api";
import { CAT, CATEGORIES, NEUTRAL } from "@/lib/theme";
import type { Metrics } from "@/lib/types";

export default function ImpactScreen({ notify, onScan }: { notify: (k: "ok" | "error", t: string) => void; onScan: () => void }) {
  const [m, setM] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setM(await getMetrics()); }
    catch (e) { notify("error", e instanceof Error ? e.message : "Could not load metrics"); }
    finally { setLoading(false); }
  }, [notify]);
  useEffect(() => {
    let live = true;
    getMetrics()
      .then((d) => live && setM(d))
      .catch((e) => live && notify("error", e instanceof Error ? e.message : "Could not load metrics"))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [notify]);

  if (loading && !m) {
    return <div className="space-y-4" aria-busy="true"><div className="skeleton h-40" /><div className="grid grid-cols-3 gap-3"><div className="skeleton h-24" /><div className="skeleton h-24" /><div className="skeleton h-24" /></div><div className="skeleton h-56" /></div>;
  }
  if (!m) {
    return (
      <div className="rounded-3xl border border-border bg-surface p-6 text-center">
        <p className="font-semibold">Couldn’t load your impact</p>
        <button onClick={() => { setLoading(true); load(); }} className="mt-3 rounded-xl bg-surface-2 px-4 py-2 text-sm">Retry</button>
      </div>
    );
  }

  const pct = Math.round(m.diversion_rate * 100);
  const chart = CATEGORIES.map((c) => ({ name: CAT[c].label, value: m.totals[c], color: CAT[c].color }));

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your impact</h1>
          <p className="mt-1 text-sm text-muted">{m.total_items} item{m.total_items === 1 ? "" : "s"} logged</p>
        </div>
        <button onClick={() => { setLoading(true); load(); }} disabled={loading} className="rounded-xl border border-border px-3 py-1.5 text-sm disabled:opacity-50">{loading ? "…" : "Refresh"}</button>
      </header>

      {m.total_items === 0 ? (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-8 text-center">
          <p className="font-semibold">Nothing logged yet</p>
          <p className="mt-1 text-sm text-muted">Scan an item and tap “Confirm & log” to start tracking.</p>
          <button onClick={onScan} className="mt-4 rounded-2xl bg-[#6FBF73] px-5 py-2.5 font-semibold text-[#0B1410]">Scan an item</button>
        </div>
      ) : (
        <>
          <section className="rounded-3xl border border-border bg-surface p-6">
            <p className="text-xs uppercase tracking-wider text-muted">Diversion rate</p>
            <p className="text-6xl font-semibold tracking-tight text-[#6FBF73]">{pct}%</p>
            <p className="mt-2 text-sm text-muted">Share of your logged items that were organic or recyclable instead of going to the non-recyclable bin.</p>
          </section>

          <section className="grid grid-cols-3 gap-3">
            {CATEGORIES.map((c) => (
              <div key={c} className="rounded-2xl border p-4" style={{ borderColor: CAT[c].color, background: CAT[c].soft }}>
                <p className="text-3xl font-semibold" style={{ color: CAT[c].color }}>{m.totals[c]}</p>
                <p className="mt-1 text-xs text-muted">{CAT[c].label}</p>
              </div>
            ))}
          </section>

          <section className="rounded-3xl border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-muted">Estimated CO₂ saved</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-2">
              <span className="text-4xl font-semibold">{m.co2_saved_kg_estimate.toFixed(2)} kg</span>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs" style={{ color: NEUTRAL }}>(estimate)</span>
            </p>
            <p className="mt-2 text-xs text-muted">{m.co2_note}</p>
          </section>

          <section className="rounded-3xl border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-muted">Items by category</p>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chart.filter((d) => d.value > 0)} dataKey="value" nameKey="name" innerRadius="60%" outerRadius="90%" paddingAngle={2} stroke="none">
                    {chart.filter((d) => d.value > 0).map((d) => <Cell key={d.name} fill={d.color} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#121d17", border: "1px solid #25382d", borderRadius: 12, color: "#eef2ee" }} itemStyle={{ color: "#eef2ee" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-surface p-5">
            <p className="mb-3 text-xs uppercase tracking-wider text-muted">Recent items</p>
            <ul className="divide-y divide-border">
              {m.recent.map((r, i) => (
                <li key={i} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT[r.category].color }} />{r.item}</span>
                  <span className="text-xs text-muted">{CAT[r.category].label} · {new Date(r.ts * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
