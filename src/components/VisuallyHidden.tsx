import type { ReactNode } from 'react';

/** Text available to screen readers but hidden visually. */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="sr-only">{children}</span>;
}
