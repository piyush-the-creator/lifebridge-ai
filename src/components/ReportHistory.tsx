import { useId, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { HistoryEntry } from '../lib/history';
import { Button } from './Button';

export interface ReportHistoryProps {
  entries: HistoryEntry[];
  onOpen: (entry: HistoryEntry) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
}

function formatSavedAt(createdAt: string, language: 'en' | 'hi'): string {
  return new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(new Date(createdAt));
}

/**
 * Browser-only report history. Entries can be reopened in the triage
 * view, deleted individually, or cleared after an inline confirmation.
 */
export function ReportHistory({
  entries,
  onOpen,
  onDelete,
  onClear,
}: ReportHistoryProps) {
  const { language, t } = useLanguage();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [feedback, setFeedback] = useState('');
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const clearButtonRef = useRef<HTMLButtonElement>(null);

  const focusHeading = () => {
    window.requestAnimationFrame(() => headingRef.current?.focus());
  };

  const handleDelete = (entry: HistoryEntry) => {
    onDelete(entry.id);
    setFeedback(t.history.deleted);
    focusHeading();
  };

  const handleClear = () => {
    onClear();
    setConfirmingClear(false);
    setFeedback(t.history.cleared);
    focusHeading();
  };

  const handleCancelClear = () => {
    setConfirmingClear(false);
    window.requestAnimationFrame(() => clearButtonRef.current?.focus());
  };

  return (
    <section aria-labelledby={headingId} className="print-hide">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl font-semibold text-ink focus:outline-none"
          >
            {t.history.heading}
          </h2>
          <p className="mt-1 max-w-3xl text-muted">{t.history.intro}</p>
        </div>
        {entries.length > 0 && !confirmingClear ? (
          <Button
            ref={clearButtonRef}
            variant="ghost"
            size="sm"
            onClick={() => setConfirmingClear(true)}
          >
            {t.history.clearAll}
          </Button>
        ) : null}
      </div>

      {confirmingClear ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border-2 border-warning bg-warning-soft p-4">
          <p className="font-medium text-ink">{t.history.confirmClear}?</p>
          <Button variant="danger" size="sm" onClick={handleClear}>
            {t.history.confirmClear}
          </Button>
          <Button variant="secondary" size="sm" onClick={handleCancelClear}>
            {t.history.cancel}
          </Button>
        </div>
      ) : null}

      <p role="status" aria-live="polite" className="mt-3 font-medium text-ink">
        {feedback}
      </p>

      {entries.length === 0 ? (
        <p className="mt-2 rounded-lg border border-line bg-surface p-4 text-muted">
          {t.history.empty}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {entries.map((entry) => (
            <li key={entry.id} className="py-4">
              <article>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="font-semibold text-ink">
                    {t.result.incidentTypes[entry.analysis.incidentType]}
                  </h3>
                  <p className="font-medium text-primary">
                    {t.result.urgencyLabel}:{' '}
                    {t.result.urgency[entry.analysis.urgency]}
                  </p>
                  {entry.source === 'demo' ? (
                    <p className="text-sm font-medium text-warning">
                      {t.history.demo}
                    </p>
                  ) : null}
                  <time
                    dateTime={entry.createdAt}
                    className="text-sm text-muted"
                  >
                    {formatSavedAt(entry.createdAt, language)}
                  </time>
                </div>
                <p className="mt-1 line-clamp-2 text-muted">
                  {entry.analysis.summary}
                </p>
                {entry.location ? (
                  <p className="mt-1 text-sm text-muted">{entry.location}</p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`${t.history.open}: ${entry.analysis.summary}`}
                    onClick={() => onOpen(entry)}
                  >
                    {t.history.open}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${t.history.delete}: ${entry.analysis.summary}`}
                    onClick={() => handleDelete(entry)}
                  >
                    {t.history.delete}
                  </Button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
