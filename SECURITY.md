# Security — LIFEBridge AI

LIFEBridge AI handles crisis reports, so its security design starts from
one rule: the AI must never be able to put a wrong phone number in front
of someone in an emergency. This document describes how the app is built
to keep that rule, and how secrets, inputs and personal data are handled.

## Reporting a security issue

Please open an issue on the GitHub repository:
https://github.com/piyush-the-creator/lifebridge-ai/issues

Describe what you found and how to reproduce it. Please do not include a
real API key or anyone's personal information in the report.

## Gemini API key handling

- `GEMINI_API_KEY` exists only as a server-side environment variable. It
  is read exclusively inside the `/api/analyze` serverless function
  (`api/analyze.ts`); the browser never calls Gemini directly and the key
  never appears in the client bundle or in this repository.
- The key is sent to Google in the `x-goog-api-key` request header, never
  in a URL, so it cannot leak through logs that record URLs.
- `.env.example` documents the variable name without a value. The
  variable must never be prefixed with `VITE_`, which would expose it in
  the browser bundle; `.env` files are git-ignored.
- Upstream errors return a generic message. Error bodies from Gemini,
  which could echo request details, are never forwarded to the browser.
- When no key is configured, the endpoint returns a clearly labelled
  demo analysis (`source: "demo"`) instead of pretending to be live AI.

## Verified contacts: the AI never generates numbers

- Every helpline shown comes from a static, in-code directory
  (`src/lib/resources.ts`) of official Indian numbers — 112, 100, 101,
  108/102, 1078, 1098, 181/1091, 14567, 14416 and 1930 — verified against
  the National Portal of India helpline directory (india.gov.in) and
  corroborating government sources, with the source recorded per entry.
- Gemini's structured output contains only resource _categories_ (for
  example `ambulance` or `child`), chosen from a fixed enum. The
  application maps categories to numbers from the verified directory.
  There is no code path by which a model-generated number can be
  displayed, and the system instruction additionally forbids the model
  from mentioning any number other than 112.
- Directory integrity and category-to-number matching are covered by
  unit tests, so a category can only ever resolve to a verified number.

## Input validation

- Requests and responses are validated with zod schemas shared by the
  client and the server (`src/lib/analysis.ts`). The server validates
  the incoming report before calling Gemini and validates the model's
  reply before returning it; the client validates again before
  rendering. Malformed model output produces a generic error, never a
  partially rendered result.
- Report text is capped at 4000 characters, location at 300, and
  follow-up answers at 2000.
- Photos are limited to JPEG, PNG or WebP. The browser rejects files
  over 10 MB, resizes to at most 1280px on the longest side and
  re-encodes before sending; the server independently caps the decoded
  image near 2 MB and checks the base64 payload format.
- The endpoint accepts `POST` only; other methods return `405`.
- The UI renders model output as React text. There is no `innerHTML` or
  `dangerouslySetInnerHTML` anywhere in the codebase.

## Rate limiting

- `POST /api/analyze` is rate limited to 20 requests per client IP per
  10 minutes (sliding window, `api/rateLimit.ts`). Requests over the
  limit return `429` with a JSON error and a `Retry-After` header.
  Invalid requests count toward the limit, so malformed spam is limited
  too.
- Honest scope: the limiter state lives in memory in one serverless
  instance. Concurrent instances each keep their own window and a cold
  start resets it, so this is best-effort abuse protection for the
  Gemini quota, not a distributed quota system.

## Privacy

- No user accounts, no analytics and no tracking scripts.
- Completed reports — including any location the user supplied — are
  saved only in that browser's `localStorage` (newest first, capped at
  20). Nothing is uploaded to a server for storage, and entries can be
  deleted individually or cleared in the history view. Stored data is
  validated with zod on load, so corrupted or outdated entries are
  dropped rather than trusted.
- Attached photos are sent for analysis but are not saved in history
  and never encoded into a shareable report link.
- A shareable report link encodes the completed report (analysis,
  original text and any supplied location) in the URL hash, so nothing
  is uploaded to create it — but anyone who receives the link can read
  that report. Decoded link payloads are treated as untrusted input:
  zod-validated, size-capped, and contacts are re-derived from the
  verified directory on open rather than taken from the link.
- Location is requested only when the user taps **Use my location**, is
  sent only as report context to the analysis function, and is never
  geocoded by an external service. A manually typed location works
  without any permission.
- Voice dictation uses the browser's Web Speech API; the app itself
  stores no audio.

## Security headers

`vercel.json` applies these headers to every route:

- `Content-Security-Policy`: `default-src 'self'` with scripts, styles,
  fonts and connections restricted to `'self'`, images limited to
  `'self'`, `data:` and `blob:` (for photo previews), `object-src
'none'`, `frame-ancestors 'none'` and `upgrade-insecure-requests`.
  Because the browser only talks to `/api/analyze` on the same origin,
  no external origin needs to be allow-listed.
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy`: camera and payment disabled; microphone and
  geolocation limited to the app itself, matching the voice-input and
  location features.

## Dependency and CI checks

GitHub Actions CI runs ESLint (including `jsx-a11y`), TypeScript
typechecking, the Vitest suite with coverage thresholds, a production
build, `npm audit --audit-level=high`, and a Playwright end-to-end test
of the core flow on every push and pull request.
