/**
 * Client-side photo handling: validate the picked file, then downscale
 * it on a canvas so the upload stays small and fast on weak networks.
 * The API contract caps the decoded image near 2 MB; a 1280px JPEG at
 * quality 0.82 lands far below that.
 */

export const MAX_INPUT_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION = 1280;
export const JPEG_QUALITY = 0.82;

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type ImageValidation =
  { ok: true } | { ok: false; reason: 'type' | 'size' };

export function validateImageFile(
  file: Pick<File, 'type' | 'size'>,
): ImageValidation {
  if (!ACCEPTED_TYPES.has(file.type)) {
    return { ok: false, reason: 'type' };
  }
  if (file.size > MAX_INPUT_IMAGE_BYTES) {
    return { ok: false, reason: 'size' };
  }
  return { ok: true };
}

/** Scales (width, height) down to fit maxDimension; never upscales. */
export function computeTargetSize(
  width: number,
  height: number,
  maxDimension: number = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  const largest = Math.max(width, height);
  if (largest <= maxDimension) {
    return { width, height };
  }
  const scale = maxDimension / largest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export interface ProcessedImage {
  mimeType: 'image/jpeg';
  dataBase64: string;
  previewUrl: string;
}

async function loadBitmap(
  file: File,
): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return { source: bitmap, width: bitmap.width, height: bitmap.height };
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Image could not be loaded.'));
      element.src = objectUrl;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Image could not be read.'));
      }
    };
    reader.onerror = () => reject(new Error('Image could not be read.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Resizes the photo to at most 1280px on its longest side and re-encodes
 * it as JPEG. Assumes validateImageFile already passed.
 */
export async function processImageFile(file: File): Promise<ProcessedImage> {
  const { source, width, height } = await loadBitmap(file);
  if (width === 0 || height === 0) {
    throw new Error('Image has no dimensions.');
  }
  const target = computeTargetSize(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas is not available.');
  }
  context.drawImage(source, 0, 0, target.width, target.height);
  if ('close' in source && typeof source.close === 'function') {
    source.close();
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
  });
  if (!blob) {
    throw new Error('Image could not be encoded.');
  }
  const dataUrl = await readAsDataUrl(blob);
  const dataBase64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return { mimeType: 'image/jpeg', dataBase64, previewUrl: dataUrl };
}
