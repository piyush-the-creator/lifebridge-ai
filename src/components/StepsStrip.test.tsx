import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider } from '../i18n/LanguageContext';
import { StepsStrip } from './StepsStrip';

function renderSteps() {
  render(
    <LanguageProvider>
      <StepsStrip />
    </LanguageProvider>,
  );
}

describe('StepsStrip', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('shows Report, Analyze and Act as a numbered ordered list', () => {
    renderSteps();
    expect(
      screen.getByRole('heading', {
        name: 'Three steps to a clear plan',
        level: 2,
      }),
    ).toBeInTheDocument();

    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Report');
    expect(items[0]).toHaveTextContent(
      'Describe the crisis in text, photo or voice',
    );
    expect(items[1]).toHaveTextContent('Analyze');
    expect(items[1]).toHaveTextContent('AI checks the incident type');
    expect(items[2]).toHaveTextContent('Act');
    expect(items[2]).toHaveTextContent('matched verified helplines');
    expect(within(items[0]).getByText('1')).toBeInTheDocument();
    expect(within(items[1]).getByText('2')).toBeInTheDocument();
    expect(within(items[2]).getByText('3')).toBeInTheDocument();
  });

  it('shows the three steps in Hindi when Hindi is selected', () => {
    window.localStorage.setItem('lifebridge-lang', 'hi');
    renderSteps();
    expect(
      screen.getByRole('heading', {
        name: 'स्पष्ट योजना के तीन चरण',
        level: 2,
      }),
    ).toBeInTheDocument();
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('रिपोर्ट करें');
    expect(items[1]).toHaveTextContent('विश्लेषण करें');
    expect(items[2]).toHaveTextContent('कार्रवाई करें');
  });
});
