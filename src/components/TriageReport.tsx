import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AnalysisResult, Urgency } from '../lib/analysis';
import { cn } from '../lib/cn';
import { Button } from './Button';
import { TextInput } from './TextInput';

export interface MissingInfoAnswer {
  question: string;
  answer: string;
}

export interface TriageReportProps {
  analysis: AnalysisResult;
  onReanalyze: (answers: MissingInfoAnswer[]) => void;
  reanalyzing?: boolean;
}

/**
 * Urgency is never colour alone: every level pairs a distinct icon
 * and a text label with its colour.
 */
const urgencyStyles: Record<Urgency, string> = {
  critical: 'border-danger bg-danger-soft text-danger',
  high: 'border-warning bg-warning-soft text-warning',
  medium: 'border-medium bg-medium-soft text-medium',
  low: 'border-success bg-success-soft text-success',
};

function UrgencyIcon({ urgency }: { urgency: Urgency }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: 'false' as const,
    className: 'h-6 w-6 shrink-0',
  };
  if (urgency === 'critical' || urgency === 'high') {
    return (
      <svg {...common}>
        <path d="M12 3 2 20h20L12 3Z" />
        <path d="M12 10v4M12 17.5v.5" />
      </svg>
    );
  }
  if (urgency === 'medium') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16.5v.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.5 2.5 4.5-5" />
    </svg>
  );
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
      className="h-5 w-5"
    >
      <path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

function TextList({
  items,
  emptyText,
}: {
  items: string[];
  emptyText: string;
}) {
  if (items.length === 0) {
    return <p className="mt-1 text-muted">{emptyText}</p>;
  }
  return (
    <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/**
 * AI Analysis + Action Planner: urgency banner, summary, reported
 * facts vs inferred risks, do-now / do-next / avoid steps, and
 * missing-information questions that feed a re-analysis.
 */
export function TriageReport({
  analysis,
  onReanalyze,
  reanalyzing = false,
}: TriageReportProps) {
  const { t } = useLanguage();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [previousAnalysis, setPreviousAnalysis] = useState(analysis);
  const analysisHeadingId = useId();
  const plannerHeadingId = useId();

  // A fresh analysis means fresh questions: clear stale answers.
  if (previousAnalysis !== analysis) {
    setPreviousAnalysis(analysis);
    setAnswers({});
  }

  const answeredQuestions = analysis.missingInfoQuestions
    .map((question, index) => ({
      question,
      answer: (answers[index] ?? '').trim(),
    }))
    .filter((entry) => entry.answer.length > 0);

  const handleReanalyze = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answeredQuestions.length > 0) {
      onReanalyze(answeredQuestions);
    }
  };

  return (
    <>
      <section aria-labelledby={analysisHeadingId}>
        <h2 id={analysisHeadingId} className="text-2xl font-semibold text-ink">
          {t.features.aiAnalysis.title}
        </h2>

        {analysis.urgency === 'critical' ? (
          <div className="mt-4 rounded-lg bg-danger p-4 text-paper">
            <p className="text-lg font-bold">{t.result.call112Title}</p>
            <p className="mt-1">{t.result.call112Body}</p>
            <a
              href="tel:112"
              className={
                'mt-3 inline-flex items-center gap-2 rounded-md bg-paper px-5 ' +
                'py-2.5 text-lg font-bold text-danger focus-visible:outline-none ' +
                'focus-visible:ring-2 focus-visible:ring-paper ' +
                'focus-visible:ring-offset-2 focus-visible:ring-offset-danger'
              }
            >
              <PhoneIcon />
              {t.call112Now}
            </a>
          </div>
        ) : null}

        <div
          className={cn(
            'mt-4 flex items-start gap-3 rounded-lg border-2 p-4',
            urgencyStyles[analysis.urgency],
          )}
        >
          <UrgencyIcon urgency={analysis.urgency} />
          <div>
            <p className="text-lg font-bold">
              {t.result.urgencyLabel}: {t.result.urgency[analysis.urgency]}
            </p>
            <p className="mt-0.5 text-ink">{analysis.urgencyReason}</p>
          </div>
        </div>

        <dl className="mt-4 space-y-1 text-ink">
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">{t.result.incidentTypeLabel}:</dt>
            <dd>{t.result.incidentTypes[analysis.incidentType]}</dd>
          </div>
          <div className="flex flex-wrap gap-x-2">
            <dt className="font-medium">{t.result.detectedLanguageLabel}:</dt>
            <dd>{t.result.detectedLanguages[analysis.detectedLanguage]}</dd>
          </div>
        </dl>

        <h3 className="mt-6 text-lg font-semibold text-ink">
          {t.result.summaryHeading}
        </h3>
        <p className="mt-1 text-ink">{analysis.summary}</p>

        <h3 className="mt-6 text-lg font-semibold text-ink">
          {t.result.reportedFactsHeading}
        </h3>
        <p className="text-sm text-muted">{t.result.reportedFactsNote}</p>
        <TextList
          items={analysis.reportedFacts}
          emptyText={t.result.emptyList}
        />

        <h3 className="mt-6 text-lg font-semibold text-ink">
          {t.result.inferredRisksHeading}
        </h3>
        <p className="text-sm text-muted">{t.result.inferredRisksNote}</p>
        <TextList items={analysis.risks} emptyText={t.result.emptyList} />
      </section>

      <section aria-labelledby={plannerHeadingId}>
        <h2 id={plannerHeadingId} className="text-2xl font-semibold text-ink">
          {t.features.actionPlanner.title}
        </h2>

        <h3 className="mt-4 text-lg font-semibold text-ink">
          {t.actions.doNowHeading}
        </h3>
        <TextList
          items={analysis.immediateActions}
          emptyText={t.result.emptyList}
        />

        <h3 className="mt-6 text-lg font-semibold text-ink">
          {t.actions.doNextHeading}
        </h3>
        <TextList items={analysis.nextActions} emptyText={t.result.emptyList} />

        <h3 className="mt-6 text-lg font-semibold text-ink">
          {t.actions.avoidHeading}
        </h3>
        <TextList items={analysis.donts} emptyText={t.result.emptyList} />

        {analysis.missingInfoQuestions.length > 0 ? (
          <form onSubmit={handleReanalyze} className="print-hide mt-8">
            <h3 className="text-lg font-semibold text-ink">
              {t.actions.missingInfoHeading}
            </h3>
            <p className="mt-1 text-muted">{t.actions.missingInfoIntro}</p>
            <div className="mt-4 flex flex-col gap-4">
              {analysis.missingInfoQuestions.map((question, index) => (
                <TextInput
                  key={question}
                  label={question}
                  value={answers[index] ?? ''}
                  placeholder={t.actions.answerPlaceholder}
                  onChange={(event) =>
                    setAnswers((previous) => ({
                      ...previous,
                      [index]: event.target.value,
                    }))
                  }
                />
              ))}
            </div>
            <div className="mt-4">
              <Button
                type="submit"
                disabled={answeredQuestions.length === 0 || reanalyzing}
              >
                {reanalyzing ? t.actions.reanalyzing : t.actions.reanalyze}
              </Button>
            </div>
          </form>
        ) : null}
      </section>
    </>
  );
}
