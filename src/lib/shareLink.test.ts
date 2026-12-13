import { describe, expect, it } from 'vitest';
import type { AnalysisResult } from './analysis';
import {
  MAX_SHARE_PAYLOAD_LENGTH,
  buildSharedReportUrl,
  decodeSharedReport,
  encodeSharedReport,
  isSharedReportHash,
} from './shareLink';

const analysis: AnalysisResult = {
  incidentType: 'flood',
  urgency: 'critical',
  urgencyReason: 'बच्चे स्कूल के पास फँसे हैं और पानी बढ़ रहा है।',
  summary: 'Children stuck near the school, roads blocked, water rising.',
  reportedFacts: ['Children are stuck near the school'],
  risks: ['Water may enter the school building'],
  immediateActions: ['Move children to the highest safe point'],
  nextActions: ['List every child and inform parents'],
  donts: ['Do not cross flowing water'],
  missingInfoQuestions: ['How many children are there?'],
  resourceCategories: ['emergency', 'disaster', 'child'],
  detectedLanguage: 'en',
};

const input = {
  analysis,
  source: 'demo' as const,
  originalText:
    'Children are stuck near the school, roads are blocked and water levels are rising.',
  location: 'Near Government School, Rampur',
  generatedAt: new Date('2026-12-13T04:00:00.000Z'),
};

function encodeJson(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return `#/report/${btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')}`;
}

describe('shareLink', () => {
  it('round-trips a report through the hash, Hindi text included', () => {
    const hash = encodeSharedReport(input);
    expect(hash).not.toBeNull();
    expect(hash?.startsWith('#/report/')).toBe(true);
    expect(hash).toMatch(/^#\/report\/[A-Za-z0-9_-]+$/);
    expect(decodeSharedReport(hash ?? '')).toEqual({
      v: 1,
      analysis,
      source: 'demo',
      originalText: input.originalText,
      location: input.location,
      generatedAt: '2026-12-13T04:00:00.000Z',
    });
  });

  it('omits empty optional fields and never carries photo data', () => {
    const hash = encodeSharedReport({
      analysis,
      source: 'gemini',
      originalText: '   ',
      location: '',
    });
    const decoded = decodeSharedReport(hash ?? '');
    expect(decoded).toEqual({ v: 1, analysis, source: 'gemini' });
    expect(JSON.stringify(decoded)).not.toContain('dataBase64');
    expect(JSON.stringify(decoded)).not.toContain('previewUrl');
  });

  it('builds a full URL keeping origin and path, replacing the hash', () => {
    const url = buildSharedReportUrl(
      input,
      'https://lifebridge.example/app/?lang=hi#/report/old',
    );
    expect(url).not.toBeNull();
    const parsed = new URL(url ?? '');
    expect(parsed.origin).toBe('https://lifebridge.example');
    expect(parsed.pathname).toBe('/app/');
    expect(parsed.search).toBe('?lang=hi');
    expect(decodeSharedReport(parsed.hash)?.analysis.summary).toBe(
      analysis.summary,
    );
  });

  it('returns null for a report too large to encode', () => {
    const huge: AnalysisResult = {
      ...analysis,
      summary: 'x'.repeat(1200),
      reportedFacts: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      risks: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      immediateActions: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      nextActions: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      donts: Array.from({ length: 8 }, () => 'y'.repeat(600)),
    };
    expect(encodeSharedReport({ analysis: huge, source: 'demo' })).toBeNull();
    expect(
      buildSharedReportUrl(
        { analysis: huge, source: 'demo' },
        'https://lifebridge.example/',
      ),
    ).toBeNull();
  });

  it('returns null when the report itself fails validation', () => {
    const invalid = {
      ...analysis,
      urgency: 'extreme',
    } as unknown as AnalysisResult;
    expect(
      encodeSharedReport({ analysis: invalid, source: 'demo' }),
    ).toBeNull();
  });

  it('returns null when the current URL cannot be parsed', () => {
    expect(buildSharedReportUrl(input, 'not a url')).toBeNull();
  });

  it('ignores hashes that are not shared reports', () => {
    expect(decodeSharedReport('')).toBeNull();
    expect(decodeSharedReport('#main-content')).toBeNull();
    expect(decodeSharedReport('#/other/abc')).toBeNull();
    expect(isSharedReportHash('#main-content')).toBe(false);
    expect(isSharedReportHash('#/report/abc')).toBe(true);
  });

  it('rejects empty, garbage and oversized payloads', () => {
    expect(decodeSharedReport('#/report/')).toBeNull();
    expect(decodeSharedReport('#/report/!!!not-base64!!!')).toBeNull();
    expect(decodeSharedReport('#/report/a')).toBeNull();
    expect(
      decodeSharedReport(
        `#/report/${'A'.repeat(MAX_SHARE_PAYLOAD_LENGTH + 1)}`,
      ),
    ).toBeNull();
  });

  it('rejects payloads that are not JSON or fail the schema', () => {
    const notJson = `#/report/${btoa('hello world').replace(/=+$/, '')}`;
    expect(decodeSharedReport(notJson)).toBeNull();
    expect(decodeSharedReport(encodeJson({ hello: 'world' }))).toBeNull();
    expect(
      decodeSharedReport(encodeJson({ v: 2, analysis, source: 'demo' })),
    ).toBeNull();
    expect(
      decodeSharedReport(
        encodeJson({
          v: 1,
          analysis: { ...analysis, urgency: 'extreme' },
          source: 'demo',
        }),
      ),
    ).toBeNull();
    expect(
      decodeSharedReport(
        encodeJson({ v: 1, analysis, source: 'demo', generatedAt: 'soon' }),
      ),
    ).toBeNull();
  });

  it('strips unknown fields such as injected photo data on decode', () => {
    const decoded = decodeSharedReport(
      encodeJson({
        v: 1,
        analysis,
        source: 'demo',
        image: { mimeType: 'image/jpeg', dataBase64: 'anBlZy1ieXRlcw==' },
        id: 'history-entry-id',
      }),
    );
    expect(decoded).toEqual({ v: 1, analysis, source: 'demo' });
  });
});
