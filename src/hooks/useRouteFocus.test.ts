import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, useState } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRouteFocus } from './useRouteFocus';

function LazyPage() {
  const [ready, setReady] = useState(false);
  if (!ready) {
    return createElement(
      'button',
      { type: 'button', onClick: () => setReady(true) },
      'Finish loading',
    );
  }
  return createElement('h1', { tabIndex: -1 }, 'Lazy heading');
}

function Shell() {
  useRouteFocus();
  return createElement(
    'div',
    null,
    createElement(
      'nav',
      null,
      createElement(Link, { to: '/' }, 'Home page'),
      createElement(Link, { to: '/other' }, 'Other page'),
      createElement(Link, { to: '/lazy' }, 'Lazy page'),
      createElement(Link, { to: '/empty' }, 'Empty page'),
    ),
    createElement(
      'main',
      null,
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/',
          element: createElement('h1', { tabIndex: -1 }, 'Home heading'),
        }),
        createElement(Route, {
          path: '/other',
          element: createElement('h1', { tabIndex: -1 }, 'Other heading'),
        }),
        createElement(Route, {
          path: '/lazy',
          element: createElement(LazyPage),
        }),
        createElement(Route, {
          path: '/empty',
          element: createElement('p', null, 'No heading here'),
        }),
      ),
    ),
  );
}

function renderShell() {
  render(
    createElement(
      MemoryRouter,
      { initialEntries: ['/'] },
      createElement(Shell),
    ),
  );
}

describe('useRouteFocus', () => {
  beforeEach(() => {
    vi.mocked(window.scrollTo).mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not steal focus on first render, then focuses the heading on route change', async () => {
    renderShell();
    const homeHeading = screen.getByRole('heading', { name: 'Home heading' });
    expect(homeHeading).not.toHaveFocus();
    expect(window.scrollTo).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('link', { name: 'Other page' }));

    const otherHeading = screen.getByRole('heading', {
      name: 'Other heading',
    });
    expect(otherHeading).toHaveFocus();
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it('waits for a lazy route heading to appear before focusing it', async () => {
    renderShell();

    await userEvent.click(screen.getByRole('link', { name: 'Lazy page' }));
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(
      screen.queryByRole('heading', { name: 'Lazy heading' }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Finish loading' }),
    );

    const lazyHeading = await screen.findByRole('heading', {
      name: 'Lazy heading',
    });
    await waitFor(() => {
      expect(lazyHeading).toHaveFocus();
    });
  });

  it('gives up waiting after the timeout when no heading appears', async () => {
    renderShell();

    vi.useFakeTimers();
    try {
      fireEvent.click(screen.getByRole('link', { name: 'Empty page' }));
      expect(screen.getByText('No heading here')).toBeInTheDocument();
      expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
      act(() => {
        vi.advanceTimersByTime(2000);
      });
    } finally {
      vi.useRealTimers();
    }

    // Navigating on still focuses the next page heading.
    await userEvent.click(screen.getByRole('link', { name: 'Other page' }));
    expect(
      screen.getByRole('heading', { name: 'Other heading' }),
    ).toHaveFocus();
  });

  it('cleans up its observer when navigating away before a heading appears', async () => {
    renderShell();

    await userEvent.click(screen.getByRole('link', { name: 'Lazy page' }));
    await userEvent.click(screen.getByRole('link', { name: 'Other page' }));

    expect(
      screen.getByRole('heading', { name: 'Other heading' }),
    ).toHaveFocus();
  });
});
