import { useId } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { ResourceContact } from '../lib/resources';

export interface ResourceListProps {
  contacts: ResourceContact[];
}

function PhoneIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="h-5 w-5 shrink-0"
    >
      <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

/**
 * Resource Connection: contacts matched from the verified directory.
 * Numbers are large tel: links so they are one tap away on a phone.
 */
export function ResourceList({ contacts }: ResourceListProps) {
  const { language, t } = useLanguage();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-2xl font-semibold text-ink">
        {t.features.resourceConnection.title}
      </h2>
      <p className="mt-1 text-muted">{t.resources.intro}</p>

      {contacts.length === 0 ? (
        <p className="mt-4 font-medium text-ink">{t.resources.empty}</p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {contacts.map((contact) => (
            <li
              key={contact.id}
              className="rounded-lg border border-line bg-surface p-4"
            >
              <h3 className="font-semibold text-ink">
                {contact.name[language]}
              </h3>
              <a
                href={`tel:${contact.number.replace(/[^+\d]/g, '')}`}
                aria-label={`${t.resources.callLabel} ${contact.name[language]}: ${contact.number}`}
                className={
                  'mt-2 inline-flex items-center gap-2 rounded-sm text-2xl ' +
                  'font-bold text-primary underline-offset-4 hover:underline ' +
                  'focus-visible:outline-none focus-visible:ring-2 ' +
                  'focus-visible:ring-primary focus-visible:ring-offset-2'
                }
              >
                <PhoneIcon />
                {contact.number}
              </a>
              <p className="mt-2 text-ink">
                <span className="font-medium">
                  {t.resources.whenToCallLabel}:{' '}
                </span>
                {contact.whenToCall[language]}
              </p>
              <p className="mt-2 text-sm text-muted">
                {t.resources.sourceLabel}: {contact.source}
              </p>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-sm text-muted">{t.resources.disclaimer}</p>
    </section>
  );
}
