'use strict';
/** utilità condivise dai lettori dei browser */

const HISTORY_DAYS = 90;
const HISTORY_CAP = 5000;
const BOOKMARK_CAP = 20000;

/** solo indirizzi web normali (niente javascript:, data:, file:, pagine interne del browser) */
function cleanUrl(u) {
  if (typeof u !== 'string' || u.length > 4096) return null;
  try {
    const url = new URL(u);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function cleanTitle(t) {
  // eslint-disable-next-line no-control-regex
  return typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 300) : '';
}

/**
 * Cookie letto da un browser → dettagli per session.cookies.set di Electron.
 * Restituisce null se il cookie non è valido o è già scaduto.
 */
function toElectronCookie(c, nowSec = Date.now() / 1000) {
  const host = String(c.host || '').trim().toLowerCase();
  const name = String(c.name ?? '');
  const value = String(c.value ?? '');
  // eslint-disable-next-line no-control-regex
  if (!host || /[\u0000-\u001f\u007f]/.test(name + value) || name.length + value.length > 8192) return null;
  const domainCookie = host.startsWith('.');
  const bare = domainCookie ? host.slice(1) : host;
  if (!bare || !/^[a-z0-9.\-_[\]:]+$/.test(bare)) return null;
  if (c.expires != null && c.expires <= nowSec) return null;
  const p = String(c.path || '/').startsWith('/') ? String(c.path || '/') : '/';
  const secure = !!c.secure || name.startsWith('__Secure-') || name.startsWith('__Host-');
  let sameSite = ['unspecified', 'no_restriction', 'lax', 'strict'].includes(c.sameSite) ? c.sameSite : 'unspecified';
  if (sameSite === 'no_restriction' && !secure) sameSite = 'unspecified';
  const details = {
    url: `${secure ? 'https' : 'http'}://${bare}${p}`,
    name, value, path: p, secure, httpOnly: !!c.httpOnly, sameSite,
  };
  if (domainCookie && !name.startsWith('__Host-')) details.domain = host;
  if (c.expires != null) details.expirationDate = Math.min(c.expires, nowSec + 400 * 86400);
  return details;
}

module.exports = { HISTORY_DAYS, HISTORY_CAP, BOOKMARK_CAP, cleanUrl, cleanTitle, toElectronCookie };
