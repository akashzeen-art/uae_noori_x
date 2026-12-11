import { useLang } from '../i18n/LanguageContext.jsx';

export default function LanguageSwitch({ className = '' }) {
  const { lang, setLang, languages, t } = useLang();
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('lang.label')}>
      {languages.map((l) => (
        <button
          key={l.code}
          type="button"
          className={`lang-switch-btn${lang === l.code ? ' is-on' : ''}`}
          aria-pressed={lang === l.code}
          title={l.label}
          onClick={() => setLang(l.code)}
        >
          {l.short}
        </button>
      ))}
    </div>
  );
}
