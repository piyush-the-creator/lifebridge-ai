import { processImageFile, validateImageFile } from './image';
import type { ProcessedImage } from './image';

/**
 * The one-tap flood demo attaches a clearly labelled sample photo.
 * The file lives in public/ and is loaded through the exact same
 * validation and compression path as a user-picked photo, so the
 * analysis payload shape is identical.
 *
 * The load is allowed to fail: if the binary is missing from a
 * deploy (or a host answers with an HTML fallback page instead),
 * this rejects and the caller keeps the prefilled text example,
 * which still analyzes on its own.
 */

export const SAMPLE_FLOOD_IMAGE_URL = '/sample-flood.webp';
export const SAMPLE_FLOOD_IMAGE_NAME = 'sample-flood.webp';

export type SampleImageFetcher = (url: string) => Promise<Response>;
export type SampleImageProcessor = (file: File) => Promise<ProcessedImage>;

export async function loadSampleFloodImage(
  fetcher: SampleImageFetcher = (url) => fetch(url),
  processor: SampleImageProcessor = processImageFile,
): Promise<ProcessedImage> {
  const response = await fetcher(SAMPLE_FLOOD_IMAGE_URL);
  if (!response.ok) {
    throw new Error(`Sample image request failed with ${response.status}`);
  }
  const blob = await response.blob();
  const file = new File([blob], SAMPLE_FLOOD_IMAGE_NAME, {
    type: blob.type || 'image/webp',
  });
  const validation = validateImageFile(file);
  if (!validation.ok) {
    throw new Error('Sample image did not pass image validation.');
  }
  return processor(file);
}
