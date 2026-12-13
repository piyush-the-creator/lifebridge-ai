import { cn } from '../lib/cn';

/**
 * LIFEBridge mark: a bridge arc and deck with a lifeline pulse
 * running across it. Decorative; the brand name is adjacent text.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={cn('h-8 w-8', className)}
    >
      <path d="M4 34c6-9 13-14 20-14s14 5 20 14" />
      <path d="M2 38h44" />
      <path d="M10 38v-7M24 38V21M38 38v-7" />
      <path d="M6 12h9l3-6 5 11 3-5h16" />
    </svg>
  );
}
