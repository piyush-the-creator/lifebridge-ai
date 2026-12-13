import { describe, expect, it } from 'vitest';
import {
  formatCompactNumber,
  formatNumber,
  formatPercent,
  pluralize,
  truncate,
} from './format';

describe('formatNumber', () => {
  it('groups digits using Indian numbering by default', () => {
    expect(formatNumber(1234567)).toBe('12,34,567');
  });

  it('supports other locales', () => {
    expect(formatNumber(1234567, 'en-US')).toBe('1,234,567');
  });

  it('formats zero and negatives', () => {
    expect(formatNumber(0)).toBe('0');
    expect(formatNumber(-2500)).toBe('-2,500');
  });

  it('returns a fallback for non-finite values', () => {
    expect(formatNumber(Number.NaN)).toBe('—');
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe('—');
  });
});

describe('formatCompactNumber', () => {
  it('compacts thousands and lakhs', () => {
    expect(formatCompactNumber(1500)).toBe('1.5K');
    expect(formatCompactNumber(2500000)).toBe('25L');
  });

  it('leaves small numbers untouched', () => {
    expect(formatCompactNumber(950)).toBe('950');
  });

  it('returns a fallback for non-finite values', () => {
    expect(formatCompactNumber(Number.NaN)).toBe('—');
  });
});

describe('formatPercent', () => {
  it('formats a ratio as a rounded percentage', () => {
    expect(formatPercent(0.856)).toBe('86%');
    expect(formatPercent(1)).toBe('100%');
    expect(formatPercent(0)).toBe('0%');
  });

  it('honours fraction digits', () => {
    expect(formatPercent(0.856, 1)).toBe('85.6%');
  });

  it('returns a fallback for non-finite values', () => {
    expect(formatPercent(Number.NaN)).toBe('—');
  });
});

describe('truncate', () => {
  it('returns short text unchanged', () => {
    expect(truncate('hello', 10)).toBe('hello');
    expect(truncate('hello', 5)).toBe('hello');
  });

  it('truncates long text with an ellipsis within the limit', () => {
    const result = truncate('hello world', 8);
    expect(result).toBe('hello w…');
    expect(result.length).toBeLessThanOrEqual(8);
  });

  it('trims trailing space before the ellipsis', () => {
    expect(truncate('hello world', 7)).toBe('hello…');
  });

  it('handles tiny limits', () => {
    expect(truncate('hello', 1)).toBe('…');
    expect(truncate('hello', 0)).toBe('…');
  });
});

describe('pluralize', () => {
  it('uses the singular form for one', () => {
    expect(pluralize(1, 'item')).toBe('1 item');
  });

  it('adds s for other counts by default', () => {
    expect(pluralize(0, 'item')).toBe('0 items');
    expect(pluralize(3, 'item')).toBe('3 items');
  });

  it('uses a custom plural when provided', () => {
    expect(pluralize(2, 'person', 'people')).toBe('2 people');
  });

  it('groups large counts', () => {
    expect(pluralize(1500, 'user')).toBe('1,500 users');
  });
});
