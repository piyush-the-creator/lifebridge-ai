import { useId, useMemo, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';
import type { AnalysisResult } from '../lib/analysis';
import {
  formatReport,
  reportDownloadFilename,
  whatsappShareUrl,
} from '../lib/report';
import { buildSharedReportUrl } from '../lib/shareLink';
import type { ResourceContact } from '../lib/resources';
import { Button } from './Button';

export interface ReportActionsProps {
  analysis: AnalysisResult;
  contacts: ResourceContact[];
  source: 'gemini' | 'demo';
  originalText: string;
  location?: string;
  generatedAt?: Date;
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('Clipboard API unavailable');
  } catch {
    // Fallback for older browsers and non-secure contexts.
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    document.body.removeChild(textarea);
    return copied;
  }
}

/**
 * Smart Reporting: copy, shareable report link, WhatsApp share, .txt
 * download and print for the structured report built by lib/report.
 * The link carries the report in its URL hash; no backend involved.
 */
export function ReportActions({
  analysis,
  contacts,
  source,
  originalText,
  location,
  generatedAt,
}: ReportActionsProps) {
  const { language, t } = useLanguage();
  const [copyFeedback, setCopyFeedback] = useState<
    'copied' | 'failed' | 'link-copied' | 'link-failed' | null
  >(null);
  const headingId = useId();
  const [reportDate, setReportDate] = useState(() => generatedAt ?? new Date());
  const [previousAnalysis, setPreviousAnalysis] = useState(analysis);
  if (previousAnalysis !== analysis) {
    setPreviousAnalysis(analysis);
    setReportDate(generatedAt ?? new Date());
  }

  const reportText = useMemo(
    () =>
      formatReport({
        analysis,
        contacts,
        language,
        source,
        generatedAt: reportDate,
        originalText,
        location,
      }),
    [analysis, contacts, language, source, reportDate, originalText, location],
  );

  const handleCopy = async () => {
    setCopyFeedback((await copyText(reportText)) ? 'copied' : 'failed');
  };

  const handleCopyLink = async () => {
    const url = buildSharedReportUrl({
      analysis,
      source,
      originalText,
      location,
      generatedAt: reportDate,
    });
    if (!url) {
      setCopyFeedback('link-failed');
      return;
    }
    setCopyFeedback((await copyText(url)) ? 'link-copied' : 'link-failed');
  };

  const handleDownload = () => {
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = reportDownloadFilename(reportDate);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section aria-labelledby={headingId} className="print-hide">
      <h2 id={headingId} className="text-2xl font-semibold text-ink">
        {t.features.smartReporting.title}
      </h2>
      <p className="mt-1 text-muted">{t.report.intro}</p>

      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="secondary" onClick={handleCopy}>
          {t.report.copy}
        </Button>
        <Button variant="secondary" onClick={handleCopyLink}>
          {t.report.copyLink}
        </Button>
        <a
          href={whatsappShareUrl(reportText)}
          target="_blank"
          rel="noreferrer"
          className={
            'inline-flex items-center justify-center gap-2 rounded-md border ' +
            'border-line-strong bg-paper px-4 py-2 font-medium text-ink ' +
            'hover:bg-surface focus-visible:outline-none focus-visible:ring-2 ' +
            'focus-visible:ring-primary focus-visible:ring-offset-2'
          }
        >
          {t.report.whatsapp}
        </a>
        <Button variant="secondary" onClick={handleDownload}>
          {t.report.download}
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          {t.report.print}
        </Button>
      </div>

      <p role="status" aria-live="polite" className="mt-3 font-medium text-ink">
        {copyFeedback === 'copied'
          ? t.report.copied
          : copyFeedback === 'failed'
            ? t.report.copyFailed
            : copyFeedback === 'link-copied'
              ? t.report.linkCopied
              : copyFeedback === 'link-failed'
                ? t.report.linkCopyFailed
                : ''}
      </p>
    </section>
  );
}
