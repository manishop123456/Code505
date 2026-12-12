"use client";
import { useCallback, useRef, useState } from "react";
import ErrorBoundary from "./ErrorBoundary";
import ScanScreen from "./ScanScreen";
import ChatScreen from "./ChatScreen";
import ImpactScreen from "./ImpactScreen";
import { CAT } from "@/lib/theme";
import type { ChatMsg, Scan } from "@/lib/types";

type Tab = "scan" | "assistant" | "impact";
type Toast = { id: number; kind: "ok" | "error"; text: string };

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "scan", label: "Scan", icon: "M4 8V6a2 2 0 012-2h2M16 4h2a2 2 0 012 2v2M20 16v2a2 2 0 01-2 2h-2M8 20H6a2 2 0 01-2-2v-2M7 12h10" },
  { id: "assistant", label: "Assistant", icon: "M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" },
  { id: "impact", label: "Impact", icon: "M4 20V10M10 20V4M16 20v-8M22 20H2" },
];

export default function AppShell() {
  const [tab, setTab] = useState<Tab>("scan");
  const [scan, setScan] = useState<Scan | null>(null);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const introduced = useRef<string | null>(null);
  const sessionRef = useRef<string>("");
  // created lazily (in an event handler) because random values are not allowed during prerender
  const getSessionId = useCallback(() => (sessionRef.current ||= Math.random().toString(36).slice(2, 10)), []);

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);

  function askAssistant() {
    if (scan && introduced.current !== scan.result.scan_id) {
      introduced.current = scan.result.scan_id;
      const r = scan.result;
      const text = r.needs_clarification
        ? `I scanned this but I'm only ${Math.round(r.confidence * 100)}% sure, which is too low to trust. What is the item? (for example: plastic bottle, banana peel, chips packet)`
        : `I scanned this as ${CAT[r.category].label.toLowerCase()} (${Math.round(r.confidence * 100)}% confidence). Ask me anything about it, or tell me what the item is for exact steps.`;
      setMsgs((m) => [...m, { role: "assistant", text, imageUrl: scan.previewUrl }]);
    }
    setTab("assistant");
  }

  return (
    <div className="flex h-dvh flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface p-5 md:flex">
        <div className="mb-8">
          <p className="serif text-2xl font-medium italic leading-tight">Waste Sorting Agent</p>
          <p className="eyebrow mt-2">Mumbai · SWM Rules 2016</p>
        </div>
        <nav className="flex flex-col gap-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex items-center gap-3 border-l px-3 py-2.5 text-xs font-medium uppercase tracking-[0.2em] transition ${tab === t.id ? "border-foreground text-foreground" : "border-transparent text-muted hover:text-foreground"}`}>
              <Icon d={t.icon} /> {t.label}
            </button>
          ))}
        </nav>
        <p className="eyebrow mt-auto">Team Doctor Doom · TEAM11</p>
      </aside>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-2xl px-4 pb-6 pt-5 md:px-8 md:pt-8">
          <ErrorBoundary key={tab}>
            {tab === "scan" && <ScanScreen scan={scan} setScan={setScan} notify={notify} onAsk={askAssistant} />}
            {tab === "assistant" && <ChatScreen msgs={msgs} setMsgs={setMsgs} getSessionId={getSessionId} scan={scan} notify={notify} />}
            {tab === "impact" && <ImpactScreen notify={notify} onScan={() => setTab("scan")} />}
          </ErrorBoundary>
        </div>
      </main>

      <nav className="flex shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium uppercase tracking-[0.18em] ${tab === t.id ? "text-foreground" : "text-muted"}`}>
            <Icon d={t.icon} /> {t.label}
          </button>
        ))}
      </nav>

      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto max-w-md rounded-xl border px-4 py-3 text-sm shadow-lg"
            style={{ background: "#0c0f0d", borderColor: t.kind === "ok" ? "#6FBF73" : "#D97757" }}>
            {t.text}
          </div>
        ))}
      </div>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
