import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import type { AnalyzeResponse } from '../lib/analysis';
import { decodeSharedReport, encodeSharedReport } from '../lib/shareLink';
import Home from './Home';

const { processImageFileMock } = vi.hoisted(() => ({
  processImageFileMock: vi.fn(),
}));

vi.mock('../lib/image', async (importOriginal) => {
  const original = (await importOriginal()) as Record<string, unknown>;
  return { ...original, processImageFile: processImageFileMock };
});

const demoResponse: AnalyzeResponse = {
  source: 'demo',
  analysis: {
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
  },
};

function jsonResponse(body: AnalyzeResponse): Response {
  return {
    ok: true,
    status: 200,
    json: async () => body,
  } as unknown as Response;
}

function renderHome() {
  render(
    <LanguageProvider>
      <Home />
    </LanguageProvider>,
  );
}

describe('Home', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
    processImageFileMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('analyzes an example and shows triage, contacts, report actions and the demo note', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(demoResponse));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.click(
      screen.getByRole('button', { name: 'Village flood' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );

    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Urgency: Critical')).toHaveLength(2);
    expect(screen.getByText(/Demo mode:/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Resource Connection', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Smart Reporting', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Analysis complete. Your action plan is ready below.'),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/analyze',
      expect.objectContaining({ method: 'POST' }),
    );
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      { body: string },
    ];
    const payload = JSON.parse(init.body) as { text: string; language: string };
    expect(payload.language).toBe('en');
    expect(payload.text).toContain('Flood water has entered our village');
  });

  it('shows a friendly error with retry, then succeeds without a demo note for live AI', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValue(jsonResponse({ ...demoResponse, source: 'gemini' }));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Fire in the market, people trapped inside',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Check your internet connection/,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/vercel dev/);

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Demo mode:/)).not.toBeInTheDocument();
  });

  it('re-analyzes with missing-info answers and accumulates them', async () => {
    const withQuestions: AnalyzeResponse = {
      ...demoResponse,
      analysis: {
        ...demoResponse.analysis,
        missingInfoQuestions: ['How many people are trapped?'],
      },
    };
    const updated: AnalyzeResponse = {
      ...demoResponse,
      analysis: {
        ...demoResponse.analysis,
        summary: 'Updated plan after the first answers.',
        missingInfoQuestions: ['Is a boat available nearby?'],
      },
    };
    const final: AnalyzeResponse = {
      ...demoResponse,
      analysis: {
        ...demoResponse.analysis,
        summary: 'Final plan after the second answers.',
        missingInfoQuestions: [],
      },
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(withQuestions))
      .mockResolvedValueOnce(jsonResponse(updated))
      .mockResolvedValueOnce(jsonResponse(final));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Flood water has entered our village',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(
      await screen.findByLabelText('How many people are trapped?'),
    ).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText('How many people are trapped?'),
      'About 40 people',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Add answers and re-analyze' }),
    );
    expect(
      await screen.findAllByText('Updated plan after the first answers.'),
    ).toHaveLength(2);

    const secondInit = fetchMock.mock.calls[1][1] as { body: string };
    const secondPayload = JSON.parse(secondInit.body) as {
      additionalInfo?: string;
    };
    expect(secondPayload.additionalInfo).toContain(
      'Q: How many people are trapped?',
    );
    expect(secondPayload.additionalInfo).toContain('A: About 40 people');

    await userEvent.type(
      screen.getByLabelText('Is a boat available nearby?'),
      'Yes, two boats',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Add answers and re-analyze' }),
    );
    expect(
      await screen.findAllByText('Final plan after the second answers.'),
    ).toHaveLength(2);

    const thirdInit = fetchMock.mock.calls[2][1] as { body: string };
    const thirdPayload = JSON.parse(thirdInit.body) as {
      additionalInfo?: string;
    };
    expect(thirdPayload.additionalInfo).toContain('A: About 40 people');
    expect(thirdPayload.additionalInfo).toContain(
      'Q: Is a boat available nearby?',
    );
    expect(thirdPayload.additionalInfo).toContain('A: Yes, two boats');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('shows the error state for HTTP and malformed responses, then recovers on retry', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({}),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ unexpected: true }),
      } as unknown as Response)
      .mockResolvedValue(jsonResponse(demoResponse));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Fire in the market, people trapped inside',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Analysis could not be completed/,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /Check your internet connection/,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Demo mode:/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('includes an attached photo in the analysis payload', async () => {
    processImageFileMock.mockResolvedValue({
      mimeType: 'image/jpeg',
      dataBase64: 'anBlZy1ieXRlcw==',
      previewUrl: 'data:image/jpeg;base64,anBlZy1ieXRlcw==',
    });
    const fetchMock = vi.fn<
      (url: string, init?: RequestInit) => Promise<Response>
    >(async () => jsonResponse(demoResponse));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();
    const user = userEvent.setup();

    await user.type(
      screen.getByLabelText('Describe the problem'),
      'Water has entered our home',
    );
    await user.upload(
      screen.getByLabelText('Attach a photo'),
      new File(['photo-bytes'], 'flood.jpg', { type: 'image/jpeg' }),
    );
    await screen.findByAltText('Preview of the attached photo');
    await user.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();

    const init = fetchMock.mock.calls[0][1] as { body: string };
    const payload = JSON.parse(init.body) as {
      image?: { mimeType: string; dataBase64: string };
    };
    expect(payload.image).toEqual({
      mimeType: 'image/jpeg',
      dataBase64: 'anBlZy1ieXRlcw==',
    });
  });

  it('rotates loading messages while analysis is pending', async () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => undefined));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Flood water has entered our village',
    );

    vi.useFakeTimers();
    try {
      const submit = screen.getByRole('button', {
        name: 'Analyze and get action plan',
      });
      const form = submit.closest('form');
      if (!form) throw new Error('submit button is not inside a form');
      fireEvent.submit(form);
      expect(screen.getByText('Reading your report…')).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2500);
      });
      expect(
        screen.getByText('Checking urgency and risks…'),
      ).toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(2500);
      });
      expect(
        screen.getByText('Preparing your action plan…'),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('sends location, saves history, and reopens, deletes and clears reports', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(demoResponse));
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    expect(
      screen.getByRole('heading', { name: 'Report history', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'No saved reports yet. Completed analyses will appear here.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'How it works, and why you can trust the output',
        level: 2,
      }),
    ).toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText('Describe the problem'),
      'Flood water has entered our village',
    );
    await userEvent.type(
      screen.getByLabelText('Location (optional)'),
      'Near Government School, Rampur',
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();

    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      { body: string },
    ];
    const payload = JSON.parse(init.body) as { location?: string };
    expect(payload.location).toBe('Near Government School, Rampur');
    expect(
      screen.getByRole('button', {
        name: /Open report: Village flooded/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText('Near Government School, Rampur').length,
    ).toBeGreaterThan(0);
    expect(window.localStorage.getItem('lifebridge-history-v1')).toContain(
      'Village flooded',
    );

    await userEvent.click(
      screen.getByRole('button', { name: /Open report: Village flooded/ }),
    );
    expect(screen.getByText('Saved report opened below.')).toBeInTheDocument();
    await waitFor(() => {
      const resultWrapper = screen.getByRole('heading', {
        name: 'AI Analysis',
        level: 2,
      }).parentElement?.parentElement;
      expect(resultWrapper).toHaveAttribute('tabindex', '-1');
      expect(resultWrapper).toHaveFocus();
    });

    await userEvent.click(
      screen.getByRole('button', { name: /Delete: Village flooded/ }),
    );
    expect(
      screen.queryByRole('button', { name: /Open report: Village flooded/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'No saved reports yet. Completed analyses will appear here.',
      ),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    expect(
      await screen.findByRole('button', {
        name: /Open report: Village flooded/,
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Clear all history' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirm clear all' }),
    );
    expect(
      screen.queryByRole('button', { name: /Open report: Village flooded/ }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem('lifebridge-history-v1')).toBeNull();
  });

  it('shows the Report, Analyze, Act steps strip on the home page', () => {
    renderHome();
    const heading = screen.getByRole('heading', {
      name: 'Three steps to a clear plan',
      level: 2,
    });
    const section = heading.closest('section');
    if (!section) throw new Error('steps heading is not inside a section');
    const items = within(section).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Report');
    expect(items[1]).toHaveTextContent('Analyze');
    expect(items[2]).toHaveTextContent('Act');
  });

  it('one-tap flood example prefills text and sample photo, then Analyze runs it', async () => {
    processImageFileMock.mockResolvedValue({
      mimeType: 'image/jpeg',
      dataBase64: 'anBlZy1ieXRlcw==',
      previewUrl: 'data:image/jpeg;base64,anBlZy1ieXRlcw==',
    });
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/sample-flood.webp') {
        return {
          ok: true,
          status: 200,
          blob: async () => new Blob(['jpeg-bytes'], { type: 'image/jpeg' }),
        } as unknown as Response;
      }
      return jsonResponse(demoResponse);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.click(
      screen.getByRole('button', { name: 'Try the flood example' }),
    );

    expect(screen.getByLabelText('Describe the problem')).toHaveValue(
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    );
    expect(
      await screen.findByAltText(/Sample image of a flooded street/),
    ).toBeInTheDocument();
    expect(screen.getByText('Sample image')).toBeInTheDocument();
    const analyze = screen.getByRole('button', {
      name: 'Analyze and get action plan',
    });
    await waitFor(() => expect(analyze).toHaveFocus());

    await userEvent.click(analyze);
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    const analyzeCall = fetchMock.mock.calls.find(
      ([url]) => url === '/api/analyze',
    ) as unknown as [string, { body: string }];
    const payload = JSON.parse(analyzeCall[1].body) as {
      text: string;
      image?: { mimeType: string; dataBase64: string };
    };
    expect(payload.text).toBe(
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    );
    expect(payload.image).toEqual({
      mimeType: 'image/jpeg',
      dataBase64: 'anBlZy1ieXRlcw==',
    });
  });

  it('flood example still works when the sample image file is missing', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url === '/sample-flood.webp') {
        return { ok: false, status: 404 } as unknown as Response;
      }
      return jsonResponse(demoResponse);
    });
    vi.stubGlobal('fetch', fetchMock);
    renderHome();

    await userEvent.click(
      screen.getByRole('button', { name: 'Try the flood example' }),
    );

    expect(screen.getByLabelText('Describe the problem')).toHaveValue(
      'Children are stuck near the school, roads are blocked and water levels are rising.',
    );
    expect(screen.queryByText('Sample image')).not.toBeInTheDocument();
    const analyze = screen.getByRole('button', {
      name: 'Analyze and get action plan',
    });
    await waitFor(() => expect(analyze).toHaveFocus());

    await userEvent.click(analyze);
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    const analyzeCall = fetchMock.mock.calls.find(
      ([url]) => url === '/api/analyze',
    ) as unknown as [string, { body: string }];
    const payload = JSON.parse(analyzeCall[1].body) as {
      text: string;
      image?: unknown;
    };
    expect(payload.text).toContain('Children are stuck near the school');
    expect(payload.image).toBeUndefined();
  });

  it('shows the flood demo and steps in Hindi when Hindi is selected', async () => {
    window.localStorage.setItem('lifebridge-lang', 'hi');
    processImageFileMock.mockResolvedValue({
      mimeType: 'image/jpeg',
      dataBase64: 'anBlZy1ieXRlcw==',
      previewUrl: 'data:image/jpeg;base64,anBlZy1ieXRlcw==',
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        blob: async () => new Blob(['jpeg-bytes'], { type: 'image/jpeg' }),
      })),
    );
    renderHome();

    expect(
      screen.getByRole('heading', {
        name: 'स्पष्ट योजना के तीन चरण',
        level: 2,
      }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'बाढ़ का उदाहरण आज़माएँ' }),
    );
    expect(screen.getByLabelText('समस्या का वर्णन करें')).toHaveValue(
      'बच्चे स्कूल के पास फँसे हैं, सड़कें बंद हैं और पानी का स्तर बढ़ रहा है।',
    );
    expect(await screen.findByText('नमूना तस्वीर')).toBeInTheDocument();
  });

  it('renders the triage report directly when opened from a shared link', async () => {
    const hash = encodeSharedReport({
      analysis: demoResponse.analysis,
      source: 'demo',
      originalText: 'Flood water has entered our village',
      location: 'Near Government School, Rampur',
      generatedAt: new Date('2026-12-13T04:00:00.000Z'),
    });
    if (!hash) throw new Error('shared report did not encode');
    window.history.replaceState(null, '', `/${hash}`);
    renderHome();

    expect(
      screen.getByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Urgency: Critical')).toBeInTheDocument();
    expect(screen.getByText(/Demo mode:/)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Resource Connection', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Copy report link' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Shared report opened below.')).toBeInTheDocument();
    await waitFor(() => {
      const resultWrapper = screen.getByRole('heading', {
        name: 'AI Analysis',
        level: 2,
      }).parentElement?.parentElement;
      expect(resultWrapper).toHaveFocus();
    });
  });

  it('copies a working report link from a completed analysis', async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(
      async () => undefined,
    );
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse(demoResponse)),
    );
    renderHome();

    await userEvent.click(
      screen.getByRole('button', { name: 'Village flood' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    await screen.findByRole('heading', { name: 'AI Analysis', level: 2 });

    await userEvent.click(
      screen.getByRole('button', { name: 'Copy report link' }),
    );
    expect(writeText).toHaveBeenCalledTimes(1);
    const copiedUrl = new URL(writeText.mock.calls[0][0]);
    const decoded = decodeSharedReport(copiedUrl.hash);
    expect(decoded?.analysis.summary).toBe(demoResponse.analysis.summary);
    expect(decoded?.originalText).toContain(
      'Flood water has entered our village',
    );
    expect(
      await screen.findByText('Report link copied to clipboard.'),
    ).toBeInTheDocument();
    Reflect.deleteProperty(window.navigator, 'clipboard');
  });

  it('ignores a corrupt shared hash and renders the normal home page', () => {
    window.history.replaceState(null, '', '/#/report/!!!garbage!!!');
    renderHome();

    expect(
      screen.getByRole('heading', {
        name: 'Describe the crisis. Get a clear plan.',
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Try the flood example' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens a shared report pasted into the same tab, ignoring bad hashes', async () => {
    renderHome();
    expect(
      screen.queryByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).not.toBeInTheDocument();

    act(() => {
      window.history.replaceState(null, '', '/#/report/%%%corrupt%%%');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(
      screen.queryByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    act(() => {
      window.history.replaceState(null, '', '/#main-content');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(
      screen.queryByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).not.toBeInTheDocument();

    const hash = encodeSharedReport({
      analysis: demoResponse.analysis,
      source: 'gemini',
      originalText: 'Flood water has entered our village',
    });
    if (!hash) throw new Error('shared report did not encode');
    act(() => {
      window.history.replaceState(null, '', `/${hash}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(
      await screen.findByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Demo mode:/)).not.toBeInTheDocument();
    expect(screen.getByText('Shared report opened below.')).toBeInTheDocument();
  });

  it('clears the shared hash once a new analysis replaces the report', async () => {
    const hash = encodeSharedReport({
      analysis: demoResponse.analysis,
      source: 'demo',
      originalText: 'Flood water has entered our village',
    });
    if (!hash) throw new Error('shared report did not encode');
    window.history.replaceState(null, '', `/${hash}`);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => jsonResponse({ ...demoResponse, source: 'gemini' })),
    );
    renderHome();
    expect(
      screen.getByRole('heading', { name: 'AI Analysis', level: 2 }),
    ).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Village flood' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Analyze and get action plan' }),
    );
    await waitFor(() =>
      expect(screen.queryByText(/Demo mode:/)).not.toBeInTheDocument(),
    );
    expect(window.location.hash).toBe('');
  });
});
