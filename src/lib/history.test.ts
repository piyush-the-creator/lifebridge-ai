import { describe, expect, it } from 'vitest';
import type { AnalyzeResponse } from './analysis';
import {
  clearHistory,
  createHistoryEntry,
  deleteHistoryEntry,
  HISTORY_STORAGE_KEY,
  loadHistory,
  MAX_HISTORY_ENTRIES,
  saveHistoryEntry,
} from './history';
import type { HistoryEntry, HistoryStorage } from './history';

const response: AnalyzeResponse = {
  source: 'gemini',
  analysis: {
    incidentType: 'flood',
    urgency: 'high',
    urgencyReason: 'Water is rising.',
    summary: 'Village flooded.',
    reportedFacts: ['Water entered homes.'],
    risks: ['Water may rise further.'],
    immediateActions: ['Move to higher ground.'],
    nextActions: ['Inform neighbours.'],
    donts: ['Do not cross flowing water.'],
    missingInfoQuestions: [],
    resourceCategories: ['emergency', 'disaster'],
    detectedLanguage: 'en',
  },
};

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  const storage: HistoryStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  return { storage, values };
}

function entry(id: string, minute: number): HistoryEntry {
  return createHistoryEntry({
    response,
    originalText: `Report ${id}`,
    location: 'Rampur village',
    id,
    now: new Date(Date.UTC(2026, 11, 13, 4, minute)),
  });
}

describe('history storage', () => {
  it('creates an entry with trimmed location and ISO timestamp', () => {
    const created = createHistoryEntry({
      response,
      originalText: 'Flood report',
      location: '  Near the school  ',
      id: 'entry-1',
      now: new Date('2026-12-13T04:00:00.000Z'),
    });
    expect(created).toMatchObject({
      id: 'entry-1',
      createdAt: '2026-12-13T04:00:00.000Z',
      location: 'Near the school',
      source: 'gemini',
    });
  });

  it('omits blank location and generates an id when none is supplied', () => {
    const created = createHistoryEntry({
      response,
      originalText: 'Flood report',
      location: '   ',
      now: new Date('2026-12-13T04:00:00.000Z'),
    });
    expect(created.location).toBeUndefined();
    expect(created.id.length).toBeGreaterThan(0);
  });

  it('saves newest first and loads the same entries back', () => {
    const { storage } = memoryStorage();
    saveHistoryEntry(entry('old', 1), storage);
    const saved = saveHistoryEntry(entry('new', 2), storage);
    expect(saved.map((item) => item.id)).toEqual(['new', 'old']);
    expect(loadHistory(storage).map((item) => item.id)).toEqual(['new', 'old']);
  });

  it('replaces an entry with the same id instead of duplicating it', () => {
    const { storage } = memoryStorage();
    saveHistoryEntry(entry('same', 1), storage);
    const saved = saveHistoryEntry(entry('same', 3), storage);
    expect(saved).toHaveLength(1);
    expect(saved[0].createdAt).toContain('04:03');
  });

  it('caps history at 20 entries, dropping the oldest', () => {
    const { storage } = memoryStorage();
    let saved: HistoryEntry[] = [];
    for (let index = 0; index < MAX_HISTORY_ENTRIES + 3; index += 1) {
      saved = saveHistoryEntry(entry(`entry-${index}`, index), storage);
    }
    expect(saved).toHaveLength(MAX_HISTORY_ENTRIES);
    expect(saved[0].id).toBe(`entry-${MAX_HISTORY_ENTRIES + 2}`);
    expect(saved.at(-1)?.id).toBe('entry-3');
    expect(loadHistory(storage)).toHaveLength(MAX_HISTORY_ENTRIES);
  });

  it('deletes one entry and clears all entries', () => {
    const { storage, values } = memoryStorage();
    saveHistoryEntry(entry('one', 1), storage);
    saveHistoryEntry(entry('two', 2), storage);

    expect(deleteHistoryEntry('one', storage).map((item) => item.id)).toEqual([
      'two',
    ]);
    expect(clearHistory(storage)).toEqual([]);
    expect(values.has(HISTORY_STORAGE_KEY)).toBe(false);
    expect(loadHistory(storage)).toEqual([]);
  });

  it('drops corrupted, non-array and invalid stored data gracefully', () => {
    expect(
      loadHistory(memoryStorage({ [HISTORY_STORAGE_KEY]: '{broken' }).storage),
    ).toEqual([]);
    expect(
      loadHistory(
        memoryStorage({ [HISTORY_STORAGE_KEY]: '{"not":"array"}' }).storage,
      ),
    ).toEqual([]);

    const mixed = JSON.stringify([
      entry('valid', 5),
      { id: 'old-shape', createdAt: 'yesterday' },
      null,
      'junk',
      { ...entry('bad-analysis', 6), analysis: { urgency: 'severe' } },
    ]);
    const loaded = loadHistory(
      memoryStorage({ [HISTORY_STORAGE_KEY]: mixed }).storage,
    );
    expect(loaded.map((item) => item.id)).toEqual(['valid']);
  });

  it('sorts and caps valid stored entries on load', () => {
    const stored = Array.from({ length: 25 }, (_, index) =>
      entry(`stored-${index}`, index),
    );
    const loaded = loadHistory(
      memoryStorage({
        [HISTORY_STORAGE_KEY]: JSON.stringify(stored),
      }).storage,
    );
    expect(loaded).toHaveLength(20);
    expect(loaded[0].id).toBe('stored-24');
  });

  it('survives storage read, write and remove failures', () => {
    const throwing: HistoryStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadHistory(throwing)).toEqual([]);
    expect(saveHistoryEntry(entry('safe', 1), throwing)).toHaveLength(1);
    expect(deleteHistoryEntry('safe', throwing)).toEqual([]);
    expect(clearHistory(throwing)).toEqual([]);
    expect(loadHistory(null)).toEqual([]);
    expect(saveHistoryEntry(entry('memory', 1), null)).toHaveLength(1);
    expect(clearHistory(null)).toEqual([]);
  });
});
