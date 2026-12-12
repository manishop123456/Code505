"use client";
/* eslint-disable @next/next/no-img-element -- local blob previews, next/image does not apply */
import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import CameraModal from "./CameraModal";
import type { OrbMode } from "./OrbScene";
import { logItem, predict, shrinkImage } from "@/lib/api";
import { CAT } from "@/lib/theme";
import type { Scan } from "@/lib/types";

const OrbStage = dynamic(() => import("./OrbStage"), { ssr: false, loading: () => <div className="h-full w-full" /> });

const HIDE_BADGE = process.env.NEXT_PUBLIC_HIDE_DEMO_BADGE === "true";

interface Props {
  scan: Scan | null;
  setScan: (s: Scan | null) => void;
  notify: (k: "ok" | "error", t: string) => void;
  onAsk: () => void;
}

export default function ScanScreen({ scan, setScan, notify, onAsk }: Props) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [itemName, setItemName] = useState("");
  const [loggedId, setLoggedId] = useState<string | null>(null);
  const [logging, setLogging] = useState(false);
  const [showTop3, setShowTop3] = useState(false);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const takeRef = useRef<HTMLInputElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);
  const canLive = typeof window !== "undefined" && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia;

  async function handle(file: Blob) {
    setCamera(false);
    const url = URL.createObjectURL(file);
    setPreview(url); setScan(null); setBusy(true); setItemName(""); setChecked({}); setShowTop3(false);
    try {
      const result = await predict(await shrinkImage(file));
      setScan({ previewUrl: url, result });
    } catch (e) {
      setPreview(null);
      notify("error", e instanceof Error ? e.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!scan) return;
    setLogging(true);
    try {
      const r = scan.result;
      await logItem(itemName.trim() || `${CAT[r.category].label} item`, r.category);
      setLoggedId(r.scan_id);
      notify("ok", `Logged as ${CAT[r.category].label.toLowerCase()}. Added to your impact.`);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Could not log item");
    } finally {
      setLogging(false);
    }
  }

  function reset() { setScan(null); setPreview(null); setLoggedId(null); }

  const r = scan?.result;
  const img = scan?.previewUrl ?? preview;
  const clarify = !!r?.needs_clarification;
  const accent = r && !clarify ? CAT[r.category] : null;
  const logged = r && loggedId === r.scan_id;
  const orbMode: OrbMode = busy ? "loading" : r ? (clarify ? "clarify" : "result") : "idle";
  const orbColor = accent?.color ?? "#d9dedb";

  return (
    <div className="space-y-5">
      <header>
        <h1 className="serif text-4xl font-medium leading-none md:text-5xl">Scan an <em className="hl">item</em></h1>
        <p className="mt-3 text-sm text-muted">Take a photo or upload one. We’ll sort it and show the Mumbai disposal steps.</p>
      </header>

      <section className="relative -mx-4 md:mx-0" aria-label="Scan status">
        <div className="h-64 md:h-80"><OrbStage mode={orbMode} color={orbColor} /></div>
        <div className="pointer-events-none -mt-10 text-center" aria-live="polite">
          {orbMode === "result" && accent && r && (
            <div key={r.scan_id} className="fade-up">
              <p className="serif text-5xl font-medium italic" style={{ color: accent.color }}>{accent.label}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted">Confidence {Math.round(r.confidence * 100)}%</p>
            </div>
          )}
          {orbMode === "clarify" && r && (
            <div key={r.scan_id} className="fade-up">
              <p className="serif text-5xl font-medium italic">Not sure yet</p>
              <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted">Confidence {Math.round(r.confidence * 100)}%</p>
            </div>
          )}
          {orbMode === "loading" && <p className="text-xs uppercase tracking-[0.2em] text-muted">Analysing photo…</p>}
        </div>
      </section>

      <input ref={takeRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }} />
      <input ref={uploadRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) handle(f); e.target.value = ""; }} />

      {!img && (
        <div className="rounded-3xl border border-dashed border-border bg-surface p-8 text-center">
          <button onClick={() => (canLive ? setCamera(true) : takeRef.current?.click())}
            className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-[#6FBF73] text-[#060706] transition active:scale-95" aria-label="Take photo">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </button>
          <p className="mt-4 font-medium">Take photo</p>
          <button onClick={() => uploadRef.current?.click()} className="mt-3 text-sm text-muted underline underline-offset-4">or upload from your gallery</button>
        </div>
      )}

      {img && (
        <div className="overflow-hidden rounded-3xl border border-border bg-surface">
          <img src={img} alt="Scanned item" className="max-h-72 w-full object-cover" />
        </div>
      )}

      {busy && (
        <div className="space-y-3" aria-busy="true" aria-label="Analysing photo">
          <div className="skeleton h-24" />
          <div className="skeleton h-6 w-2/3" />
          <div className="skeleton h-6 w-1/2" />
        </div>
      )}

      {r && clarify && (
        <section className="rounded-3xl border border-border bg-surface p-5">
          <p className="serif text-2xl font-medium">Not sure yet — tell the <em className="hl">assistant</em> what it is</p>
          <p className="mt-1 text-sm text-muted">The model’s confidence ({Math.round(r.confidence * 100)}%) is below the threshold, so we won’t guess a category.</p>
          <button onClick={onAsk} className="mt-4 w-full rounded-2xl bg-[#6FBF73] py-3 font-semibold text-[#060706]">Tell the assistant</button>
          <button onClick={reset} className="mt-2 w-full py-2 text-sm text-muted">Scan another</button>
        </section>
      )}

      {r && accent && (
        <>
          <section className="rounded-3xl border p-5" style={{ borderColor: accent.color, background: accent.soft }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="eyebrow">Category</p>
                <p className="text-xl font-semibold" style={{ color: accent.color }}>{accent.label}</p>
                {r.fine_class && <p className="mt-1 text-sm">Item type: {r.fine_class}</p>}
              </div>
              <div className="text-right">
                <p className="eyebrow">Confidence</p>
                <p className="text-xl font-semibold">{Math.round(r.confidence * 100)}%</p>
              </div>
            </div>
            {r.is_dummy_model && !HIDE_BADGE && (
              <span className="mt-3 inline-block rounded-full border border-[#D97757] px-2.5 py-0.5 text-xs text-[#D97757]">demo model — not a real prediction</span>
            )}
            <button onClick={() => setShowTop3((s) => !s)} className="mt-3 block text-sm text-muted underline underline-offset-4">
              {showTop3 ? "Hide" : "Show"} top 3
            </button>
            {showTop3 && (
              <ul className="mt-2 space-y-1 text-sm">
                {r.top3.map((t) => (
                  <li key={t.category} className="flex justify-between"><span>{CAT[t.category].label}</span><span className="text-muted">{(t.confidence * 100).toFixed(1)}%</span></li>
                ))}
              </ul>
            )}
          </section>

          {r.rules?.found && (
            <section className="rounded-3xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="serif text-2xl font-medium">How to <em className="hl">dispose</em></h2>
                {r.rules.needs_verification && <span className="rounded-full bg-[#D97757]/20 px-2 py-0.5 text-xs text-[#D97757]" title={r.rules.verification_notes}>unverified</span>}
              </div>
              <p className="mt-1 text-sm text-muted">{r.rules.item} — bin: <span className="font-semibold text-foreground">{r.rules.bin}</span></p>
              <ul className="mt-4 space-y-2">
                {r.rules.prep_steps?.map((s, i) => (
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-3 text-sm">
                      <input type="checkbox" checked={!!checked[i]} onChange={() => setChecked((c) => ({ ...c, [i]: !c[i] }))} className="mt-0.5 h-5 w-5 shrink-0" style={{ accentColor: accent.color }} />
                      <span className={checked[i] ? "text-muted line-through" : ""}>{s}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {!!r.rules.do?.length && <TipList title="Do" items={r.rules.do} mark="✓" color="#6FBF73" />}
              {!!r.rules.dont?.length && <TipList title="Don’t" items={r.rules.dont} mark="✕" color="#D97757" />}
              {r.rules.needs_verification && <p className="mt-4 text-xs text-muted">Unverified: {r.rules.verification_notes}</p>}
              <p className="mt-3 text-xs text-muted">Source: {r.rules.source}</p>
            </section>
          )}

          <section className="space-y-3">
            {logged ? (
              <button onClick={reset} className="w-full rounded-2xl py-3.5 font-semibold text-[#060706]" style={{ background: accent.color }}>Logged ✓ — scan another</button>
            ) : (
              <>
                <input value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="What is it? (optional, e.g. water bottle)" maxLength={60}
                  className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-muted" />
                <button onClick={confirm} disabled={logging} className="w-full rounded-2xl py-3.5 font-semibold text-[#060706] disabled:opacity-60" style={{ background: accent.color }}>
                  {logging ? "Logging…" : "Confirm & log"}
                </button>
                <div className="flex gap-3">
                  <button onClick={onAsk} className="flex-1 rounded-2xl border border-border py-3 text-sm font-medium">Ask the assistant</button>
                  <button onClick={reset} className="flex-1 rounded-2xl border border-border py-3 text-sm font-medium">Scan another</button>
                </div>
              </>
            )}
          </section>
        </>
      )}

      {camera && <CameraModal onCapture={handle} onClose={() => setCamera(false)} />}
    </div>
  );
}

function TipList({ title, items, mark, color }: { title: string; items: string[]; mark: string; color: string }) {
  return (
    <div className="mt-4">
      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color }}>{title}</p>
      <ul className="mt-1 space-y-1 text-sm">
        {items.map((t, i) => <li key={i} className="flex gap-2"><span style={{ color }}>{mark}</span>{t}</li>)}
      </ul>
    </div>
  );
}
