import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider, useLanguage } from '../i18n/LanguageContext';
import { HowItWorks } from './HowItWorks';

function LanguageToggle() {
  const { setLanguage } = useLanguage();
  return (
    <button type="button" onClick={() => setLanguage('hi')}>
      Switch to Hindi
    </button>
  );
}

describe('HowItWorks', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('explains the accuracy architecture in plain language', () => {
    render(
      <LanguageProvider>
        <HowItWorks />
      </LanguageProvider>,
    );
    expect(
      screen.getByRole('heading', {
        name: 'How it works, and why you can trust the output',
        level: 2,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'AI classifies and plans' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Contacts come only from a verified directory',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/The AI never generates a number/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Reported facts stay separate from inference',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Guidance, not confirmed fact' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/call 112 immediately/)).toBeInTheDocument();
  });

  it('renders the same trust section in Hindi', async () => {
    render(
      <LanguageProvider>
        <LanguageToggle />
        <HowItWorks />
      </LanguageProvider>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Switch to Hindi' }),
    );
    expect(
      screen.getByRole('heading', {
        name: 'यह कैसे काम करता है, और परिणाम पर भरोसा क्यों करें',
        level: 2,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'संपर्क केवल सत्यापित निर्देशिका से आते हैं',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/AI कभी नंबर नहीं बनाता/)).toBeInTheDocument();
  });
});
