/**
 * Local MSISDN login (no billing APIs).
 * Access is granted after the user enters a valid number and saved in the browser.
 */
import {
  LOCAL_SUB_KEY,
  sanitizeIndianMobile,
  isValidIndianMobile,
  writePhoneCookie,
  clearPhoneCookie,
  readCachedMsisdn,
  writeCachedMsisdn,
  clearCachedMsisdn,
} from './phone.js';

let _state = false;
let _sub = null;

function readLocalSub() {
  try {
    const raw = localStorage.getItem(LOCAL_SUB_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !isValidIndianMobile(sanitizeIndianMobile(data.phone))) return null;
    return data;
  } catch {
    return null;
  }
}

function writeLocalSub(data) {
  try { localStorage.setItem(LOCAL_SUB_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

function clearLocalSub() {
  try { localStorage.removeItem(LOCAL_SUB_KEY); } catch { /* ignore */ }
}

function revokeAccess() {
  clearLocalSub();
  clearPhoneCookie();
  _state = false;
  _sub = null;
}

function takeMsisdnFromUrl() {
  const phone = sanitizeIndianMobile(new URLSearchParams(window.location.search).get('msisdn'));
  return isValidIndianMobile(phone) ? phone : '';
}

export function grantLocalAccess(phone) {
  const digits = sanitizeIndianMobile(phone);
  if (!isValidIndianMobile(digits)) return false;
  const data = { phone: digits, at: Date.now() };
  writeLocalSub(data);
  writeCachedMsisdn(digits);
  writePhoneCookie(digits);
  _sub = data;
  _state = true;
  return true;
}

export async function initAuth() {
  const cachedSub = readLocalSub();
  const fromUrl = takeMsisdnFromUrl();
  if (fromUrl) writeCachedMsisdn(fromUrl);
  const phone = fromUrl || readCachedMsisdn() || (cachedSub ? sanitizeIndianMobile(cachedSub.phone) : '');

  if (phone && isValidIndianMobile(phone)) {
    grantLocalAccess(phone);
    return;
  }
  revokeAccess();
}

export function isSubscriber() {
  return _state === true;
}

export function getSubscription() {
  return _sub || readLocalSub();
}

export function logoutAuth() {
  revokeAccess();
  clearCachedMsisdn();
}

export function syncSubscriberState() {
  const sub = readLocalSub();
  _sub = sub;
  _state = !!sub;
}
