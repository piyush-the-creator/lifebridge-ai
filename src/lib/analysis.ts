import { z } from 'zod';

/**
 * Shared contract between the browser client and the /api/analyze
 * serverless function. Both sides validate with these schemas, so the
 * AI output shape is enforced twice: once where it is produced and
 * once where it is rendered.
 */

export const URGENCY_LEVELS = ['critical', 'high', 'medium', 'low'] as const;
export type Urgency = (typeof URGENCY_LEVELS)[number];

export const INCIDENT_TYPES = [
  'flood',
  'fire',
  'road-accident',
  'medical',
  'missing-person',
  'violence',
  'food-shortage',
  'public-safety',
  'other',
] as const;
export type IncidentType = (typeof INCIDENT_TYPES)[number];

/**
 * Categories the verified resource directory can answer. The AI only
 * ever picks categories from this list; it never produces a phone
 * number. Contacts come from src/lib/resources.ts.
 */
export const RESOURCE_CATEGORIES = [
  'emergency',
  'police',
  'fire',
  'ambulance',
  'disaster',
  'child',
  'women',
  'elderly',
  'mental-health',
  'cyber-fraud',
] as const;
export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

export const UI_LANGUAGES = ['en', 'hi'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

export const DETECTED_LANGUAGES = ['en', 'hi', 'hinglish', 'other'] as const;
export type DetectedLanguage = (typeof DETECTED_LANGUAGES)[number];

const shortText = z.string().trim().min(1).max(600);
const textList = z.array(shortText).max(8);

export const analysisResultSchema = z.object({
  incidentType: z.enum(INCIDENT_TYPES),
  urgency: z.enum(URGENCY_LEVELS),
  urgencyReason: shortText,
  summary: z.string().trim().min(1).max(1200),
  /** Facts taken directly from the user's report or photo. */
  reportedFacts: textList,
  /** Risks the AI inferred; labelled as inference in the UI. */
  risks: textList,
  immediateActions: textList,
  nextActions: textList,
  donts: textList,
  /** Critical unknowns worth asking the reporter about. */
  missingInfoQuestions: z.array(shortText).max(5),
  resourceCategories: z.array(z.enum(RESOURCE_CATEGORIES)).min(1).max(5),
  detectedLanguage: z.enum(DETECTED_LANGUAGES),
});
export type AnalysisResult = z.infer<typeof analysisResultSchema>;

export const analyzeResponseSchema = z.object({
  analysis: analysisResultSchema,
  /** 'demo' means no Gemini key was configured; never shown as live AI. */
  source: z.enum(['gemini', 'demo']),
});
export type AnalyzeResponse = z.infer<typeof analyzeResponseSchema>;

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const analyzeRequestSchema = z
  .object({
    text: z.string().trim().max(4000).default(''),
    location: z.string().trim().min(1).max(300).optional(),
    additionalInfo: z.string().trim().max(2000).optional(),
    language: z.enum(UI_LANGUAGES).default('en'),
    image: z
      .object({
        mimeType: z.enum(IMAGE_MIME_TYPES),
        // Base64 payload; the cap keeps the decoded image near 2 MB.
        dataBase64: z
          .string()
          .min(1)
          .max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4)
          .regex(/^[A-Za-z0-9+/=]+$/, 'Image data must be base64.'),
      })
      .optional(),
  })
  .refine((value) => value.text.length > 0 || value.image !== undefined, {
    message: 'Describe the problem in text or attach a photo.',
  });
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;

/** Sort weight so critical always renders first in any mixed list. */
export const URGENCY_RANK: Record<Urgency, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

export function isLifeThreatening(urgency: Urgency): boolean {
  return urgency === 'critical';
}
