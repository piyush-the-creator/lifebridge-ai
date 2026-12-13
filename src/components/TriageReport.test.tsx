import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import type { AnalysisResult } from '../lib/analysis';
import { TriageReport } from './TriageReport';

const criticalAnalysis: AnalysisResult = {
  incidentType: 'flood',
  urgency: 'critical',
  urgencyReason: 'Families are trapped on rooftops with rising water.',
  summary: 'Village flooded, 40 families stranded, road cut off.',
  reportedFacts: ['40 families on rooftops', 'Drinking water finished'],
  risks: ['Water may rise further tonight'],
  immediateActions: ['Move to the highest point', 'Call 112'],
  nextActions: ['List people needing medicines'],
  donts: ['Do not walk through flowing water'],
  missingInfoQuestions: ['What is the village name and district?'],
  resourceCategories: ['emergency', 'disaster'],
  detectedLanguage: 'en',
};

function renderReport(
  analysis: AnalysisResult = criticalAnalysis,
  onReanalyze = vi.fn(),
) {
  render(
    <LanguageProvider>
      <TriageReport analysis={analysis} onReanalyze={onReanalyze} />
    </LanguageProvider>,
  );
  return onReanalyze;
}

describe('TriageReport', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows the urgency banner with label and reason, plus a 112 call link when critical', () => {
    renderReport();
    expect(screen.getByText('Urgency: Critical')).toBeInTheDocument();
    expect(
      screen.getByText('Families are trapped on rooftops with rising water.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Call 112 now' })).toHaveAttribute(
      'href',
      'tel:112',
    );
  });

  it('does not show the 112 banner for non-critical urgency', () => {
    renderReport({ ...criticalAnalysis, urgency: 'medium' });
    expect(screen.getByText('Urgency: Medium')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Call 112 now' }),
    ).not.toBeInTheDocument();
  });

  it('renders facts, inferred risks and action sections', () => {
    renderReport();
    for (const heading of [
      'AI Analysis',
      'Summary',
      'Reported facts',
      'Inferred risks',
      'Action Planner',
      'Do now',
      'Do next',
      'Avoid',
    ]) {
      expect(
        screen.getByRole('heading', { name: heading }),
      ).toBeInTheDocument();
    }
    expect(screen.getByText('40 families on rooftops')).toBeInTheDocument();
    expect(
      screen.getByText('Water may rise further tonight'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Do not walk through flowing water'),
    ).toBeInTheDocument();
  });

  it('sends answered missing-info questions to the re-analyze callback', async () => {
    const onReanalyze = renderReport();
    const button = screen.getByRole('button', {
      name: 'Add answers and re-analyze',
    });
    expect(button).toBeDisabled();

    await userEvent.type(
      screen.getByLabelText('What is the village name and district?'),
      'Rampur, Patna district',
    );
    expect(button).toBeEnabled();
    await userEvent.click(button);

    expect(onReanalyze).toHaveBeenCalledWith([
      {
        question: 'What is the village name and district?',
        answer: 'Rampur, Patna district',
      },
    ]);
  });
});
