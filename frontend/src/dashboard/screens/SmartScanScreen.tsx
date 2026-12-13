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
  describeError,
  getExplainability,
  logDisposal,
  predictImage,
  submitFeedback,
} from '../../api/client';
import { ScannerOrb } from '../components/ScannerOrb';
import { haptic } from '../v2/env';
import { CATEGORY_THEME } from '../components/categoryStyles';
import sample1 from '../../assets/samples/sample-1.jpg';
import sample2 from '../../assets/samples/sample-2.jpg';
import sample3 from '../../assets/samples/sample-3.jpg';
import sample4 from '../../assets/samples/sample-4.jpg';
import sample5 from '../../assets/samples/sample-5.jpg';
import sample6 from '../../assets/samples/sample-6.jpg';
import {
  BackendHealth,
  DisposalRule,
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
  /** A photo dropped anywhere in the dashboard; scanned once, then consumed. */
  incomingFile?: File | null;
  onIncomingFileConsumed?: () => void;
  onClarificationResolved: (
    scanId: string,
    finalCategory: WasteStreamCategory,
    rule: DisposalRule | null
  ) => void;
}

const ANALYSIS_STEPS = [
  'IMAGE CAPTURED',
  'PREPROCESSING',
  'AI CLASSIFICATION',
  'RESULT IDENTIFIED',
  'DISPOSAL GUIDANCE',
] as const;

// Real photos from our held-out test split (prototype use). `expected` is the dataset's own label.
const SAMPLE_PHOTOS = [
  { id: 's1', label: 'Sample 1', src: sample1, expected: 'Organic' },
  { id: 's2', label: 'Sample 2', src: sample2, expected: 'Organic' },
  { id: 's3', label: 'Sample 3', src: sample3, expected: 'Recyclable' },
  { id: 's4', label: 'Sample 4', src: sample4, expected: 'Recyclable' },
  { id: 's5', label: 'Sample 5', src: sample5, expected: 'Non-recyclable' },
  { id: 's6', label: 'Sample 6', src: sample6, expected: 'Recyclable' },
];

export const SmartScanScreen: React.FC<SmartScanScreenProps> = ({
  health,
  activeScan,
  loggedScanIds,
  onScanCompleted,
  onClearActiveScan,
  onDisposalLogged,
  onFeedbackSubmitted,
  onOpenAssistantWithScan,
  incomingFile,
  onIncomingFileConsumed,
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
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  // Log disposal confirmation
  const [isLogging, setIsLogging] = useState(false);
  const [expected, setExpected] = useState<{ scanId: string; label: string } | null>(null);
  const [logToast, setLogToast] = useState<string | null>(null);

  const explainAllowed =
    health?.explain_enabled === true;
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
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        return;
      } catch {
        stopCamera();
        setErrorMessage('Camera access was blocked or is unavailable. Upload a photo instead.');
        return;
      }
    }
    stopCamera();
    setErrorMessage('This browser has no camera access. Upload a photo instead.');
  };

  const captureCameraFrame = async () => {
    if (videoRef.current && videoRef.current.videoWidth > 0) {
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
    setErrorMessage('The camera is not ready yet. Try again in a moment.');
  };

  // Space (handled in DashboardApp) opens the file chooser; Esc closes camera / feedback.
  useEffect(() => {
    const onScan = () => fileInputRef.current?.click();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (cameraOpen) stopCamera();
      setFeedbackOpen(false);
    };
    window.addEventListener('rc:scan', onScan);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('rc:scan', onScan);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraOpen]);

  const handleIncomingFile = async (file: File, expectedLabel: string | null = null) => {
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
      setExpected(expectedLabel ? { scanId: result.scan_id, label: expectedLabel } : null);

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
      const procErr = err as ImageProcessingError;
      if (procErr && typeof procErr === 'object' && 'code' in procErr && typeof procErr.message === 'string') {
        setErrorMessage(procErr.message);
      } else {
        setErrorMessage(describeError(err));
      }
    }
  };

  useEffect(() => {
    if (!incomingFile) return;
    onIncomingFileConsumed?.();
    void handleIncomingFile(incomingFile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingFile]);

  const handleSelectSamplePhoto = async (src: string, label: string, expectedLabel: string) => {
    setErrorMessage(null);
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      await handleIncomingFile(new File([blob], `${label.toLowerCase().replace(' ', '-')}.jpg`, { type: blob.type || 'image/jpeg' }), expectedLabel);
    } catch {
      setErrorMessage('Could not load that sample photo.');
    }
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
          gradCamSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 60);
      }
    } catch (err) {
      setErrorMessage(describeError(err));
    } finally {
      setIsLoadingExplain(false);
    }
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScan || isSubmittingFeedback) return;
    setIsSubmittingFeedback(true);

    try {
      const res = await submitFeedback({
        scan_id: activeScan.scan_id,
        correct_category: selectedCorrection,
      });
      setFeedbackMessage(res.message);
      setFeedbackOpen(false);
      onFeedbackSubmitted();
    } catch (err) {
      setFeedbackMessage(describeError(err));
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
        rule_id: activeScan.rule_id ?? null,
      });
      onDisposalLogged(activeScan);
      haptic([20, 40, 20]);
      setLogToast(
        `Logged: ${res.item}${res.special_care ? ' (special care)' : ''}. CO2 saved so far: ${res.metrics.co2_saved_kg_estimate.toFixed(2)} kg (estimate).`
      );
    } catch (err) {
      setLogToast(describeError(err));
    } finally {
      setIsLogging(false);
    }
  };

  const previewSource = processedImage?.previewUrl || activeScan?.image_url || null;
  const activeTheme = activeScan ? CATEGORY_THEME[activeScan.category] : null;
  const dosList = activeScan?.dos ?? [];
  const dontsList = activeScan?.donts ?? [];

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

        {/* Sample photos (sent to the real model through /predict) */}
        <div className="space-y-1.5">
          <p className="text-[11px] text-zinc-400 lg:text-right">
            Sample photos from our test split (classified by the real model)
          </p>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {SAMPLE_PHOTOS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={isAnalyzing}
                onClick={() => void handleSelectSamplePhoto(p.src, p.label, p.expected)}
                className="flex items-center gap-2 pr-3 rounded-xl text-xs font-medium border border-white/15 bg-[#0B0D10] text-zinc-200 hover:bg-white/10 transition-all whitespace-nowrap cursor-pointer disabled:opacity-50 overflow-hidden"
              >
                <img src={p.src} alt="" className="w-9 h-9 object-cover" />
                {p.label}
              </button>
            ))}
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
                        : 'border-white/15 text-zinc-400'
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
                          : 'text-zinc-400'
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
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />

                <motion.div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 h-[2px] bg-[#6FBF73] shadow-[0_0_22px_4px_rgba(111,191,115,0.7)]"
                  animate={{ top: ['12%', '86%', '12%'] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                />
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
              data-scan-drop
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
                      Supports JPEG, PNG and WebP up to 8 MB, or pick a sample photo above.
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
                        <motion.img
                          key={explainData.heatmap_url}
                          src={explainData.heatmap_url}
                          alt="Grad-CAM attention heatmap"
                          className="absolute inset-0 w-full h-full object-cover mix-blend-screen"
                          initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                          animate={{ opacity: heatmapOpacity / 100, clipPath: 'inset(0 0% 0 0)' }}
                          transition={{ opacity: { duration: 0.3 }, clipPath: { duration: 1.1, ease: [0.16, 1, 0.3, 1] } }}
                        />
                        <motion.div
                          key={`${explainData.heatmap_url}-sweep`}
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 w-[3px] bg-[#6FBF73] shadow-[0_0_26px_6px_rgba(111,191,115,0.8)]"
                          initial={{ left: '0%', opacity: 1 }}
                          animate={{ left: '100%', opacity: 0 }}
                          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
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
                Drop an image, use your camera, or pick a sample photo above.
              </p>
            </div>
          ) : (
            <motion.div
              key={
                activeScan.scan_id +
                activeScan.category +
                String(activeScan.needs_clarification)
              }
              initial={{ opacity: 0, y: 24, scale: 0.97, clipPath: 'inset(0 0 100% 0 round 16px)' }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                clipPath: 'inset(0 0 0% 0 round 16px)',
                transitionEnd: { clipPath: 'none' },
              }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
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
                            {activeScan.material_name || 'Unidentified item'}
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
                    Answer up to 2 tap-to-answer questions in the Assistant so ReChakra can confirm the final bin.
                  </p>

                  <button
                    type="button"
                    onClick={() => onOpenAssistantWithScan(activeScan)}
                    className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-white text-black text-xs sm:text-sm font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Ask Assistant (2 quick tap questions)
                  </button>

                </div>
              ) : (
                <div
                  className="rounded-xl border p-5 space-y-3"
                  style={{
                    borderColor: `${activeTheme?.hex}55`,
                    backgroundColor: activeTheme?.surfaceTint,
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <ScannerOrb
                        state="resolved"
                        category={activeScan.category}
                        size="md"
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
                          <p className="text-sm text-white font-medium">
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

              {expected && expected.scanId === activeScan.scan_id && (
                <p className="font-mono text-[11px] tracking-wider text-zinc-300 -mt-3">
                  EXPECTED (dataset label): <span className="text-white">{expected.label}</span> · MODEL:{' '}
                  <span className="text-white">
                    {activeScan.needs_clarification ? 'NOT SURE, ASKS' : activeScan.category}
                  </span>
                </p>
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
                {activeScan.disposal_guidance && (
                <div>
                  <p className="text-xs text-zinc-400">Disposal Instructions</p>
                  <p className="text-sm text-white leading-relaxed mt-1">
                    {activeScan.disposal_guidance}
                  </p>
                </div>
                )}
              </div>

              {/* Disposal Checklist with explicit UNVERIFIED tags */}
              {activeScan.prep_steps.length > 0 && (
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

              )}

              {/* Reuse suggestion (Gemini only, otherwise hidden) */}
              {activeScan.reuse_tip && health?.gemini_enabled === true && (
                <div className="rounded-xl border border-[#6FBF73]/25 bg-[#6FBF73]/[0.06] p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#6FBF73]">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>Suggestion before you bin it</span>
                  </div>
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">{activeScan.reuse_tip}</p>
                </div>
              )}

              {/* Do and Don't Guidance */}
              {(dosList.length > 0 || dontsList.length > 0) && (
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

              )}

              {/* Prominent CONFIRM & LOG Action + Success Animation */}
              <div className="space-y-3 relative">
                {isLogged && <span aria-hidden="true" className="rc-success-pulse" />}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => void handleConfirmAndLog()}
                  disabled={isLogged || isLogging || activeScan.needs_clarification}
                  className={`rc-mag w-full min-h-[48px] py-3 px-5 rounded-xl text-sm font-semibold tracking-wide transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
                    isLogged
                      ? 'bg-[#6FBF73]/15 border border-[#6FBF73]/50 text-[#6FBF73]'
                      : activeScan.needs_clarification
                        ? 'bg-white/10 text-zinc-400'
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

                {isLogged && (
                  <p className="font-mono text-[11px] tracking-[0.18em] text-[#6FBF73] text-center" role="status">
                    [STATUS: CONTAINED]
                  </p>
                )}
                <p className="text-[11px] text-zinc-400 text-center">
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
