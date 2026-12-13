import { describe, expect, it } from 'vitest';
import type { AnalysisResult } from './analysis';
import { matchResources } from './resources';
import {
  formatReport,
  reportDownloadFilename,
  whatsappShareUrl,
} from './report';
import type { ReportInput } from './report';

const analysis: AnalysisResult = {
  incidentType: 'flood',
  urgency: 'high',
  urgencyReason: 'Water is entering homes and rising.',
  summary: 'Heavy rain has flooded the street and ground-floor homes.',
  reportedFacts: ['Water has entered ground-floor homes.'],
  risks: ['Electric shock if water reaches live wiring.'],
  immediateActions: [
    'Call 112 if anyone is trapped.',
    'Move to higher ground.',
  ],
  nextActions: ['Check on elderly neighbours.'],
  donts: ['Do not walk through moving floodwater.'],
  missingInfoQuestions: ['How deep is the water?'],
  resourceCategories: ['emergency', 'disaster'],
  detectedLanguage: 'en',
};

// 04:00 UTC is 09:30 IST on the same calendar day.
const generatedAt = new Date('2026-12-13T04:00:00.000Z');

function makeInput(overrides: Partial<ReportInput> = {}): ReportInput {
  return {
    analysis,
    contacts: matchResources(analysis.resourceCategories, analysis.urgency),
    language: 'en',
    source: 'gemini',
    generatedAt,
    ...overrides,
  };
}

describe('formatReport (English)', () => {
  const report = formatReport(
    makeInput({ originalText: 'Water is coming into our house.' }),
  );

  it('starts with the title and an en-IN timestamp', () => {
    expect(report.startsWith('LIFEBridge AI — Incident Report')).toBe(true);
    expect(report).toContain('Generated: 13 Dec 2026');
    expect(report).toContain('9:30');
    expect(report).toContain('IST');
  });

  it('includes incident type, urgency and reason', () => {
    expect(report).toContain('Incident type: Flood');
    expect(report).toContain(
      'Urgency: High — Water is entering homes and rising.',
    );
  });

  it('includes summary, facts, risks and action sections', () => {
    expect(report).toContain('Summary\nHeavy rain has flooded');
    expect(report).toContain(
      'Reported facts\n- Water has entered ground-floor homes.',
    );
    expect(report).toContain('Possible risks (inferred, not confirmed)');
    expect(report).toContain('Do now\n1. Call 112 if anyone is trapped.');
    expect(report).toContain('2. Move to higher ground.');
    expect(report).toContain('Do next\n1. Check on elderly neighbours.');
    expect(report).toContain('Avoid\n- Do not walk through moving floodwater.');
  });

  it('lists verified contacts as name — number', () => {
    expect(report).toContain('Verified helplines');
    expect(report).toMatch(/- .+ — 112/);
    expect(report).toMatch(/- .+ — 1078/);
  });

  it('includes the reporter-provided location when present', () => {
    const located = formatReport(
      makeInput({ location: '  Near Government School, Rampur  ' }),
    );
    expect(located).toContain('Location: Near Government School, Rampur');
    expect(formatReport(makeInput({ location: '   ' }))).not.toContain(
      'Location:',
    );
  });

  it('includes the original report when provided', () => {
    expect(report).toContain(
      'Original report\nWater is coming into our house.',
    );
  });

  it('omits the original report section when not provided', () => {
    expect(formatReport(makeInput())).not.toContain('Original report');
  });

  it('ends with the disclaimer pointing at 112', () => {
    expect(report).toContain('not confirmed fact');
    expect(report).toContain('call 112 immediately');
    expect(report.trimEnd().endsWith('call 112 immediately.')).toBe(true);
  });

  it('has no demo line for live AI reports', () => {
    expect(report).not.toContain('Demo data');
  });

  it('adds a clear demo line for demo reports', () => {
    const demo = formatReport(makeInput({ source: 'demo' }));
    expect(demo).toContain('Demo data');
    expect(demo).toContain('sample analysis');
  });

  it('omits empty list sections', () => {
    const sparse = formatReport(
      makeInput({
        analysis: { ...analysis, risks: [], donts: [], nextActions: [] },
      }),
    );
    expect(sparse).not.toContain('Possible risks');
    expect(sparse).not.toContain('Avoid');
    expect(sparse).not.toContain('Do next');
  });
});

describe('formatReport (Hindi)', () => {
  const report = formatReport(makeInput({ language: 'hi', source: 'demo' }));

  it('uses Hindi labels throughout', () => {
    const located = formatReport(
      makeInput({ language: 'hi', location: 'सरकारी स्कूल के पास, रामपुर' }),
    );
    expect(located).toContain('स्थान: सरकारी स्कूल के पास, रामपुर');
    expect(report).toContain('घटना रिपोर्ट');
    expect(report).toContain('घटना का प्रकार: बाढ़');
    expect(report).toContain('तात्कालिकता: उच्च');
    expect(report).toContain('सारांश');
    expect(report).toContain('बताई गई जानकारी');
    expect(report).toContain('संभावित जोखिम (अनुमानित, पुष्ट नहीं)');
    expect(report).toContain('अभी करें');
    expect(report).toContain('इसके बाद करें');
    expect(report).toContain('इनसे बचें');
    expect(report).toContain('सत्यापित हेल्पलाइन नंबर');
  });

  it('uses Hindi contact names with the same numbers', () => {
    expect(report).toMatch(/- .+ — 112/);
    expect(report).toContain('आपदा प्रबंधन');
  });

  it('has a Hindi demo line and disclaimer', () => {
    expect(report).toContain('डेमो डेटा');
    expect(report).toContain('अस्वीकरण');
    expect(report).toContain('112');
  });
});

describe('reportDownloadFilename', () => {
  it('includes the IST date and time', () => {
    expect(reportDownloadFilename(generatedAt)).toBe(
      'lifebridge-report-2026-12-13-0930.txt',
    );
  });
});

describe('whatsappShareUrl', () => {
  it('builds a wa.me link with the encoded report', () => {
    const text = 'Line one\nLine two & more? 100%';
    expect(whatsappShareUrl(text)).toBe(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
    );
  });

  it('round-trips a full report through the URL', () => {
    const report = formatReport(makeInput());
    const url = whatsappShareUrl(report);
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(
      report,
    );
    expect(url).not.toContain('\n');
    expect(url).not.toContain(' ');
  });
});
