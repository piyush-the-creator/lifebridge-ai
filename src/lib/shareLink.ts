import { z } from 'zod';
import { analysisResultSchema } from './analysis';
import type { AnalysisResult } from './analysis';

/**
 * Shareable report links with no backend: the completed report is
 * encoded as base64url JSON in the URL hash (`#/report/<payload>`),
 * so the link works on any static host and nothing is uploaded.
 *
 * Only what the triage view, the matched contacts and the plain-text
 * report need is encoded. Photo data and history-only fields (entry
 * id) never go in the URL; contacts are re-derived from the verified
 * directory on open, exactly as after a live analysis.
 *
 * Decoded payloads are untrusted input, like history storage: they
 * are parsed with zod, unknown fields are stripped, and anything
 * invalid, corrupt or oversized decodes to null so the caller can
 * fall back to the normal home page without an error.
 */

export const SHARE_HASH_PREFIX = '#/report/';

/**
 * Upper bound for the encoded payload. A typical report encodes to
 * roughly 2-4k characters; this cap keeps shared URLs sane and stops
 * a pasted mega-hash from being decoded at all.
 */
export const MAX_SHARE_PAYLOAD_LENGTH = 16000;

export const sharedReportSchema = z.object({
  /** Payload format version, so future formats can be told apart. */
  v: z.literal(1),
  analysis: analysisResultSchema,
  source: z.enum(['gemini', 'demo']),
  originalText: z.string().max(4000).optional(),
  location: z.string().trim().min(1).max(300).optional(),
  generatedAt: z.iso.datetime().optional(),
});
export type SharedReport = z.infer<typeof sharedReportSchema>;

export interface ShareReportInput {
  analysis: AnalysisResult;
  source: 'gemini' | 'demo';
  originalText?: string;
  location?: string;
  generatedAt?: Date;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function fromBase64Url(payload: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  try {
    const binary = atob(padded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

/**
 * Encodes a completed report for a share link. Returns the hash
 * (`#/report/...`), or null when the report cannot be encoded within
 * the length cap.
 */
export function encodeSharedReport(input: ShareReportInput): string | null {
  const originalText = input.originalText?.trim().slice(0, 4000);
  const location = input.location?.trim().slice(0, 300);
  const candidate: SharedReport = {
    v: 1,
    analysis: input.analysis,
    source: input.source,
    ...(originalText ? { originalText } : {}),
    ...(location ? { location } : {}),
    ...(input.generatedAt
      ? { generatedAt: input.generatedAt.toISOString() }
      : {}),
  };
  const validated = sharedReportSchema.safeParse(candidate);
  if (!validated.success) return null;
  const bytes = new TextEncoder().encode(JSON.stringify(validated.data));
  const payload = toBase64Url(bytes);
  if (payload.length > MAX_SHARE_PAYLOAD_LENGTH) return null;
  return `${SHARE_HASH_PREFIX}${payload}`;
}

/**
 * Builds the full shareable URL from the current page address,
 * keeping its origin and path and replacing any existing hash.
 * Returns null when the report is too large to encode.
 */
export function buildSharedReportUrl(
  input: ShareReportInput,
  currentUrl: string = window.location.href,
): string | null {
  const hash = encodeSharedReport(input);
  if (!hash) return null;
  try {
    const url = new URL(currentUrl);
    url.hash = hash.slice(1);
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * Decodes a `#/report/<payload>` hash. Returns null for anything
 * else: other anchors, garbage, corrupt base64, non-JSON, payloads
 * that fail the schema, and oversized hashes.
 */
export function decodeSharedReport(hash: string): SharedReport | null {
  if (!hash.startsWith(SHARE_HASH_PREFIX)) return null;
  const payload = hash.slice(SHARE_HASH_PREFIX.length);
  if (payload.length === 0 || payload.length > MAX_SHARE_PAYLOAD_LENGTH) {
    return null;
  }
  const bytes = fromBase64Url(payload);
  if (!bytes) return null;
  try {
    const json = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const parsed: unknown = JSON.parse(json);
    const validated = sharedReportSchema.safeParse(parsed);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  }
}

/** True when the hash claims to be a shared report, valid or not. */
export function isSharedReportHash(hash: string): boolean {
  return hash.startsWith(SHARE_HASH_PREFIX);
}
