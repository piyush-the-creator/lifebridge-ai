import { describe, expect, it, vi } from 'vitest';
import type { ProcessedImage } from './image';
import { SAMPLE_FLOOD_IMAGE_URL, loadSampleFloodImage } from './sampleImage';

const processed: ProcessedImage = {
  mimeType: 'image/jpeg',
  dataBase64: 'anBlZy1ieXRlcw==',
  previewUrl: 'data:image/jpeg;base64,anBlZy1ieXRlcw==',
};

function imageResponse(type = 'image/webp'): Response {
  return {
    ok: true,
    status: 200,
    blob: async () => new Blob(['webp-bytes'], { type }),
  } as unknown as Response;
}

describe('loadSampleFloodImage', () => {
  it('fetches the sample file and runs it through image processing', async () => {
    const fetcher = vi.fn(async () => imageResponse());
    const processor = vi.fn<(file: File) => Promise<ProcessedImage>>(
      async () => processed,
    );

    await expect(loadSampleFloodImage(fetcher, processor)).resolves.toEqual(
      processed,
    );
    expect(fetcher).toHaveBeenCalledWith(SAMPLE_FLOOD_IMAGE_URL);
    expect(SAMPLE_FLOOD_IMAGE_URL).toBe('/sample-flood.webp');
    const file = processor.mock.calls[0][0];
    expect(file.name).toBe('sample-flood.webp');
    expect(file.type).toBe('image/webp');
  });

  it('defaults the type to WebP when the server sends none', async () => {
    const processor = vi.fn<(file: File) => Promise<ProcessedImage>>(
      async () => processed,
    );
    await loadSampleFloodImage(async () => imageResponse(''), processor);
    const file = processor.mock.calls[0][0];
    expect(file.type).toBe('image/webp');
  });

  it('rejects when the sample file is missing from the deploy', async () => {
    const processor = vi.fn<(file: File) => Promise<ProcessedImage>>(
      async () => processed,
    );
    await expect(
      loadSampleFloodImage(
        async () => ({ ok: false, status: 404 }) as unknown as Response,
        processor,
      ),
    ).rejects.toThrow('404');
    expect(processor).not.toHaveBeenCalled();
  });

  it('rejects an HTML fallback page served instead of the image', async () => {
    const processor = vi.fn<(file: File) => Promise<ProcessedImage>>(
      async () => processed,
    );
    await expect(
      loadSampleFloodImage(async () => imageResponse('text/html'), processor),
    ).rejects.toThrow('did not pass image validation');
    expect(processor).not.toHaveBeenCalled();
  });

  it('propagates network failures so the caller can degrade', async () => {
    await expect(
      loadSampleFloodImage(async () => {
        throw new Error('network down');
      }),
    ).rejects.toThrow('network down');
  });
});
