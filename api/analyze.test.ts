import { afterEach, describe, expect, it, vi } from 'vitest';
import { analyzeResponseSchema } from '../src/lib/analysis';
import type { AnalysisResult } from '../src/lib/analysis';
import handler, { handleAnalyze } from './analyze';
import { SlidingWindowRateLimiter } from './rateLimit';

const API_KEY = 'test-key-not-a-real-secret';
const UPSTREAM_ERROR =
  'Analysis service unavailable. Please retry, or call 112 if this is an emergency.';

const aiAnalysis: AnalysisResult = {
  incidentType: 'fire',
  urgency: 'critical',
  urgencyReason: 'Flames are spreading inside an occupied home.',
  summary: 'A fire has broken out in a home with people still inside.',
  reportedFacts: ['Smoke and flames are visible from the kitchen.'],
  risks: ['Smoke inhalation for anyone still inside.'],
  immediateActions: ['Call 112 now.', 'Get everyone outside.'],
  nextActions: ['Meet the fire crew and tell them who may be inside.'],
  donts: ['Do not go back inside for belongings.'],
  missingInfoQuestions: ['Is anyone still inside?'],
  resourceCategories: ['emergency', 'fire', 'ambulance'],
  detectedLanguage: 'en',
};

interface SentPayload {
  systemInstruction: { parts: { text: string }[] };
  contents: { role: string; parts: Record<string, unknown>[] }[];
  generationConfig: {
    responseMimeType: string;
    temperature: number;
    responseSchema: {
      type: string;
      required: string[];
      properties: Record<
        string,
        { type: string; enum?: string[]; items?: { enum?: string[] } }
      >;
    };
  };
}

function geminiReply(text: string): unknown {
  return { candidates: [{ content: { parts: [{ text }] } }] };
}

function fakeResponse(ok: boolean, payload: unknown): Response {
  return {
    ok,
    status: ok ? 200 : 500,
    json: () => Promise.resolve(payload),
  } as unknown as Response;
}

interface CapturedCall {
  url: string;
  init: RequestInit | undefined;
}

function capturingFetch(respond: () => Response): {
  fetchFn: typeof fetch;
  calls: CapturedCall[];
} {
  const calls: CapturedCall[] = [];
  const fetchFn: typeof fetch = (input, init) => {
    calls.push({ url: String(input), init });
    return Promise.resolve(respond());
  };
  return { fetchFn, calls };
}

function sentPayload(call: CapturedCall): SentPayload {
  return JSON.parse(String(call.init?.body)) as SentPayload;
}

function allNumbers(value: unknown): string[] {
  if (typeof value === 'string') return value.match(/[0-9]+/g) ?? [];
  if (Array.isArray(value)) return value.flatMap(allNumbers);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(allNumbers);
  }
  return [];
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('handleAnalyze with a Gemini key', () => {
  it('returns the validated analysis and sends a structured request', async () => {
    const { fetchFn, calls } = capturingFetch(() =>
      fakeResponse(true, geminiReply(JSON.stringify(aiAnalysis))),
    );

    const outcome = await handleAnalyze(
      {
        text: 'Fire in our kitchen, smoke everywhere.',
        location: 'Near City Market, Indore',
        additionalInfo: 'Two people are still inside.',
        language: 'en',
        image: { mimeType: 'image/png', dataBase64: 'aGVsbG8=' },
      },
      { apiKey: API_KEY, fetchFn },
    );

    expect(outcome.status).toBe(200);
    const envelope = analyzeResponseSchema.parse(outcome.json);
    expect(envelope.source).toBe('gemini');
    expect(envelope.analysis).toEqual(aiAnalysis);

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call.url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(call.url).not.toContain(API_KEY);
    expect(call.init?.method).toBe('POST');
    const headers = call.init?.headers as Record<string, string>;
    expect(headers['x-goog-api-key']).toBe(API_KEY);
    expect(headers['Content-Type']).toBe('application/json');

    const payload = sentPayload(call);
    const instruction = payload.systemInstruction.parts[0].text;
    expect(instruction).toContain('112');
    expect(instruction).toContain('NEVER invent phone numbers');
    expect(instruction).toContain('resourceCategories');
    expect(instruction).toContain('reportedFacts');

    expect(payload.contents).toHaveLength(1);
    expect(payload.contents[0].role).toBe('user');
    const parts = payload.contents[0].parts;
    expect(parts).toHaveLength(2);
    expect(String(parts[0].text)).toContain(
      'Fire in our kitchen, smoke everywhere.',
    );
    expect(String(parts[0].text)).toContain(
      'Reporter-provided location: Near City Market, Indore',
    );
    expect(String(parts[0].text)).toContain('Follow-up answers from the user');
    expect(String(parts[0].text)).toContain('Two people are still inside.');
    expect(String(parts[0].text)).toContain('photo');
    expect(parts[1]).toEqual({
      inlineData: { mimeType: 'image/png', data: 'aGVsbG8=' },
    });

    expect(payload.generationConfig.responseMimeType).toBe('application/json');
    expect(payload.generationConfig.temperature).toBe(0.2);
    const schema = payload.generationConfig.responseSchema;
    expect(schema.type).toBe('OBJECT');
    expect(schema.required).toContain('incidentType');
    expect(schema.required).toContain('resourceCategories');
    expect(schema.required).toHaveLength(12);
    expect(schema.properties.urgency.enum).toEqual([
      'critical',
      'high',
      'medium',
      'low',
    ]);
    expect(schema.properties.resourceCategories.items?.enum).toContain(
      'mental-health',
    );
    expect(schema.properties.incidentType.enum).toContain('flood');
  });

  it('omits inlineData and follow-up text when not provided', async () => {
    const { fetchFn, calls } = capturingFetch(() =>
      fakeResponse(true, geminiReply(JSON.stringify(aiAnalysis))),
    );
    const outcome = await handleAnalyze(
      { text: 'Smoke near the market.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(200);
    const parts = sentPayload(calls[0]).contents[0].parts;
    expect(parts).toHaveLength(1);
    expect(String(parts[0].text)).not.toContain('Follow-up answers');
    expect(String(parts[0].text)).not.toContain('Reporter-provided location');
  });

  it('returns 502 on a Gemini HTTP error without leaking key or body', async () => {
    const { fetchFn } = capturingFetch(() =>
      fakeResponse(false, { error: { message: `bad key ${API_KEY}` } }),
    );
    const outcome = await handleAnalyze(
      { text: 'Help needed.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(502);
    expect(outcome.json).toEqual({ error: UPSTREAM_ERROR });
    expect(JSON.stringify(outcome.json)).not.toContain(API_KEY);
  });

  it('returns 502 when the network call throws', async () => {
    const fetchFn: typeof fetch = () => Promise.reject(new Error('offline'));
    const outcome = await handleAnalyze(
      { text: 'Help needed.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(502);
    expect(outcome.json).toEqual({ error: UPSTREAM_ERROR });
  });

  it('returns 502 on malformed JSON from the model', async () => {
    const { fetchFn } = capturingFetch(() =>
      fakeResponse(true, geminiReply('not json {')),
    );
    const outcome = await handleAnalyze(
      { text: 'Help needed.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(502);
    expect(outcome.json).toEqual({ error: UPSTREAM_ERROR });
  });

  it('returns 502 when the model output fails schema validation', async () => {
    const invalid = { ...aiAnalysis, urgency: 'severe' };
    const { fetchFn } = capturingFetch(() =>
      fakeResponse(true, geminiReply(JSON.stringify(invalid))),
    );
    const outcome = await handleAnalyze(
      { text: 'Help needed.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(502);
    expect(outcome.json).toEqual({ error: UPSTREAM_ERROR });
  });

  it('returns 502 when the reply has no candidates', async () => {
    const { fetchFn } = capturingFetch(() =>
      fakeResponse(true, { candidates: [] }),
    );
    const outcome = await handleAnalyze(
      { text: 'Help needed.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(502);
  });

  it('ignores thought parts and strips markdown code fences from the reply', async () => {
    const fenced = `\`\`\`json\n${JSON.stringify(aiAnalysis)}\n\`\`\``;
    const { fetchFn } = capturingFetch(() =>
      fakeResponse(true, {
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'Internal reasoning...' },
                { text: fenced },
              ],
            },
          },
        ],
      }),
    );

    const outcome = await handleAnalyze(
      { text: 'Fire in the kitchen.' },
      { apiKey: API_KEY, fetchFn },
    );
    expect(outcome.status).toBe(200);
    const envelope = analyzeResponseSchema.parse(outcome.json);
    expect(envelope.source).toBe('gemini');
    expect(envelope.analysis).toEqual(aiAnalysis);
  });

  it('strips accidental surrounding quotes from the API key and supports custom models', async () => {
    const { fetchFn, calls } = capturingFetch(() =>
      fakeResponse(true, geminiReply(JSON.stringify(aiAnalysis))),
    );
    const outcome = await handleAnalyze(
      { text: 'Fire in the kitchen.' },
      { apiKey: `"${API_KEY}"`, model: 'gemini-3.5-flash-lite', fetchFn },
    );
    expect(outcome.status).toBe(200);
    expect(calls[0].url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    const headers = calls[0].init?.headers as Record<string, string>;
    expect(headers['x-goog-api-key']).toBe(API_KEY);
  });

  it('falls back to demo mode when the API key is only empty quotes', async () => {
    const outcome = await handleAnalyze(
      { text: 'Flood water rising.', language: 'en' },
      { apiKey: '""' },
    );
    expect(outcome.status).toBe(200);
    const envelope = analyzeResponseSchema.parse(outcome.json);
    expect(envelope.source).toBe('demo');
  });

  it('redacts the API key when logging upstream text errors', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const fetchFn: typeof fetch = () =>
        Promise.resolve({
          ok: false,
          status: 400,
          text: () =>
            Promise.resolve(
              JSON.stringify({
                error: {
                  code: 400,
                  status: 'INVALID_ARGUMENT',
                  message: `API key not valid: ${API_KEY}`,
                },
              }),
            ),
        } as unknown as Response);

      const outcome = await handleAnalyze(
        { text: 'Help needed.' },
        { apiKey: API_KEY, fetchFn },
      );
      expect(outcome.status).toBe(502);
      expect(errorSpy).toHaveBeenCalled();
      const logged = JSON.stringify(errorSpy.mock.calls);
      expect(logged).not.toContain(API_KEY);
      expect(logged).toContain('[redacted]');
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('handleAnalyze validation', () => {
  it('returns 400 for an empty report', async () => {
    const outcome = await handleAnalyze({}, { apiKey: API_KEY });
    expect(outcome.status).toBe(400);
    const body = outcome.json as { error: string };
    expect(body.error).toContain('Describe the problem');
  });

  it('returns 400 for a non-object body', async () => {
    expect((await handleAnalyze('help', {})).status).toBe(400);
    expect((await handleAnalyze(null, {})).status).toBe(400);
    expect((await handleAnalyze(undefined, {})).status).toBe(400);
  });

  it('returns 400 for an unsupported image type', async () => {
    const outcome = await handleAnalyze(
      { image: { mimeType: 'image/gif', dataBase64: 'aGVsbG8=' } },
      {},
    );
    expect(outcome.status).toBe(400);
  });
});

describe('handleAnalyze demo mode', () => {
  it('returns the English flood sample when no key is configured', async () => {
    const outcome = await handleAnalyze(
      { text: 'Anything at all.', language: 'en' },
      {},
    );
    expect(outcome.status).toBe(200);
    const envelope = analyzeResponseSchema.parse(outcome.json);
    expect(envelope.source).toBe('demo');
    expect(envelope.analysis.incidentType).toBe('flood');
    expect(envelope.analysis.detectedLanguage).toBe('en');
    expect(envelope.analysis.immediateActions.length).toBeGreaterThan(0);
    expect(envelope.analysis.missingInfoQuestions.length).toBeGreaterThan(0);
  });

  it('returns the Hindi flood sample for Hindi UI language', async () => {
    const outcome = await handleAnalyze(
      { text: 'Paani bhar gaya hai.', language: 'hi' },
      { apiKey: '   ' },
    );
    expect(outcome.status).toBe(200);
    const envelope = analyzeResponseSchema.parse(outcome.json);
    expect(envelope.source).toBe('demo');
    expect(envelope.analysis.detectedLanguage).toBe('hi');
    expect(envelope.analysis.summary).toMatch(/[\u0900-\u097F]/);
  });

  it('mentions no number other than 112 in either demo sample', async () => {
    for (const language of ['en', 'hi'] as const) {
      const outcome = await handleAnalyze({ text: 'Report.', language }, {});
      const envelope = analyzeResponseSchema.parse(outcome.json);
      const numbers = allNumbers(envelope.analysis);
      expect(numbers.length).toBeGreaterThan(0);
      expect(numbers.every((number) => number === '112')).toBe(true);
    }
  });
});

describe('handleAnalyze rate limiting', () => {
  it('returns 429 with Retry-After once the per-IP limit is exceeded', async () => {
    const rateLimiter = new SlidingWindowRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => 1_000_000,
    });
    const deps = { clientIp: '203.0.113.9', rateLimiter };

    expect((await handleAnalyze({ text: 'Flood.' }, deps)).status).toBe(200);
    expect((await handleAnalyze({ text: 'Flood.' }, deps)).status).toBe(200);

    const blocked = await handleAnalyze({ text: 'Flood.' }, deps);
    expect(blocked.status).toBe(429);
    const body = blocked.json as { error: string };
    expect(body.error).toContain('Too many requests');
    expect(body.error).toContain('112');
    expect(blocked.headers?.['Retry-After']).toBe('60');
  });

  it('does not block a different client IP', async () => {
    const rateLimiter = new SlidingWindowRateLimiter({
      limit: 1,
      windowMs: 60_000,
      now: () => 1_000_000,
    });
    await handleAnalyze(
      { text: 'Flood.' },
      { clientIp: '203.0.113.9', rateLimiter },
    );
    const other = await handleAnalyze(
      { text: 'Flood.' },
      { clientIp: '203.0.113.10', rateLimiter },
    );
    expect(other.status).toBe(200);
  });

  it('counts invalid requests toward the limit', async () => {
    const rateLimiter = new SlidingWindowRateLimiter({
      limit: 1,
      windowMs: 60_000,
      now: () => 1_000_000,
    });
    const deps = { clientIp: '203.0.113.9', rateLimiter };
    expect((await handleAnalyze({}, deps)).status).toBe(400);
    expect((await handleAnalyze({ text: 'Flood.' }, deps)).status).toBe(429);
  });
});

describe('default handler', () => {
  function mockResponse() {
    const state = {
      statusCode: 0,
      body: undefined as unknown,
      headers: {} as Record<string, string>,
    };
    const res = {
      status(code: number) {
        state.statusCode = code;
        return res;
      },
      json(body: unknown) {
        state.body = body;
      },
      setHeader(name: string, value: string) {
        state.headers[name] = value;
      },
    };
    return { res, state };
  }

  it('rejects non-POST methods with 405', async () => {
    const { res, state } = mockResponse();
    await handler({ method: 'GET' }, res);
    expect(state.statusCode).toBe(405);
    expect(state.headers.Allow).toBe('POST');
  });

  it('accepts a JSON string body and returns demo analysis without a key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const { res, state } = mockResponse();
    await handler(
      {
        method: 'POST',
        body: JSON.stringify({ text: 'Flood water rising.', language: 'en' }),
      },
      res,
    );
    expect(state.statusCode).toBe(200);
    const envelope = analyzeResponseSchema.parse(state.body);
    expect(envelope.source).toBe('demo');
  });

  it('accepts an object body', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const { res, state } = mockResponse();
    await handler(
      { method: 'POST', body: { text: 'Flood water rising.' } },
      res,
    );
    expect(state.statusCode).toBe(200);
  });

  it('returns 400 for an unparseable string body', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const { res, state } = mockResponse();
    await handler({ method: 'POST', body: 'not json {' }, res);
    expect(state.statusCode).toBe(400);
  });

  it('rate limits a single client IP after 20 requests in 10 minutes', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    // Unique IP so this test cannot affect the others sharing the
    // handler's in-memory limiter.
    const req = {
      method: 'POST',
      body: { text: 'Flood water rising.' },
      headers: { 'x-forwarded-for': '198.51.100.23, 10.0.0.1' },
    };
    for (let i = 0; i < 20; i += 1) {
      const { res, state } = mockResponse();
      await handler(req, res);
      expect(state.statusCode).toBe(200);
    }
    const { res, state } = mockResponse();
    await handler(req, res);
    expect(state.statusCode).toBe(429);
    expect(Number(state.headers['Retry-After'])).toBeGreaterThan(0);
    const body = state.body as { error: string };
    expect(body.error).toContain('Too many requests');
  });
});
