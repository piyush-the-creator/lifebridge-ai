import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';

function renderApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.lang = 'en';
  });

  it('renders the LIFEBridge AI console inside accessible landmarks', async () => {
    renderApp();
    expect(
      await screen.findByRole('heading', {
        name: 'Describe the crisis. Get a clear plan.',
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Primary' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Skip to main content' }),
    ).toHaveAttribute('href', '#main-content');
    expect(screen.getByRole('link', { name: /LIFEBridge AI/ })).toHaveAttribute(
      'href',
      '/',
    );
    expect(
      screen.getByRole('heading', { name: 'Smart Input', level: 2 }),
    ).toBeInTheDocument();
  });

  it('switches the whole interface to Hindi from the header toggle', async () => {
    renderApp();
    await screen.findByRole('heading', {
      name: 'Describe the crisis. Get a clear plan.',
      level: 1,
    });

    const hindiButton = screen.getByRole('button', { name: 'हिन्दी' });
    expect(hindiButton).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(hindiButton);

    expect(hindiButton).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('heading', {
        name: 'संकट बताइए। स्पष्ट योजना पाइए।',
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('hi');
    expect(window.localStorage.getItem('lifebridge-lang')).toBe('hi');
  });

  it('renders the 404 page for unknown routes', async () => {
    renderApp('/does-not-exist');
    expect(
      await screen.findByRole('heading', { name: 'Page not found' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('moves focus to the main heading after navigation', async () => {
    renderApp('/does-not-exist');
    await screen.findByRole('heading', { name: 'Page not found' });

    await userEvent.click(screen.getByRole('link', { name: 'Back to home' }));
    const heading = await screen.findByRole('heading', {
      name: 'Describe the crisis. Get a clear plan.',
      level: 1,
    });
    expect(heading).toHaveFocus();
  });
});
