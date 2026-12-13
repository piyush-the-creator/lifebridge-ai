const FALLBACK = '—';

/** Formats a number with locale grouping, e.g. 1234567 -> "12,34,567". */
export function formatNumber(value: number, locale = 'en-IN'): string {
  if (!Number.isFinite(value)) return FALLBACK;
  return new Intl.NumberFormat(locale).format(value);
}

/** Formats a number compactly, e.g. 1500 -> "1.5K", 2500000 -> "25L" in en-IN. */
export function formatCompactNumber(value: number, locale = 'en-IN'): string {
  if (!Number.isFinite(value)) return FALLBACK;
  return new Intl.NumberFormat(locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

/** Formats a 0..1 ratio as a percentage, e.g. 0.856 -> "86%". */
export function formatPercent(ratio: number, fractionDigits = 0): string {
  if (!Number.isFinite(ratio)) return FALLBACK;
  return new Intl.NumberFormat('en-IN', {
    style: 'percent',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(ratio);
}

/** Truncates text to maxLength characters, ending with an ellipsis. */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  if (maxLength <= 1) return '…';
  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

/** Returns "1 item" / "3 items" style labels. */
export function pluralize(
  count: number,
  singular: string,
  plural?: string,
): string {
  const label = count === 1 ? singular : (plural ?? `${singular}s`);
  return `${formatNumber(count)} ${label}`;
}
