import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';
import type { UiLanguage } from '../lib/analysis';
import { cn } from '../lib/cn';
import { Logo } from './Logo';
import { SkipLink } from './SkipLink';

const focusRing =
  'rounded-sm focus-visible:outline-none focus-visible:ring-2 ' +
  'focus-visible:ring-primary focus-visible:ring-offset-2';

const LANGUAGE_OPTIONS: { value: UiLanguage; label: string }[] = [
  { value: 'en', label: 'EN' },
  { value: 'hi', label: 'हिन्दी' },
];

/** App shell with skip link and header/nav/main/footer landmarks. */
export function PageShell({ children }: { children: ReactNode }) {
  const { language, setLanguage, t } = useLanguage();

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <SkipLink />
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className={cn(
              'flex items-center gap-2 text-lg font-semibold text-ink',
              focusRing,
            )}
          >
            <Logo className="h-9 w-9 text-primary" />
            {t.brandName}
          </Link>
          <div className="flex items-center gap-5">
            <nav aria-label={t.primaryNavLabel}>
              <ul className="flex items-center gap-4">
                <li>
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) =>
                      cn(
                        'inline-flex min-h-11 items-center px-2 py-1 font-medium',
                        focusRing,
                        isActive
                          ? 'text-primary underline underline-offset-4'
                          : 'text-ink hover:text-primary',
                      )
                    }
                  >
                    {t.navHome}
                  </NavLink>
                </li>
              </ul>
            </nav>
            <div
              role="group"
              aria-label={t.languageLabel}
              className="flex overflow-hidden rounded-md border border-line-strong"
            >
              {LANGUAGE_OPTIONS.map((option) => {
                const active = language === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLanguage(option.value)}
                    className={cn(
                      'min-h-11 px-3 py-1.5 font-medium focus-visible:outline-none',
                      'focus-visible:ring-2 focus-visible:ring-inset',
                      'focus-visible:ring-primary',
                      active
                        ? 'bg-primary text-paper'
                        : 'bg-paper text-ink hover:bg-surface',
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </header>
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 focus:outline-none sm:px-6"
      >
        {children}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto w-full max-w-5xl px-4 py-4 text-sm text-muted sm:px-6">
          <p className="font-medium text-ink">{t.footerText}</p>
          <p className="mt-1">{t.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
