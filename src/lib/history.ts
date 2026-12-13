import { z } from 'zod';
import { analysisResultSchema } from './analysis';
import type { AnalyzeResponse } from './analysis';

/**
 * Report history stored only in the browser. Stored data is treated
 * as untrusted: every entry is parsed with zod on load, invalid or
 * old entries are dropped, and the list is capped newest-first.
 */

export const HISTORY_STORAGE_KEY = 'lifebridge-history-v1';
export const MAX_HISTORY_ENTRIES = 20;

export const historyEntrySchema = z.object({
  id: z.string().trim().min(1).max(100),
  createdAt: z.iso.datetime(),
  originalText: z.string().max(4000),
  location: z.string().trim().min(1).max(300).optional(),
  source: z.enum(['gemini', 'demo']),
  analysis: analysisResultSchema,
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

export type HistoryStorage = Pick<
  Storage,
  'getItem' | 'setItem' | 'removeItem'
>;

function defaultStorage(): HistoryStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sortAndCap(entries: HistoryEntry[]): HistoryEntry[] {
  return [...entries]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, MAX_HISTORY_ENTRIES);
}

function persist(entries: HistoryEntry[], storage: HistoryStorage | null) {
  if (!storage) return;
  try {
    storage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Quota or private-mode failures must not break the analysis flow.
  }
}

export function loadHistory(
  storage: HistoryStorage | null = defaultStorage(),
): HistoryEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.flatMap((entry) => {
      const result = historyEntrySchema.safeParse(entry);
      return result.success ? [result.data] : [];
    });
    return sortAndCap(valid);
  } catch {
    return [];
  }
}

export interface CreateHistoryEntryInput {
  response: AnalyzeResponse;
  originalText: string;
  location?: string;
  now?: Date;
  id?: string;
}

function createId(now: Date): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${now.getTime()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createHistoryEntry(
  input: CreateHistoryEntryInput,
): HistoryEntry {
  const now = input.now ?? new Date();
  const location = input.location?.trim();
  return historyEntrySchema.parse({
    id: input.id ?? createId(now),
    createdAt: now.toISOString(),
    originalText: input.originalText.slice(0, 4000),
    location: location ? location.slice(0, 300) : undefined,
    source: input.response.source,
    analysis: input.response.analysis,
  });
}

export function saveHistoryEntry(
  entry: HistoryEntry,
  storage: HistoryStorage | null = defaultStorage(),
): HistoryEntry[] {
  const existing = loadHistory(storage).filter((item) => item.id !== entry.id);
  const next = sortAndCap([entry, ...existing]);
  persist(next, storage);
  return next;
}

export function deleteHistoryEntry(
  id: string,
  storage: HistoryStorage | null = defaultStorage(),
): HistoryEntry[] {
  const next = loadHistory(storage).filter((entry) => entry.id !== id);
  persist(next, storage);
  return next;
}

export function clearHistory(
  storage: HistoryStorage | null = defaultStorage(),
): HistoryEntry[] {
  if (storage) {
    try {
      storage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // The in-memory list is cleared even if storage is unavailable.
    }
  }
  return [];
}
