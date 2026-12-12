export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_DIMENSION = 1280;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp|heic|heif)$/i;

export interface ProcessedImageResult {
  file: File;
  previewUrl: string;
  originalSizeBytes: number;
  processedSizeBytes: number;
  width: number;
  height: number;
  convertedFromHeic: boolean;
  wasDownscaled: boolean;
}

export interface ImageProcessingError {
  code: 413 | 415;
  message: string;
}

function isHeicFile(file: File): boolean {
  const type = file.type.toLowerCase();
  return (
    type === 'image/heic' ||
    type === 'image/heif' ||
    /\.heic$/i.test(file.name) ||
    /\.heif$/i.test(file.name)
  );
}

export function validateImageFile(file: File): ImageProcessingError | null {
  const mime = file.type.toLowerCase();
  const hasAllowedType =
    (mime && ALLOWED_MIME_TYPES.has(mime)) || ALLOWED_EXTENSIONS.test(file.name);

  if (!hasAllowedType) {
    return {
      code: 415,
      message:
        'Invalid image format (415). Please upload a JPEG, PNG, WebP, or iPhone HEIC photograph.',
    };
  }

  // Reject massively oversized raw inputs (> 28 MB) immediately before browser decode
  if (file.size > 28 * 1024 * 1024) {
    return {
      code: 413,
      message:
        'Image exceeds 8 MB limit (413) and is too large to safely downscale in the browser.',
    };
  }

  return null;
}

async function decodeToCanvas(file: File): Promise<{
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
  wasDownscaled: boolean;
}> {
  // Use createImageBitmap when available (supports Safari native HEIC decode)
  let sourceWidth = 0;
  let sourceHeight = 0;
  let drawSource: CanvasImageSource;
  let cleanup: () => void = () => {};

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      drawSource = bitmap;
      cleanup = () => bitmap.close();
    } catch {
      const loaded = await loadHtmlImage(file);
      sourceWidth = loaded.img.naturalWidth;
      sourceHeight = loaded.img.naturalHeight;
      drawSource = loaded.img;
      cleanup = loaded.cleanup;
    }
  } else {
    const loaded = await loadHtmlImage(file);
    sourceWidth = loaded.img.naturalWidth;
    sourceHeight = loaded.img.naturalHeight;
    drawSource = loaded.img;
    cleanup = loaded.cleanup;
  }

  const maxSide = Math.max(sourceWidth, sourceHeight);
  const scale = maxSide > MAX_DIMENSION ? MAX_DIMENSION / maxSide : 1;
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    cleanup();
    throw {
      code: 415,
      message: 'Canvas image processing is unavailable in this browser.',
    } satisfies ImageProcessingError;
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(drawSource, 0, 0, targetWidth, targetHeight);
  cleanup();

  return {
    canvas,
    width: targetWidth,
    height: targetHeight,
    wasDownscaled: scale < 1,
  };
}

function loadHtmlImage(
  file: File
): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('DECODE_FAILED'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('ENCODE_FAILED'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

export async function processImageForUpload(
  file: File,
  onProgress?: (percent: number, stage: string) => void
): Promise<ProcessedImageResult> {
  onProgress?.(12, 'Validating file format');
  const validationError = validateImageFile(file);
  if (validationError) {
    throw validationError;
  }

  const heic = isHeicFile(file);
  if (heic) {
    onProgress?.(32, 'Converting iPhone HEIC to JPEG');
  } else {
    onProgress?.(35, 'Decoding image dimensions');
  }

  let decoded: {
    canvas: HTMLCanvasElement;
    width: number;
    height: number;
    wasDownscaled: boolean;
  };

  try {
    decoded = await decodeToCanvas(file);
  } catch {
    if (heic) {
      throw {
        code: 415,
        message:
          'HEIC decoding is not natively supported by this desktop browser. On iPhone Safari it converts automatically, or switch your camera format to "Most Compatible" (JPEG).',
      } satisfies ImageProcessingError;
    }
    throw {
      code: 415,
      message:
        'Could not decode this image file (415). Please try a standard JPEG, PNG, or WebP photograph.',
    } satisfies ImageProcessingError;
  }

  onProgress?.(68, decoded.wasDownscaled ? 'Downscaling to 1280px max' : 'Optimizing JPEG payload');

  let quality = 0.86;
  let blob = await canvasToBlob(decoded.canvas, 'image/jpeg', quality);

  // Compress further if still over 8 MB
  while (blob.size > MAX_UPLOAD_BYTES && quality > 0.45) {
    quality -= 0.12;
    blob = await canvasToBlob(decoded.canvas, 'image/jpeg', quality);
  }

  onProgress?.(90, 'Verifying 8 MB upload ceiling');

  if (blob.size > MAX_UPLOAD_BYTES) {
    throw {
      code: 413,
      message:
        'Processed photograph still exceeds the 8 MB upload limit (413). Please capture a smaller image.',
    } satisfies ImageProcessingError;
  }

  const safeName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  const processedFile = new File([blob], safeName, {
    type: 'image/jpeg',
    lastModified: Date.now(),
  });
  const previewUrl = URL.createObjectURL(processedFile);

  onProgress?.(100, 'Ready for analysis');

  return {
    file: processedFile,
    previewUrl,
    originalSizeBytes: file.size,
    processedSizeBytes: processedFile.size,
    width: decoded.width,
    height: decoded.height,
    convertedFromHeic: heic,
    wasDownscaled: decoded.wasDownscaled,
  };
}

/**
 * Generates a clean 448x448 Grad-CAM style attention heatmap data URL
 * strictly for clearly marked DEMO MODE preview when GET /explain/{scan_id}
 * is unavailable offline.
 */
export function generateDemoGradCamHeatmap(seedKey: string): string {
  const size = 448;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deterministic pseudo-random offset from seedKey
  let hash = 0;
  for (let i = 0; i < seedKey.length; i++) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) % 10000;
  }
  const cx1 = size * (0.42 + ((hash % 16) / 100));
  const cy1 = size * (0.44 + (((hash >> 3) % 14) / 100));
  const cx2 = size * (0.58 - ((hash % 18) / 100));
  const cy2 = size * (0.56 - (((hash >> 2) % 12) / 100));

  ctx.fillStyle = '#071018';
  ctx.fillRect(0, 0, size, size);

  // Secondary cooler activation lobe
  const g2 = ctx.createRadialGradient(cx2, cy2, 16, cx2, cy2, 165);
  g2.addColorStop(0, 'rgba(56, 189, 248, 0.72)');
  g2.addColorStop(0.45, 'rgba(16, 185, 129, 0.48)');
  g2.addColorStop(1, 'rgba(7, 16, 24, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, size, size);

  // Primary hot Grad-CAM activation lobe (amber -> red-orange -> emerald edge)
  const g1 = ctx.createRadialGradient(cx1, cy1, 10, cx1, cy1, 148);
  g1.addColorStop(0, 'rgba(255, 240, 170, 0.95)');
  g1.addColorStop(0.24, 'rgba(245, 158, 11, 0.88)');
  g1.addColorStop(0.55, 'rgba(239, 68, 68, 0.52)');
  g1.addColorStop(0.8, 'rgba(16, 185, 129, 0.28)');
  g1.addColorStop(1, 'rgba(7, 16, 24, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, size, size);

  // Subtle calibration grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const p = (size / 4) * i;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return canvas.toDataURL('image/png');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
