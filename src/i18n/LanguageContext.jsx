import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_LANG, LANGUAGES, STRINGS } from './strings.js';
import { localizeTitle } from './titles.js';

const LANG_KEY = 'nooriex_lang';

const LanguageContext = createContext(null);

function readLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGUAGES.some((l) => l.code === saved)) return saved;
  } catch { /* ignore */ }
  return DEFAULT_LANG;
}

function format(text, vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? String(vars[k]) : m));
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(readLang);

  const setLang = useCallback((code) => {
    if (!LANGUAGES.some((l) => l.code === code)) return;
    setLangState(code);
    try { localStorage.setItem(LANG_KEY, code); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    const meta = LANGUAGES.find((l) => l.code === lang);
    document.documentElement.lang = meta ? meta.htmlLang : 'en';
    document.documentElement.dir = meta?.dir || 'ltr';
  }, [lang]);

  /** t(key, vars, fallback): current language -> English -> fallback -> key. */
  const t = useCallback((key, vars, fallback) => {
    const text = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? fallback ?? key;
    return format(text, vars);
  }, [lang]);

  /** tt(title): show/video title in the current language. */
  const tt = useCallback((title) => localizeTitle(title, lang), [lang]);

  const value = useMemo(() => ({ lang, setLang, t, tt, languages: LANGUAGES }), [lang, setLang, t, tt]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLang must be used within LanguageProvider');
  return ctx;
}
