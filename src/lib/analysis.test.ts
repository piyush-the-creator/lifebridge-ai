import { describe, expect, it } from 'vitest';
import {
  analysisResultSchema,
  analyzeRequestSchema,
  analyzeResponseSchema,
  isLifeThreatening,
  MAX_IMAGE_BYTES,
  URGENCY_LEVELS,
  URGENCY_RANK,
} from './analysis';
import type { AnalysisResult } from './analysis';

const validResult: AnalysisResult = {
  incidentType: 'road-accident',
  urgency: 'critical',
  urgencyReason: 'A person is unconscious at the scene.',
  summary: 'A motorcycle and a car collided; one rider is unconscious.',
  reportedFacts: ['One rider is unconscious.', 'Traffic is blocked.'],
  risks: ['Further collisions if traffic is not diverted.'],
  immediateActions: ['Call 112 now.'],
  nextActions: ['Note the vehicle numbers.'],
  donts: ['Do not move the injured person unless there is fire.'],
  missingInfoQuestions: ['What is the exact location?'],
  resourceCategories: ['emergency', 'ambulance', 'police'],
  detectedLanguage: 'hinglish',
};

describe('analysisResultSchema', () => {
  it('accepts a complete valid result', () => {
    const parsed = analysisResultSchema.safeParse(validResult);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual(validResult);
    }
  });

  it('rejects an unknown urgency level', () => {
    const parsed = analysisResultSchema.safeParse({
      ...validResult,
      urgency: 'severe',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects an unknown incident type', () => {
    const parsed = analysisResultSchema.safeParse({
      ...validResult,
      incidentType: 'earthquake',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a resource category outside the verified list', () => {
    const parsed = analysisResultSchema.safeParse({
      ...validResult,
      resourceCategories: ['emergency', 'local-ngo'],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects empty resource categories', () => {
    const parsed = analysisResultSchema.safeParse({
      ...validResult,
      resourceCategories: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a result with a missing field', () => {
    const withoutSummary: Record<string, unknown> = { ...validResult };
    delete withoutSummary.summary;
    expect(analysisResultSchema.safeParse(withoutSummary).success).toBe(false);
  });

  it('rejects blank summary and overlong lists', () => {
    expect(
      analysisResultSchema.safeParse({ ...validResult, summary: '   ' })
        .success,
    ).toBe(false);
    expect(
      analysisResultSchema.safeParse({
        ...validResult,
        missingInfoQuestions: ['a', 'b', 'c', 'd', 'e', 'f'],
      }).success,
    ).toBe(false);
  });
});

describe('analyzeResponseSchema', () => {
  it('accepts the gemini and demo envelopes', () => {
    expect(
      analyzeResponseSchema.safeParse({
        analysis: validResult,
        source: 'gemini',
      }).success,
    ).toBe(true);
    expect(
      analyzeResponseSchema.safeParse({
        analysis: validResult,
        source: 'demo',
      }).success,
    ).toBe(true);
  });

  it('rejects an unknown source', () => {
    expect(
      analyzeResponseSchema.safeParse({
        analysis: validResult,
        source: 'cached',
      }).success,
    ).toBe(false);
  });
});

describe('analyzeRequestSchema', () => {
  it('accepts a text-only report and applies defaults', () => {
    const parsed = analyzeRequestSchema.safeParse({
      text: '  Water is entering our home.  ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.text).toBe('Water is entering our home.');
      expect(parsed.data.language).toBe('en');
    }
  });

  it('accepts an image-only report', () => {
    const parsed = analyzeRequestSchema.safeParse({
      image: { mimeType: 'image/jpeg', dataBase64: 'aGVsbG8=' },
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects a request with neither text nor image', () => {
    expect(analyzeRequestSchema.safeParse({}).success).toBe(false);
    expect(analyzeRequestSchema.safeParse({ text: '   ' }).success).toBe(false);
    expect(
      analyzeRequestSchema.safeParse({ additionalInfo: 'Near the bridge.' })
        .success,
    ).toBe(false);
  });

  it('rejects an oversized image', () => {
    const oversized = 'A'.repeat(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 100);
    const parsed = analyzeRequestSchema.safeParse({
      text: 'Flood photo attached.',
      image: { mimeType: 'image/png', dataBase64: oversized },
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects unsupported image types and non-base64 data', () => {
    expect(
      analyzeRequestSchema.safeParse({
        image: { mimeType: 'image/gif', dataBase64: 'aGVsbG8=' },
      }).success,
    ).toBe(false);
    expect(
      analyzeRequestSchema.safeParse({
        image: { mimeType: 'image/webp', dataBase64: 'not base64!!' },
      }).success,
    ).toBe(false);
  });

  it('accepts and trims an optional location', () => {
    const parsed = analyzeRequestSchema.safeParse({
      text: 'Flood near the school.',
      location: '  Near Government School, Rampur  ',
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.location).toBe('Near Government School, Rampur');
    }
  });

  it('rejects blank or overlong locations', () => {
    expect(
      analyzeRequestSchema.safeParse({ text: 'Help.', location: '   ' })
        .success,
    ).toBe(false);
    expect(
      analyzeRequestSchema.safeParse({
        text: 'Help.',
        location: 'x'.repeat(301),
      }).success,
    ).toBe(false);
  });

  it('rejects an unknown UI language', () => {
    expect(
      analyzeRequestSchema.safeParse({ text: 'Help needed.', language: 'mr' })
        .success,
    ).toBe(false);
  });
});

describe('urgency helpers', () => {
  it('treats only critical as life-threatening', () => {
    expect(isLifeThreatening('critical')).toBe(true);
    expect(isLifeThreatening('high')).toBe(false);
    expect(isLifeThreatening('medium')).toBe(false);
    expect(isLifeThreatening('low')).toBe(false);
  });

  it('ranks urgency levels from most to least severe', () => {
    const ranks = URGENCY_LEVELS.map((level) => URGENCY_RANK[level]);
    expect(ranks).toEqual([0, 1, 2, 3]);
    expect(URGENCY_RANK.critical).toBeLessThan(URGENCY_RANK.high);
    expect(URGENCY_RANK.high).toBeLessThan(URGENCY_RANK.medium);
    expect(URGENCY_RANK.medium).toBeLessThan(URGENCY_RANK.low);
  });
});
