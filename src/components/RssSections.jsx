import { useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '../i18n/LanguageContext.jsx';

const RSS_FEEDS = [
  { id: 'ghana-feeds', title: 'Ghana Feeds', badge: 'LIVE', url: 'https://rss.app/feeds/tSMpRow3FcADeDda.xml' },
  { id: 'ghana-celebrity', title: 'Ghana Celebrity News', badge: 'LIVE', url: 'https://rss.app/feeds/trY22NeVfNPSgaC2.xml' },
  { id: 'ghana-movies', title: 'Ghana Movies', badge: 'LIVE', url: 'https://rss.app/feeds/tsLRRr9KS7QTLrsJ.xml' },
];

const RSS_LIMIT = 12;

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isBadFetch(html) {
  if (!html) return true;
  if (html.includes('id="root"') && (html.includes('/src/main.jsx') || html.includes('vite'))) return true;
  if (html.includes('premium-collection') && html.includes('ztv-hero')) return true;
  if (html.includes('Stream Without Limits') && html.includes('Midnight Premieres')) return true;
  if (html.includes('rss-section') && html.includes('Ghana Feeds')) return true;
  return false;
}

function looksLikeSiteDump(text) {
  const t = String(text || '');
  const markers = ['Midnight Premieres', 'Stream Without Limits', 'Ghana Feeds', 'Ghana Movies', 'Start Watching', 'Explore Titles'];
  let hits = 0;
  for (const m of markers) {
    if (t.includes(m)) hits += 1;
  }
  return hits >= 2;
}

function isJunkParagraph(text) {
  const t = text.trim();
  if (t.length < 40) return true;
  if (/^(Home|News|Entertainment|Login|Sign Up|Contact Us|Read More|Previous|Next)$/i.test(t)) return true;
  if (/^Useful links/i.test(t)) return true;
  if (/^--Advertisements--$/i.test(t)) return true;
  if (/^\+233\(0\)/.test(t)) return true;
  if (/^info@/i.test(t)) return true;
  if (/^\d+(st|nd|rd|th)\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(t)) return true;
  return false;
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function timeAgo(dateStr, t) {
  const at = Date.parse(dateStr);
  if (!at) return '';
  const sec = Math.floor((Date.now() - at) / 1000);
  if (sec < 60) return t('time.now');
  const min = Math.floor(sec / 60);
  if (min < 60) return t('time.min', { n: min });
  const hr = Math.floor(min / 60);
  if (hr < 24) return t('time.hour', { n: hr });
  const day = Math.floor(hr / 24);
  if (day < 30) return t('time.day', { n: day });
  return t('time.month', { n: Math.floor(day / 30) });
}

function firstImageFromItem(el, desc) {
  const media = el.getElementsByTagNameNS('*', 'content');
  for (let i = 0; i < media.length; i++) {
    const url = (media[i].getAttribute('url') || '').trim();
    const medium = (media[i].getAttribute('medium') || '').toLowerCase();
    const type = (media[i].getAttribute('type') || '').toLowerCase();
    if (url && (medium === 'image' || type.indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif)/i.test(url))) {
      return url;
    }
  }
  const enc = el.querySelector('enclosure');
  if (enc) {
    const eurl = (enc.getAttribute('url') || '').trim();
    const etype = (enc.getAttribute('type') || '').toLowerCase();
    if (eurl && (etype.indexOf('image/') === 0 || /\.(jpe?g|png|webp|gif)/i.test(eurl))) return eurl;
  }
  const m = String(desc || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : '';
}

function contentEncoded(n) {
  const nodes = n.getElementsByTagNameNS('*', 'encoded');
  for (let i = 0; i < nodes.length; i++) {
    const t = (nodes[i].textContent || '').trim();
    if (t) return t;
  }
  return '';
}

function parseRssXml(xml, limit, fallbackTitle) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid RSS XML');
  }
  const feedTitle =
    doc.querySelector('channel > title')?.textContent?.trim() ||
    doc.querySelector('feed > title')?.textContent?.trim() ||
    fallbackTitle ||
    'Feed';

  const nodes = Array.from(doc.querySelectorAll('item, entry')).slice(0, limit || RSS_LIMIT);
  const items = nodes.map((n) => {
    const desc = n.querySelector('description, summary')?.textContent || '';
    const encoded = contentEncoded(n);
    const bodyHtml = encoded || desc;
    const creatorEl = n.getElementsByTagNameNS('*', 'creator')[0];
    const linkEl = n.querySelector('link');
    let link = (linkEl?.textContent || '').trim();
    if (!link && linkEl?.getAttribute('href')) link = linkEl.getAttribute('href').trim();
    return {
      title: n.querySelector('title')?.textContent || '',
      link: link || '#',
      image: firstImageFromItem(n, bodyHtml),
      date: n.querySelector('pubDate, published, updated')?.textContent || '',
      source: (creatorEl?.textContent?.trim()) || feedTitle,
      excerpt: stripHtml(bodyHtml).slice(0, 160) + (stripHtml(bodyHtml).length > 160 ? '…' : ''),
      contentHtml: bodyHtml,
    };
  }).filter((it) => it.title && it.link && it.link !== '#');

  return { title: feedTitle, items };
}

async function fetchRssXml(url) {
  const localProxy = `/api/rss?url=${encodeURIComponent(url)}`;
  const fallbacks = [
    localProxy,
    'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
    'https://corsproxy.io/?' + encodeURIComponent(url),
  ];

  let lastErr = null;
  for (const proxyUrl of fallbacks) {
    try {
      const res = await fetch(proxyUrl);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (text.includes('<item') || text.includes('<entry') || text.includes('<rss') || text.includes('<feed')) {
        return text;
      }
      throw new Error('Non-RSS response');
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('RSS fetch failed');
}

function sanitizeArticleHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(`<div id="root">${html}</div>`, 'text/html');
  const root = doc.getElementById('root') || doc.body;
  root.querySelectorAll('script, style, iframe, object, embed, link, meta, noscript, form').forEach((el) => el.remove());
  root.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes || []).forEach((attr) => {
      if (/^on/i.test(attr.name) || /^javascript:/i.test(attr.value || '')) {
        el.removeAttribute(attr.name);
      }
    });
  });
  root.querySelectorAll('a[href]').forEach((a) => {
    a.removeAttribute('href');
    a.removeAttribute('target');
    a.setAttribute('role', 'text');
  });
  return root.innerHTML;
}

async function fetchViaProxy(url) {
  const targets = [
    `/api/fetch?url=${encodeURIComponent(url)}`,
    'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
    'https://corsproxy.io/?' + encodeURIComponent(url),
  ];

  let lastErr = null;
  for (const proxyUrl of targets) {
    try {
      const res = await fetch(proxyUrl);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (isBadFetch(text)) throw new Error('Invalid fetch response');
      return text;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error('Fetch failed');
}

function parseJinaReader(text) {
  if (!text || isBadFetch(text)) return '';
  let content = text;
  const markers = ['Markdown Content:', 'Content:'];
  for (const marker of markers) {
    const idx = content.indexOf(marker);
    if (idx !== -1) content = content.slice(idx + marker.length);
  }
  content = content.replace(/^Title:.*$/m, '').replace(/^URL Source:.*$/m, '').trim();

  const paras = content
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => {
      if (isJunkParagraph(p)) return false;
      if (/^!\[/.test(p)) return false;
      if (/^(Title|URL|Published Time):/i.test(p)) return false;
      if (/^#{1,6}\s/.test(p)) return false;
      return true;
    });

  if (!paras.length) return '';
  return paras.map((p) => `<p>${escapeHtml(p.replace(/\n/g, ' '))}</p>`).join('');
}

async function fetchJinaArticle(url) {
  const jinaUrl = `https://r.jina.ai/${url}`;
  const text = await fetchViaProxy(jinaUrl);
  return parseJinaReader(text);
}

async function fetchReadableArticle(item) {
  const rssBody = sanitizeArticleHtml(item.contentHtml || '');
  const rssPlain = stripHtml(item.contentHtml || '');
  const fallbackHtml = rssBody || (rssPlain ? `<p>${escapeHtml(rssPlain)}</p>` : `<p>${escapeHtml(item.excerpt || '')}</p>`);

  if (!item.link || item.link === '#') return fallbackHtml;

  try {
    const body = await fetchJinaArticle(item.link);
    const plain = stripHtml(body);
    const fallbackLen = stripHtml(fallbackHtml).length;
    if (body && plain.length > fallbackLen && plain.length < 25000 && !looksLikeSiteDump(plain)) {
      return body;
    }
  } catch { /* use RSS fallback */ }

  return fallbackHtml;
}

function RssArticleList({ items, onRead }) {
  const { t } = useLang();
  return (
    <div className="rss-article-list">
      {items.map((item, idx) => (
        <article key={`${item.link}-${idx}`} className="rss-post">
          {item.image && (
            <div className="rss-post-thumb">
              <img src={item.image} alt="" loading="lazy" onError={(e) => { e.currentTarget.parentElement.style.display = 'none'; }} />
            </div>
          )}
          <div className="rss-post-body">
            <h3 className="rss-post-title">{item.title}</h3>
            <p className="rss-post-meta">
              <span>{timeAgo(item.date, t)}</span>
              {t('rss.by')}
              <span className="rss-post-author">{item.source}</span>
            </p>
            {item.excerpt && <p className="rss-post-excerpt">{item.excerpt}</p>}
            <button type="button" className="rss-read-more" onClick={() => onRead(idx)}>{t('rss.readMore')}</button>
          </div>
        </article>
      ))}
    </div>
  );
}

function RssArticleView({ item, onBack }) {
  const { t } = useLang();
  const [bodyHtml, setBodyHtml] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setBodyHtml('');
    document.body.style.overflow = 'hidden';

    fetchReadableArticle(item).then((html) => {
      if (!cancelled) {
        setBodyHtml(html);
        setLoading(false);
      }
    }).catch(() => {
      if (!cancelled) {
        setBodyHtml(sanitizeArticleHtml(item.contentHtml) || `<p>${escapeHtml(item.excerpt || '')}</p>`);
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      document.body.style.overflow = '';
    };
  }, [item]);

  return (
    createPortal(
      <div className="rss-article-overlay" onClick={(e) => { if (e.target === e.currentTarget) onBack(); }}>
        <div className="rss-article-overlay-box">
          <button type="button" className="rss-article-close" onClick={onBack} aria-label={t('common.close')}>&times;</button>
          <div className="rss-article-view">
            <p className="rss-post-meta">
              <span>{timeAgo(item.date, t)}</span>
              {t('rss.by')}
              <span className="rss-post-author">{item.source}</span>
            </p>
            <h3 className="rss-article-view-title">{item.title}</h3>
            {item.image && (
              <div className="rss-article-hero">
                <img src={item.image} alt="" onError={(e) => { e.currentTarget.parentElement.style.display = 'none'; }} />
              </div>
            )}
            {loading && <p className="rss-article-loading">{t('rss.loadingArticle')}</p>}
            {!loading && bodyHtml && (
              <div className="rss-article-view-content" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
            )}
            <button type="button" className="rss-read-more" onClick={onBack}>{t('rss.back')}</button>
          </div>
        </div>
      </div>,
      document.body
    )
  );
}

function RssFeedSection({ feed }) {
  const { t } = useLang();
  const [status, setStatus] = useState('rss.loadingFeed');
  const [error, setError] = useState(false);
  const [feedData, setFeedData] = useState(null);
  const [articleIdx, setArticleIdx] = useState(null);
  const feedTitle = t(`rss.feed.${feed.id}`, null, feed.title);

  const loadFeed = useCallback(async () => {
    setStatus('rss.loadingFeed');
    setError(false);
    setArticleIdx(null);
    try {
      const xml = await fetchRssXml(feed.url);
      const parsed = parseRssXml(xml, RSS_LIMIT, feed.title);
      if (!parsed.items.length) {
        setStatus('rss.empty');
        setError(true);
        setFeedData(null);
        return;
      }
      setFeedData(parsed);
      setStatus('');
    } catch {
      setStatus('rss.failed');
      setError(true);
      setFeedData(null);
    }
  }, [feed]);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  const activeItem = articleIdx !== null ? feedData?.items[articleIdx] : null;

  return (
    <section className="rss-section" id={`rss-section-${feed.id}`}>
      <div className="section-header rss-section-header">
        <span className="rss-badge">{t('rss.live')}</span>
        <div className="section-bar" />
        <h2 className="section-title">{feedTitle}</h2>
        <span className="rss-hint">{t('rss.hint')}</span>
      </div>
      <p className="rss-live-badge-wrap">
        <span className="rss-live-badge"><span className="rss-live-badge-dot">◉</span> {t('rss.live')}</span>
        <span className="rss-disclaimer">{t('rss.disclaimer')}</span>
      </p>
      {status && (
        <p className={`rss-status${error ? ' error' : ''}`}>
          {t(status, { feed: feedTitle })}
          {error && (
            <button type="button" className="rss-retry-btn" onClick={loadFeed}>{t('rss.retry')}</button>
          )}
        </p>
      )}
      <div className="rss-frame-shell">
        {feedData ? (
          <div className="rss-scroll-panel">
            <p className="rss-feed-title">{feedData.title}</p>
            <RssArticleList items={feedData.items} onRead={setArticleIdx} />
          </div>
        ) : null}
      </div>
      {activeItem && (
        <RssArticleView item={activeItem} onBack={() => setArticleIdx(null)} />
      )}
    </section>
  );
}

export default function RssSections() {
  return (
    <div id="rss-sections-root">
      {RSS_FEEDS.map((feed) => (
        <RssFeedSection key={feed.id} feed={feed} />
      ))}
    </div>
  );
}
