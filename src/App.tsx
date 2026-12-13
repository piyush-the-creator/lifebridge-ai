import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageShell } from './components/PageShell';
import { useRouteFocus } from './hooks/useRouteFocus';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';

const Home = lazy(() => import('./pages/Home'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteFallback() {
  const { t } = useLanguage();
  return (
    <p role="status" className="py-10 text-muted">
      {t.pageLoading}
    </p>
  );
}

export default function App() {
  useRouteFocus();

  return (
    <LanguageProvider>
      <ErrorBoundary>
        <PageShell>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </PageShell>
      </ErrorBoundary>
    </LanguageProvider>
  );
}
