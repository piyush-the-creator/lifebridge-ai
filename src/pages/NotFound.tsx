import { Link } from 'react-router-dom';
import { useLanguage } from '../i18n/LanguageContext';

export default function NotFound() {
  const { t } = useLanguage();
  return (
    <div className="py-10">
      <h1
        tabIndex={-1}
        className="text-3xl font-bold text-ink focus:outline-none"
      >
        {t.notFoundTitle}
      </h1>
      <p className="mt-3 text-muted">{t.notFoundBody}</p>
      <p className="mt-6">
        <Link
          to="/"
          className="rounded-sm font-medium text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
        >
          {t.backToHome}
        </Link>
      </p>
    </div>
  );
}
