import { useLang } from '../i18n/LanguageContext.jsx';

export default function DeviceShowcase() {
  const { t } = useLang();
  return (
    <section className="device-section" id="devices">
      <div className="device-heading">
        <p className="eyebrow">{t('device.eyebrow')}</p>
        <h2>{t('device.title')}</h2>
        <p>{t('device.sub')}</p>
      </div>
      <div className="device-row device-row-desktop">
        <div className="device-tv">
          <span className="device-badge left">{t('device.desktop')}</span>
          <div className="device-tv-frame">
            <div className="device-tv-screen">
              <img src={encodeURI('/img/newlandscape/SCILENT CHASE.jpg')} alt={t('device.desktop')} />
              <div className="device-tv-overlay">
                <div className="device-tv-sidebar">
                  <div className="brand">
                    <img src="/img/logo/nooriexlogo.png" alt="NoorieX" style={{ height: 18, width: 'auto' }} />
                  </div>
                  <div className="device-tv-nav active"><i />{t('device.navHome')}</div>
                  <div className="device-tv-nav"><i />{t('device.navExplore')}</div>
                  <div className="device-tv-nav"><i />{t('device.navFavourites')}</div>
                  <div className="device-tv-nav"><i />{t('device.navSettings')}</div>
                </div>
              </div>
            </div>
          </div>
          <div className="device-tv-stand"><span /></div>
          <div className="device-tv-base"><span /></div>
        </div>
      </div>
      <div className="device-row device-row-mobile">
        <div className="device-phone">
          <span className="device-badge">{t('device.mobile')}</span>
          <div className="device-phone-frame">
            <div className="device-phone-notch"><span /></div>
            <div className="device-phone-screen">
              <img src={encodeURI('/img/newportrait/FINAL WITNESS.jpg')} alt={t('device.mobile')} />
            </div>
          </div>
        </div>
      </div>
      <div className="device-pills">
        <span>{t('device.pill4k')}</span>
        <span>{t('device.pillDolby')}</span>
        <span>{t('device.pillNoAds')}</span>
        <span>{t('device.pillMulti')}</span>
      </div>
    </section>
  );
}
