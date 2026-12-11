import { CHALCHITRA, thumbUrl } from '../data/content.js';
import { CHALCHITRA_DURATIONS } from '../data/durations.js';

const _durationCache = {};

export function hashSeed(str) {
  let h = 0;
  String(str || '').split('').forEach((ch) => {
    h = ((h << 5) - h) + ch.charCodeAt(0);
    h |= 0;
  });
  return Math.abs(h);
}

export function loadCachedDuration(id) {
  if (!id) return 0;
  if (_durationCache[id]) return _durationCache[id];
  const baked = CHALCHITRA_DURATIONS[id];
  if (baked && isFinite(baked) && baked > 0) {
    _durationCache[id] = baked;
    return baked;
  }
  try {
    const raw = sessionStorage.getItem('cc_dur_' + id);
    if (raw) {
      const n = parseFloat(raw);
      if (isFinite(n) && n > 0) {
        _durationCache[id] = n;
        return n;
      }
    }
  } catch { /* ignore */ }
  return 0;
}

export function saveCachedDuration(id, sec) {
  if (!id || !isFinite(sec) || sec <= 0) return;
  _durationCache[id] = sec;
  try { sessionStorage.setItem('cc_dur_' + id, String(sec)); } catch { /* ignore */ }
}

const enOnly = (key, vars, fallback) => String(fallback ?? key).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m));

export function formatDurationMins(sec, t = enOnly) {
  if (!sec || !isFinite(sec) || sec <= 0) return '—';
  const m = Math.max(1, Math.round(sec / 60));
  if (m < 60) return t('duration.min', { m }, '{m} min');
  const h = Math.floor(m / 60);
  return t('duration.hm', { h, m: m % 60 }, '{h}h {m}m');
}

export function videoRating(video) {
  const seed = hashSeed(video && video.id);
  return (4.1 + (seed % 9) / 10).toFixed(1);
}

export function getVideoById(id) {
  return (CHALCHITRA.allVideos || []).find((v) => v.id === id);
}

const TAGLINE_COUNT = 5;
const MOOD_CATEGORIES = ['Thriller', 'Crime', 'Action', 'Mystery', 'Drama', 'Adventure'];

export function titleDetailMeta(video, t, tt = (s) => s) {
  const seed = hashSeed(video && video.id);
  const cat = (video && video.category) || 'Thriller';
  const title = tt((video && video.title) || 'Untitled');
  const match = 88 + (seed % 11);
  const progress = 35 + (seed % 50);
  const runtime = formatDurationMins(loadCachedDuration(video && video.id), t);
  const moodKey = MOOD_CATEGORIES.includes(cat) ? cat : 'Drama';
  return {
    title,
    display: title,
    tagline: t(`detail.tagline.${seed % TAGLINE_COUNT}`),
    runtime,
    match: t('detail.match', { n: match }),
    year: '2025',
    rating: 'U/A 13+',
    genre: t(`cat.${cat}`, null, cat),
    moods: t(`mood.${moodKey}`),
    maturity: t('detail.maturityText'),
    progress,
    desc: t('detail.desc', { title }),
  };
}

export function getThumb(video) {
  return thumbUrl(video);
}

export { thumbUrl };
