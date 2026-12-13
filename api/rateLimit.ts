/**
 * In-memory sliding-window rate limiter for POST /api/analyze.
 *
 * Best-effort by design: state lives in one serverless instance, so
 * concurrent instances each keep their own window and a cold start
 * resets it. That still stops a single client from hammering one
 * instance and burning Gemini quota, which is the goal here; it is
 * not a distributed quota system.
 */

export const RATE_LIMIT_MAX_REQUESTS = 20;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export interface RateLimitDecision {
  allowed: boolean;
  /** Requests still available in the current window after this one. */
  remaining: number;
  /** Seconds until the oldest request leaves the window (0 if allowed). */
  retryAfterSeconds: number;
}

export interface RateLimiterOptions {
  limit?: number;
  windowMs?: number;
  /** Injectable clock so tests can move time without waiting. */
  now?: () => number;
}

export class SlidingWindowRateLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly hits = new Map<string, number[]>();

  constructor(options: RateLimiterOptions = {}) {
    this.limit = options.limit ?? RATE_LIMIT_MAX_REQUESTS;
    this.windowMs = options.windowMs ?? RATE_LIMIT_WINDOW_MS;
    this.now = options.now ?? Date.now;
    if (!Number.isInteger(this.limit) || this.limit < 1) {
      throw new Error('Rate limit must be a positive integer.');
    }
    if (this.windowMs < 1) {
      throw new Error('Rate limit window must be positive.');
    }
  }

  check(key: string): RateLimitDecision {
    const now = this.now();
    const windowStart = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter(
      (timestamp) => timestamp > windowStart,
    );

    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      const retryAfterMs = recent[0] + this.windowMs - now;
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
      };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return {
      allowed: true,
      remaining: this.limit - recent.length,
      retryAfterSeconds: 0,
    };
  }

  /** Drops all recorded hits. Used by tests; not needed in production. */
  reset(): void {
    this.hits.clear();
  }
}
