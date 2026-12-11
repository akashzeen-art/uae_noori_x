const SUBS_PREF_KEY = 'nooriex_subs_on';

export function readSubsPref() {
  try { return localStorage.getItem(SUBS_PREF_KEY) !== '0'; } catch { return true; }
}

export function writeSubsPref(on) {
  try { localStorage.setItem(SUBS_PREF_KEY, on ? '1' : '0'); } catch { /* ignore */ }
}
