"use client";
/* eslint-disable @next/next/no-img-element -- local blob previews, next/image does not apply */
import { useEffect, useRef, useState } from "react";
import { chat } from "@/lib/api";
import type { ChatMsg, Scan } from "@/lib/types";

const CHIPS = ["What bin does a pizza box go in?", "Is this battery recyclable?", "How are you doing on your recycling today?"];

interface Props {
  msgs: ChatMsg[];
  setMsgs: React.Dispatch<React.SetStateAction<ChatMsg[]>>;
  getSessionId: () => string;
  scan: Scan | null;
  notify: (k: "ok" | "error", t: string) => void;
}

export default function ChatScreen({ msgs, setMsgs, getSessionId, scan, notify }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, busy]);

  async function send(raw: string) {
    const message = raw.trim();
    if (!message || busy) return;
    setText("");
    setMsgs((m) => [...m, { role: "user", text: message }]);
    setBusy(true);
    try {
      const r = await chat(message, getSessionId(), scan?.result.scan_id);
      setMsgs((m) => [...m, { role: "assistant", text: r.reply }]);
    } catch (e) {
      notify("error", e instanceof Error ? e.message : "Chat failed");
      setMsgs((m) => [...m, { role: "assistant", text: "Sorry, I couldn’t reach the server. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100dvh-9.5rem)] flex-col md:min-h-[calc(100dvh-6rem)]">
      <header className="mb-4">
        <h1 className="serif text-4xl font-medium leading-none md:text-5xl">Ask the <em className="hl">assistant</em></h1>
        <p className="mt-3 text-sm text-muted">
          {scan ? "I know about your last scanned item." : "Ask how to dispose of something in Mumbai. I only answer from the rules I have."}
        </p>
      </header>

      <div className="flex-1 space-y-3">
        {msgs.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {CHIPS.map((c) => (
              <button key={c} onClick={() => send(c)} className="rounded-full border border-border bg-surface px-4 py-2 text-left text-sm hover:bg-surface-2">{c}</button>
            ))}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "bg-[#6FBF73] text-[#060706]" : "border border-border bg-surface"}`}>
              {m.imageUrl && <img src={m.imageUrl} alt="Scanned item" className="mb-2 h-32 w-full rounded-xl object-cover" />}
              {m.text}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start" aria-label="Assistant is typing">
            <div className="flex gap-1.5 rounded-2xl border border-border bg-surface px-4 py-3.5"><span className="dot" /><span className="dot" /><span className="dot" /></div>
          </div>
        )}
        <div ref={end} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="sticky bottom-0 -mx-4 mt-4 flex gap-2 bg-background px-4 pb-1 pt-2 md:mx-0 md:px-0">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask about an item or your impact…" maxLength={500}
          className="min-w-0 flex-1 rounded-2xl border border-border bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-muted" />
        <button type="submit" disabled={busy || !text.trim()} className="rounded-2xl bg-[#6FBF73] px-5 font-semibold text-[#060706] disabled:opacity-40">Send</button>
      </form>
    </div>
  );
}
