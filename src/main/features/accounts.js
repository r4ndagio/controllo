'use strict';
/**
 * Account e accessi: accesso a Google e Microsoft dal browser di sistema (OAuth 2.0 + PKCE)
 * con le applicazioni OAuth di CONTROLLO. (incluse nella build). I refresh token restano qui, cifrati con
 * safeStorage; l'interfaccia vede solo l'elenco degli account e quali provider sono disponibili.
 *
 * Per le altre funzioni del processo principale:
 *   ctx.use('accounts').list() → [{ id, provider, email, name, uses, status }]
 *   ctx.use('accounts').getAccessToken(accountId, 'mail' | 'calendar', { force }) → { token, email, provider, expires }
 *   ctx.use('accounts').onChange(cb) → funzione per smettere di ascoltare
 */
const crypto = require('crypto');

const GUIDE_URL = 'https://github.com/r4ndagio/controllo/blob/main/docs/OAUTH-SETUP.md';
const MAX_ACCOUNTS = 30;
const EARLY_REFRESH = 3 * 60 * 1000; // rinnova un po' prima della scadenza

const GOOGLE_ID_RE = /^[0-9]{3,30}-[a-z0-9_]{6,64}\.apps\.googleusercontent\.com$/i;
const GOOGLE_SECRET_RE = /^[A-Za-z0-9_-]{10,100}$/;
const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TENANT_RE = /^(common|organizations|consumers|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63}){1,5})$/i;
const ACC_ID_RE = /^acc-[0-9a-f]{10}$/;

exports.register = (ctx) => {
  const { ipcMain, safeStorage } = ctx;
  const O = () => require('./accounts/oauth');

  ctx.I18N_EN.extend({
    'Accesso completato': 'Signed in',
    'Accesso non riuscito': 'Sign-in failed',
    'Accesso annullato': 'Sign-in canceled',
    'Accesso in corso': 'Signing in',
    'Torna a CONTROLLO.': 'Go back to CONTROLLO.',
    'Puoi chiudere questa scheda e tornare a CONTROLLO.': 'You can close this tab and go back to CONTROLLO.',
    'Richiesta non valida. Torna a CONTROLLO. e riprova.': 'Invalid request. Go back to CONTROLLO. and try again.',
    'Questa richiesta di accesso non è più valida. Torna a CONTROLLO. e riprova.': 'This sign-in request is no longer valid. Go back to CONTROLLO. and try again.',
    'Il provider ha restituito un errore. Puoi chiudere questa scheda e riprovare da CONTROLLO.': 'The provider returned an error. You can close this tab and try again from CONTROLLO.',
    'Connessione non riuscita: controlla la rete e riprova.': 'Connection failed: check your network and try again.',
    'Il provider non accetta l\'applicazione CONTROLLO.: riprova più tardi o aggiorna l\'app.': 'The provider does not accept the CONTROLLO. app: try again later or update the app.',
    'L\'accesso è scaduto o è stato revocato: ricollega l\'account.': 'The sign-in expired or was revoked: reconnect the account.',
    'Il provider ha restituito un errore. Riprova tra poco.': 'The provider returned an error. Try again shortly.',
    'Impossibile leggere l\'indirizzo email dell\'account.': 'Could not read the account\'s email address.',
    'Permesso non concesso: ricollega l\'account e consenti l\'accesso richiesto.': 'Permission not granted: reconnect the account and allow the requested access.',
  });

  // ------------------------------------------------------------ dati (cifrati dove serve)
  const data = () => {
    const d = ctx.getData();
    return {
      clients: d && d.clients && typeof d.clients === 'object' ? d.clients : {},
      accounts: d && Array.isArray(d.accounts) ? d.accounts.filter((a) => a && ACC_ID_RE.test(a.id)) : [],
    };
  };
  const save = (d) => ctx.setData({ clients: d.clients, accounts: d.accounts });
  const canEncrypt = () => { try { return safeStorage.isEncryptionAvailable(); } catch { return false; } };
  const enc = (s) => safeStorage.encryptString(String(s)).toString('base64');
  const dec = (b64) => { try { return b64 ? safeStorage.decryptString(Buffer.from(b64, 'base64')) : null; } catch { return null; } };

  const err = (code, message) => Object.assign(new Error(message), { code });
  const MSG = {
    noClient: 'L\'accesso con questo provider non è disponibile in questa versione di CONTROLLO.',
    noAccount: 'Account non trovato: collegalo di nuovo in Impostazioni › Account e accessi.',
    noUse: 'Questo account non è stato collegato per questo uso: ricollegalo attivando l\'opzione.',
    crypto: 'La cifratura di Windows non è disponibile: impossibile salvare l\'accesso in modo sicuro.',
    unreadable: 'Accesso non leggibile su questo PC: ricollega l\'account.',
  };

  // ------------------------------------------------------------ applicazioni OAuth dell'app
  // Le credenziali sono quelle di CONTROLLO., incluse nella build (src/main/oauth-clients.json, generato da
  // scripts/make-oauth-config.js). Solo con CONTROLLO_DEV=1 si possono sostituire dalle impostazioni (sviluppo e test).
  const DEV = process.env.CONTROLLO_DEV === '1';
  let bundledCache;
  function bundled(provider) {
    if (bundledCache === undefined) {
      bundledCache = {};
      try {
        const raw = JSON.parse(require('fs').readFileSync(require('path').join(ctx.srcDir, 'main', 'oauth-clients.json'), 'utf8').replace(/^﻿/, ''));
        const g = raw && raw.google;
        if (g && GOOGLE_ID_RE.test(String(g.clientId || '')) && GOOGLE_SECRET_RE.test(String(g.clientSecret || ''))) {
          bundledCache.google = { clientId: g.clientId, clientSecret: g.clientSecret };
        }
        const m = raw && raw.microsoft;
        if (m && GUID_RE.test(String(m.clientId || ''))) {
          bundledCache.microsoft = { clientId: m.clientId, tenant: TENANT_RE.test(String(m.tenant || '')) ? String(m.tenant).toLowerCase() : 'common' };
        }
      } catch { /* file assente: accesso dal browser non disponibile */ }
    }
    return bundledCache[provider] || null;
  }

  /** client OAuth da usare (sostituzione di sviluppo, oppure quello incluso nell'app) */
  function client(provider) {
    return (DEV && devClient(provider)) || bundled(provider);
  }

  /** client OAuth di sviluppo, cifrato nei dati (o null) */
  function devClient(provider) {
    const c = data().clients[provider];
    if (!c || !c.id) return null;
    const clientId = dec(c.id);
    if (!clientId) return null;
    if (provider === 'google') {
      const clientSecret = dec(c.secret);
      if (!clientSecret) return null;
      return { clientId, clientSecret };
    }
    return { clientId, tenant: c.tenant || 'common' };
  }

  const publicAccount = (a) => ({
    id: a.id, provider: a.provider, email: a.email, name: a.name || '',
    uses: Array.isArray(a.uses) ? a.uses.slice() : [], status: a.status === 'reauth' ? 'reauth' : 'ok', created: a.created || 0,
  });

  let pending = null; // { provider, flow }

  function state() {
    const d = data();
    const st = {
      clients: {
        google: { configured: !!client('google') },
        microsoft: { configured: !!client('microsoft') },
      },
      accounts: d.accounts.map(publicAccount),
      pending: pending ? pending.provider : null,
      encryption: canEncrypt(),
      dev: DEV,
    };
    if (DEV) {
      // solo per sviluppo: quale applicazione è in uso (mai i valori)
      st.devClients = {
        google: { override: !!devClient('google'), bundled: !!bundled('google') },
        microsoft: { override: !!devClient('microsoft'), bundled: !!bundled('microsoft'), tenant: d.clients.microsoft?.tenant || 'common' },
      };
      st.guideUrl = GUIDE_URL;
    }
    return st;
  }

  const listeners = new Set();
  function changed() {
    const st = state();
    ctx.send('feat:accounts:changed', st);
    for (const cb of listeners) { try { cb(st.accounts); } catch (e) { console.warn('[accounts] listener', e.message); } }
  }

  // ------------------------------------------------------------ token di accesso (solo in memoria)
  const tokens = new Map();   // `${id}|${risorsa}` → { token, expires }
  const inflight = new Map(); // stessa chiave → Promise

  function dropTokens(id) {
    for (const k of [...tokens.keys()]) if (k.startsWith(`${id}|`)) tokens.delete(k);
  }

  function markReauth(id) {
    const d = data();
    const a = d.accounts.find((x) => x.id === id);
    if (!a || a.status === 'reauth') return;
    a.status = 'reauth';
    save(d);
    dropTokens(id);
    changed();
  }

  async function getAccessToken(id, purpose, opts = {}) {
    if (typeof id !== 'string' || !ACC_ID_RE.test(id) || !O().USES.includes(purpose)) throw err('notfound', MSG.noAccount);
    const a = data().accounts.find((x) => x.id === id);
    if (!a) throw err('notfound', MSG.noAccount);
    if (!Array.isArray(a.uses) || !a.uses.includes(purpose)) throw err('scope', MSG.noUse);
    if (a.status === 'reauth') throw err('reauth', O().MSG.reauth);
    const key = `${id}|${O().resourceOf(a.provider, purpose)}`;
    const cached = tokens.get(key);
    if (!opts.force && cached && cached.expires - EARLY_REFRESH > Date.now()) {
      return { token: cached.token, email: a.email, provider: a.provider, expires: cached.expires };
    }
    if (inflight.has(key)) return inflight.get(key);
    const job = (async () => {
      const c = client(a.provider);
      if (!c) throw err('client', MSG.noClient);
      const refreshToken = dec(a.refresh);
      if (!refreshToken) { markReauth(id); throw err('reauth', MSG.unreadable); }
      let res;
      try {
        res = await O().refreshAccess({ provider: a.provider, client: c, refreshToken, purpose, fetch: ctx.net.fetch });
      } catch (e) {
        if (e.code === 'reauth' || e.code === 'client') markReauth(id);
        throw e;
      }
      const expires = Date.now() + Math.max(60, Math.min(24 * 3600, Number(res.expires_in) || 3600)) * 1000;
      tokens.set(key, { token: res.access_token, expires });
      // Microsoft ruota i refresh token: si salva quello nuovo
      if (res.refresh_token && res.refresh_token !== refreshToken && canEncrypt()) {
        const d = data();
        const cur = d.accounts.find((x) => x.id === id);
        if (cur) { cur.refresh = enc(res.refresh_token); save(d); }
      }
      return { token: res.access_token, email: a.email, provider: a.provider, expires };
    })();
    inflight.set(key, job);
    try { return await job; } finally { inflight.delete(key); }
  }

  const api = {
    list: () => data().accounts.map(publicAccount),
    get: (id) => { const a = data().accounts.find((x) => x.id === id); return a ? publicAccount(a) : null; },
    clients: () => state().clients,
    getAccessToken,
    onChange: (cb) => { if (typeof cb === 'function') listeners.add(cb); return () => listeners.delete(cb); },
  };
  ctx.provide('accounts', api);

  // ------------------------------------------------------------ accesso dal browser
  async function connect(provider, uses, loginHint) {
    const c = client(provider);
    if (!c) return { ok: false, error: MSG.noClient, kind: 'client' };
    if (!canEncrypt()) return { ok: false, error: MSG.crypto, kind: 'crypto' };
    if (pending) pending.flow.cancel();
    const flow = O().createFlow({
      provider, client: c, uses, loginHint, fetch: ctx.net.fetch,
      openExternal: (url) => ctx.openExternal(url), T: ctx.T, lang: ctx.uiLang(),
    });
    const mine = { provider, flow };
    pending = mine;
    changed();
    try {
      const r = await flow.promise;
      const d = data();
      const email = r.email;
      let a = d.accounts.find((x) => x.provider === provider && String(x.email).toLowerCase() === email.toLowerCase());
      if (!a) {
        if (d.accounts.length >= MAX_ACCOUNTS) return { ok: false, error: 'Hai raggiunto il numero massimo di account collegati.', kind: 'limit' };
        a = { id: `acc-${crypto.randomBytes(5).toString('hex')}`, provider, email, created: Date.now(), uses: [] };
        d.accounts.push(a);
      }
      a.email = email;
      if (r.name) a.name = r.name;
      a.uses = O().USES.filter((x) => r.uses.includes(x) || (a.uses || []).includes(x));
      if (r.tokens.refresh_token) a.refresh = enc(r.tokens.refresh_token);
      if (!a.refresh) return { ok: false, error: O().MSG.server, kind: 'server', detail: 'no refresh token' };
      a.status = 'ok';
      a.updated = Date.now();
      save(d);
      dropTokens(a.id);
      // il token appena ricevuto vale per la risorsa principale
      const primary = provider === 'google' ? 'google' : (r.uses.includes('mail') ? 'mail' : 'calendar');
      tokens.set(`${a.id}|${primary}`, { token: r.tokens.access_token, expires: Date.now() + Math.max(60, Number(r.tokens.expires_in) || 3600) * 1000 });
      try { ctx.showWindow(); } catch { /* ignore */ }
      return { ok: true, account: publicAccount(a) };
    } catch (e) {
      return { ok: false, error: e.message || O().MSG.server, kind: e.code || 'server', canceled: e.code === 'canceled', detail: e.detail || '' };
    } finally {
      if (pending === mine) pending = null;
      changed();
    }
  }

  // ------------------------------------------------------------ IPC (argomenti sempre validati)
  const handle = (name, fn) => ipcMain.handle(`feat:accounts:${name}`, async (_e, ...args) => {
    try { return await fn(...args); } catch (e) {
      console.warn(`[accounts] ${name}:`, e && e.code ? e.code : 'error');
      return { ok: false, error: e && e.message ? e.message : 'Errore', kind: e && e.code || 'server' };
    }
  });
  const isProvider = (p) => p === 'google' || p === 'microsoft';
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  handle('state', () => state());

  // sostituzione di sviluppo dell'applicazione OAuth (solo con CONTROLLO_DEV=1)
  handle('set-client', (provider, raw) => {
    if (!DEV || !isProvider(provider)) return { ok: false, error: 'Dati non validi.' };
    const r = raw && typeof raw === 'object' ? raw : {};
    const d = data();
    const prevId = client(provider)?.clientId || null;
    if (r.remove === true) {
      delete d.clients[provider];
      save(d);
      const nowId = client(provider)?.clientId || null;
      if (prevId && prevId !== nowId) for (const a of d.accounts) if (a.provider === provider) { a.status = 'reauth'; dropTokens(a.id); }
      save(d);
      changed();
      return { ok: true, state: state() };
    }
    if (!canEncrypt()) return { ok: false, error: MSG.crypto };
    const clientId = str(r.clientId, 200).replace(/\s+/g, '');
    if (provider === 'google') {
      if (!GOOGLE_ID_RE.test(clientId)) return { ok: false, error: 'ID client non valido: deve finire con .apps.googleusercontent.com', field: 'clientId' };
      let secret = str(r.clientSecret, 200).replace(/\s+/g, '');
      if (!secret && prevId === clientId) secret = client('google')?.clientSecret || '';
      if (!GOOGLE_SECRET_RE.test(secret)) return { ok: false, error: 'Segreto client non valido (di solito inizia con GOCSPX-).', field: 'clientSecret' };
      d.clients.google = { id: enc(clientId), secret: enc(secret), updated: Date.now() };
    } else {
      if (!GUID_RE.test(clientId)) return { ok: false, error: 'ID applicazione (client) non valido: è un codice come 1a2b3c4d-1234-5678-9abc-1234567890ab.', field: 'clientId' };
      const tenant = (str(r.tenant, 200) || 'common').toLowerCase();
      if (!TENANT_RE.test(tenant)) return { ok: false, error: 'Tenant non valido: lascia "common" se non sai cosa inserire.', field: 'tenant' };
      d.clients.microsoft = { id: enc(clientId), tenant, updated: Date.now() };
    }
    // un'altra applicazione OAuth: i vecchi accessi non valgono più
    if (prevId && prevId !== clientId) {
      for (const a of d.accounts) if (a.provider === provider) { a.status = 'reauth'; dropTokens(a.id); }
    }
    save(d);
    changed();
    return { ok: true, state: state() };
  });

  handle('connect', async (raw) => {
    const r = raw && typeof raw === 'object' ? raw : {};
    if (!isProvider(r.provider)) return { ok: false, error: 'Dati non validi.' };
    const uses = [...new Set(Array.isArray(r.uses) ? r.uses : [])].filter((x) => O().USES.includes(x));
    if (!uses.length) return { ok: false, error: 'Scegli almeno un uso (Posta o Calendario).' };
    const hint = str(r.loginHint, 320);
    return connect(r.provider, uses, /^[^\s@<>()",;:]+@[^\s@<>()",;:]+$/.test(hint) ? hint : '');
  });

  handle('cancel', () => {
    if (pending) pending.flow.cancel();
    return { ok: true };
  });

  handle('remove', async (id) => {
    if (typeof id !== 'string' || !ACC_ID_RE.test(id)) return { ok: false, error: 'Dati non validi.' };
    const d = data();
    const a = d.accounts.find((x) => x.id === id);
    if (!a) return { ok: true };
    const refreshToken = dec(a.refresh);
    d.accounts = d.accounts.filter((x) => x.id !== id);
    save(d);
    dropTokens(id);
    changed();
    // Google: revoca l'accesso (in background, gli errori non contano)
    if (a.provider === 'google' && refreshToken) O().revoke({ provider: 'google', refreshToken, fetch: ctx.net.fetch }).catch(() => {});
    return { ok: true };
  });

  handle('open-guide', () => { ctx.openExternal(GUIDE_URL); return { ok: true }; });

  ctx.onShutdown(() => { if (pending) pending.flow.cancel(); });
};
