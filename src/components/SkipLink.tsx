import { useLanguage } from '../i18n/LanguageContext';

export function SkipLink() {
  const { t } = useLanguage();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-paper focus:px-4 focus:py-2 focus:font-medium focus:text-primary focus:ring-2 focus:ring-primary"
    >
      {t.skipToContent}
    </a>
  );
}
