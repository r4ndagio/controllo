'use strict';
/**
 * Decisione su popup e nuove finestre (usata dall'handler window-open del browser).
 * Funzione pura: riceve tutto ciò che serve, così è facile da testare.
 */
const { parse } = require('tldts-experimental');

const LEVEL_RANK = { off: 0, standard: 1, aggressive: 2, max: 3 };

// accesso, pagamento e condivisione: finestre che i siti aprono per motivi legittimi
const LEGIT_HOSTS = [
  /(^|\.)accounts\.google\.com$/, /(^|\.)login\.microsoftonline\.com$/, /(^|\.)login\.live\.com$/,
  /(^|\.)login\.microsoft\.com$/, /(^|\.)appleid\.apple\.com$/, /\.okta\.com$/, /(^|\.)auth0\.com$/,
  /(^|\.)github\.com$/, /(^|\.)gitlab\.com$/, /(^|\.)facebook\.com$/, /(^|\.)x\.com$/, /(^|\.)twitter\.com$/,
  /(^|\.)linkedin\.com$/, /(^|\.)paypal\.com$/, /(^|\.)paypalobjects\.com$/, /(^|\.)stripe\.com$/,
  /(^|\.)klarna\.com$/, /(^|\.)satispay\.com$/, /(^|\.)nexi\.it$/, /(^|\.)scalapay\.com$/,
  /(^|\.)amazon\.[a-z.]+$/, /(^|\.)apple\.com$/, /(^|\.)spid\.gov\.it$/, /(^|\.)agenziaentrate\.gov\.it$/,
  /(^|\.)poste\.it$/, /(^|\.)zoom\.us$/, /(^|\.)teams\.microsoft\.com$/, /(^|\.)meet\.google\.com$/,
  /(^|\.)slack\.com$/, /(^|\.)dropbox\.com$/, /(^|\.)salesforce\.com$/,
];
const LEGIT_PATH = /\/(o?auth2?|authorize|oauth2?|login|log-in|signin|sign-in|sso|saml|openid|consent|checkout|payment|pay|share|sharer|intent|dialog)(\/|\?|$|\.)/i;

const hostOf = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ''; } };
const domainOf = (h) => (h ? (parse(h, { extractHostname: false }).domain || h) : '');

/** l'host (o un suo dominio padre) è nell'insieme? */
function hostInSet(host, set) {
  if (!host || !set || !set.size) return false;
  let h = host;
  for (;;) {
    if (set.has(h)) return true;
    const i = h.indexOf('.');
    if (i < 0) return false;
    h = h.slice(i + 1);
  }
}

function isLegitPurpose(url) {
  const host = hostOf(url);
  if (host && LEGIT_HOSTS.some((re) => re.test(host))) return true;
  try {
    const u = new URL(url);
    return LEGIT_PATH.test(u.pathname) || /[?&](client_id|redirect_uri|response_type|oauth_token|SAMLRequest)=/i.test(u.search);
  } catch { return false; }
}

/**
 * @param {object} p
 *  url, openerUrl, disposition ('default'|'foreground-tab'|'background-tab'|'new-window'|'other'),
 *  level, popups (bool, interruttore), gesture (bool: input dell'utente nell'ultimo secondo),
 *  isAllowlisted(host) → bool, popupHosts: Set, matchFilter(url, openerUrl) → bool
 * @returns {{ block: boolean, reason: string }}
 */
function decidePopup(p) {
  const level = LEVEL_RANK[p.level] || 0;
  if (level < 2 || !p.popups) return { block: false, reason: 'disabled' };
  const url = String(p.url || '');
  const opener = String(p.openerUrl || '');
  const openerHost = hostOf(opener);
  if (openerHost && p.isAllowlisted && p.isAllowlisted(openerHost)) return { block: false, reason: 'allowlisted' };

  // finestra vuota: spesso usata dai popunder che poi la reindirizzano
  if (!url || url === 'about:blank') {
    if (level >= 3 && !p.gesture) return { block: true, reason: 'blank-no-gesture' };
    return { block: false, reason: 'blank' };
  }
  if (!/^https?:/i.test(url)) return { block: false, reason: 'scheme' };

  const host = hostOf(url);
  if (hostInSet(host, p.popupHosts)) return { block: true, reason: 'filter' };
  if (p.matchFilter) {
    try { if (p.matchFilter(url, opener)) return { block: true, reason: 'filter' }; } catch { /* ignore */ }
  }

  const crossSite = !!openerHost && domainOf(host) !== domainOf(openerHost);
  if (!crossSite) return { block: false, reason: 'same-site' };
  if (p.isAllowlisted && p.isAllowlisted(host)) return { block: false, reason: 'allowlisted' };
  if (isLegitPurpose(url)) return { block: false, reason: 'login' };

  const disp = String(p.disposition || '');
  // middle-click / Ctrl+clic: sempre voluti dall'utente
  if (disp === 'background-tab') return { block: false, reason: 'user' };
  if (level >= 3) {
    // massimo: ogni nuova finestra verso un altro sito, salvo un clic dell'utente su un link (nuova scheda)
    if (disp === 'new-window' || !p.gesture) return { block: true, reason: 'cross-site' };
    return { block: false, reason: 'user' };
  }
  // aggressivo: finestre popup (con dimensioni) verso un altro sito, o aperte senza alcun clic
  if (disp === 'new-window') return { block: true, reason: 'cross-site-window' };
  if (!p.gesture) return { block: true, reason: 'no-gesture' };
  return { block: false, reason: 'user' };
}

module.exports = { decidePopup, hostInSet, isLegitPurpose, hostOf, domainOf };
