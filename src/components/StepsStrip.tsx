import { useId } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

/**
 * Report, Analyze, Act: the whole product in three numbered steps,
 * so a first-time visitor understands it at a glance. Semantic
 * ordered list; the numbers are real text, not decoration.
 */
export function StepsStrip() {
  const { t } = useLanguage();
  const headingId = useId();
  const steps = [t.steps.report, t.steps.analyze, t.steps.act];

  return (
    <section aria-labelledby={headingId} className="print-hide">
      <h2 id={headingId} className="text-lg font-semibold text-ink">
        {t.steps.heading}
      </h2>
      <ol className="mt-3 grid gap-4 border-y border-line py-4 sm:grid-cols-3 sm:gap-6">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3">
            <p aria-hidden="true" className="text-2xl font-bold text-primary">
              {index + 1}
            </p>
            <div>
              <h3 className="font-semibold text-ink">{step.title}</h3>
              <p className="mt-0.5 text-muted">{step.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
