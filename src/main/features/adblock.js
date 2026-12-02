'use strict';
/**
 * Blocco pubblicità, tracciatori e popup ("Blocco pubblicità").
 * Motore: @ghostery/adblocker (liste compatibili uBlock Origin): blocco di rete, filtri estetici e scriptlet.
 *
 * API per le altre funzioni (ctx.use('adblock')):
 *   attachToSession(ses, { kind, serviceId }) / detachFromSession(ses)
 *   shouldBlockPopup(details, contents) → bool      popupDecision(details, contents) → { block, reason }
 *   getStats(ses) → { blocked, popups }             getTabStats(webContentsId) → { blocked }
 *   getLevel() / setLevel(level)                    isAllowlisted(host) / setAllowlisted(host, bool)
 *   onChange(cb) → unsubscribe                       (cb riceve { type: 'settings' | 'stats' | 'engine' })
 */
const path = require('path');

const LEVELS = ['off', 'standard', 'aggressive', 'max'];
const DEFAULTS = { level: 'aggressive', popups: true, youtube: true, allowlist: [], services: [] };
const URL_FILTER = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
const PRELOAD = path.join(__dirname, 'adblock', 'preload.js');
const YOUTUBE = new Set(['youtube.com', 'youtube-nocookie.com', 'youtu.be']);
const INPUT_TYPES = new Set(['mouseDown', 'mouseUp', 'rawKeyDown', 'keyDown', 'char', 'touchStart', 'touchEnd', 'gestureTap']);
const GESTURE_MS = 1500;
const HOST_RE = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;

const EN = {
  'Blocco pubblicità': 'Ad blocker',
  'Pubblicità bloccate': 'Blocked ads',
};

function normHost(h) {
  let s = String(h || '').trim().toLowerCase();
  if (!s) return '';
  if (/^[a-z]+:\/\//.test(s)) { try { s = new URL(s).hostname; } catch { return ''; } }
  s = s.replace(/^\*\./, '').replace(/^www\./, '').replace(/\.$/, '');
  return HOST_RE.test(s) ? s : '';
}

function normSettings(v, base = DEFAULTS) {
  const s = { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) };
  return {
    level: LEVELS.includes(s.level) ? s.level : (LEVELS.includes(base.level) ? base.level : DEFAULTS.level),
    popups: s.popups !== false,
    youtube: s.youtube !== false,
    allowlist: Array.from(new Set((Array.isArray(s.allowlist) ? s.allowlist : []).map(normHost).filter(Boolean))).slice(0, 2000),
    services: Array.from(new Set((Array.isArray(s.services) ? s.services : []).filter((id) => typeof id === 'string' && /^[a-z0-9-]{1,64}$/i.test(id)))).slice(0, 500),
  };
}

const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function nextMidnight() { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); }

function normStats(v) {
  const s = v && typeof v === 'object' ? v : {};
  const n = (x) => Math.max(0, Math.floor(Number(x) || 0));
  const st = { day: typeof s.day === 'string' ? s.day : dayKey(), today: n(s.today), popupsToday: n(s.popupsToday), total: n(s.total), popupsTotal: n(s.popupsTotal), days: {} };
  if (s.days && typeof s.days === 'object') for (const [k, val] of Object.entries(s.days).slice(-30)) if (/^\d{4}-\d\d-\d\d$/.test(k)) st.days[k] = n(val);
  return st;
}

exports.register = (ctx) => {
  ctx.I18N_EN.extend(EN);
  const log = (...a) => console.log('[adblock]', ...a);

  const data = ctx.getData() || {};
  let settings = normSettings(data.settings);
  let allowSet = new Set(settings.allowlist);
  const stats = normStats(data.stats);
  let dayEnd = nextMidnight();
  if (stats.day !== dayKey()) rollDay();

  const contexts = new Map(); // Session → { ses, info, stats, installed, preloadId }
  const tabBlocked = new Map(); // webContents id → bloccate nella pagina attuale
  const tracked = new WeakSet();
  const lastInput = new WeakMap();
  const listeners = new Set();
  let AB = null; // modulo @ghostery/adblocker (caricato con il motore)
  let mgr = null;

  // ------------------------------------------------------------ eventi
  let statsTimer = null;
  function emit(type) {
    for (const cb of listeners) { try { cb({ type }); } catch (err) { log('listener', err.message); } }
    if (type === 'stats') {
      if (statsTimer) return;
      statsTimer = setTimeout(() => { statsTimer = null; ctx.send('feat:adblock:changed', publicState()); }, 1000);
    } else {
      ctx.send('feat:adblock:changed', publicState());
    }
  }
  let saveTimer = null;
  function persist(now) {
    clearTimeout(saveTimer);
    saveTimer = null;
    const write = () => { saveTimer = null; ctx.setData({ settings, stats }); };
    if (now) write(); else { saveTimer = setTimeout(write, 60000); saveTimer.unref?.(); }
  }
  ctx.onShutdown(() => { if (saveTimer) persist(true); mgr?.dispose(); });

  function rollDay() {
    if (stats.today) stats.days[stats.day] = stats.today;
    const keys = Object.keys(stats.days).sort();
    while (keys.length > 30) delete stats.days[keys.shift()];
    stats.day = dayKey();
    stats.today = 0;
    stats.popupsToday = 0;
    dayEnd = nextMidnight();
  }
  function countBlocked(c, wcId) {
    if (Date.now() >= dayEnd) rollDay();
    c.stats.blocked += 1;
    stats.today += 1;
    stats.total += 1;
    if (wcId) tabBlocked.set(wcId, (tabBlocked.get(wcId) || 0) + 1);
    if (!saveTimer) persist(false);
    emit('stats');
  }
  function countPopup(c) {
    if (Date.now() >= dayEnd) rollDay();
    if (c) c.stats.popups += 1;
    stats.popupsToday += 1;
    stats.popupsTotal += 1;
    if (!saveTimer) persist(false);
    emit('stats');
  }

  // ------------------------------------------------------------ motore
  function engineMgr() {
    if (!mgr) {
      mgr = require('./adblock/engine').createEngineManager(ctx, {
        log,
        onChange: () => {
          if (!AB && mgr && mgr.get()) AB = require('@ghostery/adblocker');
          emit('engine');
        },
      });
    }
    return mgr;
  }
  const engine = () => (mgr && settings.level !== 'off' ? mgr.get() : null);
  const ensureEngine = () => {
    if (settings.level === 'off' || !Array.from(contexts.values()).some((c) => c.installed)) return;
    engineMgr().ensure(settings.level).then(() => { if (mgr.get() && !AB) AB = require('@ghostery/adblocker'); }).catch(() => {});
  };

  // ------------------------------------------------------------ elenco consentiti
  const hostCache = new Map();
  function hostOf(url) {
    if (!url) return '';
    let h = hostCache.get(url);
    if (h === undefined) {
      try { h = new URL(url).hostname.toLowerCase(); } catch { h = ''; }
      if (hostCache.size > 500) hostCache.clear();
      hostCache.set(url, h);
    }
    return h;
  }
  function inSet(host, set) {
    if (!host || !set.size) return false;
    let h = host;
    for (;;) {
      if (set.has(h)) return true;
      const i = h.indexOf('.');
      if (i < 0) return false;
      h = h.slice(i + 1);
    }
  }
  const isAllowlisted = (host) => {
    const h = String(host || '').toLowerCase();
    return inSet(h, allowSet) || (!settings.youtube && inSet(h, YOUTUBE));
  };

  // ------------------------------------------------------------ rete
  function trackContents(wc) {
    if (!wc || tracked.has(wc)) return;
    tracked.add(wc);
    const id = wc.id;
    try {
      wc.on('input-event', (_e, ev) => { if (ev && INPUT_TYPES.has(ev.type)) lastInput.set(wc, Date.now()); });
      wc.once('destroyed', () => tabBlocked.delete(id));
    } catch { /* ignore */ }
  }

  function makeBeforeRequest(c) {
    return (details, cb) => {
      const eng = engine();
      if (!eng || !AB) { cb({}); return; }
      try {
        const type = details.resourceType || 'other';
        const wc = details.webContents;
        if (type === 'mainFrame') {
          if (wc) { trackContents(wc); tabBlocked.set(wc.id, 0); }
          // solo pulizia dei parametri di tracciamento ($removeparam) nell'indirizzo della pagina
          if (details.url.indexOf('?') === -1 || isAllowlisted(hostOf(details.url))) { cb({}); return; }
          const r = eng.match(AB.Request.fromRawDetails({ url: details.url, type: 'main_frame' }));
          if (r.rewrite && r.rewrite.url && r.rewrite.url !== details.url && !r.exception) { cb({ redirectURL: r.rewrite.url }); return; }
          cb({});
          return;
        }
        let pageUrl = '';
        if (wc) { try { pageUrl = wc.getURL(); } catch { pageUrl = ''; } }
        if (isAllowlisted(hostOf(pageUrl || details.referrer))) { cb({}); return; }
        const req = AB.Request.fromRawDetails({ requestId: String(details.id), url: details.url, sourceUrl: details.referrer || pageUrl, type });
        const r = eng.match(req);
        if (r.redirect && r.redirect.dataUrl) {
          countBlocked(c, wc && wc.id);
          cb({ redirectURL: r.redirect.dataUrl });
        } else if (r.match) {
          countBlocked(c, wc && wc.id);
          cb({ cancel: true });
        } else if (r.rewrite && r.rewrite.url && r.rewrite.url !== details.url) {
          cb({ redirectURL: r.rewrite.url });
        } else {
          cb({});
        }
      } catch (err) {
        cb({});
      }
    };
  }

  function makeHeadersReceived() {
    return (details, cb) => {
      if (details.resourceType !== 'mainFrame') { cb({}); return; }
      const eng = engine();
      if (!eng || !AB || isAllowlisted(hostOf(details.url))) { cb({}); return; }
      try {
        const csp = eng.getCSPDirectives(AB.Request.fromRawDetails({ url: details.url, type: 'main_frame' }));
        if (!csp) { cb({}); return; }
        const headers = details.responseHeaders || {};
        const key = Object.keys(headers).find((k) => k.toLowerCase() === 'content-security-policy');
        // una politica in più: i browser applicano tutte le politiche presenti
        if (key) headers[key] = [...headers[key], csp]; else headers['Content-Security-Policy'] = [csp];
        cb({ responseHeaders: headers });
      } catch {
        cb({});
      }
    };
  }

  function install(c) {
    if (c.installed) return;
    c.installed = true;
    c.ses.webRequest.onBeforeRequest(URL_FILTER, makeBeforeRequest(c));
    c.ses.webRequest.onHeadersReceived(URL_FILTER, makeHeadersReceived(c));
    try {
      c.preloadId = c.ses.registerPreloadScript({ type: 'frame', id: `controllo-adblock-${Date.now().toString(36)}`, filePath: PRELOAD });
    } catch (err) {
      log('preload', err.message);
    }
    try {
      for (const wc of ctx.electron.webContents.getAllWebContents()) if (wc.session === c.ses) trackContents(wc);
    } catch { /* ignore */ }
  }
  function uninstall(c) {
    if (!c.installed) return;
    c.installed = false;
    try { c.ses.webRequest.onBeforeRequest(null); } catch { /* ignore */ }
    try { c.ses.webRequest.onHeadersReceived(null); } catch { /* ignore */ }
    if (c.preloadId) { try { c.ses.unregisterPreloadScript(c.preloadId); } catch { /* ignore */ } c.preloadId = null; }
  }

  function syncAll() {
    for (const c of contexts.values()) {
      if (settings.level === 'off') uninstall(c); else install(c);
    }
    ensureEngine();
  }

  function attachToSession(ses, info = {}) {
    if (!ses || !ses.webRequest) throw new Error('sessione non valida');
    let c = contexts.get(ses);
    if (!c) {
      c = { ses, info: {}, stats: { blocked: 0, popups: 0 }, installed: false, preloadId: null };
      contexts.set(ses, c);
    }
    c.info = { kind: String(info.kind || 'other'), serviceId: info.serviceId ? String(info.serviceId) : null };
    if (settings.level !== 'off') install(c);
    ensureEngine();
    return true;
  }
  function detachFromSession(ses) {
    const c = contexts.get(ses);
    if (!c) return false;
    uninstall(c);
    contexts.delete(ses);
    return true;
  }

  // ------------------------------------------------------------ filtri estetici (dal preload)
  const strArr = (a, max) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.length <= 200).slice(0, max) : []);
  function cosmetics(e, url, msg) {
    const off = { active: false };
    if (typeof url !== 'string' || url.length > 8192 || !/^https?:/i.test(url)) return off;
    const c = e.sender && contexts.get(e.sender.session);
    const eng = engine();
    if (!c || !c.installed || !eng || !AB) return off;
    const { parse } = require('tldts-experimental');
    const p = parse(url);
    const hostname = p.hostname || '';
    if (isAllowlisted(hostname)) return off;
    const first = !msg;
    const res = eng.getCosmeticsFilters({
      url, hostname, domain: p.domain || '',
      classes: first ? undefined : strArr(msg.classes, 5000),
      hrefs: first ? undefined : strArr(msg.hrefs, 5000),
      ids: first ? undefined : strArr(msg.ids, 5000),
      getBaseRules: first,
      getInjectionRules: first,
      getExtendedRules: false,
      getRulesFromHostname: first,
      getRulesFromDOM: !first,
    });
    if (res.active === false) return off;
    // ogni scriptlet nel proprio ambito: le dipendenze (class JSONPath, function safeSelf…) sono dichiarate
    // al primo livello e, eseguite una dopo l'altra nella stessa pagina, andrebbero in conflitto
    const scripts = first ? res.scripts.map((s) => `(function(){try{\n${s}\n}catch(e){}})();`) : [];
    return { active: true, styles: res.styles || '', scripts, observe: eng.config.enableMutationObserver !== false };
  }
  ctx.ipcMain.on('feat:adblock:cosmetics', (e, url) => {
    try { e.returnValue = cosmetics(e, url, null); } catch { e.returnValue = { active: false }; }
  });
  ctx.ipcMain.handle('feat:adblock:cosmetics-dom', (e, url, msg) => {
    if (!msg || typeof msg !== 'object') return '';
    try { return cosmetics(e, url, msg).styles || ''; } catch { return ''; }
  });

  // ------------------------------------------------------------ popup
  function popupDecision(details, contents) {
    const { decidePopup } = require('./adblock/popups');
    let openerUrl = '';
    try { openerUrl = contents && !contents.isDestroyed() ? contents.getURL() : ''; } catch { openerUrl = ''; }
    const eng = engine();
    const d = decidePopup({
      url: details && details.url,
      openerUrl,
      disposition: details && details.disposition,
      level: settings.level,
      popups: settings.popups,
      gesture: !!contents && Date.now() - (lastInput.get(contents) || 0) < GESTURE_MS,
      isAllowlisted,
      popupHosts: mgr ? mgr.popupHosts() : null,
      matchFilter: eng && AB ? (url, opener) => eng.match(AB.Request.fromRawDetails({ url, sourceUrl: opener, type: 'document' })).match : null,
    });
    if (d.block) countPopup(contents ? contexts.get(contents.session) : null);
    return d;
  }

  // ------------------------------------------------------------ impostazioni
  function setSettings(next, { fromRenderer = false } = {}) {
    const prev = settings;
    settings = normSettings({ ...settings, ...next }, prev);
    allowSet = new Set(settings.allowlist);
    persist(true);
    if (prev.level !== settings.level) syncAll();
    if (JSON.stringify(prev.services) !== JSON.stringify(settings.services)) applyServices(settings.services);
    if (!fromRenderer) ctx.send('feat:adblock:settings-changed', settings);
    emit('settings');
    return settings;
  }

  function applyServices(ids) {
    const want = new Set(ids);
    for (const c of Array.from(contexts.values())) {
      if (c.info.kind === 'service' && !want.has(c.info.serviceId)) detachFromSession(c.ses);
    }
    for (const id of want) {
      try { attachToSession(ctx.session.fromPartition(ctx.partitionFor(id)), { kind: 'service', serviceId: id }); } catch (err) { log('servizio', id, err.message); }
    }
  }

  function publicState() {
    return {
      settings,
      stats: {
        today: stats.today, popupsToday: stats.popupsToday, total: stats.total, popupsTotal: stats.popupsTotal,
        days: stats.days,
        sessions: Array.from(contexts.values()).map((c) => ({ ...c.info, ...c.stats, active: c.installed })),
      },
      engine: mgr ? mgr.info() : { state: 'idle', level: null },
    };
  }

  // ------------------------------------------------------------ IPC con l'interfaccia
  ctx.ipcMain.handle('feat:adblock:state', () => publicState());
  ctx.ipcMain.handle('feat:adblock:settings', (_e, s) => {
    if (!s || typeof s !== 'object') return publicState();
    setSettings(s, { fromRenderer: true });
    return publicState();
  });
  ctx.ipcMain.handle('feat:adblock:apply-services', (_e, list) => {
    setSettings({ services: Array.isArray(list) ? list : [] }, { fromRenderer: true });
    return publicState();
  });
  ctx.ipcMain.handle('feat:adblock:update-now', async () => {
    try {
      await engineMgr().updateNow();
      return { ok: true, state: publicState() };
    } catch (err) {
      return { ok: false, error: String(err.message || err), state: publicState() };
    }
  });
  ctx.ipcMain.handle('feat:adblock:reset-stats', () => {
    Object.assign(stats, normStats({}));
    for (const c of contexts.values()) c.stats = { blocked: 0, popups: 0 };
    persist(true);
    emit('settings');
    return publicState();
  });

  // ------------------------------------------------------------ API per le altre funzioni
  ctx.provide('adblock', {
    attachToSession,
    detachFromSession,
    shouldBlockPopup: (details, contents) => { try { return popupDecision(details, contents).block; } catch { return false; } },
    popupDecision: (details, contents) => { try { return popupDecision(details, contents); } catch { return { block: false, reason: 'error' }; } },
    getStats: (ses) => { const c = contexts.get(ses); return c ? { ...c.stats } : { blocked: 0, popups: 0 }; },
    getTabStats: (webContentsId) => ({ blocked: tabBlocked.get(webContentsId) || 0 }),
    getTotals: () => ({ today: stats.today, total: stats.total, popupsToday: stats.popupsToday, popupsTotal: stats.popupsTotal }),
    getLevel: () => settings.level,
    setLevel: (level) => { if (LEVELS.includes(level)) setSettings({ level }); return settings.level; },
    isAllowlisted: (host) => isAllowlisted(normHost(host) || host),
    setAllowlisted: (host, on) => {
      const h = normHost(host);
      if (!h) return false;
      const list = settings.allowlist.filter((x) => x !== h);
      if (on) list.push(h);
      setSettings({ allowlist: list });
      return !!on;
    },
    isActive: (ses) => { const c = contexts.get(ses); return !!(c && c.installed && engine()); },
    onChange: (cb) => { if (typeof cb === 'function') listeners.add(cb); return () => listeners.delete(cb); },
  });

  // ------------------------------------------------------------ avvio: servizi con blocco attivo
  if (settings.services.length && settings.level !== 'off') {
    // il motore si carica in background dalla cache (nessun download se è già presente)
    setImmediate(() => applyServices(settings.services));
  }
};
