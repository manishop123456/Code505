import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  Flag,
  Lightbulb,
  MessageSquare,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ApiClientError,
  getExplainability,
  logDisposal,
  predictImage,
  submitFeedback,
} from '../../api/client';
import { ScannerOrb } from '../components/ScannerOrb';
import { CATEGORY_THEME } from '../components/categoryStyles';
import { DEMO_SCAN_PRESETS } from '../data/mumbaiRulesAndFaq';
import {
  BackendHealth,
  ExplainResponse,
  PredictResponse,
  WasteStreamCategory,
} from '../types';
import {
  ImageProcessingError,
  ProcessedImageResult,
  formatFileSize,
  processImageForUpload,
} from '../utils/imageProcessor';

interface SmartScanScreenProps {
  health: BackendHealth | null;
  activeScan: PredictResponse | null;
  loggedScanIds: string[];
  onScanCompleted: (result: PredictResponse) => void;
  onClearActiveScan: () => void;
  onDisposalLogged: (scan: PredictResponse) => void;
  onFeedbackSubmitted: () => void;
  onOpenAssistantWithScan: (scan: PredictResponse) => void;
  onClarificationResolved: (
    scanId: string,
    finalCategory: WasteStreamCategory,
    rule: string | null
  ) => void;
}

const ANALYSIS_STEPS = [
  'IMAGE CAPTURED',
  'PREPROCESSING',
  'AI CLASSIFICATION',
  'RESULT IDENTIFIED',
  'DISPOSAL GUIDANCE',
] as const;

function getDefaultDosDonts(category: WasteStreamCategory): {
  dos: string[];
  donts: string[];
} {
  if (category === 'ORGANIC') {
    return {
      dos: [
        'Drain excess liquids before placing in the Wet stream.',
        'Route to home composting or society Organic Waste Converter if available.',
      ],
      donts: [
        'Do not mix with plastic wrappers, rubber bands, or foil ties.',
        'Do not place wet organics into clean dry paper bins.',
      ],
    };
  }
  if (category === 'RECYCLABLE') {
    return {
      dos: [
        'Empty contents, rinse lightly, and air-dry before placing in Dry waste.',
        'Flatten cartons and bottles gently to save collection space.',
      ],
      donts: [
        'Do not leave food or sugary beverage residue inside containers.',
        'Do not mix oily or wet items with dry paper recyclables.',
      ],
    };
  }
  return {
    dos: [
      'Keep dry and isolate away from clean paper and PET recyclables.',
      'Separate any clean mono-material outer sleeve if removable.',
    ],
    donts: [
      'Do not place foil-lined or PE-coated items into paper recycling.',
      'Do not place batteries or hazardous items into ordinary household bins.',
    ],
  };
}

function getDefaultReuseTip(category: WasteStreamCategory): string {
  if (category === 'ORGANIC') {
    return 'Before you bin it: clean peels and grounds can feed a balcony pot or community compost tumbler instead of leaving your kitchen.';
  }
  if (category === 'RECYCLABLE') {
    return 'Before you bin it: sturdy clean bottles, jars, and cartons can be reused for home storage or dry-goods refills before entering dry recycling.';
  }
  return 'Before you bin it: keep a reusable mug, steel container, or cloth tote handy next time to avoid single-use composite packaging.';
}

const SAMPLE_SHORT_LABELS: Record<string, string> = {
  'preset-organic-01': '1. Coffee Grounds',
  'preset-recyclable-02': '2. PET Bottle',
  'preset-recyclable-03': '3. Shipping Carton',
  'preset-nonrecyclable-04': '4. Lined Coffee Cup',
  'preset-ambiguous-05': '5. Ambiguous Pouch',
};

export const SmartScanScreen: React.FC<SmartScanScreenProps> = ({
  health,
  activeScan,
  loggedScanIds,
  onScanCompleted,
  onClearActiveScan,
  onDisposalLogged,
  onFeedbackSubmitted,
  onOpenAssistantWithScan,
  onClarificationResolved,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const gradCamSectionRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timersRef = useRef<number[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraSimulated, setCameraSimulated] = useState(false);

  // 0..4 index along ANALYSIS_STEPS (-1 when idle with no scan)
  const [analysisStep, setAnalysisStep] = useState<number>(activeScan ? 4 : -1);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [processingStage, setProcessingStage] = useState('');

  const [processedImage, setProcessedImage] =
    useState<ProcessedImageResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Interactive disposal checklist
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  // Grad-CAM "WHAT THE AI SEES"
  const [explainData, setExplainData] = useState<ExplainResponse | null>(null);
  const [isLoadingExplain, setIsLoadingExplain] = useState(false);
  const [heatmapOpacity, setHeatmapOpacity] = useState<number>(68);

  // Feedback ("WRONG? CORRECT IT")
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [selectedCorrection, setSelectedCorrection] =
    useState<WasteStreamCategory>('RECYCLABLE');
  const [feedbackNote, setFeedbackNote] = useState('');
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Log disposal confirmation
  const [isLogging, setIsLogging] = useState(false);
  const [logToast, setLogToast] = useState<string | null>(null);

  const explainAllowed =
    (health?.explain_enabled ?? true) && activeScan?.explain_enabled !== false;
  const isLogged = activeScan ? loggedScanIds.includes(activeScan.scan_id) : false;

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraSimulated(false);
  };

  const openCamera = async () => {
    setErrorMessage(null);
    setCameraOpen(true);

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        streamRef.current = stream;
        setCameraSimulated(false);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        return;
      } catch {
        setCameraSimulated(true);
        return;
      }
    }
    setCameraSimulated(true);
  };

  const runGuidedSequence = (onFinish: () => void) => {
    clearTimers();
    setIsAnalyzing(true);
    setAnalysisStep(0);
    setCheckedSteps({});
    setExplainData(null);
    setFeedbackOpen(false);
    setFeedbackMessage(null);
    setLogToast(null);

    timersRef.current.push(
      window.setTimeout(() => setAnalysisStep(1), 240),
      window.setTimeout(() => setAnalysisStep(2), 540),
      window.setTimeout(() => {
        setAnalysisStep(3);
        onFinish();
      }, 900),
      window.setTimeout(() => {
        setAnalysisStep(4);
        setIsAnalyzing(false);
      }, 1180)
    );
  };

  const captureCameraFrame = async () => {
    if (!cameraSimulated && videoRef.current && videoRef.current.videoWidth > 0) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', 0.9)
        );
        stopCamera();
        if (blob) {
          await handleIncomingFile(
            new File([blob], `camera-capture-${Date.now()}.jpg`, {
              type: 'image/jpeg',
            })
          );
          return;
        }
      }
    }

    stopCamera();
    handleSelectSamplePreset(DEMO_SCAN_PRESETS[1]);
  };

  const handleIncomingFile = async (file: File) => {
    setErrorMessage(null);
    setCheckedSteps({});
    setExplainData(null);
    setFeedbackOpen(false);
    setFeedbackMessage(null);
    setLogToast(null);

    setIsAnalyzing(true);
    setAnalysisStep(0);
    setProcessingStage('Validating & resizing photograph');

    try {
      const processed = await processImageForUpload(file, (_pct, stage) => {
        setProcessingStage(stage);
      });
      setProcessedImage(processed);
      setAnalysisStep(1);
      setProcessingStage('Running MobileNetV3-Large inference');

      setAnalysisStep(2);
      const result = await predictImage(processed.file, processed.previewUrl);

      timersRef.current.push(
        window.setTimeout(() => {
          setAnalysisStep(3);
          onScanCompleted(result);
        }, 380),
        window.setTimeout(() => {
          setAnalysisStep(4);
          setIsAnalyzing(false);
          setProcessingStage('');
        }, 700)
      );
    } catch (err) {
      setIsAnalyzing(false);
      setProcessingStage('');
      setAnalysisStep(activeScan ? 4 : -1);
      if (err instanceof ApiClientError) {
        setErrorMessage(err.info.message);
      } else {
        const procErr = err as ImageProcessingError;
        setErrorMessage(procErr?.message || 'Unable to process this image file.');
      }
    }
  };

  const handleSelectSamplePreset = (preset: PredictResponse) => {
    setErrorMessage(null);
    if (processedImage?.previewUrl) {
      URL.revokeObjectURL(processedImage.previewUrl);
    }
    setProcessedImage(null);
    runGuidedSequence(() => {
      onScanCompleted({
        ...preset,
        scan_id: `${preset.scan_id}-${Date.now().toString().slice(-4)}`,
        created_at: new Date().toISOString(),
      });
    });
  };

  const handleRemoveImage = () => {
    clearTimers();
    if (processedImage?.previewUrl) {
      URL.revokeObjectURL(processedImage.previewUrl);
    }
    setProcessedImage(null);
    setExplainData(null);
    setErrorMessage(null);
    setFeedbackOpen(false);
    setFeedbackMessage(null);
    setLogToast(null);
    setAnalysisStep(-1);
    setIsAnalyzing(false);
    onClearActiveScan();
  };

  const handleLoadGradCam = async (shouldScroll = false) => {
    if (!activeScan || !explainAllowed) return;
    setIsLoadingExplain(true);
    try {
      const res = await getExplainability(activeScan.scan_id);
      setExplainData(res);
      if (shouldScroll) {
        window.setTimeout(() => {
          gradCamSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'nearest',
          });
        }, 60);
      }
    } finally {
      setIsLoadingExplain(false);
    }
  };

  const handleInlineClarify = (chip: string) => {
    if (!activeScan) return;
    const lower = chip.toLowerCase();
    const isPlainPaper = lower.includes('plain') || lower.includes('paper inside');
    const resolvedCategory: WasteStreamCategory = isPlainPaper
      ? 'RECYCLABLE'
      : 'NON-RECYCLABLE';
    const resolvedRule = isPlainPaper
      ? 'Flatten uncoated dry kraft paper and place in the Dry recyclable stream.'
      : 'Keep dry and dispose in the Non-Recyclable residual stream so clean paper and PET remain uncontaminated.';

    onClarificationResolved(activeScan.scan_id, resolvedCategory, resolvedRule);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScan || isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);

    try {
      const res = await submitFeedback({
        scan_id: activeScan.scan_id,
        predicted_category: activeScan.category,
        correct_category: selectedCorrection,
        note: feedbackNote.trim() || undefined,
      });
      setFeedbackMessage(res.message);
      setFeedbackOpen(false);
      setFeedbackNote('');
      onFeedbackSubmitted();
    } catch {
      setFeedbackMessage(
        `Correction noted as ${CATEGORY_THEME[selectedCorrection].label}.`
      );
      setFeedbackOpen(false);
      onFeedbackSubmitted();
    } finally {
      setIsSubmittingFeedback(false);
    }
  };

  const handleConfirmAndLog = async () => {
    if (!activeScan || isLogged || isLogging) return;
    setIsLogging(true);
    setLogToast(null);

    try {
      const res = await logDisposal({
        scan_id: activeScan.scan_id,
        category: activeScan.category,
        material_name: activeScan.material_name,
      });
      onDisposalLogged(activeScan);
      setLogToast(res.message);
    } catch {
      onDisposalLogged(activeScan);
      setLogToast('Disposal confirmed and added to your diversion metrics.');
    } finally {
      setIsLogging(false);
    }
  };

  const previewSource = processedImage?.previewUrl || activeScan?.image_url || null;
  const activeTheme = activeScan ? CATEGORY_THEME[activeScan.category] : null;
  const fallbackGuidance = activeScan
    ? getDefaultDosDonts(activeScan.category)
    : null;
  const dosList =
    activeScan?.dos && activeScan.dos.length > 0
      ? activeScan.dos
      : fallbackGuidance?.dos ?? [];
  const dontsList =
    activeScan?.donts && activeScan.donts.length > 0
      ? activeScan.donts
      : fallbackGuidance?.donts ?? [];

  return (
    <div className="space-y-7">
      {/* Header + Representative Waste Sample Selector */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/10">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#8FA895]">
            <span>SMART SCAN STUDIO</span>
            <span aria-hidden="true">·</span>
            <span>MOBILENETV3-LARGE</span>
          </div>
          <h1
            className="text-2xl sm:text-3xl font-semibold tracking-tight text-white"
            style={{ letterSpacing: '-0.03em' }}
          >
            Waste Photograph Analysis
          </h1>
          <p className="text-sm text-zinc-400 max-w-2xl">
            Capture or upload a single waste item to run computer-vision
            classification, inspect Grad-CAM focus regions, and confirm disposal.
          </p>
        </div>

        {/* 5 Built-in Sample Items (Works Without Camera or Wi-Fi) */}
        <div className="space-y-1.5">
          <p className="text-[11px] text-zinc-500 lg:text-right">
            5 sample items (instant offline test)
          </p>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {DEMO_SCAN_PRESETS.map((preset) => {
              const selected =
                activeScan?.image_url === preset.image_url && !processedImage;
              const label =
                SAMPLE_SHORT_LABELS[preset.scan_id] ??
                (preset.needs_clarification
                  ? 'Ambiguous Pouch'
                  : preset.material_name || CATEGORY_THEME[preset.category].short);
              return (
                <button
                  key={preset.scan_id}
                  type="button"
                  onClick={() => handleSelectSamplePreset(preset)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-white text-black border-white'
                      : 'border-white/15 bg-[#0B0D10] text-zinc-200 hover:bg-white/10'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5-Stage Animated Analysis Sequence Bar */}
      <div className="rounded-2xl border border-white/10 bg-[#0B0D10] px-4 py-3.5 overflow-x-auto">
        <div className="flex items-center justify-between gap-2 min-w-[660px]">
          {ANALYSIS_STEPS.map((label, idx) => {
            const reached = analysisStep >= idx;
            const current = analysisStep === idx && isAnalyzing;
            return (
              <React.Fragment key={label}>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-mono flex items-center justify-center border transition-colors ${
                      reached
                        ? 'bg-[#6FBF73] border-[#6FBF73] text-black font-semibold'
                        : 'border-white/15 text-zinc-500'
                    }`}
                  >
                    {reached && !current ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span
                    className={`text-[11px] font-medium tracking-wider transition-colors ${
                      current
                        ? 'text-[#6FBF73]'
                        : reached
                          ? 'text-white'
                          : 'text-zinc-500'
                    }`}
                  >
                    {label}
                  </span>
                </div>
                {idx < ANALYSIS_STEPS.length - 1 && (
                  <div className="flex-1 h-px bg-white/10 min-w-[16px] overflow-hidden">
                    <motion.div
                      className="h-full bg-[#6FBF73]"
                      initial={false}
                      animate={{ width: analysisStep > idx ? '100%' : '0%' }}
                      transition={{ duration: 0.35 }}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Photo Frame / Camera / Controls / Grad-CAM */}
        <div className="lg:col-span-7 space-y-6">
          {cameraOpen ? (
            <div className="rounded-2xl border border-white/15 bg-[#0B0D10] overflow-hidden">
              <div className="relative aspect-[4/3] bg-black flex items-center justify-center overflow-hidden">
                {!cameraSimulated ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src="/src/assets/images/waste_recyclable_bottle_1797064524691.jpg"
                    alt="Optical viewfinder preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-80"
                  />
                )}

                <div className="pointer-events-none absolute inset-8 border border-white/25 rounded-xl">
                  <div className="absolute -top-px -left-px w-6 h-6 border-t-2 border-l-2 border-[#6FBF73] rounded-tl-lg" />
                  <div className="absolute -top-px -right-px w-6 h-6 border-t-2 border-r-2 border-[#6FBF73] rounded-tr-lg" />
                  <div className="absolute -bottom-px -left-px w-6 h-6 border-b-2 border-l-2 border-[#6FBF73] rounded-bl-lg" />
                  <div className="absolute -bottom-px -right-px w-6 h-6 border-b-2 border-r-2 border-[#6FBF73] rounded-br-lg" />
                </div>
              </div>

              <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={stopCamera}
                  className="px-4 py-2 rounded-lg border border-white/15 text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void captureCameraFrame()}
                  className="px-5 py-2.5 rounded-lg bg-white text-black text-sm font-medium hover:bg-zinc-200 transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Capture Photograph
                </button>
              </div>
            </div>
          ) : (
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleIncomingFile(f);
              }}
              className={`rounded-2xl border transition-colors bg-[#0B0D10] overflow-hidden ${
                isDragging
                  ? 'border-[#6FBF73] bg-[#6FBF73]/[0.06]'
                  : 'border-white/10'
              }`}
            >
              {previewSource ? (
                <div className="relative aspect-[4/3] w-full bg-black overflow-hidden">
                  <motion.img
                    key={previewSource}
                    initial={{ opacity: 0.4, scale: 1.02 }}
                    animate={{
                      opacity: isAnalyzing ? 0.52 : 1,
                      scale: 1,
                    }}
                    transition={{ duration: 0.45 }}
                    src={previewSource}
                    alt={activeScan?.material_name || 'Waste sample photograph'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />

                  {/* Animated Scanner Orb + Restrained Glowing Sweep */}
                  {isAnalyzing && (
                    <>
                      <motion.div
                        aria-hidden="true"
                        className="absolute inset-x-0 h-[2px] bg-[#6FBF73] shadow-[0_0_24px_4px_rgba(111,191,115,0.65)]"
                        initial={{ top: '8%' }}
                        animate={{ top: ['8%', '90%', '8%'] }}
                        transition={{
                          duration: 1.4,
                          repeat: Infinity,
                          ease: 'easeInOut',
                        }}
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/55 backdrop-blur-xs">
                        <ScannerOrb
                          state="analyzing"
                          size="md"
                          label={ANALYSIS_STEPS[Math.max(0, analysisStep)]}
                        />
                        {processingStage && (
                          <p className="text-xs text-zinc-300 px-3 py-1 rounded-lg bg-black/60 border border-white/10">
                            {processingStage}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {activeScan && !isAnalyzing && (
                    <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-zinc-300 truncate">
                          {activeScan.needs_clarification
                            ? 'NOT SURE YET · Clarification Needed'
                            : activeTheme?.label}
                        </p>
                        <p className="text-base sm:text-lg font-medium text-white truncate mt-0.5">
                          {activeScan.material_name || activeScan.category}
                        </p>
                      </div>
                      {processedImage && (
                        <span className="text-[11px] font-mono text-zinc-300 shrink-0 tabular-nums">
                          {processedImage.width}×{processedImage.height} ·{' '}
                          {formatFileSize(processedImage.processedSizeBytes)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="aspect-[4/3] w-full flex flex-col items-center justify-center p-8 text-center gap-4">
                  <div className="w-12 h-12 rounded-2xl border border-white/15 bg-white/[0.04] flex items-center justify-center text-[#6FBF73]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-sm">
                    <p className="text-base font-medium text-white">
                      Drop a waste photograph here
                    </p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Supports JPEG, PNG, WebP, and iPhone HEIC up to 8 MB, or select a
                      representative sample above.
                    </p>
                  </div>
                </div>
              )}

              {/* Controls Bar: Upload / Replace / Take / Retake / Remove */}
              <div className="p-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[40px] px-4 py-2 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {previewSource ? 'Replace Image' : 'Upload Image'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void openCamera()}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-white/15 bg-white/[0.04] text-white text-xs font-medium hover:bg-white/10 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#6FBF73]" />
                    {previewSource ? 'Retake Photo' : 'Take Photo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => mobileCameraInputRef.current?.click()}
                    className="sm:hidden min-h-[40px] px-3 py-2 rounded-lg border border-white/15 text-xs text-zinc-200"
                  >
                    iPhone Camera
                  </button>
                  {previewSource && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="min-h-[40px] px-3 py-2 rounded-lg border border-white/10 text-xs text-zinc-400 hover:text-white cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <span className="text-[11px] text-zinc-400">
                  Center one waste item · keep inner lining visible
                </span>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleIncomingFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <input
                  ref={mobileCameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleIncomingFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-[#D97757]/40 bg-[#D97757]/10 p-4 flex items-start gap-2.5 text-xs text-zinc-200">
              <AlertTriangle className="w-4 h-4 text-[#D97757] shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* WHAT THE AI SEES — Side-by-Side Grad-CAM Visual Explanation */}
          {activeScan && explainAllowed && (
            <div
              ref={gradCamSectionRef}
              className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.14em] text-[#8FA895]">
                    EXPLAINABLE VISION · GRAD-CAM
                  </p>
                  <h2 className="text-lg font-medium text-white mt-0.5">
                    WHAT THE AI SEES.
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLoadGradCam(false)}
                  disabled={isLoadingExplain}
                  className="px-4 py-2 rounded-lg border border-white/15 bg-white/[0.04] hover:bg-white/10 text-xs font-medium text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Eye className="w-3.5 h-3.5 text-[#6FBF73]" />
                  {isLoadingExplain
                    ? 'Generating Heatmap…'
                    : explainData
                      ? 'Refresh Attention Map'
                      : 'Reveal Grad-CAM Heatmap'}
                </button>
              </div>

              {explainData ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <p className="text-xs text-zinc-400">Original Photograph</p>
                      <div className="aspect-square rounded-xl overflow-hidden border border-white/10 bg-black">
                        {previewSource && (
                          <img
                            src={previewSource}
                            alt="Original waste photograph"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Grad-CAM Heatmap (448×448)</span>
                        <span className="tabular-nums">{heatmapOpacity}%</span>
                      </div>
                      <div className="relative aspect-square rounded-xl overflow-hidden border border-white/10 bg-black">
                        {previewSource && (
                          <img
                            src={previewSource}
                            alt="Grad-CAM base image"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                        <img
                          src={explainData.heatmap_url}
                          alt="Grad-CAM attention heatmap"
                          className="absolute inset-0 w-full h-full object-cover mix-blend-screen transition-opacity"
                          style={{ opacity: heatmapOpacity / 100 }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-zinc-400">
                    <label htmlFor="smartscan-gradcam-slider" className="shrink-0">
                      Heatmap Intensity
                    </label>
                    <input
                      id="smartscan-gradcam-slider"
                      type="range"
                      min={20}
                      max={100}
                      value={heatmapOpacity}
                      onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
                      className="flex-1 accent-[#6FBF73]"
                    />
                  </div>

                  <p className="text-xs text-zinc-300 leading-relaxed pt-3 border-t border-white/10">
                    {explainData.highlighted_regions}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Click “Reveal Grad-CAM Heatmap” to inspect the exact visual regions
                  MobileNetV3-Large weighted to predict this category.
                </p>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Category Result, Clarification, Checklist, Do/Don't, Confirm & Log */}
        <div className="lg:col-span-5 space-y-6">
          {!activeScan ? (
            <div className="rounded-2xl border border-white/10 bg-[#0B0D10] p-8 text-center space-y-3">
              <p className="text-base font-medium text-white">
                Upload or capture a waste photograph
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Drop an image, use your camera, or pick one of the representative
                waste samples above to start the 5-step classification sequence.
              </p>
            </div>
          ) : (
            <motion.div
              key={
                activeScan.scan_id +
                activeScan.category +
                String(activeScan.needs_clarification)
              }
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border border-white/10 bg-[#0B0D10] p-6 space-y-6"
            >
              {/* Low-Confidence "NOT SURE YET." (Grey Pulsing Orb) OR Distinct Category Identity */}
              {activeScan.needs_clarification ? (
                <div className="rounded-xl border border-zinc-500/40 bg-zinc-900/80 p-5 space-y-4">
                  <div className="flex items-center gap-4">
                    <ScannerOrb state="unsure" size="sm" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold tracking-[0.14em] text-zinc-300">
                            NOT SURE YET.
                          </p>
                          <p className="text-base sm:text-lg font-semibold text-white mt-0.5">
                            {activeScan.material_name || 'Ambiguous Packaging'}
                          </p>
                        </div>
                        <span className="text-2xl font-light text-zinc-300 tabular-nums shrink-0">
                          {activeScan.confidence}%
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Confidence below auto-sort threshold — the orb pulses grey until we verify the material.
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-zinc-200 leading-relaxed border-t border-white/10 pt-3">
                    {activeScan.clarification_prompt ||
                      'Answer up to 2 tap-to-answer questions in the Assistant so ReChakra can confirm the final bin.'}
                  </p>

                  <button
                    type="button"
                    onClick={() => onOpenAssistantWithScan(activeScan)}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-white text-black text-xs sm:text-sm font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Ask Assistant (2 quick tap questions)
                  </button>

                  {activeScan.clarification_chips && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <p className="text-[11px] text-zinc-500">
                        Or quick-resolve right here:
                      </p>
                      {activeScan.clarification_chips.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleInlineClarify(chip)}
                          className="w-full text-left px-3.5 py-2.5 rounded-xl border border-white/15 bg-black/45 hover:bg-white hover:text-black text-xs font-medium text-white transition-colors cursor-pointer"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className="rounded-xl border p-5 space-y-3"
                  style={{
                    borderColor: `${activeTheme?.hex}55`,
                    backgroundColor: activeTheme?.surfaceTint,
                  }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ScannerOrb
                        state="resolved"
                        category={activeScan.category}
                        size="sm"
                      />
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-300">
                          {activeScan.bin_label || activeTheme?.label || 'CLASSIFICATION RESULT'}
                        </p>
                        <p
                          className="text-2xl sm:text-3xl font-semibold tracking-tight"
                          style={{ color: activeTheme?.hex }}
                        >
                          {activeScan.category}
                        </p>
                        {activeScan.material_name && (
                          <p className="text-sm text-white font-medium truncate">
                            {activeScan.material_name}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="text-3xl font-semibold text-white">
                        {activeScan.confidence}%
                      </p>
                      <p className="text-xs text-zinc-300">confidence</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Alternative Predictions */}
              <div className="space-y-3 pb-5 border-b border-white/10">
                <p className="text-xs font-medium text-zinc-400">
                  PREDICTION PROBABILITIES
                </p>
                <div className="space-y-2.5">
                  {activeScan.top_predictions.slice(0, 3).map((pred, idx) => {
                    const pTheme = CATEGORY_THEME[pred.category];
                    return (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-200 truncate pr-2">
                            {pred.label}
                          </span>
                          <span className="tabular-nums text-zinc-400 shrink-0">
                            {pred.probability}%
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <motion.div
                            className="h-full rounded-full"
                            style={{ backgroundColor: pTheme.hex }}
                            initial={{ width: 0 }}
                            animate={{
                              width: `${Math.min(100, pred.probability)}%`,
                            }}
                            transition={{ duration: 0.55, delay: idx * 0.06 }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Disposal Instructions */}
              <div className="space-y-3 pb-5 border-b border-white/10">
                <div>
                  <p className="text-xs text-zinc-400">Visual Analysis</p>
                  <p className="text-sm text-zinc-200 leading-relaxed mt-1">
                    {activeScan.explanation}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-400">Disposal Instructions</p>
                  <p className="text-sm text-white leading-relaxed mt-1">
                    {activeScan.disposal_guidance}
                  </p>
                </div>
              </div>

              {/* Disposal Checklist with explicit UNVERIFIED tags */}
              <div className="space-y-2.5 pb-5 border-b border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-300">
                    Disposal Checklist
                  </p>
                  {activeScan.unverified_guidance !== false && (
                    <span
                      title="Local municipal or housing-society rules may vary by ward."
                      className="text-[10px] font-mono uppercase tracking-[0.12em] text-amber-300 border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 rounded"
                    >
                      UNVERIFIED LOCAL RULE
                    </span>
                  )}
                </div>
                <div className="space-y-2">
                  {activeScan.prep_steps.map((step, idx) => {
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
                        className={`w-full text-left p-3 rounded-xl border transition-colors flex items-start justify-between gap-2.5 cursor-pointer ${
                          checked
                            ? 'border-[#6FBF73]/40 bg-[#6FBF73]/10 text-zinc-200'
                            : 'border-white/10 bg-black/35 text-zinc-300 hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span
                            className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center border shrink-0 ${
                              checked
                                ? 'bg-[#6FBF73] border-[#6FBF73] text-black'
                                : 'border-white/30'
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <span
                            className={`text-xs sm:text-sm leading-snug ${
                              checked ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {step}
                          </span>
                        </div>
                        {activeScan.unverified_guidance !== false && idx === activeScan.prep_steps.length - 1 && (
                          <span className="text-[9px] font-mono uppercase tracking-wider text-amber-300/90 shrink-0 mt-0.5">
                            unverified
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* "Before you bin it" Reuse Tip */}
              <div className="rounded-xl border border-[#6FBF73]/25 bg-[#6FBF73]/[0.06] p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-[#6FBF73]">
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>Before you bin it</span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                  {activeScan.reuse_tip || getDefaultReuseTip(activeScan.category)}
                </p>
              </div>

              {/* Do and Don't Guidance */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-5 border-b border-white/10 text-xs">
                <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-2">
                  <p className="text-[#6FBF73] font-medium">Do</p>
                  {dosList.map((item, i) => (
                    <p key={i} className="text-zinc-300 flex items-start gap-1.5 leading-snug">
                      <Check className="w-3.5 h-3.5 text-[#6FBF73] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </p>
                  ))}
                </div>
                <div className="rounded-xl border border-white/10 bg-black/35 p-3.5 space-y-2">
                  <p className="text-[#D97757] font-medium">Don’t</p>
                  {dontsList.map((item, i) => (
                    <p key={i} className="text-zinc-300 flex items-start gap-1.5 leading-snug">
                      <X className="w-3.5 h-3.5 text-[#D97757] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </p>
                  ))}
                </div>
              </div>

              {/* Prominent CONFIRM & LOG Action + Success Animation */}
              <div className="space-y-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void handleConfirmAndLog()}
                  disabled={isLogged || isLogging || activeScan.needs_clarification}
                  className={`w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-semibold tracking-wide transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
                    isLogged
                      ? 'bg-[#6FBF73]/15 border border-[#6FBF73]/50 text-[#6FBF73]'
                      : activeScan.needs_clarification
                        ? 'bg-white/10 text-zinc-500'
                        : 'bg-[#6FBF73] text-black hover:bg-[#82cf86]'
                  }`}
                >
                  {isLogged ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      DISPOSAL CONFIRMED & LOGGED
                    </>
                  ) : isLogging ? (
                    'RECORDING DISPOSAL…'
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      CONFIRM & LOG.
                    </>
                  )}
                </motion.button>

                <p className="text-[11px] text-zinc-500 text-center">
                  Analysing a photo does not count as disposal until you tap Confirm & Log.
                </p>

                <AnimatePresence>
                  {logToast && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                      className="rounded-xl border border-[#6FBF73]/45 bg-[#6FBF73]/14 px-4 py-3 text-xs text-[#6FBF73] flex items-center gap-2.5"
                    >
                      <motion.span
                        initial={{ scale: 0.5, rotate: -20 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      </motion.span>
                      <span>{logToast}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Result Action Buttons: Wrong? Correct it + What the AI sees (heatmap) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setFeedbackOpen((v) => !v)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D97757]/35 bg-[#D97757]/10 hover:bg-[#D97757]/20 text-xs font-medium text-[#D97757] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    Wrong? Correct it
                  </button>

                  {explainAllowed && (
                    <button
                      type="button"
                      onClick={() => void handleLoadGradCam(true)}
                      disabled={isLoadingExplain}
                      className="min-h-[42px] px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/10 text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#6FBF73]" />
                      {isLoadingExplain ? 'Loading Heatmap…' : 'What the AI sees'}
                    </button>
                  )}
                </div>

                <div className="flex justify-center pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenAssistantWithScan(activeScan)}
                    className="text-xs font-medium text-zinc-400 hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-[#4FA8D8]" />
                    Ask Assistant about this item
                  </button>
                </div>

                {feedbackMessage && (
                  <p className="text-xs text-[#6FBF73] border border-[#6FBF73]/30 bg-[#6FBF73]/10 rounded-lg px-3 py-2">
                    {feedbackMessage}
                  </p>
                )}

                {feedbackOpen && (
                  <form
                    onSubmit={(e) => void handleSubmitFeedback(e)}
                    className="rounded-xl border border-white/15 bg-black/50 p-4 space-y-3"
                  >
                    <p className="text-xs font-medium text-white">
                      Select the accurate waste category
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(['ORGANIC', 'RECYCLABLE', 'NON-RECYCLABLE'] as const).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCorrection(cat)}
                            className={`py-2 px-2 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                              selectedCorrection === cat
                                ? `${CATEGORY_THEME[cat].bgClass} ${CATEGORY_THEME[cat].borderClass} ${CATEGORY_THEME[cat].textClass}`
                                : 'border-white/10 text-zinc-400 hover:text-white'
                            }`}
                          >
                            {CATEGORY_THEME[cat].short}
                          </button>
                        )
                      )}
                    </div>
                    <input
                      type="text"
                      value={feedbackNote}
                      onChange={(e) => setFeedbackNote(e.target.value)}
                      placeholder="Optional note (e.g. foil inner liner)"
                      className="w-full rounded-lg border border-white/15 bg-[#0B0D10] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/40"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setFeedbackOpen(false)}
                        className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSubmittingFeedback}
                        className="px-4 py-1.5 rounded-lg bg-white text-black text-xs font-medium hover:bg-zinc-200 cursor-pointer disabled:opacity-50"
                      >
                        {isSubmittingFeedback ? 'Sending…' : 'Submit Correction'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
};
