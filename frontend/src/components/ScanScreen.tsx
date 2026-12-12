import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Leaf,
  MessageSquareText,
  Recycle,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORY_META, DEMO_SCAN_SAMPLES } from '../data/mockData';
import { ClarificationOption, ScanSample, WasteCategory } from '../types';
import { ScannerOrb } from './ScannerOrb';

interface ScanScreenProps {
  activeScan: ScanSample | null;
  onSelectScan: (sample: ScanSample | null) => void;
  onLogItem: (sample: ScanSample, wasClarified?: boolean) => void;
  onAskAssistant: (sample: ScanSample) => void;
  onViewImpact: () => void;
  loggedIds: string[];
  showVerificationBadges: boolean;
  resetSignal: number;
}

const CATEGORY_ICON: Record<
  WasteCategory,
  React.ComponentType<{ className?: string }>
> = {
  ORGANIC: Leaf,
  RECYCLABLE: Recycle,
  'NON-RECYCLABLE': Trash2,
};

const QUICK_SAMPLE_IDS = [
  'organic-coffee',
  'recyclable-pet-alu',
  'nonrecyclable-cup',
  'ambiguous-pouch',
];

export const ScanScreen: React.FC<ScanScreenProps> = ({
  activeScan,
  onSelectScan,
  onLogItem,
  onAskAssistant,
  onViewImpact,
  loggedIds,
  showVerificationBadges,
  resetSignal,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [wasClarified, setWasClarified] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const isAlreadyLogged = activeScan ? loggedIds.includes(activeScan.id) : false;

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
    setCameraError(null);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (scanTimerRef.current) {
        window.clearTimeout(scanTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (resetSignal > 0) {
      stopCamera();
      triggerScanAnimation(DEMO_SCAN_SAMPLES[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetSignal]);

  const triggerScanAnimation = (nextSample: ScanSample) => {
    if (scanTimerRef.current) {
      window.clearTimeout(scanTimerRef.current);
    }
    setImageLoadError(false);
    setCheckedSteps({});
    setWasClarified(false);
    setIsScanning(true);
    onSelectScan(nextSample);

    scanTimerRef.current = window.setTimeout(() => {
      setIsScanning(false);
    }, 900);
  };

  const handleRemoveImage = () => {
    stopCamera();
    if (scanTimerRef.current) {
      window.clearTimeout(scanTimerRef.current);
    }
    setIsScanning(false);
    setCheckedSteps({});
    setWasClarified(false);
    onSelectScan(null);
  };

  const handleOpenCamera = async () => {
    setCameraError(null);
    setIsCameraOpen(true);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Live camera preview is unavailable in this browser context. Press Capture Frame to test with a simulated frame.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraError(
        'Camera permission was not granted. You can still capture a simulated demonstration frame below.'
      );
    }
  };

  const handleCameraCapture = () => {
    let capturedDataUrl: string | null = null;
    if (
      videoRef.current &&
      streamRef.current &&
      videoRef.current.videoWidth > 0
    ) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        capturedDataUrl = canvas.toDataURL('image/jpeg', 0.86);
      }
    }

    stopCamera();

    const currentIdx = activeScan
      ? DEMO_SCAN_SAMPLES.findIndex((s) => s.id === activeScan.id)
      : -1;
    const baseSample =
      DEMO_SCAN_SAMPLES[(currentIdx + 1) % DEMO_SCAN_SAMPLES.length];

    const sampleToRun: ScanSample = capturedDataUrl
      ? {
          ...baseSample,
          id: `captured-${Date.now()}`,
          title: `Captured Frame · ${baseSample.shortLabel} Demo Profile`,
          imageUrl: capturedDataUrl,
        }
      : {
          ...baseSample,
          id: `${baseSample.id}-cam-${Date.now()}`,
        };

    triggerScanAnimation(sampleToRun);
  };

  const processUploadedFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const objectUrl = URL.createObjectURL(file);
    const lower = file.name.toLowerCase();

    let base = DEMO_SCAN_SAMPLES[1]; // Recyclable default demo
    if (
      lower.includes('food') ||
      lower.includes('coffee') ||
      lower.includes('fruit') ||
      lower.includes('peel') ||
      lower.includes('organic')
    ) {
      base = DEMO_SCAN_SAMPLES[0];
    } else if (
      lower.includes('cup') ||
      lower.includes('wrapper') ||
      lower.includes('foil') ||
      lower.includes('trash')
    ) {
      base = DEMO_SCAN_SAMPLES[2];
    } else if (lower.includes('pouch') || lower.includes('bag')) {
      base = DEMO_SCAN_SAMPLES[3];
    } else if (lower.includes('box') || lower.includes('cardboard') || lower.includes('jar')) {
      base = DEMO_SCAN_SAMPLES[5];
    }

    const uploadedSample: ScanSample = {
      ...base,
      id: `upload-${Date.now()}`,
      title: `Uploaded Photo: ${file.name.replace(/\.[^.]+$/, '')}`,
      materialSummary: `${base.materialSummary} · Simulated demo output`,
      imageUrl: objectUrl,
    };

    stopCamera();
    triggerScanAnimation(uploadedSample);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleClarificationSelect = (option: ClarificationOption) => {
    if (!activeScan) return;
    setIsScanning(true);
    setWasClarified(true);
    setCheckedSteps({});

    const updatedSample: ScanSample = {
      ...activeScan,
      id: `${activeScan.id}-${option.id}`,
      category: option.resolvedCategory,
      confidence: option.resolvedConfidence,
      isLowConfidence: false,
      binName: option.resolvedBin,
      prepChecklist: option.resolvedSteps,
      circularTip: option.resolvedCircularTip,
      materialSummary: `${option.label} · User-verified profile`,
      topPredictions: [
        {
          label: option.label,
          category: option.resolvedCategory,
          probability: option.resolvedConfidence,
          note: 'Confirmed via manual material inspection.',
        },
        ...activeScan.topPredictions
          .filter((p) => p.category !== option.resolvedCategory)
          .slice(0, 2)
          .map((p, idx) => ({
            ...p,
            probability: idx === 0 ? Math.max(2, 100 - option.resolvedConfidence - 2) : 2,
          })),
      ],
    };

    if (scanTimerRef.current) {
      window.clearTimeout(scanTimerRef.current);
    }
    onSelectScan(updatedSample);
    scanTimerRef.current = window.setTimeout(() => {
      setIsScanning(false);
    }, 600);
  };

  const toggleStep = (index: number) => {
    setCheckedSteps((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const meta = activeScan ? CATEGORY_META[activeScan.category] : null;
  const CategoryIcon = activeScan ? CATEGORY_ICON[activeScan.category] : Leaf;
  const needsClarification = Boolean(activeScan?.isLowConfidence && !isScanning);
  const orbMode = isScanning
    ? 'scanning'
    : needsClarification
      ? 'clarify'
      : activeScan
        ? 'result'
        : 'idle';

  const quickPresets = DEMO_SCAN_SAMPLES.filter((s) =>
    QUICK_SAMPLE_IDS.includes(s.id)
  );

  return (
    <section aria-labelledby="smart-scan-heading" className="space-y-6">
      {/* Header + Category State Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9CB3A6]">
            <span className="text-emerald-400 font-medium">Smart Scan Studio</span>
            <span aria-hidden="true">·</span>
            <span>Simulated classification prototype — not live ML output</span>
          </div>
          <h1
            id="smart-scan-heading"
            className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#F4F3EE] [text-wrap:balance]"
          >
            Optical material classification &amp; prep verification
          </h1>
        </div>

        {/* Demo Category Preset Switcher */}
        <div
          role="tablist"
          aria-label="Demonstration classification states"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B110E] border border-white/[0.08] overflow-x-auto max-w-full self-start lg:self-auto"
        >
          {quickPresets.map((sample) => {
            const isSelected = Boolean(
              activeScan &&
                (activeScan.id === sample.id ||
                  activeScan.id.startsWith(`${sample.id}-`))
            );
            return (
              <button
                key={sample.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                onClick={() => {
                  stopCamera();
                  triggerScanAnimation(sample);
                }}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 ${
                  isSelected
                    ? 'bg-emerald-500/18 text-emerald-200'
                    : 'text-[#9CB3A6] hover:text-[#F4F3EE]'
                }`}
              >
                {sample.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-Screen Camera Modal on Mobile / Embedded Viewfinder on Desktop */}
      {isCameraOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-[#060908] flex flex-col">
          <div className="px-4 h-14 flex items-center justify-between border-b border-white/[0.08]">
            <span className="font-display text-base font-medium text-[#F4F3EE]">
              Smart Scan Camera
            </span>
            <button
              type="button"
              onClick={stopCamera}
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] text-xs font-medium text-[#F4F3EE] inline-flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              Close
            </button>
          </div>
          <div className="flex-1 relative bg-[#070C0A] flex items-center justify-center overflow-hidden">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraError ? 'hidden' : 'block'}`}
            />
            {cameraError && (
              <div className="px-6 text-center max-w-sm space-y-4">
                <div className="flex justify-center">
                  <ScannerOrb mode="idle" size="md" />
                </div>
                <p className="text-sm text-[#D9E2DC] leading-relaxed">{cameraError}</p>
              </div>
            )}
            <div className="pointer-events-none absolute inset-6 border border-white/20 rounded-2xl" />
          </div>
          <div className="p-5 pb-8 bg-[#080D0B] border-t border-white/[0.08] flex flex-col items-center gap-3">
            <p className="text-xs text-[#9CB3A6]">
              Center one waste item in even lighting
            </p>
            <button
              type="button"
              onClick={handleCameraCapture}
              className="w-full max-w-xs min-h-[52px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4" />
              Capture &amp; Analyze Frame
            </button>
          </div>
        </div>
      )}

      {/* Main Split Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Optical Viewfinder, Camera, Upload & Quality Guidance */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className={`surface-panel rounded-2xl overflow-hidden transition-colors ${
              isDragOver ? 'border-emerald-400/70' : ''
            }`}
          >
            {/* Viewfinder Frame */}
            <div className="relative aspect-[4/3] w-full bg-[#070C0A] overflow-hidden">
              {isCameraOpen ? (
                /* Desktop inline camera viewport */
                <div className="hidden lg:flex relative w-full h-full flex-col items-center justify-center bg-[#070C0A]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover ${cameraError ? 'hidden' : 'block'}`}
                  />
                  {cameraError && (
                    <div className="px-6 py-8 text-center max-w-md space-y-4">
                      <div className="flex justify-center">
                        <ScannerOrb mode="idle" size="md" />
                      </div>
                      <p className="text-sm text-[#D9E2DC] leading-relaxed">
                        {cameraError}
                      </p>
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-[#F4F3EE] text-xs font-medium inline-flex items-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleCameraCapture}
                      className="min-h-[48px] px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <Camera className="w-4 h-4" />
                      Capture Frame
                    </button>
                  </div>
                </div>
              ) : activeScan ? (
                <>
                  {/* Preview Image with Zero-Broken-Image Fallback */}
                  {!imageLoadError ? (
                    <img
                      src={activeScan.imageUrl}
                      alt={activeScan.title}
                      referrerPolicy="no-referrer"
                      onError={() => setImageLoadError(true)}
                      className={`w-full h-full object-cover transition-all duration-500 ${
                        isScanning
                          ? 'scale-[1.02] brightness-70 saturate-90'
                          : 'scale-100 brightness-95'
                      }`}
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#0F1B16] to-[#060908] p-6 text-center">
                      <ScannerOrb mode={orbMode} category={activeScan.category} size="md" />
                      <p className="text-sm font-medium text-[#F4F3EE]">
                        {activeScan.title}
                      </p>
                    </div>
                  )}

                  {/* Measured contrast scrim */}
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060908]/92 via-transparent to-[#060908]/40"
                    aria-hidden="true"
                  />

                  {/* Optical Framing Corner Brackets */}
                  <div
                    className="pointer-events-none absolute inset-4 sm:inset-5"
                    aria-hidden="true"
                  >
                    <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-white/35 rounded-tl-sm" />
                    <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-white/35 rounded-tr-sm" />
                    <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-white/35 rounded-bl-sm" />
                    <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-white/35 rounded-br-sm" />
                  </div>

                  {/* Top-Right Retake & Remove Image Controls */}
                  {!isScanning && (
                    <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-10 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => triggerScanAnimation(activeScan)}
                        className="min-h-[38px] px-3 rounded-xl bg-black/60 hover:bg-black/80 border border-white/15 text-xs font-medium text-[#F4F3EE] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retake
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveImage}
                        aria-label="Remove image"
                        className="min-h-[38px] px-3 rounded-xl bg-black/60 hover:bg-black/80 border border-white/15 text-xs font-medium text-[#D9E2DC] hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <X className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  )}

                  {/* Animated Scanning Sweep + 3D-Inspired Orb */}
                  {isScanning && (
                    <div
                      className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#060908]/50 backdrop-blur-[2px]"
                      role="status"
                      aria-live="polite"
                    >
                      <div
                        className="pointer-events-none absolute inset-x-0 top-0 h-20 animate-scan-sweep"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(16,185,129,0) 0%, rgba(52,211,153,0.22) 78%, rgba(56,189,248,0.62) 100%)',
                          borderBottom: '1px solid rgba(110, 231, 183, 0.85)',
                        }}
                      />
                      <ScannerOrb mode="scanning" size="lg" />
                      <p className="mt-4 text-sm font-medium text-[#F4F3EE]">
                        Inspecting material textures &amp; layers…
                      </p>
                      <p className="mt-1 text-xs text-[#9CB3A6]">
                        Demonstration optical analysis
                      </p>
                    </div>
                  )}

                  {/* Bottom Caption inside viewport */}
                  {!isScanning && (
                    <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                      <p className="text-xs text-[#B7C9BF] truncate">
                        {activeScan.materialSummary}
                      </p>
                      <p className="font-display text-base sm:text-lg font-medium text-[#F4F3EE] truncate mt-0.5">
                        {activeScan.title}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                /* Empty Drag-and-Drop / Upload Canvas when image is removed */
                <div className="w-full h-full flex flex-col items-center justify-center text-center p-6 sm:p-8 space-y-4">
                  <ScannerOrb mode="idle" size="md" />
                  <div className="space-y-1.5 max-w-sm">
                    <p className="font-display text-lg font-medium text-[#F4F3EE]">
                      Drop an image or capture with camera
                    </p>
                    <p className="text-xs sm:text-sm text-[#9CB3A6] leading-relaxed">
                      Upload any photo from your device or choose one of the demonstration
                      samples above to preview classification results.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] text-xs sm:text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <Upload className="w-4 h-4" />
                      Select Photo
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenCamera}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs sm:text-sm font-medium text-[#F4F3EE] inline-flex items-center gap-2"
                    >
                      <Camera className="w-4 h-4" />
                      Open Camera
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Capture Controls & Image Quality Guidance */}
            <div className="p-4 sm:p-5 border-t border-white/[0.07] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={isCameraOpen ? stopCamera : handleOpenCamera}
                    className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 border transition-colors whitespace-nowrap ${
                      isCameraOpen
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.1] text-[#F4F3EE]'
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    {isCameraOpen ? 'Close Camera' : 'Camera Capture'}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-[#F4F3EE] transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" />
                    Upload Photo
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                    aria-label="Upload waste photo"
                  />
                </div>

                {/* Extra quick sample thumbnails */}
                <div className="flex items-center gap-1.5 text-xs text-[#9CB3A6]">
                  <span>More samples:</span>
                  {DEMO_SCAN_SAMPLES.slice(4).map((extra) => (
                    <button
                      key={extra.id}
                      type="button"
                      onClick={() => triggerScanAnimation(extra)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[#D9E2DC] text-xs transition-colors whitespace-nowrap"
                    >
                      {extra.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Image Quality Guidance Bar */}
              <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9CB3A6]">
                <span className="inline-flex items-center gap-1.5 text-[#D9E2DC] font-medium">
                  <Sun className="w-3.5 h-3.5 text-emerald-400" />
                  Image quality guidance:
                </span>
                <span>Even lighting</span>
                <span aria-hidden="true">·</span>
                <span>One item centered</span>
                <span aria-hidden="true">·</span>
                <span>Show inner lining or resin stamp if composite</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Classification Result, Top-3 Predictions, Checklist & Actions */}
        <div className="lg:col-span-5">
          {!activeScan ? (
            <div className="surface-panel rounded-2xl p-6 sm:p-8 text-center space-y-4">
              <div className="flex justify-center">
                <ScannerOrb mode="idle" size="sm" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-lg font-medium text-[#F4F3EE]">
                  Awaiting material image
                </h2>
                <p className="text-xs sm:text-sm text-[#9CB3A6] leading-relaxed">
                  Select a demonstration item or upload a photograph to view predicted
                  categories, top-three probabilities, and preparation steps.
                </p>
              </div>
              <button
                type="button"
                onClick={() => triggerScanAnimation(DEMO_SCAN_SAMPLES[0])}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#F4F3EE]"
              >
                Load Organic Demonstration Sample
              </button>
            </div>
          ) : (
            <div className="surface-panel rounded-2xl overflow-hidden">
              {/* Result Identity Banner */}
              <div
                className={`p-5 sm:p-6 border-b border-white/[0.07] ${
                  needsClarification
                    ? 'bg-amber-500/[0.06]'
                    : activeScan.category === 'ORGANIC'
                      ? 'bg-emerald-500/[0.06]'
                      : activeScan.category === 'RECYCLABLE'
                        ? 'bg-sky-500/[0.06]'
                        : 'bg-amber-500/[0.05]'
                }`}
              >
                <div className="flex items-center gap-4">
                  <ScannerOrb
                    mode={orbMode}
                    category={activeScan.category}
                    size="sm"
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 min-w-0">
                        <CategoryIcon
                          className={`w-4 h-4 shrink-0 ${
                            needsClarification ? 'text-amber-400' : meta!.textClass
                          }`}
                        />
                        <span
                          className={`font-display text-base font-semibold tracking-wide truncate ${
                            needsClarification ? 'text-amber-300' : meta!.textClass
                          }`}
                        >
                          {needsClarification
                            ? 'LOW CONFIDENCE'
                            : meta!.label}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-2xl font-semibold text-[#F4F3EE] shrink-0">
                        {isScanning ? '—' : `${activeScan.confidence}%`}
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          needsClarification ? 'bg-amber-400' : meta!.barClass
                        }`}
                        style={{
                          width: isScanning ? '26%' : `${activeScan.confidence}%`,
                        }}
                      />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9CB3A6]">
                      <span className="truncate">{activeScan.binName}</span>
                      {showVerificationBadges && (
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap ${
                            activeScan.verificationStatus === 'verified'
                              ? 'text-emerald-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {activeScan.verificationStatus === 'verified' ? (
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
                  </div>
                </div>
              </div>

              {/* Low-Confidence Uncertainty Warning & Manual Check */}
              {needsClarification && activeScan.clarificationOptions && (
                <div className="p-5 sm:p-6 border-b border-white/[0.07] bg-amber-500/[0.04] space-y-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-amber-200">
                        Uncertain classification — manual check recommended
                      </h2>
                      <p className="text-xs sm:text-sm text-[#D9E2DC] leading-relaxed">
                        Confidence ({activeScan.confidence}%) is below our safe sorting
                        threshold. Please inspect the material manually rather than guessing,
                        or ask the sustainability assistant.
                      </p>
                    </div>
                  </div>

                  <p className="text-xs font-medium text-[#F4F3EE]">
                    {activeScan.clarificationQuestion}
                  </p>

                  <div className="space-y-2">
                    {activeScan.clarificationOptions.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => handleClarificationSelect(option)}
                        className="w-full text-left min-h-[50px] px-3.5 py-2.5 rounded-xl bg-[#080D0B] hover:bg-white/[0.05] border border-white/[0.09] hover:border-amber-400/45 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-medium text-[#F4F3EE]">
                            {option.label}
                          </span>
                          <ArrowRight className="w-4 h-4 text-[#7D9387] shrink-0" />
                        </div>
                        <p className="text-[11px] text-[#9CB3A6] mt-0.5">
                          {option.detail}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Top Three Predictions */}
              <div className="p-5 sm:p-6 border-b border-white/[0.07] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-semibold text-[#F4F3EE]">
                    Top Three Predictions
                  </h2>
                  <span className="text-[11px] text-[#7D9387]">
                    Demonstration probabilities
                  </span>
                </div>

                {isScanning ? (
                  <div className="space-y-2.5">
                    <div className="h-7 rounded-lg bg-white/[0.05] animate-pulse" />
                    <div className="h-7 rounded-lg bg-white/[0.04] animate-pulse" />
                    <div className="h-7 rounded-lg bg-white/[0.03] animate-pulse" />
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activeScan.topPredictions.slice(0, 3).map((pred, idx) => {
                      const predMeta = CATEGORY_META[pred.category];
                      return (
                        <div key={idx} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="text-[#F4F3EE] font-medium truncate">
                              {pred.label}
                            </span>
                            <span
                              className={`font-mono-tabular font-semibold shrink-0 ${predMeta.textClass}`}
                            >
                              {pred.probability}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${predMeta.barClass}`}
                              style={{ width: `${Math.max(3, pred.probability)}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-[#7D9387] leading-snug">
                            {pred.note}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Interactive Disposal Preparation Checklist */}
              <div className="p-5 sm:p-6 border-b border-white/[0.07] space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-semibold text-[#F4F3EE]">
                    Disposal Preparation Checklist
                  </h2>
                  <span className="font-mono-tabular text-[11px] text-[#9CB3A6]">
                    Est. {activeScan.estimatedWeightKg.toFixed(2)} kg ·{' '}
                    {activeScan.co2SavedKg.toFixed(2)} kg CO₂e*
                  </span>
                </div>

                <div className="space-y-2">
                  {activeScan.prepChecklist.map((step, idx) => {
                    const isChecked = Boolean(checkedSteps[idx]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleStep(idx)}
                        className="w-full text-left flex items-start gap-3 py-1.5 rounded-lg hover:bg-white/[0.025] transition-colors"
                      >
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            isChecked
                              ? 'bg-emerald-500 border-emerald-400 text-[#04120B]'
                              : 'border-white/20 bg-white/[0.03]'
                          }`}
                        >
                          {isChecked && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <span
                          className={`text-xs sm:text-sm leading-relaxed transition-colors ${
                            isChecked
                              ? 'text-[#7D9387] line-through'
                              : 'text-[#D9E2DC]'
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <p className="pt-2.5 border-t border-white/[0.06] text-xs text-[#9CB3A6] leading-relaxed">
                  <span className="text-[#F4F3EE] font-medium">Circular insight: </span>
                  {activeScan.circularTip}
                </p>
              </div>

              {/* Confirm & Log + Ask Assistant Footer */}
              <div className="p-5 sm:p-6 space-y-3">
                <button
                  type="button"
                  disabled={isScanning || needsClarification || isAlreadyLogged}
                  onClick={() => onLogItem(activeScan, wasClarified)}
                  className={`w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/80 ${
                    isAlreadyLogged
                      ? 'bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 cursor-default'
                      : needsClarification || isScanning
                        ? 'bg-white/[0.06] text-[#7D9387] cursor-not-allowed'
                        : 'bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-[#04120B]'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isAlreadyLogged
                    ? 'Confirmed & Logged to Session History'
                    : needsClarification
                      ? 'Verify Material Above Before Logging'
                      : 'Confirm & Log Sort'}
                </button>

                {isAlreadyLogged && (
                  <button
                    type="button"
                    onClick={onViewImpact}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-400/25 text-xs font-medium text-emerald-300 transition-colors"
                  >
                    View updated Impact Centre
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onAskAssistant(activeScan)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-[#F4F3EE] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <MessageSquareText className="w-4 h-4 text-sky-400" />
                  {needsClarification
                    ? 'Ask Sustainability Assistant for Help'
                    : 'Ask AI Assistant About This Item'}
                </button>

                <p className="text-[11px] text-[#7D9387] text-center leading-relaxed">
                  *Demonstration classification &amp; illustrative CO₂e estimate. Original
                  dataset covers Organic &amp; Recyclable classes; third class sourced
                  separately.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
