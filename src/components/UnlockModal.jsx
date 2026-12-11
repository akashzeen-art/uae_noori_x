import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function UnlockModal() {
  const {
    unlockOpen,
    setUnlockOpen,
    unlockLoading,
    phoneInput,
    phoneError,
    handlePhoneChange,
    unlockStepNext,
  } = useApp();
  const { t } = useLang();

  if (!unlockOpen) return null;

  return (
    <div
      className="modal-backdrop open"
      aria-hidden="false"
      onClick={(e) => { if (e.target === e.currentTarget) setUnlockOpen(false); }}
    >
      <div className="modal-box">
        <button type="button" className="modal-close-btn" onClick={() => setUnlockOpen(false)} aria-label={t('common.close')}>&times;</button>
        <form
          id="unlock-step-1"
          onSubmit={(e) => { e.preventDefault(); unlockStepNext(); }}
        >
          <h2 className="modal-title">{t('unlock.title')}</h2>
          <p className="modal-sub">{t('unlock.sub')}</p>
          <label className="form-label" htmlFor="unlock-phone">{t('unlock.label')}</label>
          <div className={`phone-field phone-field--solo${phoneError ? ' is-invalid' : ''}`}>
            <input
              className={`phone-input${phoneError ? ' is-invalid' : ''}${phoneInput.length >= 9 ? ' valid' : ''}`}
              id="unlock-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={12}
              placeholder={t('unlock.placeholder')}
              value={phoneInput}
              disabled={unlockLoading}
              onChange={(e) => handlePhoneChange(e.target.value)}
            />
          </div>
          {phoneError && <p className="phone-error is-visible" role="alert">{t(phoneError)}</p>}
          <button type="submit" className="btn-continue" disabled={unlockLoading}>
            {unlockLoading ? t('unlock.verifying') : t('unlock.continue')}
          </button>
        </form>
      </div>
    </div>
  );
}
