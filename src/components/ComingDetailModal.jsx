import { COMING_SOON, localizeComing } from '../data/comingSoon.js';
import { useApp } from '../context/AppContext.jsx';
import { useLang } from '../i18n/LanguageContext.jsx';

export default function ComingDetailModal() {
  const { comingDetailIdx, setComingDetailIdx } = useApp();
  const { t, tt } = useLang();
  if (comingDetailIdx === null) return null;

  const item = COMING_SOON[comingDetailIdx];
  if (!item) return null;
  const loc = localizeComing(item, comingDetailIdx, t);

  return (
    <div
      className="coming-detail open"
      aria-hidden="false"
      onClick={(e) => { if (e.target === e.currentTarget) setComingDetailIdx(null); }}
    >
      <div className="coming-detail-box">
        <button type="button" className="modal-close-btn" onClick={() => setComingDetailIdx(null)} aria-label={t('common.close')}>&times;</button>
        <img src={encodeURI(item.thumb)} alt={tt(item.title)} />
        <div className="coming-detail-body">
          <h3>{tt(item.title)}</h3>
          <p className="coming-meta">{loc.category} · {loc.releaseDate}</p>
          <p>{loc.desc}</p>
        </div>
      </div>
    </div>
  );
}
