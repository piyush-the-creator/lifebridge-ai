import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { createHistoryEntry } from '../lib/history';
import type { HistoryEntry } from '../lib/history';
import { ReportHistory } from './ReportHistory';

function makeEntry(
  id: string,
  summary: string,
  source: 'gemini' | 'demo' = 'gemini',
): HistoryEntry {
  return createHistoryEntry({
    response: {
      source,
      analysis: {
        incidentType: 'flood',
        urgency: 'high',
        urgencyReason: 'Water is rising.',
        summary,
        reportedFacts: ['Water entered homes.'],
        risks: [],
        immediateActions: ['Move to higher ground.'],
        nextActions: [],
        donts: [],
        missingInfoQuestions: [],
        resourceCategories: ['emergency'],
        detectedLanguage: 'en',
      },
    },
    originalText: 'Flood report',
    location: 'Near Government School, Rampur',
    id,
    now: new Date('2026-12-13T04:00:00.000Z'),
  });
}

function renderHistory(entries: HistoryEntry[]) {
  const onOpen = vi.fn();
  const onDelete = vi.fn();
  const onClear = vi.fn();
  render(
    <LanguageProvider>
      <ReportHistory
        entries={entries}
        onOpen={onOpen}
        onDelete={onDelete}
        onClear={onClear}
      />
    </LanguageProvider>,
  );
  return { onOpen, onDelete, onClear };
}

describe('ReportHistory', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows an empty state with no clear action', () => {
    renderHistory([]);
    expect(
      screen.getByRole('heading', { name: 'Report history', level: 2 }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'No saved reports yet. Completed analyses will appear here.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Clear all history' }),
    ).not.toBeInTheDocument();
  });

  it('lists timestamp, type, urgency, summary, location and demo label', () => {
    renderHistory([makeEntry('one', 'Village flooded.', 'demo')]);
    expect(screen.getByRole('heading', { name: 'Flood' })).toBeInTheDocument();
    expect(screen.getByText('Urgency: High')).toBeInTheDocument();
    expect(screen.getByText('Village flooded.')).toBeInTheDocument();
    expect(
      screen.getByText('Near Government School, Rampur'),
    ).toBeInTheDocument();
    expect(screen.getByText('Demo analysis')).toBeInTheDocument();
    expect(screen.getByText(/13 Dec 2026/)).toBeInTheDocument();
  });

  it('opens the selected saved report', async () => {
    const entry = makeEntry('one', 'Village flooded.');
    const { onOpen } = renderHistory([entry]);
    await userEvent.click(
      screen.getByRole('button', { name: 'Open report: Village flooded.' }),
    );
    expect(onOpen).toHaveBeenCalledWith(entry);
  });

  it('deletes one report, announces it and moves focus to the heading', async () => {
    const { onDelete } = renderHistory([makeEntry('one', 'Village flooded.')]);
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete: Village flooded.' }),
    );
    expect(onDelete).toHaveBeenCalledWith('one');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Saved report deleted.',
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Report history', level: 2 }),
      ).toHaveFocus(),
    );
  });

  it('requires confirmation before clearing all, and can cancel', async () => {
    const { onClear } = renderHistory([makeEntry('one', 'Village flooded.')]);

    await userEvent.click(
      screen.getByRole('button', { name: 'Clear all history' }),
    );
    expect(screen.getByText('Confirm clear all?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClear).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Clear all history' }),
      ).toHaveFocus(),
    );

    await userEvent.click(
      screen.getByRole('button', { name: 'Clear all history' }),
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Confirm clear all' }),
    );
    expect(onClear).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Report history cleared.',
    );
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: 'Report history', level: 2 }),
      ).toHaveFocus(),
    );
  });
});
