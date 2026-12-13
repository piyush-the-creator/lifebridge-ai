import { useId } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Plain-language explanation of the accuracy architecture: what the
 * AI does, where contact numbers come from, and what the output is not.
 */
export function HowItWorks() {
  const { t } = useLanguage();
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="print-hide">
      <h2 id={headingId} className="text-2xl font-semibold text-ink">
        {t.howItWorks.heading}
      </h2>
      <p className="mt-1 max-w-3xl text-muted">{t.howItWorks.intro}</p>
      <ol className="mt-4 divide-y divide-line border-y border-line">
        {t.howItWorks.points.map((point, index) => (
          <li key={point.title} className="py-4 sm:flex sm:gap-6">
            <p
              aria-hidden="true"
              className="text-lg font-bold text-primary sm:w-10 sm:shrink-0"
            >
              {index + 1}
            </p>
            <div>
              <h3 className="font-semibold text-ink">{point.title}</h3>
              <p className="mt-1 max-w-3xl text-muted">{point.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
