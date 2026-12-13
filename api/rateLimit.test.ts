import { describe, expect, it } from 'vitest';
import {
  RATE_LIMIT_MAX_REQUESTS,
  RATE_LIMIT_WINDOW_MS,
  SlidingWindowRateLimiter,
} from './rateLimit';

describe('SlidingWindowRateLimiter', () => {
  it('allows requests under the limit and counts down remaining', () => {
    let now = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({
      limit: 3,
      windowMs: 60_000,
      now: () => now,
    });

    expect(limiter.check('203.0.113.1')).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    now += 1000;
    expect(limiter.check('203.0.113.1').remaining).toBe(1);
    now += 1000;
    expect(limiter.check('203.0.113.1')).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });
  });

  it('blocks over the limit with a Retry-After based on the oldest hit', () => {
    let now = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => now,
    });

    limiter.check('203.0.113.1');
    now += 10_000;
    limiter.check('203.0.113.1');
    now += 10_000;
    // Oldest hit was 20s ago in a 60s window: retry in 40s.
    expect(limiter.check('203.0.113.1')).toEqual({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 40,
    });
  });

  it('allows again once the window slides past the oldest hits', () => {
    let now = 1_000_000;
    const limiter = new SlidingWindowRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => now,
    });

    limiter.check('203.0.113.1');
    now += 30_000;
    limiter.check('203.0.113.1');
    expect(limiter.check('203.0.113.1').allowed).toBe(false);

    // First hit leaves the window; one slot frees up, not both.
    now += 30_001;
    expect(limiter.check('203.0.113.1').allowed).toBe(true);
    expect(limiter.check('203.0.113.1').allowed).toBe(false);
  });

  it('tracks each client IP independently', () => {
    const limiter = new SlidingWindowRateLimiter({
      limit: 1,
      windowMs: 60_000,
      now: () => 1_000_000,
    });

    expect(limiter.check('203.0.113.1').allowed).toBe(true);
    expect(limiter.check('203.0.113.1').allowed).toBe(false);
    expect(limiter.check('203.0.113.2').allowed).toBe(true);
  });

  it('defaults to 20 requests per 10 minutes', () => {
    expect(RATE_LIMIT_MAX_REQUESTS).toBe(20);
    expect(RATE_LIMIT_WINDOW_MS).toBe(10 * 60 * 1000);

    const limiter = new SlidingWindowRateLimiter({ now: () => 1_000_000 });
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i += 1) {
      expect(limiter.check('203.0.113.1').allowed).toBe(true);
    }
    const blocked = limiter.check('203.0.113.1');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(600);
  });

  it('reset clears recorded hits', () => {
    const limiter = new SlidingWindowRateLimiter({
      limit: 1,
      windowMs: 60_000,
      now: () => 1_000_000,
    });
    limiter.check('203.0.113.1');
    expect(limiter.check('203.0.113.1').allowed).toBe(false);
    limiter.reset();
    expect(limiter.check('203.0.113.1').allowed).toBe(true);
  });

  it('rejects invalid configuration', () => {
    expect(() => new SlidingWindowRateLimiter({ limit: 0 })).toThrow();
    expect(() => new SlidingWindowRateLimiter({ windowMs: 0 })).toThrow();
  });
});
