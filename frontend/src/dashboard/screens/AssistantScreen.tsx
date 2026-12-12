import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  BatteryCharging,
  CheckCircle2,
  Globe,
  MapPin,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { describeError, logDisposal, sendChatMessage } from '../../api/client';
import { SafeMarkdown } from '../components/SafeMarkdown';
import { ScannerOrb } from '../components/ScannerOrb';
import { CATEGORY_THEME } from '../components/categoryStyles';
import {
  BackendHealth,
  DashboardChatMessage,
  DisposalRule,
  PredictResponse,
  SupportedLanguage,
  WasteStreamCategory,
} from '../types';

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SPEECH_LANG_MAP: Record<SupportedLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

interface AssistantScreenProps {
  health: BackendHealth | null;
  activeScan: PredictResponse | null;
  loggedScanIds: string[];
  diversionRate: number;
  language: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  messages: DashboardChatMessage[];
  sessionId: string | null;
  onMessagesChange: React.Dispatch<React.SetStateAction<DashboardChatMessage[]>>;
  onSessionIdChange: (id: string) => void;
  onClarificationResolved: (
    scanId: string,
    finalCategory: WasteStreamCategory,
    rule: DisposalRule | null
  ) => void;
  onDisposalLogged: (scan: PredictResponse) => void;
  onClearScanContext: () => void;
  onNavigateToScan: () => void;
}

const LANGUAGE_LABELS: { code: SupportedLanguage; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

const STARTER_PROMPTS = [
  'How should I dispose of this item?',
  'Why was my photograph classified as recyclable?',
  'Does this material need cleaning?',
  'Can this material be reused?',
  'How do I handle batteries safely?',
  'What happens after recycling?',
];

export const AssistantScreen: React.FC<AssistantScreenProps> = ({
  health,
  activeScan,
  loggedScanIds,
  diversionRate,
  language,
  onLanguageChange,
  messages,
  sessionId,
  onMessagesChange,
  onSessionIdChange,
  onClarificationResolved,
  onDisposalLogged,
  onClearScanContext,
  onNavigateToScan,
}) => {
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [confirmingScanId, setConfirmingScanId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isSending]);

  const kickoffRef = useRef<string | null>(null);
  const scanId = activeScan?.scan_id ?? null;
  const needsClarification = activeScan?.needs_clarification ?? false;
  useEffect(() => {
    if (!scanId || !needsClarification) return;
    if (kickoffRef.current === scanId) return;
    if (messages.some((m) => m.scanId === scanId)) return;
    kickoffRef.current = scanId;
    void sendMessage('Help me work out what this item is.', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanId, needsClarification]);

  const panelChips = (() => {
    if (!activeScan?.needs_clarification) return [] as string[];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === 'assistant' && m.scanId === activeScan.scan_id) return m.chips ?? [];
    }
    return [] as string[];
  })();

  useEffect(() => {
    if (!collectionModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCollectionModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [collectionModalOpen]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const toggleVoiceInput = () => {
    setVoiceNote(null);
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechCtor) {
      setVoiceNote(
        'Voice input is not supported in this browser. Type your question or tap a chip below.'
      );
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = SPEECH_LANG_MAP[language] || 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setVoiceNote('Microphone access was denied. Enable mic permission or type below.');
        } else {
          setVoiceNote('Could not capture audio. Please try again or type your question.');
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNote('Voice input could not start on this device. Please type your question.');
    }
  };

  const sendMessage = async (text: string, silent = false) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    if (!silent) {
      onMessagesChange((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          content: trimmed,
          timestamp: nowTime,
          scanId: activeScan?.scan_id ?? null,
        },
      ]);
    }
    setInput('');
    setIsSending(true);

    try {
      const response = await sendChatMessage(
        trimmed,
        activeScan?.scan_id ?? null,
        sessionId,
        language
      );

      if (response.session_id) {
        onSessionIdChange(response.session_id);
      }

      if (response.resolved && response.final_category && activeScan) {
        onClarificationResolved(
          activeScan.scan_id,
          response.final_category,
          response.rule_detail
        );
      }

      onMessagesChange((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: response.reply,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          scanId: activeScan?.scan_id ?? null,
          chips: response.chips,
          resolved: response.resolved,
          finalCategory: response.final_category,
          rule: response.rule,
          ruleDetail: response.rule_detail,
          provider: response.provider,
        },
      ]);
    } catch (err) {
      onMessagesChange((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: describeError(err),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          scanId: activeScan?.scan_id ?? null,
          error: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleConfirmFromAssistant = async (
    finalCategory: WasteStreamCategory
  ) => {
    if (!activeScan || confirmingScanId) return;
    setConfirmingScanId(activeScan.scan_id);
    const updatedScan: PredictResponse = {
      ...activeScan,
      category: finalCategory,
      needs_clarification: false,
    };
    try {
      await logDisposal({
        scan_id: updatedScan.scan_id,
        category: finalCategory,
        material_name: updatedScan.material_name,
        rule_id: updatedScan.rule_id ?? null,
      });
      onDisposalLogged(updatedScan);
    } catch (err) {
      setVoiceNote(describeError(err));
    } finally {
      setConfirmingScanId(null);
    }
  };

  const activeScanLogged = activeScan
    ? loggedScanIds.includes(activeScan.scan_id)
    : false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/10">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
            <span>AI SUSTAINABILITY AGENT</span>
            <span aria-hidden="true">·</span>
            <span>
              {health?.gemini_enabled
                ? 'HYBRID ADVISORY'
                : 'OFFLINE SUSTAINABILITY AGENT'}
            </span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
            style={{ letterSpacing: '-0.03em' }}
          >
            YOUR SUSTAINABILITY INTELLIGENCE.
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Ask scan-aware disposal questions, resolve low-confidence materials via
            clarification chips, and get Mumbai sorting advice{health?.gemini_enabled ? ' in English, Hindi, or Marathi' : ''}.
          </p>
        </div>

        {/* Language Selector + New Conversation */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl border border-white/10 bg-[#0B0D10]">
            <Globe className="w-3.5 h-3.5 text-zinc-400 mx-2 shrink-0" />
            {LANGUAGE_LABELS.filter((item) => item.code === 'en' || health?.gemini_enabled).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onLanguageChange(item.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  language === item.code
                    ? 'bg-white text-black'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onMessagesChange([]);
                onSessionIdChange('');
              }}
              className="px-3 py-2 rounded-xl border border-white/10 text-xs text-zinc-400 hover:text-white hover:bg-white/[0.05] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Chat
            </button>
          )}
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Active Scan Context & Starter Prompts */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
                ACTIVE SCAN CONTEXT
              </p>
              {activeScan && (
                <button
                  type="button"
                  onClick={onClearScanContext}
                  aria-label="Detach scan context"
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {activeScan ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {activeScan.image_url && (
                    <img
                      src={activeScan.image_url}
                      alt={activeScan.material_name || 'Active scan'}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 rounded-xl object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {activeScan.material_name || activeScan.category}
                    </p>
                    <p
                      className={`text-xs font-medium mt-0.5 ${
                        activeScan.needs_clarification
                          ? 'text-zinc-300'
                          : CATEGORY_THEME[activeScan.category].textClass
                      }`}
                    >
                      {activeScan.needs_clarification
                        ? 'NOT SURE YET · Up to 2 questions'
                        : `${activeScan.category} · ${activeScan.confidence}%`}
                    </p>
                  </div>
                  {activeScan.needs_clarification && (
                    <ScannerOrb state="unsure" size="sm" />
                  )}
                </div>

                {panelChips.length > 0 && (
                    <div className="pt-3 border-t border-white/10 space-y-2">
                      <p className="text-xs text-zinc-300 font-medium">
                        Tap to answer:
                      </p>
                      <div className="flex flex-col gap-1.5">
                        {panelChips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => void sendMessage(chip)}
                            disabled={isSending}
                            className="text-left px-3 py-2 rounded-xl border border-[#D97757]/35 bg-[#D97757]/10 hover:bg-white hover:text-black text-xs text-white transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Analyse a photograph in Smart Scan to link its material context
                  directly into this conversation.
                </p>
                <button
                  type="button"
                  onClick={onNavigateToScan}
                  className="px-3.5 py-2 rounded-xl border border-white/15 text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Open Smart Scan
                </button>
              </div>
            )}
          </div>

          {/* Special-Care Collection Point Finder (Batteries & E-Waste) */}
          <div className="rounded-2xl border border-amber-400/25 bg-amber-500/[0.06] p-5 space-y-3">
            <div className="flex items-start gap-2.5">
              <BatteryCharging className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-200">
                  Batteries & Small E-Waste
                </p>
                <p className="text-xs text-zinc-300 leading-relaxed">
                  Never bin lithium cells or electronics with household wet/dry waste.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCollectionModalOpen(true)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-amber-300/35 bg-amber-400/12 hover:bg-amber-400/20 text-xs font-medium text-amber-200 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              Find a collection point
            </button>
          </div>

          {/* Exact 6 Starter Prompts */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-5 space-y-3">
            <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-400">
              SUGGESTED QUESTIONS
            </p>
            <div className="flex flex-col gap-2">
              {STARTER_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  disabled={isSending}
                  className="text-left px-3.5 py-2.5 rounded-xl border border-white/10 bg-black/35 hover:bg-white/[0.08] text-xs text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Conversation Thread */}
        <div className="lg:col-span-8 rounded-2xl border border-white/10 bg-[#0B0D10] flex flex-col min-h-[560px] max-h-[74vh]">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-14 px-4 space-y-3">
                <p className="text-lg font-medium text-white">
                  Ask anything about waste sorting & circular reuse
                </p>
                <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed">
                  Get clear disposal instructions, cleaning requirements, battery
                  safety steps, and low-confidence scan clarification tailored to your
                  active photograph.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  } gap-1.5`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3.5 ${
                      msg.role === 'user'
                        ? 'bg-white text-black'
                        : 'border border-white/10 bg-[#121519] text-zinc-100'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    ) : (
                      <SafeMarkdown content={msg.content} />
                    )}

                    {/* Resolved Clarification Outcome + Direct Confirm & Log Action */}
                    {msg.resolved && msg.finalCategory && (
                      <div
                        className={`mt-3 rounded-xl border p-3.5 space-y-2.5 ${
                          CATEGORY_THEME[msg.finalCategory].borderClass
                        } ${CATEGORY_THEME[msg.finalCategory].bgClass}`}
                      >
                        <div className="flex items-center gap-2 text-xs font-semibold">
                          <CheckCircle2
                            className={`w-4 h-4 ${
                              CATEGORY_THEME[msg.finalCategory].textClass
                            }`}
                          />
                          <span
                            className={CATEGORY_THEME[msg.finalCategory].textClass}
                          >
                            FINAL CATEGORY · {msg.finalCategory}
                          </span>
                        </div>
                        {msg.ruleDetail && (
                          <p className="text-xs text-zinc-100 leading-relaxed">
                            {msg.ruleDetail.material} · bin: {msg.ruleDetail.bin}
                            {msg.ruleDetail.needs_verification && (
                              <span className="ml-2 text-[10px] font-mono uppercase tracking-wider text-amber-300">
                                unverified
                              </span>
                            )}
                          </p>
                        )}
                        {activeScan && (
                          <button
                            type="button"
                            disabled={
                              activeScanLogged ||
                              confirmingScanId === activeScan.scan_id
                            }
                            onClick={() =>
                              void handleConfirmFromAssistant(msg.finalCategory!)
                            }
                            className={`mt-1 px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                              activeScanLogged
                                ? 'bg-[#6FBF73]/20 text-[#6FBF73] border border-[#6FBF73]/40'
                                : 'bg-[#6FBF73] text-black hover:bg-[#82cf86]'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {activeScanLogged
                              ? 'Disposal Confirmed & Logged'
                              : confirmingScanId === activeScan.scan_id
                                ? 'Logging…'
                                : 'Confirm & Log Disposal'}
                          </button>
                        )}
                      </div>
                    )}

                    {/* Contextual Collection Point Button on Battery / E-Waste replies */}
                    {msg.role === 'assistant' &&
                      /batter|e-waste|lithium|special care|electronics|बैटरी|बॅटरी/i.test(
                        msg.content
                      ) && (
                        <div className="mt-3 pt-3 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => setCollectionModalOpen(true)}
                            className="px-3.5 py-2 rounded-xl border border-amber-300/35 bg-amber-400/12 hover:bg-amber-400/20 text-xs font-medium text-amber-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            Find a collection point
                          </button>
                        </div>
                      )}

                    {/* Tappable Clarification / Follow-Up Chips */}
                    {msg.chips && msg.chips.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                        {msg.chips.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => void sendMessage(chip)}
                            disabled={isSending}
                            className="px-3 py-1.5 rounded-lg border border-white/20 bg-white/[0.05] hover:bg-white hover:text-black text-xs font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <span className="text-[11px] text-zinc-400 px-1 tabular-nums">
                    {msg.timestamp}
                  </span>
                </motion.div>
              ))
            )}

            {/* Animated 3-dot Typing Indicator */}
            {isSending && (
              <div className="flex items-start">
                <div className="rounded-2xl border border-white/10 bg-[#121519] px-4 py-3.5 flex items-center gap-1.5">
                  {[0, 1, 2].map((dot) => (
                    <motion.span
                      key={dot}
                      className="w-1.5 h-1.5 rounded-full bg-[#6FBF73]"
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{
                        duration: 0.9,
                        repeat: Infinity,
                        delay: dot * 0.16,
                      }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Composer with Mic Button */}
          <div className="p-4 border-t border-white/10 space-y-2">
            {voiceNote && (
              <p className="text-[11px] text-amber-300 px-1">{voiceNote}</p>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2"
            >
              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label={isListening ? 'Stop voice input' : 'Speak your question'}
                title={
                  isListening
                    ? 'Listening… tap to stop'
                    : `Voice input (${SPEECH_LANG_MAP[language]})`
                }
                className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isListening
                    ? 'border-[#D97757] bg-[#D97757]/20 text-[#D97757] animate-pulse'
                    : 'border-white/15 bg-black text-zinc-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label="Message the assistant"
                placeholder={
                  isListening
                    ? 'Listening… speak now'
                    : activeScan
                      ? `Ask about ${activeScan.material_name || activeScan.category}…`
                      : 'Ask about disposal steps, cleaning, reuse, or batteries…'
                }
                className="flex-1 rounded-xl border border-white/15 bg-black px-4 py-3 text-sm text-white placeholder:text-zinc-400 focus:outline-none focus:border-white/40"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                aria-label="Send message"
                className="w-11 h-11 rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Find a Collection Point Modal (Honest Authorized E-Waste / Battery Guidance) */}
      <AnimatePresence>
        {collectionModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setCollectionModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B0D10] overflow-hidden shadow-2xl"
            >
              <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-amber-300" />
                  <div>
                    <p className="text-[11px] font-medium tracking-[0.14em] text-amber-300">
                      SPECIAL CARE · BATTERIES & E-WASTE
                    </p>
                    <h2 className="text-base font-semibold text-white">
                      Find a Collection Point
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setCollectionModalOpen(false)}
                  aria-label="Close collection point guide"
                  className="w-9 h-9 rounded-lg border border-white/10 flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs sm:text-sm">
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-amber-200">
                      Safe Storage Before Drop-Off
                    </p>
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      Tape exposed battery terminals with clear or electrical tape, keep
                      damaged or swollen lithium batteries in a dry non-metal container,
                      and never place them in household wet or dry bins.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-medium text-zinc-300">
                    Authorized Drop-Off Channels (India / Mumbai)
                  </p>
                  <div className="space-y-2 text-xs text-zinc-300">
                    <div className="p-3 rounded-xl border border-white/10 bg-black/40 space-y-1">
                      <p className="text-white font-medium">
                        1. CPCB / MPCB Authorized E-Waste Recyclers
                      </p>
                      <p className="text-zinc-400 leading-relaxed">
                        Look up currently licensed dismantlers and EPR collection centres
                        for your pin code on the official Central Pollution Control Board
                        (CPCB) or Maharashtra Pollution Control Board (MPCB) directory.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-white/10 bg-black/40 space-y-1">
                      <p className="text-white font-medium">
                        2. Brand & Electronics Store Take-Back Counters
                      </p>
                      <p className="text-zinc-400 leading-relaxed">
                        Major electronics chains and phone/laptop OEM service centres
                        maintain EPR e-waste drop boxes for used batteries, chargers, and
                        small appliances.
                      </p>
                    </div>
                    <div className="p-3 rounded-xl border border-white/10 bg-black/40 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-white font-medium">
                          3. Housing Society & Ward E-Waste Drives
                        </p>
                        <span className="text-[9px] font-mono uppercase tracking-wider text-amber-300">
                          UNVERIFIED SCHEDULE
                        </span>
                      </div>
                      <p className="text-zinc-400 leading-relaxed">
                        Check your housing society noticeboard or local municipal ward
                        office for quarterly hazardous/e-waste collection dates. We do
                        not list unverified street addresses or pickup timings.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setCollectionModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-white text-black text-xs font-semibold hover:bg-zinc-200 cursor-pointer"
                  >
                    Got it
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
