'use strict';
/**
 * Accesso OAuth 2.0 dal browser di sistema (Authorization Code + PKCE S256, redirect su loopback)
 * per Google e Microsoft, con le applicazioni OAuth di CONTROLLO. Nessuna dipendenza da Electron:
 * fetch e apertura del browser arrivano da fuori (testabile con node).
 *
 * Per i test (mai in produzione): CONTROLLO_OAUTH_TEST_BASE=http://127.0.0.1:<porta> sostituisce
 * tutti gli indirizzi dei provider con un server finto locale e il "browser" viene simulato
 * seguendo i redirect con fetch, senza aprire il browser vero.
 */
const http = require('http');
const crypto = require('crypto');

const FLOW_TIMEOUT = 5 * 60 * 1000;
const FETCH_TIMEOUT = 20000;

const PROD = {
  google: {
    auth: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    revoke: 'https://oauth2.googleapis.com/revoke',
    userinfo: 'https://openidconnect.googleapis.com/v1/userinfo',
    calendar: 'https://www.googleapis.com/calendar/v3',
  },
  microsoft: {
    login: 'https://login.microsoftonline.com',
    graph: 'https://graph.microsoft.com/v1.0',
  },
  test: false,
};

/** base del server finto, accettata solo se è un indirizzo http di loopback */
function testBase() {
  const raw = process.env.CONTROLLO_OAUTH_TEST_BASE;
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) return u.origin;
  } catch { /* ignore */ }
  return null;
}

function endpoints() {
  const t = testBase();
  if (!t) return PROD;
  return {
    google: { auth: `${t}/google/auth`, token: `${t}/google/token`, revoke: `${t}/google/revoke`, userinfo: `${t}/google/userinfo`, calendar: `${t}/gcal/calendar/v3` },
    microsoft: { login: `${t}/ms`, graph: `${t}/graph/v1.0` },
    test: true,
  };
}

// ---------------------------------------------------------------- permessi (scope)
const SCOPES = {
  google: {
    base: ['openid', 'email', 'profile'],
    mail: ['https://mail.google.com/'],
    calendar: ['https://www.googleapis.com/auth/calendar.readonly'],
  },
  microsoft: {
    base: ['openid', 'email', 'profile', 'offline_access'],
    mail: ['https://outlook.office.com/IMAP.AccessAsUser.All', 'https://outlook.office.com/SMTP.Send'],
    calendar: ['https://graph.microsoft.com/Calendars.Read'],
  },
};
const USES = ['mail', 'calendar'];
const PROVIDERS = ['google', 'microsoft'];

/**
 * Microsoft non mescola in un token permessi di risorse diverse (outlook.office.com e graph):
 * all'accesso si chiede il consenso per tutto, ma il token si chiede per una risorsa alla volta.
 */
function msTokenScope(purpose) {
  return [...SCOPES.microsoft[purpose], 'offline_access'].join(' ');
}

/** risorsa del token: con Google un token copre tutto, con Microsoft una risorsa per uso */
const resourceOf = (provider, purpose) => (provider === 'google' ? 'google' : purpose);

function msUrl(tenant, what) {
  return `${endpoints().microsoft.login}/${encodeURIComponent(tenant || 'common')}/oauth2/v2.0/${what}`;
}

// ---------------------------------------------------------------- utilità
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const randomString = (bytes = 32) => b64url(crypto.randomBytes(bytes));
const challengeOf = (verifier) => b64url(crypto.createHash('sha256').update(verifier).digest());

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
}

/** legge i dati dell'id_token (ricevuto direttamente dal provider via TLS: nessuna verifica di firma necessaria) */
function decodeJwt(token) {
  try {
    const part = String(token || '').split('.')[1];
    if (!part) return null;
    const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    const v = JSON.parse(json);
    return v && typeof v === 'object' ? v : null;
  } catch { return null; }
}

function oauthError(code, message, extra = {}) {
  return Object.assign(new Error(message), { code, ...extra });
}

const MSG = {
  network: 'Connessione non riuscita: controlla la rete e riprova.',
  timeout: 'Tempo scaduto: l\'accesso non è stato completato entro 5 minuti.',
  canceled: 'Accesso annullato.',
  denied: 'Accesso annullato nel browser.',
  client: 'Il provider non accetta l\'applicazione CONTROLLO.: riprova più tardi o aggiorna l\'app.',
  reauth: 'L\'accesso è scaduto o è stato revocato: ricollega l\'account.',
  server: 'Il provider ha restituito un errore. Riprova tra poco.',
  noemail: 'Impossibile leggere l\'indirizzo email dell\'account.',
  consent: 'Permesso non concesso: ricollega l\'account e consenti l\'accesso richiesto.',
  port: 'Impossibile avviare l\'accesso su questo PC (porta locale non disponibile).',
};

/** fetch con tempo massimo; gli errori di rete diventano code 'network' */
async function fetchWithTimeout(fetchFn, url, init = {}, ms = FETCH_TIMEOUT) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  try {
    return await fetchFn(url, { ...init, signal: ac.signal, cache: 'no-store' });
  } catch (err) {
    throw oauthError('network', MSG.network, { detail: err && err.name === 'AbortError' ? 'timeout' : String(err && err.message || err).slice(0, 200) });
  } finally {
    clearTimeout(timer);
  }
}

async function readJson(res) {
  const text = await res.text();
  if (text.length > 2 * 1024 * 1024) return {};
  try { const v = JSON.parse(text); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
}

/** errore della risposta del token endpoint → errore comprensibile (mai con i token nel testo) */
function tokenError(status, body) {
  const code = String(body.error || '').slice(0, 60);
  const desc = String(body.error_description || '').slice(0, 300);
  if (code === 'invalid_grant' && /AADSTS65001|AADSTS70000\b|consent/i.test(desc)) return oauthError('consent', MSG.consent, { detail: code });
  if (code === 'invalid_grant' || code === 'interaction_required' || code === 'unauthorized_client' && /refresh/i.test(desc)) {
    return oauthError('reauth', MSG.reauth, { detail: code });
  }
  if (code === 'invalid_client' || code === 'unauthorized_client' || /AADSTS7000218|AADSTS700016|AADSTS7000215/i.test(desc)) {
    return oauthError('client', MSG.client, { detail: `${code} ${desc.split(/\r?\n/)[0]}`.trim().slice(0, 200) });
  }
  return oauthError('server', MSG.server, { detail: `${status} ${code}`.trim() });
}

async function postForm(fetchFn, url, params) {
  const res = await fetchWithTimeout(fetchFn, url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(params).toString(),
  });
  const body = await readJson(res);
  if (!res.ok || !body.access_token) throw tokenError(res.status, body);
  return body;
}

// ---------------------------------------------------------------- richieste ai provider
/** codice → token (dopo il ritorno dal browser) */
function exchangeCode({ provider, client, code, verifier, redirectUri, uses, fetch }) {
  if (provider === 'google') {
    return postForm(fetch, endpoints().google.token, {
      grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri,
      client_id: client.clientId, client_secret: client.clientSecret || '',
    });
  }
  const primary = uses.includes('mail') ? 'mail' : 'calendar';
  return postForm(fetch, msUrl(client.tenant, 'token'), {
    grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: redirectUri,
    client_id: client.clientId, scope: `openid email profile ${msTokenScope(primary)}`,
  });
}

/** refresh token → nuovo access token per un uso ('mail' | 'calendar') */
function refreshAccess({ provider, client, refreshToken, purpose, fetch }) {
  if (provider === 'google') {
    return postForm(fetch, endpoints().google.token, {
      grant_type: 'refresh_token', refresh_token: refreshToken,
      client_id: client.clientId, client_secret: client.clientSecret || '',
    });
  }
  return postForm(fetch, msUrl(client.tenant, 'token'), {
    grant_type: 'refresh_token', refresh_token: refreshToken, client_id: client.clientId, scope: msTokenScope(purpose),
  });
}

/** revoca (solo Google ha un endpoint pubblico); errori ignorati */
async function revoke({ provider, refreshToken, fetch }) {
  if (provider !== 'google' || !refreshToken) return false;
  try {
    const res = await fetchWithTimeout(fetch, endpoints().google.revoke, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token: refreshToken }).toString(),
    }, 10000);
    return res.ok;
  } catch { return false; }
}

async function getJson(fetchFn, url, token) {
  const res = await fetchWithTimeout(fetchFn, url, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' } });
  if (!res.ok) return null;
  return readJson(res);
}

/** indirizzo email e nome dall'id_token, oppure da userinfo / Graph /me */
async function identify({ provider, client, tokens, uses, nonce, fetch }) {
  const claims = decodeJwt(tokens.id_token) || {};
  if (claims.aud && claims.aud !== client.clientId && !(Array.isArray(claims.aud) && claims.aud.includes(client.clientId))) {
    throw oauthError('server', MSG.server, { detail: 'aud' });
  }
  if (claims.nonce && nonce && !safeEqual(claims.nonce, nonce)) throw oauthError('server', MSG.server, { detail: 'nonce' });
  let email = '';
  let name = typeof claims.name === 'string' ? claims.name : '';
  if (provider === 'google') {
    email = claims.email || '';
    if (!email) {
      const info = await getJson(fetch, endpoints().google.userinfo, tokens.access_token);
      email = info && info.email || '';
      if (!name && info && typeof info.name === 'string') name = info.name;
    }
  } else {
    email = claims.email || claims.preferred_username || '';
    if (!email && !uses.includes('mail')) {
      const me = await getJson(fetch, `${endpoints().microsoft.graph}/me?$select=mail,userPrincipalName,displayName`, tokens.access_token);
      email = me && (me.mail || me.userPrincipalName) || '';
      if (!name && me && typeof me.displayName === 'string') name = me.displayName;
    }
  }
  email = String(email || '').trim();
  if (!/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(email) || email.length > 320) throw oauthError('noemail', MSG.noemail);
  return { email, name: String(name || '').replace(/[\u0000-\u001f<>"]/g, '').trim().slice(0, 120) };
}

// ---------------------------------------------------------------- pagina mostrata nel browser
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function resultPage({ ok, title, message, lang }) {
  const icon = ok
    ? '<path d="M20 6 9 17l-5-5"/>'
    : '<path d="M18 6 6 18M6 6l12 12"/>';
  return `<!doctype html><html lang="${lang === 'en' ? 'en' : 'it'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CONTROLLO.</title>
<style>
:root{--bg:#f4f5f9;--card:#fff;--text:#171923;--muted:#6b7085;--accent:#6d5dfc;--ok:#22c55e;--bad:#ef4444;--border:#e2e4ec}
@media (prefers-color-scheme:dark){:root{--bg:#14151b;--card:#1c1d26;--text:#e9eaf2;--muted:#9497aa;--border:#2f3140}}
*{box-sizing:border-box}html,body{margin:0;height:100%}
body{display:flex;align-items:center;justify-content:center;padding:16px;background:var(--bg);color:var(--text);font:15px/1.5 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
.card{max-width:440px;width:100%;background:var(--card);border:1px solid var(--border);border-radius:18px;padding:36px 30px;text-align:center;box-shadow:0 20px 50px -18px rgba(20,20,40,.25)}
.logo{font-weight:800;letter-spacing:.04em;font-size:15px;color:var(--muted);margin-bottom:22px}.logo b{color:var(--accent)}
.icon{width:64px;height:64px;border-radius:50%;margin:0 auto 18px;display:flex;align-items:center;justify-content:center;background:${ok ? 'rgba(34,197,94,.14)' : 'rgba(239,68,68,.12)'};color:${ok ? 'var(--ok)' : 'var(--bad)'}}
.icon svg{width:32px;height:32px}
h1{font-size:21px;margin:0 0 8px}p{margin:0;color:var(--muted)}
</style></head><body><main class="card"><div class="logo">CONTROLLO<b>.</b></div>
<div class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></div>
<h1>${esc(title)}</h1><p>${esc(message)}</p></main></body></html>`;
}

// ---------------------------------------------------------------- server locale (loopback)
function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    const onErr = (err) => { server.removeListener('listening', onOk); reject(err); };
    const onOk = () => { server.removeListener('error', onErr); resolve(server.address().port); };
    server.once('error', onErr);
    server.once('listening', onOk);
    server.listen(port, host);
  });
}

/** il browser simulato dei test: segue i redirect (anche verso il loopback) senza aprire nulla */
async function simulateBrowser(url) {
  let next = url;
  for (let i = 0; i < 6 && next; i++) {
    const res = await fetch(next, { redirect: 'manual' });
    const loc = res.headers.get('location');
    await res.text().catch(() => '');
    next = loc ? new URL(loc, next).href : null;
  }
}

/**
 * Avvia un accesso: server locale, apertura del browser, attesa del ritorno, scambio del codice.
 * Restituisce { promise, cancel }. promise → { tokens, email, name, uses }.
 * opts: { provider, client: { clientId, clientSecret?, tenant? }, uses, fetch, openExternal, T, lang, loginHint, onBrowserDone }
 */
function createFlow(opts) {
  const { provider, client, uses, fetch: fetchFn, openExternal, T = (s) => s, lang = 'it', loginHint } = opts;
  let cancelFn = null;
  let canceledEarly = false;
  const promise = new Promise((resolve, reject) => {
    const servers = [];
    let timer = null;
    let settled = false;
    let busy = false;
    const state = randomString(24);
    const nonce = randomString(16);
    const verifier = randomString(48); // 64 caratteri, nei limiti 43-128 di RFC 7636
    let redirectUri = '';
    let port = 0;

    const cleanup = () => {
      clearTimeout(timer);
      for (const s of servers) {
        try { s.close(); } catch { /* ignore */ }
        try { s.closeAllConnections?.(); } catch { /* ignore */ }
      }
    };
    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      // lascia al browser il tempo di ricevere la pagina prima di chiudere il server
      setTimeout(cleanup, 1500);
      clearTimeout(timer);
      if (err) reject(err); else resolve(value);
    };
    cancelFn = () => finish(oauthError('canceled', MSG.canceled));
    if (canceledEarly) { cancelFn(); return; }

    const page = (res, status, ok, title, message) => {
      const html = resultPage({ ok, title: T(title), message: T(message), lang });
      res.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", 'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(html);
    };

    const onRequest = async (req, res) => {
      try {
        const hostOk = [`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`].includes(String(req.headers.host || '').toLowerCase());
        if (req.method !== 'GET' || !hostOk) { res.writeHead(405); res.end(); return; }
        const u = new URL(req.url, `http://127.0.0.1:${port}`);
        if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
        const q = u.searchParams;
        if (!q.has('state') && !q.has('code') && !q.has('error')) { res.writeHead(404); res.end(); return; }
        // richiesta che non viene dal nostro accesso: rifiutata, l'attesa continua
        if (!safeEqual(q.get('state'), state)) {
          page(res, 400, false, 'Accesso non riuscito', 'Richiesta non valida. Torna a CONTROLLO. e riprova.');
          return;
        }
        if (settled) { page(res, 410, false, 'Accesso non riuscito', 'Questa richiesta di accesso non è più valida. Torna a CONTROLLO. e riprova.'); return; }
        if (busy) { page(res, 409, false, 'Accesso in corso', 'Torna a CONTROLLO.'); return; }
        if (q.get('error')) {
          const code = String(q.get('error')).slice(0, 60);
          const denied = code === 'access_denied';
          page(res, 200, false, denied ? 'Accesso annullato' : 'Accesso non riuscito', denied ? 'Puoi chiudere questa scheda e tornare a CONTROLLO.' : 'Il provider ha restituito un errore. Puoi chiudere questa scheda e riprovare da CONTROLLO.');
          finish(denied ? oauthError('denied', MSG.denied) : oauthError('server', MSG.server, { detail: code }));
          return;
        }
        const code = q.get('code');
        if (!code || code.length > 4096) { page(res, 400, false, 'Accesso non riuscito', 'Richiesta non valida. Torna a CONTROLLO. e riprova.'); return; }
        busy = true;
        clearTimeout(timer);
        try {
          const tokens = await exchangeCode({ provider, client, code, verifier, redirectUri, uses, fetch: fetchFn });
          // Google permette di togliere singoli permessi nella schermata di consenso: si tengono solo gli usi concessi
          let granted = uses;
          if (provider === 'google' && tokens.scope) {
            const list = String(tokens.scope).split(/\s+/);
            granted = uses.filter((x) => SCOPES.google[x].every((s) => list.includes(s)));
            if (!granted.length) throw oauthError('consent', MSG.consent);
          }
          const who = await identify({ provider, client, tokens, uses, nonce, fetch: fetchFn });
          if (settled) return;
          page(res, 200, true, 'Accesso completato', 'Puoi chiudere questa scheda e tornare a CONTROLLO.');
          finish(null, { tokens, ...who, uses: granted });
        } catch (err) {
          page(res, 200, false, 'Accesso non riuscito', err && err.message ? err.message : MSG.server);
          finish(err && err.code ? err : oauthError('server', MSG.server));
        }
      } catch {
        try { res.writeHead(500); res.end(); } catch { /* ignore */ }
      }
    };

    (async () => {
      const main = http.createServer(onRequest);
      servers.push(main);
      try {
        port = await listen(main, 0, '127.0.0.1');
      } catch (err) {
        finish(oauthError('port', MSG.port, { detail: err.code }));
        return;
      }
      if (settled) { cleanup(); return; }
      // "localhost" può essere risolto in IPv6: stessa porta anche su ::1 (se disponibile)
      if (provider === 'microsoft') {
        const v6 = http.createServer(onRequest);
        try { await listen(v6, port, '::1'); servers.push(v6); } catch { /* solo IPv4 */ }
      }
      redirectUri = provider === 'google' ? `http://127.0.0.1:${port}` : `http://localhost:${port}`;
      const challenge = challengeOf(verifier);
      let url;
      if (provider === 'google') {
        const p = new URLSearchParams({
          response_type: 'code', client_id: client.clientId, redirect_uri: redirectUri,
          scope: [...SCOPES.google.base, ...uses.flatMap((x) => SCOPES.google[x])].join(' '),
          state, nonce, code_challenge: challenge, code_challenge_method: 'S256',
          access_type: 'offline', prompt: 'consent select_account', include_granted_scopes: 'true',
        });
        if (loginHint) p.set('login_hint', loginHint);
        url = `${endpoints().google.auth}?${p}`;
      } else {
        const p = new URLSearchParams({
          response_type: 'code', response_mode: 'query', client_id: client.clientId, redirect_uri: redirectUri,
          // consenso per tutte le risorse richieste in una volta; i token si chiedono poi una risorsa alla volta
          scope: [...SCOPES.microsoft.base, ...uses.flatMap((x) => SCOPES.microsoft[x])].join(' '),
          state, nonce, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
        });
        if (loginHint) p.set('login_hint', loginHint);
        url = `${msUrl(client.tenant, 'authorize')}?${p}`;
      }
      const testTimeout = endpoints().test ? Number(process.env.CONTROLLO_OAUTH_TEST_TIMEOUT) || 0 : 0;
      timer = setTimeout(() => finish(oauthError('timeout', MSG.timeout)), testTimeout > 0 ? testTimeout : FLOW_TIMEOUT);
      if (endpoints().test) {
        simulateBrowser(url).catch(() => {});
      } else {
        openExternal(url);
      }
    })();
  });
  return {
    promise,
    cancel: () => { if (cancelFn) cancelFn(); else canceledEarly = true; },
  };
}

module.exports = {
  PROVIDERS, USES, SCOPES, endpoints, testBase, createFlow, refreshAccess, revoke, resourceOf, msTokenScope,
  decodeJwt, challengeOf, resultPage, fetchWithTimeout, readJson, oauthError, MSG,
};
