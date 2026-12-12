import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Leaf,
  Link2,
  Link2Off,
  Recycle,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_META,
  QUICK_ASSISTANT_PROMPTS,
  generateDemoAssistantReply,
} from '../data/mockData';
import { ChatMessage, ScanSample, WasteCategory } from '../types';
import { ScannerOrb } from './ScannerOrb';

interface AssistantScreenProps {
  activeScan: ScanSample | null;
  messages: ChatMessage[];
  onUpdateMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  onReturnToScan: () => void;
}

const CATEGORY_ICON: Record<
  WasteCategory,
  React.ComponentType<{ className?: string }>
> = {
  ORGANIC: Leaf,
  RECYCLABLE: Recycle,
  'NON-RECYCLABLE': Trash2,
};

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  activeScan,
  messages,
  onUpdateMessages,
  onReturnToScan,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [contextAttached, setContextAttached] = useState(true);
  const [thumbError, setThumbError] = useState(false);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const replyTimerRef = useRef<number | null>(null);

  const linkedScan = contextAttached ? activeScan : null;
  const scanMeta = activeScan ? CATEGORY_META[activeScan.category] : null;
  const ScanCategoryIcon = activeScan
    ? CATEGORY_ICON[activeScan.category]
    : Leaf;

  useEffect(() => {
    setThumbError(false);
  }, [activeScan?.imageUrl]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isTyping]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) {
        window.clearTimeout(replyTimerRef.current);
      }
    };
  }, []);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: formatTimeNow(),
      linkedScanTitle: linkedScan?.title,
    };

    onUpdateMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    replyTimerRef.current = window.setTimeout(() => {
      const reply = generateDemoAssistantReply(trimmed, linkedScan);
      const assistantMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: reply.content,
        timestamp: formatTimeNow(),
        recommendation: reply.recommendation,
      };
      onUpdateMessages((prev) => [...prev, assistantMsg]);
      setIsTyping(false);
    }, 680);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    sendMessage(inputValue);
  };

  const handleClearThread = () => {
    if (replyTimerRef.current) {
      window.clearTimeout(replyTimerRef.current);
    }
    setIsTyping(false);
    onUpdateMessages([]);
  };

  return (
    <section aria-labelledby="assistant-heading" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
            <span className="text-sky-400 font-medium">
              Sustainability AI Assistant
            </span>
            <span aria-hidden="true">·</span>
            <span>Demonstration responses using local circular economy guidance</span>
          </div>
          <h1
            id="assistant-heading"
            className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE] [text-wrap:balance]"
          >
            Context-aware sorting &amp; circular economy advisor
          </h1>
        </div>

        <button
          type="button"
          onClick={handleClearThread}
          disabled={messages.length === 0 && !isTyping}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed border border-white/[0.08] text-xs font-medium text-[#F4F3EE] inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Clear Thread
        </button>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Active Scan Context & Quick Actions */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Scan Context Panel */}
          <div className="surface-panel rounded-2xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/[0.07] flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#F4F3EE]">
                Active Scan Context
              </h2>
              {activeScan && (
                <button
                  type="button"
                  onClick={() => setContextAttached((prev) => !prev)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    contextAttached
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-white/[0.05] text-[#9CB3A6]'
                  }`}
                >
                  {contextAttached ? (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      Linked
                    </>
                  ) : (
                    <>
                      <Link2Off className="w-3.5 h-3.5" />
                      Detached
                    </>
                  )}
                </button>
              )}
            </div>

            {activeScan && scanMeta ? (
              <div
                className={`p-4 sm:p-5 space-y-4 transition-opacity ${
                  contextAttached ? 'opacity-100' : 'opacity-45'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-[#080D0B] border border-white/[0.08] shrink-0 flex items-center justify-center">
                    {!thumbError ? (
                      <img
                        src={activeScan.imageUrl}
                        alt={activeScan.title}
                        referrerPolicy="no-referrer"
                        onError={() => setThumbError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ScanCategoryIcon className={`w-6 h-6 ${scanMeta.textClass}`} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <ScanCategoryIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          activeScan.isLowConfidence
                            ? 'text-amber-400'
                            : scanMeta.textClass
                        }`}
                      />
                      <span
                        className={`font-semibold ${
                          activeScan.isLowConfidence
                            ? 'text-amber-300'
                            : scanMeta.textClass
                        }`}
                      >
                        {activeScan.isLowConfidence
                          ? 'LOW CONFIDENCE'
                          : scanMeta.label}
                      </span>
                      <span aria-hidden="true" className="text-white/20">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[#9CB3A6]">
                        {activeScan.confidence}%
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#F4F3EE] truncate">
                      {activeScan.title}
                    </p>
                    <p className="text-xs text-[#9CB3A6] truncate">
                      {activeScan.binName}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onReturnToScan}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#F4F3EE] inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <ScanLine className="w-3.5 h-3.5 text-emerald-400" />
                  Switch Item in Smart Scan
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-3 text-center">
                <p className="text-xs text-[#9CB3A6]">
                  No image currently loaded in Smart Scan Studio.
                </p>
                <button
                  type="button"
                  onClick={onReturnToScan}
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs font-medium text-emerald-300"
                >
                  Open Smart Scan Studio
                </button>
              </div>
            )}
          </div>

          {/* Suggested Quick Actions */}
          <div className="surface-panel rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#F4F3EE]">
                Suggested Prompts
              </h2>
              <span className="text-[11px] text-[#7D9387]">Quick ask</span>
            </div>

            <div className="space-y-2">
              {QUICK_ASSISTANT_PROMPTS.map((question) => (
                <button
                  key={question}
                  type="button"
                  disabled={isTyping}
                  onClick={() => sendMessage(question)}
                  className="w-full text-left min-h-[42px] px-3.5 py-2.5 rounded-xl bg-[#080D0B] hover:bg-white/[0.05] border border-white/[0.07] hover:border-emerald-400/35 text-xs sm:text-sm text-[#D9E2DC] hover:text-[#F4F3EE] transition-all leading-snug disabled:opacity-50"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Column: Conversational Thread */}
        <div className="lg:col-span-8">
          <div className="surface-panel rounded-2xl flex flex-col min-h-[520px] lg:h-[660px] overflow-hidden">
            {/* Thread Header */}
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F4F3EE] truncate">
                  ReChakra AI Advisor
                </p>
                <p className="text-xs text-[#9CB3A6] truncate mt-0.5">
                  {linkedScan
                    ? `Scan context attached · ${linkedScan.title}`
                    : 'General circular economy guidance · No scan linked'}
                </p>
              </div>
              <span className="text-xs text-[#7D9387] whitespace-nowrap shrink-0">
                Demo responses
              </span>
            </div>

            {/* Messages / Empty State */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5">
              {messages.length === 0 && !isTyping ? (
                <div className="h-full min-h-[340px] flex flex-col items-center justify-center text-center px-3 py-8 max-w-md mx-auto">
                  <ScannerOrb
                    mode={linkedScan ? 'result' : 'idle'}
                    category={linkedScan?.category}
                    size="md"
                  />
                  <h3 className="font-display text-xl font-medium text-[#F4F3EE] mt-5 [text-wrap:balance]">
                    How can I help you sort cleanly today?
                  </h3>
                  <p className="text-xs sm:text-sm text-[#9CB3A6] mt-2 leading-relaxed">
                    {linkedScan
                      ? `Your latest scan (${linkedScan.title}) is linked. Ask why it was classified, whether it needs rinsing, or how to prevent contamination.`
                      : 'Ask any question about Mumbai waste segregation, cleaning prep, or what happens after recycling.'}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                    {QUICK_ASSISTANT_PROMPTS.slice(0, 3).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendMessage(prompt)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-[#F4F3EE] transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <>
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const recMeta = msg.recommendation
                      ? CATEGORY_META[msg.recommendation.category]
                      : null;
                    const RecIcon = msg.recommendation
                      ? CATEGORY_ICON[msg.recommendation.category]
                      : null;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div className="flex items-center gap-2 text-[11px] text-[#7D9387] mb-1.5 px-1">
                          <span>{isUser ? 'You' : 'ReChakra AI'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular">{msg.timestamp}</span>
                        </div>

                        <div
                          className={`max-w-[92%] sm:max-w-[84%] rounded-2xl px-4 py-3.5 text-sm leading-relaxed ${
                            isUser
                              ? 'bg-emerald-500/14 border border-emerald-400/25 text-[#F4F3EE] rounded-br-sm'
                              : 'bg-[#101915] border border-white/[0.08] text-[#E5E7E2] rounded-bl-sm'
                          }`}
                        >
                          <p>{msg.content}</p>

                          {msg.recommendation && recMeta && RecIcon && (
                            <div className="mt-4 pt-3.5 border-t border-white/[0.08] space-y-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="inline-flex items-center gap-1.5 font-semibold">
                                  <RecIcon
                                    className={`w-3.5 h-3.5 ${recMeta.textClass}`}
                                  />
                                  <span className={recMeta.textClass}>
                                    {recMeta.label}
                                  </span>
                                  <span aria-hidden="true" className="text-white/20">
                                    ·
                                  </span>
                                  <span className="text-[#F4F3EE] font-medium">
                                    {msg.recommendation.binName}
                                  </span>
                                </div>

                                {msg.recommendation.verificationStatus && (
                                  <span
                                    className={`inline-flex items-center gap-1 text-[11px] ${
                                      msg.recommendation.verificationStatus ===
                                      'verified'
                                        ? 'text-emerald-400'
                                        : 'text-amber-300'
                                    }`}
                                  >
                                    {msg.recommendation.verificationStatus ===
                                    'verified' ? (
                                      <>
                                        <ShieldCheck className="w-3.5 h-3.5" />
                                        Report-aligned
                                      </>
                                    ) : (
                                      <>
                                        <ShieldAlert className="w-3.5 h-3.5" />
                                        Verify locally
                                      </>
                                    )}
                                  </span>
                                )}
                              </div>

                              <ol className="space-y-1.5">
                                {msg.recommendation.steps.map((step, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2.5 text-xs text-[#D9E2DC] leading-relaxed"
                                  >
                                    <span className="font-mono-tabular text-[#7D9387] shrink-0">
                                      0{idx + 1}.
                                    </span>
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {isTyping && (
                    <div
                      className="flex flex-col items-start"
                      role="status"
                      aria-live="polite"
                    >
                      <span className="text-[11px] text-[#7D9387] mb-1.5 px-1">
                        ReChakra AI · Preparing guidance
                      </span>
                      <div className="rounded-2xl rounded-bl-sm bg-[#101915] border border-white/[0.08] px-4 py-3.5 w-64 space-y-2">
                        <div className="h-2.5 w-4/5 rounded bg-white/[0.1] animate-pulse" />
                        <div className="h-2.5 w-3/5 rounded bg-white/[0.07] animate-pulse" />
                      </div>
                    </div>
                  )}

                  <div ref={threadEndRef} />
                </>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSubmit}
              className="p-3.5 sm:p-4 border-t border-white/[0.07] bg-[#080D0B]"
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask about disposal prep, contamination, or your latest scan…"
                  aria-label="Ask ReChakra AI Assistant"
                  className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#0E1612] border border-white/[0.09] focus:border-emerald-400/50 text-sm text-[#F4F3EE] placeholder:text-[#698074] focus:outline-none transition-colors"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isTyping}
                  aria-label="Send message"
                  className="min-h-[46px] min-w-[46px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/[0.06] disabled:text-[#698074] text-[#04120B] font-semibold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span className="hidden sm:inline text-sm">Send</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};
