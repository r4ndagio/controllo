'use strict';
/**
 * Browser integrato (processo principale).
 *  - una sessione persistente per servizio browser ("persist:svc-<id>")
 *  - nuove finestre → nuove schede (tranne i popup di accesso), menu contestuale con voci extra
 *  - cronologia locale (max 5000 indirizzi per profilo) in <userData>/browser-history.json
 *  - schede aperte (ripristino sessione) in featMain_browser: restano su questo PC
 *  - download con avanzamento, scorciatoie da tastiera delle schede, proxy verso il blocco pubblicità
 */
const path = require('path');
const { createHistory } = require('./browser/history');
const { createDownloads } = require('./browser/downloads');

const ID_RE = /^[a-z0-9-]{1,64}$/i;
const HOST_RE = /^[a-z0-9.-]{1,253}$/i;
const LEVELS = ['off', 'standard', 'aggressive', 'max'];
const ENGINES = {
  google: 'https://www.google.com/search?q=%s',
  duckduckgo: 'https://duckduckgo.com/?q=%s',
  bing: 'https://www.bing.com/search?q=%s',
  ecosia: 'https://www.ecosia.org/search?q=%s',
  startpage: 'https://www.startpage.com/do/search?query=%s',
};

const isWeb = (u) => typeof u === 'string' && /^https?:\/\//i.test(u) && u.length <= 8192;
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
const checkId = (id) => { if (typeof id !== 'string' || !ID_RE.test(id)) throw new Error('ID servizio non valido'); return id; };

exports.register = (ctx) => {
  const { ipcMain, session, dialog, app } = ctx;
  const T = (s) => ctx.T(s);

  ctx.I18N_EN.extend({
    'Apri link in nuova scheda': 'Open link in new tab',
    'Apri immagine in nuova scheda': 'Open image in new tab',
    'Salva pagina…': 'Save page as…',
    'Salva pagina': 'Save page',
    'Pagina web completa': 'Web page, complete',
    'Scegli la cartella dei download': 'Choose the downloads folder',
  }, [
    [/^Cerca "(.+)" in una nuova scheda$/, 'Search for "$1" in a new tab'],
  ]);

  const sessions = new Map(); // serviceId → Session
  const sesIds = new Map(); // Session → serviceId
  const popupsBlocked = new Map();
  const appCmdWindows = new WeakSet();
  const httpAllowed = new Set(); // host per cui HTTPS non funziona (HTTPS-first)
  const upgraded = new Map(); // webContents.id → URL http originale
  let config = { httpsFirst: false, engine: 'duckduckgo' };

  // ---------------------------------------------------------------- dati locali (non sincronizzati)
  const data = () => {
    const d = ctx.getData();
    return d && typeof d === 'object' ? d : {};
  };
  const patchData = (p) => ctx.setData({ ...data(), ...p });

  const history = createHistory(path.join(ctx.userData, 'browser-history.json'));
  ctx.onShutdown(() => history.flush());

  const downloads = createDownloads({
    ctx,
    getConf: () => ({ dir: '', ask: false, ...(data().downloads || {}) }),
    saveList: (list) => patchData({ downloadList: list }),
    initialList: () => (Array.isArray(data().downloadList) ? data().downloadList : []),
    emit: (d) => ctx.send('feat:browser:download', d),
  });

  // ---------------------------------------------------------------- sessione
  function openTab(sid, url, disposition, openerId) {
    if (!isWeb(url)) return;
    ctx.send('feat:browser:open-tab', { serviceId: sid, url, disposition: disposition || 'foreground-tab', openerId: openerId || 0 });
  }

  function onWindowOpen(sid, details, contents) {
    const url = String(details.url || '');
    const ab = ctx.use('adblock');
    if (ab && typeof ab.shouldBlockPopup === 'function') {
      let block = false;
      try { block = !!ab.shouldBlockPopup(details, contents); } catch { block = false; }
      if (block) {
        const n = (popupsBlocked.get(sid) || 0) + 1;
        popupsBlocked.set(sid, n);
        ctx.send('feat:browser:popup-blocked', { serviceId: sid, count: n });
        return { action: 'deny' };
      }
    }
    const features = String(details.features || '');
    // popup di accesso (OAuth) e finestre vuote: vere finestre figlie, così window.opener funziona
    const isPopup = details.disposition === 'new-window' || /(^|,)\s*(width|height)\s*=/i.test(features) || !url || url === 'about:blank';
    if (isPopup) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { autoHideMenuBar: true, icon: ctx.appIcon, backgroundColor: '#ffffff' },
      };
    }
    if (/^(mailto|tel):/i.test(url)) { ctx.openExternal(url); return { action: 'deny' }; }
    if (isWeb(url)) openTab(sid, url, details.disposition === 'background-tab' ? 'background-tab' : 'foreground-tab', contents.id);
    return { action: 'deny' };
  }

  async function savePage(contents) {
    if (!contents || contents.isDestroyed()) return;
    const title = String(contents.getTitle() || 'pagina').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 100) || 'pagina';
    const { canceled, filePath } = await dialog.showSaveDialog(ctx.getWindow() || undefined, {
      title: T('Salva pagina'),
      defaultPath: path.join(downloads.dir(), `${title}.html`),
      filters: [{ name: T('Pagina web completa'), extensions: ['html', 'htm'] }],
    });
    if (canceled || !filePath) return;
    try { await contents.savePage(filePath, 'HTMLComplete'); } catch (err) { console.warn('[browser] savePage', err.message); }
  }

  function contextItems(sid, p, contents) {
    const items = [];
    if (isWeb(p.linkURL)) items.push({ label: 'Apri link in nuova scheda', click: () => openTab(sid, p.linkURL, 'background-tab', contents.id) });
    if (p.mediaType === 'image' && isWeb(p.srcURL)) items.push({ label: 'Apri immagine in nuova scheda', click: () => openTab(sid, p.srcURL, 'foreground-tab', contents.id) });
    const sel = String(p.selectionText || '').trim();
    if (sel && !p.isEditable) {
      const q = sel.slice(0, 200);
      const tpl = ENGINES[config.engine] || ENGINES.duckduckgo;
      items.push({ label: `Cerca "${q.length > 24 ? `${q.slice(0, 24)}…` : q}" in una nuova scheda`, click: () => openTab(sid, tpl.replace('%s', encodeURIComponent(q)), 'foreground-tab', contents.id) });
    }
    if (!p.linkURL && !p.srcURL && !sel && !p.isEditable) items.push({ label: 'Salva pagina…', click: () => savePage(contents) });
    return items;
  }

  function keyAction(input) {
    const k = String(input.key || '');
    const kl = k.toLowerCase();
    const c = input.control || input.meta;
    if (c && !input.alt) {
      if (kl === 't') return input.shift ? 'reopen-tab' : 'new-tab';
      if (kl === 'w' && !input.shift) return 'close-tab';
      if (k === 'Tab') return input.shift ? 'prev-tab' : 'next-tab';
      if (k === 'PageDown') return 'next-tab';
      if (k === 'PageUp') return 'prev-tab';
      if (k === '+' || k === '=') return 'zoom-in';
      if (k === '-') return 'zoom-out';
      if (k === '0') return 'zoom-reset';
      if (k === 'F5') return 'hard-reload';
      if (!input.shift) {
        if (kl === 'l') return 'focus-omnibox';
        if (kl === 'd') return 'bookmark';
        if (kl === 'h') return 'history';
        if (kl === 'j') return 'downloads';
        if (kl === 'p') return 'print';
      }
      return null;
    }
    if (!c && !input.alt && !input.shift && k === 'F5') return 'reload';
    if (input.alt && !c && k === 'Home') return 'home';
    return null;
  }

  function setupContents(sid, contents) {
    if (contents.getType() !== 'webview') return; // popup di accesso: nessuna gestione extra
    const id = contents.id;
    contents.on('before-input-event', (e, input) => {
      if (input.type !== 'keyDown') return;
      const action = keyAction(input);
      if (!action) return;
      e.preventDefault();
      ctx.send('feat:browser:key', { serviceId: sid, action, wcId: id });
    });
    contents.on('zoom-changed', (_e, dir) => ctx.send('feat:browser:key', { serviceId: sid, action: dir === 'in' ? 'zoom-in' : 'zoom-out', wcId: id }));
    contents.on('audio-state-changed', (e) => ctx.send('feat:browser:audio', { serviceId: sid, wcId: id, audible: !!e.audible }));
    // cronologia locale
    contents.on('did-navigate', (_e, url, code) => {
      upgraded.delete(id);
      if (code > 0 || code === undefined) history.visit(sid, url, contents.getTitle());
    });
    contents.on('did-navigate-in-page', (_e, url, isMainFrame) => { if (isMainFrame) history.visit(sid, url, contents.getTitle(), { soft: true }); });
    contents.on('page-title-updated', (_e, title) => history.update(sid, contents.getURL(), { t: title }));
    contents.on('page-favicon-updated', (_e, favicons) => {
      const f = (favicons || []).find((x) => isWeb(x) && x.length < 1500);
      if (f) history.update(sid, contents.getURL(), { f });
    });
    // HTTPS prima di tutto (facoltativo)
    contents.on('will-navigate', (e) => {
      const url = (e && e.url) || '';
      if (!config.httpsFirst || !/^http:\/\//i.test(url)) return;
      const host = hostOf(url);
      if (!host || httpAllowed.has(host) || /^(localhost|127\.|10\.|192\.168\.|\[)/.test(host) || host.endsWith('.local')) return;
      e.preventDefault();
      upgraded.set(id, url);
      contents.loadURL(url.replace(/^http:/i, 'https:')).catch(() => {});
    });
    contents.on('did-fail-load', (_e, code, _desc, validatedURL, isMainFrame) => {
      if (!isMainFrame || code === -3) return;
      const orig = upgraded.get(id);
      if (orig && String(validatedURL || '').replace(/^https:/i, 'http:') === orig) {
        upgraded.delete(id);
        httpAllowed.add(hostOf(orig));
        contents.loadURL(orig).catch(() => {});
      }
    });
    contents.once('destroyed', () => upgraded.delete(id));
  }

  function getSession(sid) {
    checkId(sid);
    if (sessions.has(sid)) return sessions.get(sid);
    const ses = session.fromPartition(ctx.partitionFor(sid));
    ctx.configureSession(ses);
    sessions.set(sid, ses);
    sesIds.set(ses, sid);
    ctx.registerSessionHandler(ses, {
      windowOpen: (d, c) => onWindowOpen(sid, d, c),
      contextMenu: (p, c) => contextItems(sid, p, c),
      setupContents: (c) => setupContents(sid, c),
    });
    const ab = ctx.use('adblock');
    if (ab && typeof ab.attachToSession === 'function') {
      try { ab.attachToSession(ses, { kind: 'browser', serviceId: sid }); } catch (err) { console.warn('[browser] adblock', err.message); }
    }
    ses.on('will-download', (_e, item) => downloads.track(sid, item));
    return ses;
  }

  function watchAppCommands() {
    const w = ctx.getWindow();
    if (!w || appCmdWindows.has(w)) return;
    appCmdWindows.add(w);
    // tasti "indietro/avanti" del mouse
    w.on('app-command', (_e, cmd) => {
      if (cmd === 'browser-backward' || cmd === 'browser-forward') ctx.send('feat:browser:appcmd', cmd === 'browser-backward' ? 'back' : 'forward');
    });
  }

  const contentsOf = (wcId) => {
    const wc = ctx.electron.webContents.fromId(Number(wcId) || 0);
    return wc && !wc.isDestroyed() && sesIds.has(wc.session) ? wc : null;
  };

  // ---------------------------------------------------------------- IPC
  const handle = (name, fn) => ctx.ipcMain.handle(`feat:browser:${name}`, (_e, ...args) => fn(...args));

  handle('prepare', (sid) => {
    getSession(sid);
    watchAppCommands();
    return { adblock: !!ctx.use('adblock') };
  });

  handle('config', (c = {}) => {
    config = {
      httpsFirst: !!c.httpsFirst,
      engine: Object.prototype.hasOwnProperty.call(ENGINES, c.engine) ? c.engine : 'duckduckgo',
    };
    return true;
  });

  // ---- sessione (schede aperte)
  const cleanTabs = (p) => {
    const tabs = (Array.isArray(p?.tabs) ? p.tabs : []).slice(0, 100).filter((t) => t && typeof t.url === 'string'
      && t.url.length <= 8192 && /^(https?:\/\/|controllo:\/\/)/i.test(t.url)).map((t) => ({
      url: t.url,
      title: String(t.title || '').slice(0, 300),
      favicon: isWeb(t.favicon) && t.favicon.length < 1500 ? t.favicon : '',
      muted: !!t.muted,
    }));
    const active = Math.max(0, Math.min(tabs.length - 1, Number(p?.active) || 0));
    return { tabs, active, ts: Date.now() };
  };
  handle('session-get', (sid) => {
    checkId(sid);
    return (data().sessions || {})[sid] || { tabs: [], active: 0 };
  });
  const saveSession = (sid, p) => {
    checkId(sid);
    patchData({ sessions: { ...(data().sessions || {}), [sid]: cleanTabs(p) } });
    return true;
  };
  handle('session-save', saveSession);
  ipcMain.on('feat:browser:session-save-now', (_e, sid, p) => { try { saveSession(sid, p); ctx.store.flush(); } catch { /* ignore */ } });

  // ---- cronologia
  const sidList = (s) => (Array.isArray(s) ? s : [s]).filter((x) => typeof x === 'string' && ID_RE.test(x)).slice(0, 50);
  handle('history-search', (sids, q, limit) => history.search(sids == null ? null : sidList(sids), String(q || '').slice(0, 200), Math.min(50, Number(limit) || 8)));
  handle('history-list', (sid, opts = {}) => history.list(checkId(sid), {
    q: String(opts.q || '').slice(0, 200), offset: Math.max(0, Number(opts.offset) || 0), limit: Math.min(500, Number(opts.limit) || 150),
  }));
  handle('history-delete', (sid, url) => history.remove(checkId(sid), String(url || '')));
  handle('top-sites', (sid, n) => history.top(checkId(sid), Math.min(16, Number(n) || 8)));

  handle('clear-data', async (sids, opts = {}) => {
    for (const sid of sidList(sids)) {
      if (opts.history) history.clear(sid);
      const ses = sessions.get(sid) || session.fromPartition(ctx.partitionFor(sid));
      if (opts.cookies) await ses.clearStorageData();
      if (opts.cache) { await ses.clearCache(); await ses.clearHostResolverCache?.(); }
    }
    if (opts.history) history.flush();
    return true;
  });

  // ---- download
  handle('downloads-list', () => downloads.list());
  handle('download-action', (id, action) => downloads.action(String(id || ''), String(action || '')));
  handle('downloads-clear', () => downloads.clearFinished());
  handle('dl-settings', () => ({ dir: downloads.dir(), custom: !!(data().downloads || {}).dir, ask: !!(data().downloads || {}).ask }));
  handle('dl-set', (p = {}) => {
    const cur = { dir: '', ask: false, ...(data().downloads || {}) };
    if ('ask' in p) cur.ask = !!p.ask;
    if (p.resetDir) cur.dir = '';
    patchData({ downloads: cur });
    return true;
  });
  handle('dl-choose-dir', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(ctx.getWindow() || undefined, {
      title: T('Scegli la cartella dei download'), defaultPath: downloads.dir(), properties: ['openDirectory', 'createDirectory'],
    });
    if (canceled || !filePaths[0]) return null;
    patchData({ downloads: { ask: false, ...(data().downloads || {}), dir: filePaths[0] } });
    return filePaths[0];
  });

  // ---- pagina
  // indietro/avanti passano da qui: i metodi canGoBack/goBack del tag <webview> non funzionano in Electron 45
  handle('nav', (wcId, action) => {
    const wc = contentsOf(wcId);
    if (!wc) return null;
    const nh = wc.navigationHistory;
    if (action === 'back' && nh.canGoBack()) nh.goBack();
    else if (action === 'forward' && nh.canGoForward()) nh.goForward();
    return { canBack: nh.canGoBack(), canFwd: nh.canGoForward() };
  });
  handle('save-page', (wcId) => savePage(contentsOf(wcId)));
  handle('open-find', () => {
    // apre la barra "Trova nella pagina" dell'app (stesso effetto di Ctrl+F)
    const w = ctx.getWindow();
    if (w && !w.isDestroyed()) w.webContents.send('menu', 'find');
    return true;
  });

  // ---- blocco pubblicità (facoltativo: la funzione "adblock" potrebbe non esserci)
  handle('adblock-info', (sid, host) => {
    checkId(sid);
    const ab = ctx.use('adblock');
    const popups = popupsBlocked.get(sid) || 0;
    if (!ab) return { available: false, popups };
    const h = typeof host === 'string' && HOST_RE.test(host) ? host : '';
    let blocked = 0; let level = 'standard'; let allowlisted = false;
    try { blocked = Number(ab.getStats?.(sessions.get(sid))?.blocked) || 0; } catch { /* ignore */ }
    try { level = ab.getLevel?.() || level; } catch { /* ignore */ }
    try { allowlisted = h ? !!ab.isAllowlisted?.(h) : false; } catch { /* ignore */ }
    return { available: true, level, blocked, popups, allowlisted };
  });
  handle('adblock-level', (l) => {
    const ab = ctx.use('adblock');
    if (!ab || !LEVELS.includes(l)) return false;
    try { ab.setLevel?.(l); return true; } catch { return false; }
  });
  handle('adblock-allow', (host, v) => {
    const ab = ctx.use('adblock');
    if (!ab || typeof host !== 'string' || !HOST_RE.test(host)) return false;
    try { ab.setAllowlisted?.(host, !!v); return true; } catch { return false; }
  });

  // ---------------------------------------------------------------- API per le altre funzioni
  ctx.provide('browser', {
    /** importa voci di cronologia: [{ url, title, ts }] → numero di voci aggiunte */
    addHistory: (serviceId, entries) => {
      checkId(serviceId);
      return history.importEntries(serviceId, Array.isArray(entries) ? entries : []);
    },
    partitionFor: (id) => ctx.partitionFor(id),
  });

  // pulizia: elimina le sessioni salvate dei servizi che non esistono più
  app.whenReady().then(() => {
    setTimeout(() => {
      try {
        const ids = new Set((ctx.store.get('services') || []).map((s) => s && s.id));
        const sess = data().sessions || {};
        const kept = Object.fromEntries(Object.entries(sess).filter(([id]) => ids.has(id)));
        if (Object.keys(kept).length !== Object.keys(sess).length) patchData({ sessions: kept });
      } catch { /* ignore */ }
    }, 30000);
  });
};
