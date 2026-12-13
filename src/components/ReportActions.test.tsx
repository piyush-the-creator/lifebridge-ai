import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import type { AnalysisResult } from '../lib/analysis';
import type { ResourceContact } from '../lib/resources';
import { decodeSharedReport } from '../lib/shareLink';
import { ReportActions } from './ReportActions';

const analysis: AnalysisResult = {
  incidentType: 'flood',
  urgency: 'critical',
  urgencyReason: 'Families are trapped on rooftops with rising water.',
  summary: 'Village flooded, 40 families stranded, road cut off.',
  reportedFacts: ['40 families on rooftops'],
  risks: ['Water may rise further tonight'],
  immediateActions: ['Move to the highest point'],
  nextActions: ['List people needing medicines'],
  donts: ['Do not walk through flowing water'],
  missingInfoQuestions: [],
  resourceCategories: ['emergency', 'disaster'],
  detectedLanguage: 'en',
};

const contacts: ResourceContact[] = [
  {
    id: 'erss-112',
    number: '112',
    categories: ['emergency'],
    name: { en: 'National Emergency Number', hi: 'राष्ट्रीय आपातकालीन नंबर' },
    whenToCall: {
      en: 'Any life-threatening emergency.',
      hi: 'कोई भी जानलेवा आपात स्थिति।',
    },
    source: 'National Portal of India helpline directory (india.gov.in)',
  },
];

function renderReportActions() {
  render(
    <LanguageProvider>
      <ReportActions
        analysis={analysis}
        contacts={contacts}
        source="demo"
        originalText="Flood water has entered our village"
        location="Near Government School, Rampur"
        generatedAt={new Date('2026-12-13T04:00:00.000Z')}
      />
    </LanguageProvider>,
  );
}

function stubClipboard(
  writeText: ((text: string) => Promise<void>) | undefined,
) {
  Object.defineProperty(window.navigator, 'clipboard', {
    value: writeText ? { writeText } : undefined,
    configurable: true,
  });
}

function stubExecCommand(impl: () => boolean) {
  const execCommand = vi.fn(impl);
  Object.defineProperty(document, 'execCommand', {
    value: execCommand,
    configurable: true,
  });
  return execCommand;
}

describe('ReportActions', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window.navigator, 'clipboard');
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('renders all five report actions', () => {
    renderReportActions();
    expect(
      screen.getByRole('heading', { name: 'Smart Reporting', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copy report' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copy report link' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Share on WhatsApp' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Download .txt' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Print report' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('');
  });

  it('copies the report with the Clipboard API and shows feedback', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(
      async () => undefined,
    );
    stubClipboard(writeText);
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0][0];
    expect(copied).toContain('Village flooded, 40 families stranded');
    expect(copied).toContain('Location: Near Government School, Rampur');
    expect(copied).toContain('Flood water has entered our village');
    expect(copied).toContain('112');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Report copied to clipboard.',
    );
  });

  it('falls back to execCommand when the Clipboard API rejects', async () => {
    stubClipboard(
      vi.fn(async () => {
        throw new Error('permission denied');
      }),
    );
    const execCommand = stubExecCommand(() => true);
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }));

    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Report copied to clipboard.',
    );
    // The temporary textarea must be cleaned up.
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('falls back to execCommand when the Clipboard API is unavailable', async () => {
    stubClipboard(undefined);
    const execCommand = stubExecCommand(() => true);
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }));

    expect(execCommand).toHaveBeenCalledWith('copy');
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Report copied to clipboard.',
    );
  });

  it('shows failure feedback when the fallback copy returns false', async () => {
    stubClipboard(undefined);
    stubExecCommand(() => false);
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copy failed. Select the report text manually instead.',
    );
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('shows failure feedback when the fallback copy throws', async () => {
    stubClipboard(undefined);
    stubExecCommand(() => {
      throw new Error('copy unsupported');
    });
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Copy report' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copy failed. Select the report text manually instead.',
    );
    expect(document.querySelector('textarea')).toBeNull();
  });

  it('links to WhatsApp with the encoded report text', () => {
    renderReportActions();
    const link = screen.getByRole('link', { name: 'Share on WhatsApp' });
    const href = link.getAttribute('href') ?? '';
    expect(href.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(
      href.slice('https://wa.me/?text='.length),
    );
    expect(decoded).toContain('LIFEBridge AI');
    expect(decoded).toContain('Village flooded, 40 families stranded');
    expect(decoded).toContain('Flood water has entered our village');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noreferrer');
  });

  it('downloads the report as a text file via a blob URL', async () => {
    const createObjectURL = vi.fn<(blob: Blob) => string>(
      () => 'blob:mock-report-url',
    );
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });
    let clickedDownload = '';
    let clickedHref = '';
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clickedDownload = this.download;
        clickedHref = this.href;
      });
    renderReportActions();

    await userEvent.click(
      screen.getByRole('button', { name: 'Download .txt' }),
    );

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('text/plain;charset=utf-8');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(clickedDownload).toBe('lifebridge-report-2026-12-13-0930.txt');
    expect(clickedHref).toContain('blob:mock-report-url');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-report-url');
    // The temporary anchor must be cleaned up.
    expect(
      document.querySelector(
        'a[download="lifebridge-report-2026-12-13-0930.txt"]',
      ),
    ).toBeNull();
  });

  it('prints the report when print is clicked', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    renderReportActions();

    await userEvent.click(screen.getByRole('button', { name: 'Print report' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('copies a shareable report link that decodes back to the report', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(
      async () => undefined,
    );
    stubClipboard(writeText);
    renderReportActions();

    await userEvent.click(
      screen.getByRole('button', { name: 'Copy report link' }),
    );

    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedUrl = writeText.mock.calls[0][0];
    const parsed = new URL(copiedUrl);
    expect(parsed.hash.startsWith('#/report/')).toBe(true);
    expect(copiedUrl).not.toContain('dataBase64');
    expect(decodeSharedReport(parsed.hash)).toEqual({
      v: 1,
      analysis,
      source: 'demo',
      originalText: 'Flood water has entered our village',
      location: 'Near Government School, Rampur',
      generatedAt: '2026-12-13T04:00:00.000Z',
    });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Report link copied to clipboard.',
    );
  });

  it('shows failure feedback when copying the report link fails', async () => {
    stubClipboard(undefined);
    stubExecCommand(() => false);
    renderReportActions();

    await userEvent.click(
      screen.getByRole('button', { name: 'Copy report link' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copy failed. Copy the address from your browser instead.',
    );
  });

  it('shows failure feedback when the report is too large for a link', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(
      async () => undefined,
    );
    stubClipboard(writeText);
    const huge: AnalysisResult = {
      ...analysis,
      summary: 'x'.repeat(1200),
      reportedFacts: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      risks: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      immediateActions: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      nextActions: Array.from({ length: 8 }, () => 'y'.repeat(600)),
      donts: Array.from({ length: 8 }, () => 'y'.repeat(600)),
    };
    render(
      <LanguageProvider>
        <ReportActions
          analysis={huge}
          contacts={contacts}
          source="demo"
          originalText="Flood water has entered our village"
          generatedAt={new Date('2026-12-13T04:00:00.000Z')}
        />
      </LanguageProvider>,
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Copy report link' }),
    );

    expect(writeText).not.toHaveBeenCalled();
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Copy failed. Copy the address from your browser instead.',
    );
  });

  it('labels the copy link action in Hindi when Hindi is selected', () => {
    window.localStorage.setItem('lifebridge-lang', 'hi');
    renderReportActions();
    expect(
      screen.getByRole('button', { name: 'रिपोर्ट लिंक कॉपी करें' }),
    ).toBeInTheDocument();
  });
});
