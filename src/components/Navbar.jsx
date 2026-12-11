import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';
import useSiteNav from '../hooks/useSiteNav.js';
import LanguageSwitch from './LanguageSwitch.jsx';
import { openMobileMenu } from './MobileMenu.jsx';

const NAV_LINKS = [
  ['top', 'nav.home'],
  ['fatal', 'nav.tvShows'],
];

export default function Navbar() {
  const { menuOpen, setMenuOpen, subscriber } = useApp();
  const { t } = useLang();
  const { go, goToSection, goProfile, pathname } = useSiteNav();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', fn);
    fn();
    return () => window.removeEventListener('scroll', fn);
  }, []);

  return (
    <nav className={`navbar${scrolled ? ' scrolled' : ''}`} id="navbar">
      <div className="navbar-inner">
        <button type="button" className="navbar-brand" onClick={() => (pathname === '/' ? goToSection('top') : go('/'))}>
          <img src="/img/logo/nooriexlogo.png" alt="NoorieX" />
        </button>
        <div className="navbar-links">
          {NAV_LINKS.map(([id, key]) => (
            <button key={id} type="button" onClick={() => goToSection(id)}>{t(key)}</button>
          ))}
        </div>
        <div className="navbar-right">
          <LanguageSwitch className="lang-switch--nav" />
          <button
            type="button"
            className={`nav-icon-btn nav-profile-btn${pathname === '/profile' ? ' is-active' : ''}`}
            aria-label={t('nav.profile')}
            title={t('nav.profile')}
            onClick={goProfile}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
            {subscriber && <span className="nav-profile-dot" />}
          </button>
          <button
            type="button"
            className={`navbar-hamburger${menuOpen ? ' open' : ''}`}
            aria-label={t('nav.menu')}
            aria-expanded={menuOpen}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (menuOpen) setMenuOpen(false);
              else openMobileMenu(setMenuOpen);
            }}
          >
            <span /><span /><span />
          </button>
        </div>
      </div>
    </nav>
  );
}
