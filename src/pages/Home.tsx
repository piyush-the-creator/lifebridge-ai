import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { HowItWorks } from '../components/HowItWorks';
import { ReportActions } from '../components/ReportActions';
import { ReportHistory } from '../components/ReportHistory';
import { ResourceList } from '../components/ResourceList';
import { SmartInput } from '../components/SmartInput';
import type {
  SmartInputHandle,
  SmartInputSubmission,
} from '../components/SmartInput';
import { StepsStrip } from '../components/StepsStrip';
import { TriageReport } from '../components/TriageReport';
import type { MissingInfoAnswer } from '../components/TriageReport';
import { VisuallyHidden } from '../components/VisuallyHidden';
import { useLanguage } from '../i18n/LanguageContext';
import { analyzeResponseSchema } from '../lib/analysis';
import type { AnalyzeResponse } from '../lib/analysis';
import {
  clearHistory,
  createHistoryEntry,
  deleteHistoryEntry,
  loadHistory,
  saveHistoryEntry,
} from '../lib/history';
import type { HistoryEntry } from '../lib/history';
import { matchResources } from '../lib/resources';
import { decodeSharedReport, isSharedReportHash } from '../lib/shareLink';
import type { SharedReport } from '../lib/shareLink';

type Status = 'idle' | 'loading' | 'error' | 'result';

interface AnalyzePayload {
  text: string;
  location?: string;
  language: 'en' | 'hi';
  image?: { mimeType: 'image/jpeg'; dataBase64: string };
  additionalInfo?: string;
}

async function requestAnalysis(
  payload: AnalyzePayload,
): Promise<AnalyzeResponse> {
  const response = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`Analysis request failed with ${response.status}`);
  }
  const parsed = analyzeResponseSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new Error('Analysis response did not match the expected shape');
  }
  return parsed.data;
}

function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      aria-hidden="true"
      focusable="false"
      className="h-6 w-6 animate-spin text-primary"
    >
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

export default function Home() {
  const { language, t } = useLanguage();
  // A shared report link carries the report in the URL hash. It is
  // decoded once on mount; an invalid or corrupt hash decodes to
  // null and the normal home page renders, with no error shown.
  const [initialShared] = useState<SharedReport | null>(() =>
    decodeSharedReport(window.location.hash),
  );
  const [status, setStatus] = useState<Status>(
    initialShared ? 'result' : 'idle',
  );
  const [result, setResult] = useState<AnalyzeResponse | null>(
    initialShared
      ? { analysis: initialShared.analysis, source: initialShared.source }
      : null,
  );
  const [announcement, setAnnouncement] = useState(
    initialShared ? t.report.sharedOpened : '',
  );
  const [progressIndex, setProgressIndex] = useState(0);
  const [originalText, setOriginalText] = useState(
    initialShared?.originalText ?? '',
  );
  const [originalLocation, setOriginalLocation] = useState(
    initialShared?.location ?? '',
  );
  const [reportGeneratedAt, setReportGeneratedAt] = useState<Date | undefined>(
    initialShared?.generatedAt
      ? new Date(initialShared.generatedAt)
      : undefined,
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [demoLoading, setDemoLoading] = useState(false);
  const lastPayloadRef = useRef<AnalyzePayload | null>(
    initialShared
      ? {
          text: initialShared.originalText ?? '',
          location: initialShared.location,
          language,
        }
      : null,
  );
  const additionalInfoRef = useRef('');
  const resultRef = useRef<HTMLDivElement>(null);
  const smartInputRef = useRef<SmartInputHandle>(null);
  const sharedFocusDoneRef = useRef(false);

  const loading = status === 'loading';

  useEffect(() => {
    if (!loading) return;
    const timer = window.setInterval(() => {
      setProgressIndex((index) => index + 1);
    }, 2500);
    return () => window.clearInterval(timer);
  }, [loading]);

  const openSharedReport = useCallback(
    (shared: SharedReport) => {
      additionalInfoRef.current = '';
      lastPayloadRef.current = {
        text: shared.originalText ?? '',
        location: shared.location,
        language,
      };
      setOriginalText(shared.originalText ?? '');
      setOriginalLocation(shared.location ?? '');
      setReportGeneratedAt(
        shared.generatedAt ? new Date(shared.generatedAt) : undefined,
      );
      setResult({ analysis: shared.analysis, source: shared.source });
      setStatus('result');
      setAnnouncement(t.report.sharedOpened);
      window.setTimeout(() => resultRef.current?.focus(), 0);
    },
    [language, t.report.sharedOpened],
  );

  // Opening a shared link lands on the report itself, not the top
  // of the form, so move focus (and scroll) to the result once.
  useEffect(() => {
    if (initialShared && !sharedFocusDoneRef.current) {
      sharedFocusDoneRef.current = true;
      window.setTimeout(() => resultRef.current?.focus(), 0);
    }
  }, [initialShared]);

  // A shared link pasted into the same tab only changes the hash,
  // which the pathname router does not react to. Listen for it
  // directly; other anchors (skip link) and corrupt report hashes
  // are ignored and leave the current page untouched.
  useEffect(() => {
    const onHashChange = () => {
      if (!isSharedReportHash(window.location.hash)) return;
      const shared = decodeSharedReport(window.location.hash);
      if (shared) openSharedReport(shared);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [openSharedReport]);

  // Once a different report is on screen, the shared hash no longer
  // describes it; drop it so a refresh does not resurrect the old one.
  const clearSharedHash = useCallback(() => {
    if (isSharedReportHash(window.location.hash)) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  const handleTryFloodExample = async () => {
    setDemoLoading(true);
    try {
      await smartInputRef.current?.loadFloodExample();
    } finally {
      setDemoLoading(false);
    }
  };

  const runAnalysis = useCallback(
    async (payload: AnalyzePayload) => {
      lastPayloadRef.current = payload;
      setProgressIndex(0);
      setStatus('loading');
      setAnnouncement('');
      try {
        const response = await requestAnalysis(payload);
        const entry = createHistoryEntry({
          response,
          originalText: payload.text,
          location: payload.location,
        });
        setHistory(saveHistoryEntry(entry));
        clearSharedHash();
        setReportGeneratedAt(new Date(entry.createdAt));
        setResult(response);
        setStatus('result');
        setAnnouncement(t.result.analysisComplete);
      } catch {
        setStatus('error');
      }
    },
    [clearSharedHash, t.result.analysisComplete],
  );

  const handleSubmit = (submission: SmartInputSubmission) => {
    additionalInfoRef.current = '';
    setOriginalText(submission.text);
    setOriginalLocation(submission.location ?? '');
    void runAnalysis({
      text: submission.text,
      location: submission.location,
      language,
      image: submission.image
        ? {
            mimeType: submission.image.mimeType,
            dataBase64: submission.image.dataBase64,
          }
        : undefined,
    });
  };

  const handleReanalyze = (answers: MissingInfoAnswer[]) => {
    const last = lastPayloadRef.current;
    if (!last) return;
    const newInfo = answers
      .map((entry) => `Q: ${entry.question}\nA: ${entry.answer}`)
      .join('\n');
    additionalInfoRef.current = additionalInfoRef.current
      ? `${additionalInfoRef.current}\n${newInfo}`
      : newInfo;
    void runAnalysis({
      ...last,
      language,
      additionalInfo: additionalInfoRef.current.slice(0, 2000),
    });
  };

  const handleRetry = () => {
    const last = lastPayloadRef.current;
    if (last) void runAnalysis(last);
  };

  const handleOpenHistory = (entry: HistoryEntry) => {
    clearSharedHash();
    additionalInfoRef.current = '';
    lastPayloadRef.current = {
      text: entry.originalText,
      location: entry.location,
      language,
    };
    setOriginalText(entry.originalText);
    setOriginalLocation(entry.location ?? '');
    setReportGeneratedAt(new Date(entry.createdAt));
    setResult({ analysis: entry.analysis, source: entry.source });
    setStatus('result');
    setAnnouncement(t.history.opened);
    window.setTimeout(() => resultRef.current?.focus(), 0);
  };

  const handleDeleteHistory = (id: string) => {
    setHistory(deleteHistoryEntry(id));
  };

  const handleClearHistory = () => {
    setHistory(clearHistory());
  };

  const contacts = useMemo(
    () =>
      result
        ? matchResources(
            result.analysis.resourceCategories,
            result.analysis.urgency,
          )
        : [],
    [result],
  );

  const features = [
    t.features.smartInput,
    t.features.aiAnalysis,
    t.features.actionPlanner,
    t.features.resourceConnection,
    t.features.smartReporting,
    t.features.multilingualSupport,
  ];

  return (
    <div className="flex flex-col gap-10" aria-busy={loading}>
      <section className="print-hide">
        <p className="font-medium text-primary">{t.tagline}</p>
        <h1
          tabIndex={-1}
          className="mt-1 text-3xl font-bold text-ink focus:outline-none sm:text-4xl"
        >
          {t.heroTitle}
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-muted">{t.heroSubtitle}</p>
        <p className="mt-4 text-ink">
          {t.heroEmergency}{' '}
          <a
            href="tel:112"
            className={
              'rounded-sm font-bold text-danger underline underline-offset-4 ' +
              'focus-visible:outline-none focus-visible:ring-2 ' +
              'focus-visible:ring-primary focus-visible:ring-offset-2'
            }
          >
            {t.call112Now}
          </a>
        </p>
        <div className="mt-6">
          <Button
            size="lg"
            onClick={handleTryFloodExample}
            disabled={loading || demoLoading}
          >
            {t.demo.tryFlood}
          </Button>
          <p className="mt-2 text-muted">{t.demo.description}</p>
        </div>
      </section>

      <StepsStrip />

      <SmartInput
        ref={smartInputRef}
        onSubmit={handleSubmit}
        submitting={loading}
      />

      <ReportHistory
        entries={history}
        onOpen={handleOpenHistory}
        onDelete={handleDeleteHistory}
        onClear={handleClearHistory}
      />

      <div aria-live="polite">
        <VisuallyHidden>{announcement}</VisuallyHidden>
      </div>

      {loading ? (
        <section aria-labelledby="loading-heading" className="print-hide">
          <h2 id="loading-heading" className="sr-only">
            {t.loading.heading}
          </h2>
          <div className="flex items-center gap-3" role="status">
            <Spinner />
            <p className="font-medium text-ink">
              {t.loading.messages[progressIndex % t.loading.messages.length]}
            </p>
          </div>
        </section>
      ) : null}

      {status === 'error' ? (
        <section
          role="alert"
          aria-labelledby="error-heading"
          className="print-hide rounded-lg border-2 border-danger bg-danger-soft p-4"
        >
          <h2 id="error-heading" className="text-lg font-bold text-danger">
            {t.error.heading}
          </h2>
          <p className="mt-1 text-ink">{t.error.body}</p>
          <div className="mt-3">
            <Button variant="danger" onClick={handleRetry}>
              {t.error.retry}
            </Button>
          </div>
        </section>
      ) : null}

      {status === 'result' && result ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          className="flex flex-col gap-10 focus:outline-none"
        >
          {result.source === 'demo' ? (
            <p className="rounded-lg border-2 border-warning bg-warning-soft p-4 font-medium text-ink">
              {t.result.demoNote}
            </p>
          ) : null}
          <TriageReport
            analysis={result.analysis}
            onReanalyze={handleReanalyze}
            reanalyzing={loading}
          />
          <ResourceList contacts={contacts} />
          <ReportActions
            analysis={result.analysis}
            contacts={contacts}
            source={result.source}
            originalText={originalText}
            location={originalLocation || undefined}
            generatedAt={reportGeneratedAt}
          />
        </div>
      ) : null}

      <section aria-labelledby="features-heading" className="print-hide">
        <h2 id="features-heading" className="text-2xl font-semibold text-ink">
          {t.featuresHeading}
        </h2>
        <ul className="mt-4 divide-y divide-line border-y border-line">
          {features.map((feature) => (
            <li key={feature.title} className="py-3 sm:flex sm:gap-6">
              <h3 className="font-semibold text-ink sm:w-64 sm:shrink-0">
                {feature.title}
              </h3>
              <p className="mt-0.5 text-muted sm:mt-0">{feature.description}</p>
            </li>
          ))}
        </ul>
      </section>

      <HowItWorks />

      <p className="text-sm text-muted">{t.disclaimer}</p>
    </div>
  );
}
