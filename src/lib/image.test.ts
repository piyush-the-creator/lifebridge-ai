import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  JPEG_QUALITY,
  MAX_INPUT_IMAGE_BYTES,
  computeTargetSize,
  processImageFile,
  validateImageFile,
} from './image';

describe('computeTargetSize', () => {
  it('keeps small images at their original size', () => {
    expect(computeTargetSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(computeTargetSize(1280, 720)).toEqual({ width: 1280, height: 720 });
  });

  it('scales landscape images down to the max dimension', () => {
    expect(computeTargetSize(4000, 3000)).toEqual({
      width: 1280,
      height: 960,
    });
  });

  it('scales portrait images down to the max dimension', () => {
    expect(computeTargetSize(1500, 3000)).toEqual({
      width: 640,
      height: 1280,
    });
  });

  it('never returns a zero dimension', () => {
    expect(computeTargetSize(10000, 10)).toEqual({ width: 1280, height: 1 });
  });
});

describe('validateImageFile', () => {
  it('accepts jpeg, png and webp within the size limit', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
      expect(validateImageFile({ type, size: 1024 })).toEqual({ ok: true });
    }
    expect(
      validateImageFile({ type: 'image/jpeg', size: MAX_INPUT_IMAGE_BYTES }),
    ).toEqual({ ok: true });
  });

  it('rejects unsupported types', () => {
    expect(validateImageFile({ type: 'image/gif', size: 1024 })).toEqual({
      ok: false,
      reason: 'type',
    });
    expect(validateImageFile({ type: 'application/pdf', size: 1024 })).toEqual({
      ok: false,
      reason: 'type',
    });
  });

  it('rejects files over 10 MB', () => {
    expect(
      validateImageFile({
        type: 'image/png',
        size: MAX_INPUT_IMAGE_BYTES + 1,
      }),
    ).toEqual({ ok: false, reason: 'size' });
  });
});

describe('processImageFile', () => {
  const drawImage = vi.fn();
  let canvasSize: { width: number; height: number } | null = null;
  let toBlobArgs: { type?: string; quality?: number } | null = null;

  function stubCanvas(options?: {
    context?: object | null;
    blob?: Blob | null;
  }) {
    const context =
      options && 'context' in options ? options.context : { drawImage };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    );
    const blob: Blob | null =
      options && 'blob' in options
        ? (options.blob ?? null)
        : new Blob(['jpeg-bytes'], { type: 'image/jpeg' });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      function (
        this: HTMLCanvasElement,
        callback: BlobCallback,
        type?: string,
        quality?: number,
      ) {
        canvasSize = { width: this.width, height: this.height };
        toBlobArgs = { type, quality };
        callback(blob);
      },
    );
  }

  function photoFile() {
    return new File(['photo-bytes'], 'photo.jpg', { type: 'image/jpeg' });
  }

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    drawImage.mockClear();
    canvasSize = null;
    toBlobArgs = null;
  });

  it('resizes via createImageBitmap and returns jpeg base64 plus preview', async () => {
    const close = vi.fn();
    const bitmap = { width: 4000, height: 3000, close };
    const createImageBitmap = vi.fn(async () => bitmap);
    vi.stubGlobal('createImageBitmap', createImageBitmap);
    stubCanvas();
    const file = photoFile();

    const result = await processImageFile(file);

    expect(createImageBitmap).toHaveBeenCalledWith(file);
    expect(canvasSize).toEqual({ width: 1280, height: 960 });
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 1280, 960);
    expect(close).toHaveBeenCalledTimes(1);
    expect(toBlobArgs).toEqual({ type: 'image/jpeg', quality: JPEG_QUALITY });
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.previewUrl.startsWith('data:image/jpeg;base64,')).toBe(true);
    expect(result.dataBase64).toBe(btoa('jpeg-bytes'));
    expect(result.previewUrl.endsWith(result.dataBase64)).toBe(true);
  });

  it('keeps small bitmaps at their original size without a close method', async () => {
    const bitmap = { width: 800, height: 600 };
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => bitmap),
    );
    stubCanvas();

    const result = await processImageFile(photoFile());

    expect(canvasSize).toEqual({ width: 800, height: 600 });
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 800, 600);
    expect(result.dataBase64).toBe(btoa('jpeg-bytes'));
  });

  it('falls back to an Image element when createImageBitmap is missing', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const createObjectURL = vi.fn(() => 'blob:mock-photo');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });

    class MockImage {
      naturalWidth = 2560;
      naturalHeight = 1440;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      private currentSrc = '';

      get src() {
        return this.currentSrc;
      }

      set src(value: string) {
        this.currentSrc = value;
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('Image', MockImage);
    stubCanvas();
    const file = photoFile();

    const result = await processImageFile(file);

    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-photo');
    expect(canvasSize).toEqual({ width: 1280, height: 720 });
    expect(drawImage).toHaveBeenCalledWith(
      expect.any(MockImage),
      0,
      0,
      1280,
      720,
    );
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.dataBase64).toBe(btoa('jpeg-bytes'));
  });

  it('rejects when the fallback Image fails to load', async () => {
    vi.stubGlobal('createImageBitmap', undefined);
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:broken-photo'),
      revokeObjectURL,
    });

    class BrokenImage {
      naturalWidth = 0;
      naturalHeight = 0;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      set src(_value: string) {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('Image', BrokenImage);
    stubCanvas();

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Image could not be loaded.',
    );
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:broken-photo');
  });

  it('rejects images with no dimensions', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 0, height: 600, close: vi.fn() })),
    );
    stubCanvas();

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Image has no dimensions.',
    );
  });

  it('rejects when the canvas 2d context is unavailable', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
    );
    stubCanvas({ context: null });

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Canvas is not available.',
    );
  });

  it('rejects when canvas encoding produces no blob', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
    );
    stubCanvas({ blob: null });

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Image could not be encoded.',
    );
  });

  it('rejects when reading the encoded blob fails', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
    );
    stubCanvas();

    class FailingReader {
      result: string | ArrayBuffer | null = null;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      readAsDataURL() {
        queueMicrotask(() => this.onerror?.());
      }
    }
    vi.stubGlobal('FileReader', FailingReader);

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Image could not be read.',
    );
  });

  it('rejects when the encoded blob does not read back as a string', async () => {
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })),
    );
    stubCanvas();

    class ArrayBufferReader {
      result: string | ArrayBuffer | null = new ArrayBuffer(4);
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;

      readAsDataURL() {
        queueMicrotask(() => this.onload?.());
      }
    }
    vi.stubGlobal('FileReader', ArrayBufferReader);

    await expect(processImageFile(photoFile())).rejects.toThrow(
      'Image could not be read.',
    );
  });
});
