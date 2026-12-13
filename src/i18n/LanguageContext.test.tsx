import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LanguageProvider, useLanguage } from './LanguageContext';

function Harness() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <div>
      <p>{t.heroTitle}</p>
      <p>Current: {language}</p>
      <button type="button" onClick={() => setLanguage('hi')}>
        Hindi
      </button>
      <button type="button" onClick={() => setLanguage('en')}>
        English
      </button>
    </div>
  );
}

describe('LanguageProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('defaults to English and switches strings to Hindi', async () => {
    render(
      <LanguageProvider>
        <Harness />
      </LanguageProvider>,
    );
    expect(
      screen.getByText('Describe the crisis. Get a clear plan.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Hindi' }));
    expect(screen.getByText('संकट बताइए। स्पष्ट योजना पाइए।')).toBeInTheDocument();
    expect(screen.getByText('Current: hi')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('hi');
    expect(window.localStorage.getItem('lifebridge-lang')).toBe('hi');
  });

  it('restores the stored language on mount', () => {
    window.localStorage.setItem('lifebridge-lang', 'hi');
    render(
      <LanguageProvider>
        <Harness />
      </LanguageProvider>,
    );
    expect(screen.getByText('Current: hi')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('hi');
  });
});
