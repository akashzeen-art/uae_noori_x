import { useState } from 'react';
import Navbar from '../components/Navbar.jsx';
import MobileMenu from '../components/MobileMenu.jsx';
import LanguageSwitch from '../components/LanguageSwitch.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';
import useSiteNav from '../hooks/useSiteNav.js';
import { getContact, phoneFromCookie, formatPhone } from '../utils/phone.js';
import { readSubsPref, writeSubsPref } from '../utils/prefs.js';

const TABS = ['overview', 'settings'];

function InfoRow({ label, value, highlight }) {
  return (
    <div className="profile-row">
      <span className="profile-row-label">{label}</span>
      <span className={`profile-row-value${highlight ? ' is-good' : ''}`}>{value}</span>
    </div>
  );
}

export default function ProfilePage() {
  const {
    subscriber,
    openUnlock,
    logoutAccount,
    getSubscription,
  } = useApp();
  const { t } = useLang();
  const { go } = useSiteNav();

  const [tab, setTab] = useState('overview');
  const [subsOn, setSubsOn] = useState(readSubsPref);

  const sub = getSubscription();
  const c = getContact();
  const phone = subscriber ? ((sub && sub.phone) || (c && c.phone) || phoneFromCookie()) : '';

  const toggleSubs = () => {
    setSubsOn((on) => {
      writeSubsPref(!on);
      return !on;
    });
  };

  return (
    <div className="page-wrap profile-page">
      <Navbar />
      <MobileMenu />
      <main className="profile-main">
        <button type="button" className="profile-back" onClick={() => go('/')}>{t('profile.backHome')}</button>

        <header className="profile-hero">
          <div className={`profile-avatar${subscriber ? ' is-active' : ''}`} aria-hidden="true">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
            </svg>
          </div>
          <div className="profile-hero-text">
            <p className="profile-eyebrow">{t('profile.title')}</p>
            <h1 className="profile-name">{subscriber && phone ? formatPhone(phone) : t('profile.guest')}</h1>
            <span className={`profile-status${subscriber ? ' is-active' : ''}`}>
              <span className="profile-status-dot" />
              {subscriber ? t('profile.statusActive') : t('profile.statusInactive')}
            </span>
          </div>
          {!subscriber && (
            <button type="button" className="btn-continue profile-login" onClick={openUnlock}>{t('profile.login')}</button>
          )}
        </header>

        <nav className="profile-tabs" role="tablist">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`profile-tab${tab === id ? ' is-on' : ''}`}
              onClick={() => setTab(id)}
            >
              {t(`profile.tab.${id}`)}
            </button>
          ))}
        </nav>

        {tab === 'overview' && (
          <section className="profile-panel">
            <h2 className="profile-panel-title">{t('profile.subscription')}</h2>
            {!subscriber ? (
              <div className="profile-empty">
                <p>{t('profile.guestSub')}</p>
                <button type="button" className="btn-continue profile-empty-btn" onClick={openUnlock}>
                  {t('profile.login')}
                </button>
              </div>
            ) : (
              <div className="profile-rows">
                <InfoRow label={t('profile.status')} value={t('profile.statusActive')} highlight />
                <InfoRow label={t('account.mobile')} value={formatPhone(phone)} />
              </div>
            )}
          </section>
        )}

        {tab === 'settings' && (
          <section className="profile-panel">
            <h2 className="profile-panel-title">{t('profile.tab.settings')}</h2>
            <div className="profile-setting">
              <div>
                <p className="profile-setting-title">{t('profile.language')}</p>
                <p className="profile-muted">{t('profile.languageSub')}</p>
              </div>
              <LanguageSwitch />
            </div>
            <div className="profile-setting">
              <div>
                <p className="profile-setting-title">{t('profile.subtitles')}</p>
                <p className="profile-muted">{t('profile.subtitlesSub')}</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={subsOn}
                className={`profile-toggle${subsOn ? ' is-on' : ''}`}
                onClick={toggleSubs}
              >
                <span className="profile-toggle-knob" />
                <span className="profile-toggle-text">{subsOn ? t('profile.on') : t('profile.off')}</span>
              </button>
            </div>

            {subscriber && (
              <div className="profile-account-actions">
                <p className="profile-setting-title">{t('profile.accountActions')}</p>
                <button type="button" className="profile-secondary" onClick={logoutAccount}>{t('account.logout')}</button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
