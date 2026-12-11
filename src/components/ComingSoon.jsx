import { COMING_SOON, localizeComing } from '../data/comingSoon.js';
import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function ComingSoon() {
  const { setComingDetailIdx } = useApp();
  const { t, tt } = useLang();

  return (
    <section className="coming-section" id="coming-soon">
      <div className="section-header">
        <div className="section-bar" />
        <h2 className="section-title">{t('section.comingSoon')}</h2>
      </div>
      <div className="coming-row scrollbar-hide">
        {COMING_SOON.map((item, i) => {
          const loc = localizeComing(item, i, t);
          return (
            <button
              key={item.title}
              type="button"
              className="coming-card"
              onClick={() => setComingDetailIdx(i)}
            >
              <div className="coming-card-img">
                <img src={encodeURI(item.thumb)} alt="" loading="lazy" draggable={false} />
                <span className="coming-badge" aria-hidden="true">{loc.badge}</span>
                <div className="thumb-play" aria-hidden="true">
                  <span>
                    <svg viewBox="0 0 24 24" width="18" height="18">
                      <polygon points="8,5 19,12 8,19" fill="white" />
                    </svg>
                  </span>
                </div>
              </div>
              <div className="coming-card-body">
                <h3>{tt(item.title)}</h3>
                <p className="coming-meta">{loc.category}</p>
                <span className="coming-date">⏱ {loc.releaseDate}</span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
