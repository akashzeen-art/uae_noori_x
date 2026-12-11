export const CONTACT_KEY = 'cc_contact';
export const SELECTED_VIDEO_KEY = 'cc_selected_video';
export const MYLIST_KEY = 'cc_mylist';
export const LIKES_KEY = 'cc_likes';
export const LOCAL_SUB_KEY = 'ott_local_sub';
export const MSISDN_KEY = 'nooriex_msisdn';

/** UAE country calling code. */
export const COUNTRY_CODE = '971';
/** Only this MSISDN is accepted for local login (user must type it). */
export const ALLOWED_LOGIN_PHONE = '9999999999';

export function sanitizeIndianMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith(COUNTRY_CODE)) digits = digits.slice(COUNTRY_CODE.length);
  // Also strip legacy Ghana prefix if an old cache still has it
  if (digits.startsWith('233')) digits = digits.slice(3);
  digits = digits.replace(/^0+/, '');
  return digits.slice(0, 10);
}

export function isValidIndianMobile(phone) {
  return /^[1-9]\d{8,9}$/.test(phone);
}

/** Display number only — no country code on the frontend. */
export function formatPhone(phone) {
  return sanitizeIndianMobile(phone) || '';
}

export function phoneFromCookie() {
  const m = document.cookie.match(/(?:^|; )user_phone=([^;]+)/);
  if (!m) return '';
  return sanitizeIndianMobile(decodeURIComponent(m[1]));
}

export function writePhoneCookie(phone) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  const digits = sanitizeIndianMobile(phone);
  document.cookie = 'user_phone=' + encodeURIComponent('+' + COUNTRY_CODE + digits)
    + '; path=/; max-age=15552000; SameSite=Lax' + secure;
}

export function clearPhoneCookie() {
  document.cookie = 'user_phone=; path=/; max-age=0; SameSite=Lax';
}

export function readCachedMsisdn() {
  try {
    const phone = sanitizeIndianMobile(localStorage.getItem(MSISDN_KEY));
    return isValidIndianMobile(phone) ? phone : '';
  } catch {
    return '';
  }
}

export function writeCachedMsisdn(phone) {
  const digits = sanitizeIndianMobile(phone);
  if (!isValidIndianMobile(digits)) return;
  try { localStorage.setItem(MSISDN_KEY, COUNTRY_CODE + digits); } catch { /* ignore */ }
}

export function clearCachedMsisdn() {
  try { localStorage.removeItem(MSISDN_KEY); } catch { /* ignore */ }
}

export function getContact() {
  try { return JSON.parse(sessionStorage.getItem(CONTACT_KEY) || 'null'); }
  catch { return null; }
}

export function saveContact(data) {
  sessionStorage.setItem(CONTACT_KEY, JSON.stringify(data));
}

export function readIdSet(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

export function writeIdSet(key, ids) {
  try { localStorage.setItem(key, JSON.stringify(ids)); } catch { /* ignore */ }
}

export function toggleIdInSet(key, id) {
  const sid = String(id);
  const ids = readIdSet(key);
  const idx = ids.indexOf(sid);
  if (idx >= 0) {
    ids.splice(idx, 1);
    writeIdSet(key, ids);
    return false;
  }
  ids.push(sid);
  writeIdSet(key, ids);
  return true;
}
