import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';
import useSiteNav from '../hooks/useSiteNav.js';
import LanguageSwitch from './LanguageSwitch.jsx';

/** Blocks the same tap that opened the menu from immediately closing the overlay. */
let ignoreOverlayUntil = 0;

export function openMobileMenu(setMenuOpen) {
  ignoreOverlayUntil = Date.now() + 400;
  setMenuOpen(true);
}

export default function MobileMenu() {
  const { menuOpen, setMenuOpen } = useApp();
  const { t } = useLang();
  const { goToSection, goProfile } = useSiteNav();

  useEffect(() => {
    if (!menuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [menuOpen]);

  const close = () => setMenuOpen(false);

  const handleScroll = (id) => {
    close();
    requestAnimationFrame(() => goToSection(id));
  };

  const handleAccount = () => {
    close();
    requestAnimationFrame(() => goProfile());
  };

  const onOverlayClick = (e) => {
    if (Date.now() < ignoreOverlayUntil) return;
    if (e.target === e.currentTarget) close();
  };

  if (!menuOpen || typeof document === 'undefined') return null;

  return createPortal(
    <>
      <div className="mobile-menu-overlay open" onClick={onOverlayClick} aria-hidden="true" />
      <aside className="mobile-menu open" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
        <div className="mobile-menu-header">
          <span>{t('nav.menu')}</span>
          <button type="button" className="mobile-menu-close" onClick={close} aria-label={t('common.close')}>
            &times;
          </button>
        </div>
        <p className="mobile-menu-tagline">{t('nav.tagline')}</p>
        <div className="mobile-menu-lang">
          <span>{t('lang.label')}</span>
          <LanguageSwitch />
        </div>
        <nav>
          <button type="button" onClick={() => handleScroll('top')}>{t('nav.home')}</button>
          <button type="button" onClick={() => handleScroll('fatal')}>{t('nav.tvShows')}</button>
          <button type="button" onClick={handleAccount}>{t('nav.myAccount')}</button>
        </nav>
      </aside>
    </>,
    document.body,
  );
}
