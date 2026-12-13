import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * On route change, moves focus to the page's main heading so keyboard and
 * screen-reader users start at the top of the new page. Waits for lazy
 * routes to render before focusing.
 */
export function useRouteFocus(): void {
  const { pathname } = useLocation();
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    window.scrollTo(0, 0);

    const focusHeading = (): boolean => {
      const heading = document.querySelector<HTMLElement>(
        'main h1[tabindex="-1"]',
      );
      if (!heading) return false;
      heading.focus({ preventScroll: true });
      return true;
    };

    if (focusHeading()) return;

    const observer = new MutationObserver(() => {
      if (focusHeading()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => observer.disconnect(), 2000);

    return () => {
      observer.disconnect();
      window.clearTimeout(timeout);
    };
  }, [pathname]);
}
