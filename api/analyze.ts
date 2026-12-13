import { z } from 'zod';
import {
  analysisResultSchema,
  analyzeRequestSchema,
  INCIDENT_TYPES,
  RESOURCE_CATEGORIES,
  URGENCY_LEVELS,
} from '../src/lib/analysis.js';
import type {
  AnalysisResult,
  AnalyzeRequest,
  UiLanguage,
} from '../src/lib/analysis.js';
import { SlidingWindowRateLimiter } from './rateLimit.js';

/**
 * POST /api/analyze — crisis triage analysis.
 *
 * With GEMINI_API_KEY set, the report (and optional photo) goes to
 * Gemini with a strict response schema, and the reply is validated
 * again here before it reaches the browser. Without a key the
 * endpoint returns a clearly labelled demo analysis so the product
 * can be evaluated without pretending to be live AI.
 *
 * Safety rule enforced in the prompt and by design: the model never
 * supplies phone numbers. It picks resource categories only; the
 * client renders numbers from the verified directory.
 */

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const UPSTREAM_TIMEOUT_MS = 9_000;

function geminiUrl(model?: string): string {
  const selected = model?.trim() || DEFAULT_GEMINI_MODEL;
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(selected)}:generateContent`;
}

const UPSTREAM_ERROR =
  'Analysis service unavailable. Please retry, or call 112 if this is an emergency.';

const INVALID_REQUEST_ERROR =
  'Invalid request. Describe the problem in text or attach a photo (JPEG, PNG or WebP, up to 2 MB).';

const RATE_LIMIT_ERROR =
  'Too many requests. Please wait a few minutes and try again, or call 112 if this is an emergency.';

/**
 * Shared limiter for the deployed handler: 20 requests per client IP
 * per 10 minutes. Best-effort per serverless instance — each warm
 * instance keeps its own window (see api/rateLimit.ts).
 */
const sharedRateLimiter = new SlidingWindowRateLimiter();

export interface AnalyzeDeps {
  apiKey?: string;
  model?: string;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
  /** Client IP used as the rate-limit key. Defaults to 'unknown'. */
  clientIp?: string;
  /** Injectable for tests; the deployed handler uses a shared instance. */
  rateLimiter?: SlidingWindowRateLimiter;
}

export interface AnalyzeOutcome {
  status: number;
  json: unknown;
  headers?: Record<string, string>;
}

/**
 * Prewritten demo analysis (flood scenario) used when no Gemini key
 * is configured. Parsed through the same schema as live output so
 * demo mode can never drift from the contract. Mentions only 112.
 */
const DEMO_ANALYSES: Record<UiLanguage, AnalysisResult> = {
  en: analysisResultSchema.parse({
    incidentType: 'flood',
    urgency: 'high',
    urgencyReason:
      'Water is entering homes and still rising, which can quickly trap residents and cut off escape routes.',
    summary:
      'Heavy rain has flooded the area and water is entering ground-floor homes. Families should move to higher ground and switch off electricity before water reaches wiring and appliances.',
    reportedFacts: [
      'Water has entered ground-floor homes.',
      'Rain is continuing and the water level is rising.',
      'Children and elderly family members are present in the affected homes.',
    ],
    risks: [
      'Electric shock if water reaches live wiring or appliances.',
      'Children and elderly residents may be trapped if the water rises further.',
      'Contaminated water can cause illness after contact or consumption.',
    ],
    immediateActions: [
      'Call 112 if anyone is trapped, injured, or in immediate danger.',
      'Move everyone, especially children and elderly members, to the highest safe floor or to higher ground.',
      'Switch off the main electricity supply if you can do so without standing in water.',
      'Keep phones, documents, medicines and drinking water in a waterproof bag with you.',
    ],
    nextActions: [
      'Inform neighbours and check on elderly residents nearby.',
      'Follow official local administration and weather updates before returning to flooded rooms.',
      'Photograph damage only after everyone is safe, for later records.',
    ],
    donts: [
      'Do not walk or drive through moving floodwater.',
      'Do not touch electrical switches or appliances while standing in water.',
      'Do not drink water that may have mixed with floodwater.',
    ],
    missingInfoQuestions: [
      'What is the exact location and the nearest landmark?',
      'How many people are affected, and is anyone injured or trapped?',
      'How deep is the water inside the homes right now?',
    ],
    resourceCategories: ['emergency', 'disaster', 'ambulance'],
    detectedLanguage: 'en',
  }),
  hi: analysisResultSchema.parse({
    incidentType: 'flood',
    urgency: 'high',
    urgencyReason:
      'घरों में पानी घुस रहा है और स्तर अभी भी बढ़ रहा है, जिससे लोग फंस सकते हैं और निकलने के रास्ते बंद हो सकते हैं।',
    summary:
      'भारी बारिश से इलाके में बाढ़ आ गई है और भूतल के घरों में पानी घुस गया है। परिवारों को ऊंची जगह पर जाना चाहिए और पानी बिजली के तारों व उपकरणों तक पहुंचने से पहले बिजली बंद कर देनी चाहिए।',
    reportedFacts: [
      'भूतल के घरों में पानी घुस गया है।',
      'बारिश जारी है और पानी का स्तर बढ़ रहा है।',
      'प्रभावित घरों में बच्चे और बुजुर्ग सदस्य मौजूद हैं।',
    ],
    risks: [
      'पानी चालू बिजली के तारों या उपकरणों तक पहुंचा तो बिजली का झटका लग सकता है।',
      'पानी और बढ़ा तो बच्चे और बुजुर्ग फंस सकते हैं।',
      'गंदे पानी के संपर्क या सेवन से बीमारी हो सकती है।',
    ],
    immediateActions: [
      'कोई फंसा हो, घायल हो या तत्काल खतरे में हो तो 112 पर कॉल करें।',
      'बच्चों और बुजुर्गों समेत सभी को सबसे ऊंची सुरक्षित मंजिल या ऊंची जगह पर ले जाएं।',
      'बिना पानी में खड़े हुए संभव हो तो घर की मुख्य बिजली बंद कर दें।',
      'फोन, दस्तावेज, दवाइयां और पीने का पानी जलरोधी थैले में अपने साथ रखें।',
    ],
    nextActions: [
      'पड़ोसियों को सूचना दें और आसपास के बुजुर्गों की खबर लें।',
      'बाढ़ वाले कमरों में लौटने से पहले स्थानीय प्रशासन और मौसम की आधिकारिक जानकारी देखें।',
      'सभी के सुरक्षित होने के बाद ही नुकसान की तस्वीरें लें, बाद के रिकॉर्ड के लिए।',
    ],
    donts: [
      'बहते बाढ़ के पानी में पैदल न चलें और वाहन न चलाएं।',
      'पानी में खड़े होकर बिजली के स्विच या उपकरण न छुएं।',
      'ऐसा पानी न पिएं जिसमें बाढ़ का पानी मिला हो सकता है।',
    ],
    missingInfoQuestions: [
      'सटीक स्थान और सबसे नजदीकी पहचान-चिह्न क्या है?',
      'कितने लोग प्रभावित हैं, और क्या कोई घायल या फंसा हुआ है?',
      'घरों के अंदर पानी अभी कितना गहरा है?',
    ],
    resourceCategories: ['emergency', 'disaster', 'ambulance'],
    detectedLanguage: 'hi',
  }),
};

function buildSystemInstruction(language: UiLanguage): string {
  const uiLanguage = language === 'hi' ? 'Hindi' : 'English';
  return [
    'You are LIFEBridge AI, a crisis triage assistant for people in India reporting emergencies and urgent local problems such as floods, fires, road accidents, medical emergencies, missing persons, violence, food shortages and public safety hazards.',
    'Your job is triage, not rescue dispatch: classify the incident, judge urgency, and give practical guidance the reporter can act on immediately.',
    '',
    'Rules you must always follow:',
    `- incidentType must be one of: ${INCIDENT_TYPES.join(', ')}.`,
    `- urgency must be one of: ${URGENCY_LEVELS.join(', ')}. Use "critical" only when life is in immediate danger, "high" when serious harm is likely without prompt action, "medium" for urgent but stable situations, and "low" for non-urgent problems. Always explain the choice in urgencyReason.`,
    '- reportedFacts must contain only facts stated in the report or clearly visible in the attached photo. Never add facts the reporter did not provide.',
    '- If a reporter-provided location is supplied, treat it as a reported fact exactly as written. Do not invent a more precise address, landmark, route or distance from it.',
    '- risks are dangers you infer from the situation. Keep them clearly separate from reportedFacts and phrase them as possibilities, not certainties.',
    '- immediateActions are concrete steps to take right now, in order. nextActions are steps for the following hours. donts are actions that would make things worse. Keep every step short, practical and possible for an ordinary person with no special equipment.',
    '- If the situation is life-threatening (urgency "critical", or anyone trapped, seriously injured, or in immediate danger), the first immediate action must be to call 112.',
    '- missingInfoQuestions lists the critical unknowns that would change your advice, such as exact location, number of people affected, or whether anyone is injured. Ask at most five, only about things the reporter has not already told you.',
    `- resourceCategories must be chosen only from this list: ${RESOURCE_CATEGORIES.join(', ')}. Pick every category that could genuinely help, at most five.`,
    '- NEVER invent phone numbers, helpline numbers, NGO names, addresses, place names, or statistics. The only phone number you may ever mention is 112, the integrated emergency number for India. For every other kind of help, rely on resourceCategories; verified numbers are shown to the user separately.',
    '- Do not state unverified details as fact. If the report is vague or contradictory, say what is unclear in the summary and ask about it in missingInfoQuestions instead of guessing.',
    `- Language: reply in the language the user wrote in. Hindi input gets Hindi output, Hinglish (Hindi in Latin script) gets a Hinglish/Hindi mix, and English gets English. If the input language is ambiguous, use the user's interface language preference, which is ${uiLanguage}. Set detectedLanguage to the language you detected in the report.`,
    '- Keep the tone calm, direct and supportive. No blame, no panic, no long explanations.',
  ].join('\n');
}

/**
 * OpenAPI-subset schema for Gemini structured output, mirroring
 * analysisResultSchema. The reply is still validated with zod after
 * it comes back; this only steers the model toward the right shape.
 */
const GEMINI_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    incidentType: { type: 'STRING', enum: [...INCIDENT_TYPES] },
    urgency: { type: 'STRING', enum: [...URGENCY_LEVELS] },
    urgencyReason: { type: 'STRING' },
    summary: { type: 'STRING' },
    reportedFacts: { type: 'ARRAY', items: { type: 'STRING' } },
    risks: { type: 'ARRAY', items: { type: 'STRING' } },
    immediateActions: { type: 'ARRAY', items: { type: 'STRING' } },
    nextActions: { type: 'ARRAY', items: { type: 'STRING' } },
    donts: { type: 'ARRAY', items: { type: 'STRING' } },
    missingInfoQuestions: { type: 'ARRAY', items: { type: 'STRING' } },
    resourceCategories: {
      type: 'ARRAY',
      items: { type: 'STRING', enum: [...RESOURCE_CATEGORIES] },
    },
    detectedLanguage: {
      type: 'STRING',
      enum: ['en', 'hi', 'hinglish', 'other'],
    },
  },
  required: [
    'incidentType',
    'urgency',
    'urgencyReason',
    'summary',
    'reportedFacts',
    'risks',
    'immediateActions',
    'nextActions',
    'donts',
    'missingInfoQuestions',
    'resourceCategories',
    'detectedLanguage',
  ],
} as const;

function buildUserText(request: AnalyzeRequest): string {
  const lines: string[] = ['Report from the user:'];
  lines.push(
    request.text.length > 0
      ? request.text
      : '(No text provided; the user attached a photo only.)',
  );
  if (request.location) {
    lines.push('', `Reporter-provided location: ${request.location}`);
  }
  if (request.additionalInfo && request.additionalInfo.length > 0) {
    lines.push(
      '',
      'Follow-up answers from the user to earlier questions:',
      request.additionalInfo,
    );
  }
  if (request.image) {
    lines.push(
      '',
      'A photo of the situation is attached. Use it only for facts that are clearly visible in it.',
    );
  }
  return lines.join('\n');
}

const geminiReplySchema = z.looseObject({
  candidates: z
    .array(
      z.looseObject({
        finishReason: z.string().optional(),
        content: z
          .looseObject({
            parts: z
              .array(
                z.looseObject({
                  text: z.string().optional(),
                  thought: z.boolean().optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .min(1),
});

function stripJsonFence(text: string): string {
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(text);
  return match ? match[1].trim() : text;
}

function extractReplyText(payload: unknown): string | null {
  const parsed = geminiReplySchema.safeParse(payload);
  if (!parsed.success) return null;
  const parts = parsed.data.candidates[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => part.thought !== true)
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  if (text.length === 0) return null;
  const cleaned = stripJsonFence(text);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Strip whitespace and accidental surrounding quotes from env vars
 * (e.g. when a key is pasted into Vercel as "AIza...").
 */
function normalizeApiKey(raw?: string): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    const unquoted = trimmed.slice(1, -1).trim();
    return unquoted.length > 0 ? unquoted : undefined;
  }
  return trimmed;
}

function redactKey(text: string, apiKey: string): string {
  return apiKey ? text.split(apiKey).join('[redacted]') : text;
}

async function readSafeUpstreamError(
  response: Response,
  apiKey: string,
): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    if (typeof response.text === 'function') {
      const raw = await response.text();
      try {
        body = JSON.parse(raw);
      } catch {
        return {
          status: response.status,
          snippet: redactKey(raw, apiKey).slice(0, 300),
        };
      }
    } else if (typeof response.json === 'function') {
      body = await response.json();
    }
  } catch {
    return { status: response.status };
  }

  const errObj =
    body !== null &&
    typeof body === 'object' &&
    'error' in body &&
    body.error !== null &&
    typeof body.error === 'object'
      ? (body.error as Record<string, unknown>)
      : null;

  return {
    status: response.status,
    errorCode: errObj?.code,
    errorStatus: errObj?.status,
    errorMessage:
      typeof errObj?.message === 'string'
        ? redactKey(errObj.message, apiKey).slice(0, 300)
        : undefined,
  };
}

async function analyzeWithGemini(
  request: AnalyzeRequest,
  apiKey: string,
  fetchFn: typeof fetch,
  options?: { model?: string; timeoutMs?: number },
): Promise<AnalyzeOutcome> {
  const parts: Record<string, unknown>[] = [{ text: buildUserText(request) }];
  if (request.image) {
    parts.push({
      inlineData: {
        mimeType: request.image.mimeType,
        data: request.image.dataBase64,
      },
    });
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), options?.timeoutMs ?? UPSTREAM_TIMEOUT_MS)
    : undefined;

  let payload: unknown;
  try {
    const response = await fetchFn(geminiUrl(options?.model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Header only: the key must never appear in a URL or a log.
        'x-goog-api-key': apiKey,
      },
      signal: controller?.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(request.language) }],
        },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: GEMINI_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
      }),
    });
    if (!response.ok) {
      const details = await readSafeUpstreamError(response, apiKey);
      console.error('[api/analyze] Gemini HTTP error', details);
      return { status: 502, json: { error: UPSTREAM_ERROR } };
    }
    payload = await response.json();
  } catch (error) {
    const message =
      error instanceof Error ? redactKey(error.message, apiKey) : 'unknown';
    console.error('[api/analyze] Gemini fetch failed', {
      name: error instanceof Error ? error.name : typeof error,
      message,
    });
    return { status: 502, json: { error: UPSTREAM_ERROR } };
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }

  const replyText = extractReplyText(payload);
  if (replyText === null) {
    const finishReason =
      payload !== null &&
      typeof payload === 'object' &&
      'candidates' in payload &&
      Array.isArray(payload.candidates) &&
      payload.candidates[0] !== null &&
      typeof payload.candidates[0] === 'object' &&
      'finishReason' in payload.candidates[0]
        ? payload.candidates[0].finishReason
        : undefined;
    console.error('[api/analyze] Gemini returned no usable reply text', {
      finishReason,
    });
    return { status: 502, json: { error: UPSTREAM_ERROR } };
  }

  let analysisJson: unknown;
  try {
    analysisJson = JSON.parse(replyText);
  } catch {
    console.error('[api/analyze] Gemini reply was not valid JSON');
    return { status: 502, json: { error: UPSTREAM_ERROR } };
  }

  const analysis = analysisResultSchema.safeParse(analysisJson);
  if (!analysis.success) {
    console.error('[api/analyze] Gemini reply failed schema validation', {
      issues: analysis.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        code: issue.code,
      })),
    });
    return { status: 502, json: { error: UPSTREAM_ERROR } };
  }
  return { status: 200, json: { analysis: analysis.data, source: 'gemini' } };
}

export async function handleAnalyze(
  body: unknown,
  deps: AnalyzeDeps,
): Promise<AnalyzeOutcome> {
  // Count every request, valid or not, so malformed spam is limited too.
  if (deps.rateLimiter) {
    const decision = deps.rateLimiter.check(deps.clientIp ?? 'unknown');
    if (!decision.allowed) {
      return {
        status: 429,
        json: { error: RATE_LIMIT_ERROR },
        headers: { 'Retry-After': String(decision.retryAfterSeconds) },
      };
    }
  }

  const parsed = analyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return { status: 400, json: { error: INVALID_REQUEST_ERROR } };
  }
  const request = parsed.data;

  const apiKey = normalizeApiKey(deps.apiKey);
  if (!apiKey) {
    return {
      status: 200,
      json: { analysis: DEMO_ANALYSES[request.language], source: 'demo' },
    };
  }
  return analyzeWithGemini(request, apiKey, deps.fetchFn ?? fetch, {
    model: deps.model,
    timeoutMs: deps.timeoutMs,
  });
}

/** Minimal structural types so no @vercel/node dependency is needed. */
interface AnalyzeHttpRequest {
  method?: string;
  body?: unknown;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

/**
 * Client IP for rate limiting. On Vercel, x-forwarded-for is set by
 * the platform; the first entry is the original client. Falls back to
 * the socket address, then a shared 'unknown' bucket.
 */
function clientIpFrom(req: AnalyzeHttpRequest): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  const first = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const ip = first?.split(',')[0]?.trim();
  if (ip) return ip;
  const realIp = req.headers?.['x-real-ip'];
  const real = Array.isArray(realIp) ? realIp[0] : realIp;
  if (real?.trim()) return real.trim();
  return req.socket?.remoteAddress ?? 'unknown';
}

interface AnalyzeHttpResponse {
  status: (code: number) => AnalyzeHttpResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
}

export default async function handler(
  req: AnalyzeHttpRequest,
  res: AnalyzeHttpResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  let body: unknown = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = null;
    }
  }

  const outcome = await handleAnalyze(body, {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_MODEL,
    clientIp: clientIpFrom(req),
    rateLimiter: sharedRateLimiter,
  });
  for (const [name, value] of Object.entries(outcome.headers ?? {})) {
    res.setHeader?.(name, value);
  }
  res.status(outcome.status).json(outcome.json);
}
