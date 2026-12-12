import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  Search,
  Upload,
} from 'lucide-react';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import {
  DEMO_SCAN_SAMPLES,
  INITIAL_ASSISTANT_MESSAGES,
  INITIAL_SCAN_HISTORY,
  MATERIAL_GUIDE_ITEMS,
  QUICK_ASSISTANT_PROMPTS,
  generateDemoAssistantReply,
} from '../data/mockData';
import {
  ChatMessage,
  ClarificationOption,
  ScanHistoryRecord,
  ScanSample,
  WasteCategory,
} from '../types';
import { AnimatedNumber } from './AnimatedNumber';
import { CircularEconomyVisualizer } from './CircularEconomyVisualizer';

const CIRCULAR_LOOP = [
  {
    index: '01',
    title: 'Identify',
    summary:
      'Optical material recognition across household biomass, clean dry recyclables, and multi-layer composites with explicit confidence transparency.',
  },
  {
    index: '02',
    title: 'Separate',
    summary:
      'Actionable preparation checklists aligned with Mumbai source-segregation rules—preventing wet-to-dry contamination before collection.',
  },
  {
    index: '03',
    title: 'Recover',
    summary:
      'High-purity streams reach dry recovery centres and housing-society Organic Waste Converters without load rejection.',
  },
  {
    index: '04',
    title: 'Reuse',
    summary:
      'Clean aluminum, PET, kraft board, glass, and composted organics re-enter production cycles instead of landfill layers.',
  },
  {
    index: '05',
    title: 'Repeat',
    summary:
      'Continuous scan history, honest impact metrics, and AI advisory close the loop on everyday material decisions.',
  },
];

const SHOWCASE_PRESET_IDS = [
  'organic-coffee',
  'recyclable-pet-alu',
  'nonrecyclable-cup',
  'ambiguous-pouch',
];

const REVEAL_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const ProjectScrollShowcase: React.FC = () => {
  // Global scroll progress hairline
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  // Parallax chapter ref for circular story
  const storyRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: storyProgress } = useScroll({
    target: storyRef,
    offset: ['start end', 'end start'],
  });
  const storyLineScale = useTransform(storyProgress, [0.1, 0.8], [0, 1]);

  // Interactive Smart Scan state
  const [activeScan, setActiveScan] = useState<ScanSample>(
    DEMO_SCAN_SAMPLES[0]
  );
  const [isScanning, setIsScanning] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [loggedIds, setLoggedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<ScanHistoryRecord[]>(
    INITIAL_SCAN_HISTORY
  );
  const [logFeedback, setLogFeedback] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [cameraSimOpen, setCameraSimOpen] = useState(false);
  const [cameraSimIdx, setCameraSimIdx] = useState(1);
  const [cameraFlash, setCameraFlash] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Interactive Sorting Guide state
  const [guideSearch, setGuideSearch] = useState('');
  const [guideCategory, setGuideCategory] = useState<'ALL' | WasteCategory>(
    'ALL'
  );

  // Interactive Donut focus state
  const [focusedStream, setFocusedStream] = useState<WasteCategory | null>(
    null
  );

  // Interactive Advisory Chat state
  const [messages, setMessages] = useState<ChatMessage[]>(
    INITIAL_ASSISTANT_MESSAGES
  );
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const presets = useMemo(
    () => DEMO_SCAN_SAMPLES.filter((s) => SHOWCASE_PRESET_IDS.includes(s.id)),
    []
  );

  const handleSelectSample = (sample: ScanSample) => {
    setIsScanning(true);
    setCheckedSteps({});
    setLogFeedback(null);
    setActiveScan(sample);
    window.setTimeout(() => setIsScanning(false), 580);
  };

  const ingestDroppedOrPickedFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const lower = file.name.toLowerCase();
    let base = DEMO_SCAN_SAMPLES[1];
    if (lower.includes('coffee') || lower.includes('food') || lower.includes('organic')) {
      base = DEMO_SCAN_SAMPLES[0];
    } else if (lower.includes('cup') || lower.includes('foil') || lower.includes('wrapper')) {
      base = DEMO_SCAN_SAMPLES[2];
    } else if (lower.includes('pouch') || lower.includes('bag')) {
      base = DEMO_SCAN_SAMPLES[3];
    }

    setCameraSimOpen(false);
    handleSelectSample({
      ...base,
      id: `upload-${Date.now()}`,
      title: `Uploaded: ${file.name.replace(/\.[^.]+$/, '')}`,
      materialSummary: `${base.materialSummary} · Demo classification`,
      imageUrl: url,
    });
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) ingestDroppedOrPickedFile(file);
    e.target.value = '';
  };

  const handleDropScanFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) ingestDroppedOrPickedFile(file);
  };

  const handleSimulatedCameraCapture = () => {
    const capturedSample = presets[cameraSimIdx % presets.length] ?? DEMO_SCAN_SAMPLES[0];
    setCameraFlash(true);
    window.setTimeout(() => {
      setCameraFlash(false);
      setCameraSimOpen(false);
      handleSelectSample({
        ...capturedSample,
        id: `cam-sim-${Date.now()}`,
        title: `Camera Capture: ${capturedSample.title}`,
        materialSummary: `${capturedSample.materialSummary} · Simulated camera shutter`,
      });
    }, 240);
  };

  const handleClarify = (opt: ClarificationOption) => {
    setIsScanning(true);
    setCheckedSteps({});
    setLogFeedback(null);
    setActiveScan((prev) => ({
      ...prev,
      id: `${prev.id}-${opt.id}`,
      category: opt.resolvedCategory,
      confidence: opt.resolvedConfidence,
      isLowConfidence: false,
      binName: opt.resolvedBin,
      prepChecklist: opt.resolvedSteps,
      circularTip: opt.resolvedCircularTip,
      materialSummary: `${opt.label} · Manually clarified`,
    }));
    window.setTimeout(() => setIsScanning(false), 500);
  };

  const handleConfirmLog = () => {
    if (loggedIds.includes(activeScan.id) || activeScan.isLowConfidence) return;
    const newRecord: ScanHistoryRecord = {
      id: `session-${Date.now()}`,
      sampleId: activeScan.id,
      title: activeScan.title,
      materialSummary: activeScan.materialSummary,
      imageUrl: activeScan.imageUrl,
      category: activeScan.category,
      confidence: activeScan.confidence,
      binName: activeScan.binName,
      weightKg: activeScan.estimatedWeightKg,
      co2SavedKg: activeScan.co2SavedKg,
      scanDateLabel: `Session · ${new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`,
      status: 'Logged (Session)',
      prepChecklist: activeScan.prepChecklist,
      circularTip: activeScan.circularTip,
      topPredictions: activeScan.topPredictions,
      verificationStatus: activeScan.verificationStatus,
      isSessionRecord: true,
    };

    setLoggedIds((prev) => [...prev, activeScan.id]);
    setHistory((prev) => [newRecord, ...prev]);
    setLogFeedback(
      `Confirmed "${activeScan.title}" — Impact Centre updated live below.`
    );
  };

  const filteredGuide = useMemo(() => {
    const q = guideSearch.trim().toLowerCase();
    return MATERIAL_GUIDE_ITEMS.filter((item) => {
      if (guideCategory !== 'ALL' && item.category !== guideCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.commonExamples.toLowerCase().includes(q) ||
        item.disposalRecommendation.toLowerCase().includes(q)
      );
    }).slice(0, 6);
  }, [guideSearch, guideCategory]);

  const impactStats = useMemo(() => {
    const organic = history.filter((i) => i.category === 'ORGANIC').length;
    const recyclable = history.filter((i) => i.category === 'RECYCLABLE').length;
    const nonRecyclable = history.filter(
      (i) => i.category === 'NON-RECYCLABLE'
    ).length;
    const total = history.length;
    const diverted = organic + recyclable;
    const diversionRate =
      total > 0 ? Math.round((diverted / total) * 1000) / 10 : 0;
    const weightKg = Number(
      history.reduce((s, i) => s + i.weightKg, 0).toFixed(2)
    );
    const co2Kg = Number(
      history.reduce((s, i) => s + i.co2SavedKg, 0).toFixed(2)
    );
    const sessionCount = history.filter((i) => i.isSessionRecord).length;

    return {
      total,
      organic,
      recyclable,
      nonRecyclable,
      diverted,
      diversionRate,
      weightKg,
      co2Kg,
      sessionCount,
    };
  }, [history]);

  // Monochrome donut geometry
  const donutRadius = 68;
  const donutCirc = 2 * Math.PI * donutRadius;
  const donutSegments = useMemo(() => {
    const items: {
      category: WasteCategory;
      label: string;
      count: number;
      stroke: string;
    }[] = [
      {
        category: 'ORGANIC',
        label: 'Organic',
        count: impactStats.organic,
        stroke: '#ffffff',
      },
      {
        category: 'RECYCLABLE',
        label: 'Recyclable',
        count: impactStats.recyclable,
        stroke: 'rgba(255, 255, 255, 0.52)',
      },
      {
        category: 'NON-RECYCLABLE',
        label: 'Non-Recyclable',
        count: impactStats.nonRecyclable,
        stroke: 'rgba(255, 255, 255, 0.22)',
      },
    ];
    let offset = 0;
    return items.map((entry) => {
      const pct =
        impactStats.total > 0 ? (entry.count / impactStats.total) * 100 : 0;
      const len = (pct / 100) * donutCirc;
      const dashOffset = -offset;
      offset += len;
      return {
        ...entry,
        pct: Math.round(pct * 10) / 10,
        len,
        dashOffset,
      };
    });
  }, [impactStats, donutCirc]);

  const activeDonutSeg = focusedStream
    ? donutSegments.find((s) => s.category === focusedStream) ?? null
    : null;

  const sendChatMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isTyping) return;
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: nowTime,
        linkedScanTitle: activeScan.title,
      },
    ]);
    setChatInput('');
    setIsTyping(true);

    window.setTimeout(() => {
      const reply = generateDemoAssistantReply(trimmed, activeScan);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply.content,
          timestamp: nowTime,
          recommendation: reply.recommendation,
        },
      ]);
      setIsTyping(false);
    }, 620);
  };

  const isAlreadyLogged = loggedIds.includes(activeScan.id);

  return (
    <div className="relative bg-black text-white">
      {/* Subtle top scroll progress bar */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] bg-white/75 origin-left z-50 pointer-events-none"
        style={{ scaleX }}
      />

      {/* ============================================================
          CHAPTER 01 — STORY: RECHAKRA AI & THE CIRCULAR JOURNEY
         ============================================================ */}
      <section
        id="story"
        ref={storyRef}
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-16">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.7, ease: REVEAL_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end"
          >
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-300 tracking-wide">
                <span>01 · Story</span>
                <span aria-hidden="true">/</span>
                <span>ReChakra AI · Problem Code505</span>
                <span aria-hidden="true">/</span>
                <span>Team Doctor Doom (TEAM11)</span>
              </div>
              <h2
                className="text-3xl md:text-5xl lg:text-6xl font-normal text-white leading-[1.06]"
                style={{ letterSpacing: '-0.04em' }}
              >
                Turning Waste Into Tomorrow.
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p className="text-base md:text-lg text-gray-300 font-light leading-relaxed">
                ReChakra AI is our environmental intelligence prototype for the
                TRIGON 2.0 Hackathon—combining optical material sensing, Mumbai
                source-segregation guidance, and transparent diversion analytics.
              </p>
            </div>
          </motion.div>

          {/* Interactive 5-Stage Circular Economy Visualizer + Scroll Progress */}
          <div className="space-y-8">
            <div className="relative h-px w-full bg-white/15 overflow-hidden">
              <motion.div
                className="absolute inset-y-0 left-0 right-0 bg-white origin-left"
                style={{ scaleX: storyLineScale }}
              />
            </div>

            <CircularEconomyVisualizer />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {CIRCULAR_LOOP.map((stage, idx) => (
                <motion.div
                  key={stage.index}
                  initial={{ opacity: 0, y: 26 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{
                    duration: 0.65,
                    delay: idx * 0.08,
                    ease: REVEAL_EASE,
                  }}
                  className="liquid-glass border border-white/20 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between text-xs text-gray-300 tabular-nums">
                    <span>{stage.index}</span>
                    {idx < CIRCULAR_LOOP.length - 1 && (
                      <ArrowRight className="w-3.5 h-3.5 text-white/40 hidden lg:block" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-medium tracking-tight text-white">
                      {stage.title}
                    </h3>
                    <p className="text-sm text-gray-300 font-light leading-relaxed">
                      {stage.summary}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 02 — INVESTING IN PRECISION: SMART SCAN STUDIO
         ============================================================ */}
      <section
        id="investing"
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: REVEAL_EASE }}
            className="flex flex-col lg:flex-row lg:items-end justify-between gap-6"
          >
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-300">
                <span>02 · Smart Scan Studio</span>
                <span aria-hidden="true">/</span>
                <span>Demonstration classification data — not live ML output</span>
              </div>
              <h2
                className="text-3xl md:text-5xl font-normal text-white leading-[1.08]"
                style={{ letterSpacing: '-0.04em' }}
              >
                Optical clarity before anything reaches the bin.
              </h2>
            </div>

            {/* Interactive Preset State Switcher */}
            <div className="flex flex-wrap items-center gap-2">
              {presets.map((sample) => {
                const selected =
                  activeScan.id === sample.id ||
                  activeScan.id.startsWith(`${sample.id}-`);
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleSelectSample(sample)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-white text-black'
                        : 'liquid-glass border border-white/20 text-white hover:bg-white/10'
                    }`}
                  >
                    {sample.shortLabel}
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* Split Interactive Scanner */}
          <motion.div
            initial={{ opacity: 0, y: 32 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.75, ease: REVEAL_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* Left: Studio Preview Frame with Drag-and-Drop & Camera Capture Simulation */}
            <div className="lg:col-span-7 space-y-4">
              <div
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={handleDropScanFile}
                className={`liquid-glass border rounded-xl overflow-hidden transition-colors ${
                  isDraggingFile ? 'border-white bg-white/10' : 'border-white/20'
                }`}
              >
                <div className="relative aspect-[4/3] w-full bg-black overflow-hidden">
                  {cameraSimOpen ? (
                    <>
                      <img
                        src={
                          (presets[cameraSimIdx % presets.length] ?? DEMO_SCAN_SAMPLES[0])
                            .imageUrl
                        }
                        alt="Simulated camera viewfinder feed"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-80"
                      />
                      {/* Optical Viewfinder Reticle */}
                      <div className="pointer-events-none absolute inset-6 sm:inset-10 border border-white/30 rounded-xl">
                        <div className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-white rounded-tl-lg" />
                        <div className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-white rounded-tr-lg" />
                        <div className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-white rounded-bl-lg" />
                        <div className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-white rounded-br-lg" />
                      </div>
                      {cameraFlash && (
                        <div className="absolute inset-0 bg-white/85 transition-opacity" />
                      )}
                      <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="text-xs text-gray-300">
                            Simulated Optical Viewfinder · Demo Mode
                          </p>
                          <p className="text-base font-medium text-white mt-0.5">
                            {(presets[cameraSimIdx % presets.length] ?? DEMO_SCAN_SAMPLES[0]).title}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setCameraSimIdx((prev) => (prev + 1) % presets.length)
                            }
                            className="liquid-glass border border-white/25 text-white px-3.5 py-2 rounded-lg text-xs font-medium hover:bg-white/15 cursor-pointer"
                          >
                            Switch Subject
                          </button>
                          <button
                            type="button"
                            onClick={handleSimulatedCameraCapture}
                            className="bg-white text-black px-4 py-2 rounded-lg text-xs font-medium hover:bg-gray-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Capture Frame
                          </button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <img
                        src={activeScan.imageUrl}
                        alt={activeScan.title}
                        referrerPolicy="no-referrer"
                        className={`w-full h-full object-cover transition-all duration-500 ${
                          isScanning ? 'scale-[1.02] opacity-55' : 'scale-100 opacity-100'
                        }`}
                      />

                      {isDraggingFile && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-xs border-2 border-dashed border-white/70 m-3 rounded-xl">
                          <div className="text-center space-y-1 px-6">
                            <p className="text-base font-medium text-white">
                              Drop photograph to classify
                            </p>
                            <p className="text-xs text-gray-300">
                              JPEG, PNG, or WebP demo preview
                            </p>
                          </div>
                        </div>
                      )}

                      {isScanning && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-xs">
                          <div className="liquid-glass border border-white/20 rounded-xl px-6 py-3 text-sm font-light text-white">
                            Analyzing surface material…
                          </div>
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                        <p className="text-xs text-gray-300 truncate">
                          {activeScan.materialSummary}
                        </p>
                        <p className="text-lg md:text-xl font-medium text-white truncate mt-0.5">
                          {activeScan.title}
                        </p>
                      </div>
                    </>
                  )}
                </div>

                <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="liquid-glass border border-white/20 text-white px-4 py-2.5 rounded-lg text-sm font-medium hover:bg-white hover:text-black transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      Upload or Drop Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => setCameraSimOpen((v) => !v)}
                      className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer ${
                        cameraSimOpen
                          ? 'bg-white text-black'
                          : 'liquid-glass border border-white/20 text-white hover:bg-white hover:text-black'
                      }`}
                    >
                      <Camera className="w-4 h-4" />
                      {cameraSimOpen ? 'Close Camera' : 'Simulate Camera'}
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadFile}
                    className="hidden"
                    aria-label="Upload sample photo"
                  />
                  <span className="text-xs text-gray-300">
                    Drag & drop any image onto the frame or launch simulated camera
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Classification Output, Top-3 & Interactive Checklist */}
            <div className="lg:col-span-5 liquid-glass border border-white/20 rounded-xl p-6 space-y-6">
              {/* Category + Confidence */}
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-white/15">
                <div className="space-y-1">
                  <p className="text-xs text-gray-300">
                    {activeScan.isLowConfidence
                      ? 'Uncertainty Warning · Manual Check Needed'
                      : 'Predicted Category (Demo)'}
                  </p>
                  <p
                    className="text-2xl md:text-3xl font-medium text-white"
                    style={{ letterSpacing: '-0.03em' }}
                  >
                    {activeScan.isLowConfidence
                      ? 'LOW CONFIDENCE'
                      : activeScan.category}
                  </p>
                  <p className="text-xs text-gray-300">{activeScan.binName}</p>
                </div>

                <div className="text-right tabular-nums shrink-0">
                  <p className="text-3xl md:text-4xl font-light text-white">
                    {isScanning ? '—' : `${activeScan.confidence}%`}
                  </p>
                  <p className="text-xs text-gray-300">confidence</p>
                </div>
              </div>

              {/* Low-Confidence Clarification Flow */}
              {activeScan.isLowConfidence && activeScan.clarificationOptions && (
                <div className="space-y-3 pb-5 border-b border-white/15">
                  <p className="text-sm text-white font-medium">
                    {activeScan.clarificationQuestion}
                  </p>
                  <div className="space-y-2">
                    {activeScan.clarificationOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleClarify(opt)}
                        className="w-full text-left p-3 rounded-lg border border-white/20 hover:bg-white hover:text-black transition-colors text-xs sm:text-sm cursor-pointer"
                      >
                        <span className="font-medium block">{opt.label}</span>
                        <span className="text-xs opacity-75 block mt-0.5">
                          {opt.detail}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Top Three Predictions */}
              <div className="space-y-3 pb-5 border-b border-white/15">
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span className="text-white font-medium">
                    Top Three Predictions
                  </span>
                  <span>Simulated probabilities</span>
                </div>
                <div className="space-y-2.5">
                  {activeScan.topPredictions.slice(0, 3).map((pred, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-white truncate pr-2">
                          {pred.label}
                        </span>
                        <span className="tabular-nums text-gray-300 shrink-0">
                          {pred.probability}%
                        </span>
                      </div>
                      <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-white rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(4, pred.probability)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preparation Checklist */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <span className="text-white font-medium">
                    Disposal Preparation Checklist
                  </span>
                  <span className="tabular-nums">
                    {activeScan.estimatedWeightKg.toFixed(2)} kg ·{' '}
                    {activeScan.co2SavedKg.toFixed(2)} kg CO₂e*
                  </span>
                </div>

                <div className="space-y-2">
                  {activeScan.prepChecklist.map((step, idx) => {
                    const checked = Boolean(checkedSteps[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setCheckedSteps((prev) => ({
                            ...prev,
                            [idx]: !prev[idx],
                          }))
                        }
                        className="w-full text-left flex items-start gap-3 py-1 text-sm text-gray-300 hover:text-white transition-colors cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            checked
                              ? 'bg-white border-white text-black'
                              : 'border-white/30'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className={checked ? 'line-through opacity-50' : ''}>
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Confirm & Log CTA */}
              <div className="pt-2 space-y-3">
                <button
                  type="button"
                  disabled={
                    isScanning || activeScan.isLowConfidence || isAlreadyLogged
                  }
                  onClick={handleConfirmLog}
                  className={`w-full px-6 py-3 rounded-lg text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 ${
                    isAlreadyLogged
                      ? 'liquid-glass border border-white/25 text-white cursor-default'
                      : activeScan.isLowConfidence
                        ? 'bg-white/10 text-gray-400 cursor-not-allowed'
                        : 'bg-white text-black hover:bg-gray-100 cursor-pointer'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isAlreadyLogged
                    ? 'Logged to Demonstration Impact Ledger'
                    : activeScan.isLowConfidence
                      ? 'Select Material Profile Above First'
                      : 'Confirm & Log Item'}
                </button>

                {logFeedback && (
                  <p className="text-xs text-gray-300 text-center">
                    {logFeedback}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 03 — BUILDING MATERIAL INTELLIGENCE (SORTING GUIDE)
         ============================================================ */}
      <section
        id="building"
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-12">
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: REVEAL_EASE }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end"
          >
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-300">
                <span>03 · Material Intelligence</span>
                <span aria-hidden="true">/</span>
                <span>Mumbai Project Report Rules</span>
              </div>
              <h2
                className="text-3xl md:text-5xl font-normal text-white leading-[1.08]"
                style={{ letterSpacing: '-0.04em' }}
              >
                Verified preparation rules, zero invented bylaws.
              </h2>
            </div>

            <div className="lg:col-span-5">
              <p className="text-sm text-gray-300 font-light leading-relaxed">
                Our original dataset covers Organic and Recyclable classes; the
                third Non-Recyclable class is sourced separately. Entries below
                explicitly distinguish report-aligned guidance from items
                pending local Mumbai BMC confirmation.
              </p>
            </div>
          </motion.div>

          {/* Search & Category Filter Row */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-300 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={guideSearch}
                onChange={(e) => setGuideSearch(e.target.value)}
                placeholder="Search bottles, peels, cardboard, foil pouches…"
                aria-label="Search sorting guide"
                className="w-full liquid-glass border border-white/20 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-gray-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'ALL', label: 'All' },
                  { id: 'ORGANIC', label: 'Organic' },
                  { id: 'RECYCLABLE', label: 'Recyclable' },
                  { id: 'NON-RECYCLABLE', label: 'Non-Recyclable' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setGuideCategory(tab.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    guideCategory === tab.id
                      ? 'bg-white text-black'
                      : 'liquid-glass border border-white/20 text-white hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Monochrome Glass Material Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGuide.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.6,
                  delay: idx * 0.06,
                  ease: REVEAL_EASE,
                }}
                className="liquid-glass border border-white/20 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-gray-300">
                    <span className="font-medium text-white">
                      {item.category}
                    </span>
                    <span>
                      {item.verificationStatus === 'verified'
                        ? 'Report-Aligned'
                        : 'Pending BMC Check'}
                    </span>
                  </div>

                  <h3 className="text-lg font-medium text-white leading-snug">
                    {item.name}
                  </h3>

                  <p className="text-xs text-gray-300 leading-relaxed">
                    {item.disposalRecommendation}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-2 text-xs text-gray-300">
                  <p>
                    <span className="text-white font-medium">Prep: </span>
                    {item.preparationChecklist[0]}
                  </p>
                  <p>
                    <span className="text-white font-medium">Avoid: </span>
                    {item.donts[0]}
                  </p>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          CHAPTER 04 — ADVISORY: IMPACT CENTRE & AI CHAT
         ============================================================ */}
      <section
        id="advisory"
        className="px-6 md:px-12 lg:px-16 py-24 lg:py-32 border-t border-white/10"
      >
        <div className="max-w-7xl mx-auto space-y-16">
          {/* Impact Header + KPI Strip */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: REVEAL_EASE }}
            className="space-y-10"
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-gray-300">
                  <span>04 · Impact Centre &amp; Advisory</span>
                  <span aria-hidden="true">/</span>
                  <span>
                    {impactStats.sessionCount > 0
                      ? `Includes +${impactStats.sessionCount} logged this session`
                      : 'Local demonstration dataset'}
                  </span>
                </div>
                <h2
                  className="text-3xl md:text-5xl font-normal text-white leading-[1.08]"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  Measurable diversion, zero fabricated trends.
                </h2>
              </div>

              <div className="liquid-glass border border-white/20 px-5 py-3 rounded-xl text-xs text-gray-300 max-w-md leading-relaxed">
                CO₂e estimates ({impactStats.co2Kg} kg CO₂e*) are illustrative
                demonstration calculations based on sample weights—not verified
                carbon audits.
              </div>
            </div>

            {/* 4-Column Monochrome Metric Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="liquid-glass border border-white/20 rounded-xl p-6 space-y-1">
                <p className="text-xs text-gray-300">Total Items Sorted</p>
                <p
                  className="text-4xl md:text-5xl font-light text-white tabular-nums"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  <AnimatedNumber value={impactStats.total} durationMs={720} />
                </p>
                <p className="text-xs text-gray-400">Demo + session records</p>
              </div>

              <div className="liquid-glass border border-white/20 rounded-xl p-6 space-y-1">
                <p className="text-xs text-gray-300">Diversion Rate</p>
                <p
                  className="text-4xl md:text-5xl font-light text-white tabular-nums"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  <AnimatedNumber
                    value={impactStats.diversionRate}
                    decimals={1}
                    suffix="%"
                    durationMs={800}
                  />
                </p>
                <p className="text-xs text-gray-400">
                  {impactStats.diverted} of {impactStats.total} diverted
                </p>
              </div>

              <div className="liquid-glass border border-white/20 rounded-xl p-6 space-y-1">
                <p className="text-xs text-gray-300">Sample Mass Diverted</p>
                <p
                  className="text-4xl md:text-5xl font-light text-white tabular-nums"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  <AnimatedNumber
                    value={impactStats.weightKg}
                    decimals={2}
                    durationMs={840}
                  />
                  <span className="text-lg text-gray-300 ml-1">kg</span>
                </p>
                <p className="text-xs text-gray-400">Demonstration weight</p>
              </div>

              <div className="liquid-glass border border-white/20 rounded-xl p-6 space-y-1">
                <p className="text-xs text-gray-300">Estimated CO₂e*</p>
                <p
                  className="text-4xl md:text-5xl font-light text-white tabular-nums"
                  style={{ letterSpacing: '-0.04em' }}
                >
                  <AnimatedNumber
                    value={impactStats.co2Kg}
                    decimals={2}
                    durationMs={880}
                  />
                  <span className="text-lg text-gray-300 ml-1">kg</span>
                </p>
                <p className="text-xs text-gray-400">Illustrative estimate</p>
              </div>
            </div>
          </motion.div>

          {/* Donut Breakdown + Interactive Advisory Chat */}
          <div
            id="chat"
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch scroll-mt-10"
          >
            {/* Left (5 cols): Monochrome Interactive Donut & Recent History */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.7, ease: REVEAL_EASE }}
              className="lg:col-span-5 liquid-glass border border-white/20 rounded-xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium text-white">
                    Stream Distribution
                  </h3>
                  <p className="text-xs text-gray-300 mt-0.5">
                    Click a stream to inspect its share
                  </p>
                </div>
                {focusedStream && (
                  <button
                    type="button"
                    onClick={() => setFocusedStream(null)}
                    className="text-xs text-white underline underline-offset-4 cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="flex items-center justify-center py-2">
                <div className="relative w-48 h-48">
                  <svg
                    viewBox="0 0 180 180"
                    className="w-full h-full -rotate-90"
                    role="img"
                    aria-label="Category distribution donut chart"
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={donutRadius}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="16"
                    />
                    {donutSegments.map((seg) => {
                      const dimmed =
                        focusedStream !== null &&
                        focusedStream !== seg.category;
                      return (
                        <circle
                          key={seg.category}
                          cx="90"
                          cy="90"
                          r={donutRadius}
                          fill="none"
                          stroke={seg.stroke}
                          strokeWidth={focusedStream === seg.category ? 20 : 16}
                          strokeDasharray={`${Math.max(0, seg.len - 3)} ${donutCirc}`}
                          strokeDashoffset={seg.dashOffset}
                          onClick={() =>
                            setFocusedStream((p) =>
                              p === seg.category ? null : seg.category
                            )
                          }
                          className="cursor-pointer transition-all duration-300"
                          style={{ opacity: dimmed ? 0.25 : 1 }}
                        />
                      );
                    })}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="text-3xl font-light text-white tabular-nums">
                      {activeDonutSeg
                        ? `${activeDonutSeg.pct}%`
                        : `${Math.round(impactStats.diversionRate)}%`}
                    </span>
                    <span className="text-xs text-gray-300 mt-1">
                      {activeDonutSeg ? activeDonutSeg.label : 'Diverted'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="divide-y divide-white/10 border-t border-white/10">
                {donutSegments.map((seg) => (
                  <button
                    key={seg.category}
                    type="button"
                    onClick={() =>
                      setFocusedStream((p) =>
                        p === seg.category ? null : seg.category
                      )
                    }
                    className="w-full py-3 flex items-center justify-between text-sm hover:text-white text-gray-300 transition-colors cursor-pointer"
                  >
                    <span className="font-medium text-white">{seg.label}</span>
                    <span className="tabular-nums text-xs">
                      {seg.count} items · {seg.pct}%
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Right (7 cols): Interactive Sustainability Advisory Chat */}
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.7, delay: 0.1, ease: REVEAL_EASE }}
              className="lg:col-span-7 liquid-glass border border-white/20 rounded-xl flex flex-col min-h-[460px] overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-medium text-white">
                    Sustainability Advisory Chat
                  </h3>
                  <p className="text-xs text-gray-300">
                    Scan context linked · {activeScan.title}
                  </p>
                </div>
                <span className="text-xs text-gray-400">
                  Demonstration responses
                </span>
              </div>

              {/* Quick Prompt Chips */}
              <div className="px-6 py-3 border-b border-white/10 flex flex-wrap gap-2">
                {QUICK_ASSISTANT_PROMPTS.slice(0, 4).map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendChatMessage(prompt)}
                    className="px-3 py-1.5 rounded-lg border border-white/20 text-xs text-gray-300 hover:bg-white hover:text-black transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              {/* Conversation Thread */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[340px]">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isUser ? 'items-end' : 'items-start'
                      }`}
                    >
                      <span className="text-[11px] text-gray-400 mb-1">
                        {isUser ? 'You' : 'ReChakra AI'} · {msg.timestamp}
                      </span>
                      <div
                        className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-white text-black'
                            : 'border border-white/20 bg-black/50 text-gray-200'
                        }`}
                      >
                        <p>{msg.content}</p>
                        {msg.recommendation && (
                          <div className="mt-3 pt-3 border-t border-white/15 space-y-1 text-xs text-gray-300">
                            <p className="text-white font-medium">
                              {msg.recommendation.category} ·{' '}
                              {msg.recommendation.binName}
                            </p>
                            <p>{msg.recommendation.steps[0]}</p>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isTyping && (
                  <div className="text-xs text-gray-400">
                    ReChakra AI is composing guidance…
                  </div>
                )}
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendChatMessage(chatInput);
                }}
                className="p-4 border-t border-white/15 flex items-center gap-3"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask how to sort, clean, or verify a material…"
                  aria-label="Ask sustainability assistant"
                  className="flex-1 bg-black/50 border border-white/20 rounded-lg px-4 py-2.5 text-sm text-white placeholder:text-gray-400 focus:outline-none focus:border-white/50"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim() || isTyping}
                  className="bg-white text-black px-5 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-100 disabled:opacity-40 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                  <span>Send</span>
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Monochrome Closing Footer */}
      <footer className="px-6 md:px-12 lg:px-16 py-12 border-t border-white/15">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-gray-300">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-white font-semibold">VEX</span>
            <span aria-hidden="true">·</span>
            <span>ReChakra AI (Code505)</span>
            <span aria-hidden="true">·</span>
            <span>Team Doctor Doom – TEAM11 · TRIGON 2.0</span>
          </div>
          <div className="flex items-center gap-6">
            <span className="text-gray-400">
              Demonstration data only — not live ML inference.
            </span>
            <a
              href="#top"
              className="text-white hover:text-gray-300 transition-colors whitespace-nowrap"
            >
              Back to top
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
