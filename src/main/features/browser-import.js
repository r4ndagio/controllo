'use strict';
/**
 * "Importa dal browser": porta preferiti, cronologia e (quando possibile) cookie dai browser
 * installati su questo PC dentro un servizio Browser di CONTROLLO.
 * Tutto resta sul PC: i file dei browser vengono solo letti, sempre da copie temporanee.
 * Le password salvate non vengono mai importate.
 *
 * IPC:
 *   feat:browser-import:detect                       → [{ browser, name, family, profiles: [{ id, name, path, lastUsed }] }]
 *   feat:browser-import:counts { source, profileId } → { bookmarks, history, cookies: { total, importable, appBound }, errors }
 *   feat:browser-import:run { source, profileId, targetServiceId, what: { bookmarks, history, cookies } }
 *     → { bookmarks: [...], bookmarksCount, historyCount, cookies: { imported, skipped, reason }, errors }
 *   evento feat:browser-import:progress { phase, done, total }
 */
const path = require('path');

const LABELS_IT = {
  bookmark_bar: 'Barra dei preferiti', toolbar: 'Barra dei preferiti', other: 'Altri preferiti', unfiled: 'Altri preferiti',
  synced: 'Preferiti sul cellulare', mobile: 'Preferiti sul cellulare', menu: 'Menu dei segnalibri',
};

exports.register = (ctx) => {
  ctx.I18N_EN.extend({
    'Barra dei preferiti': 'Bookmarks bar', 'Altri preferiti': 'Other bookmarks', 'Preferiti sul cellulare': 'Mobile bookmarks',
    'Menu dei segnalibri': 'Bookmarks menu', 'Predefinito': 'Default',
  });

  const mod = (name) => require(path.join(__dirname, 'browser-import', name));
  let running = false;

  const labels = () => Object.fromEntries(Object.entries(LABELS_IT).map(([k, v]) => [k, ctx.T(v)]));
  const progress = (phase, done = 0, total = 0) => ctx.send('feat:browser-import:progress', { phase, done, total });
  const errCode = (err) => {
    if (mod('sqlite').isBusy(err)) return 'busy';
    if (err?.code === 'TOO_LARGE') return 'too-large';
    if (err?.code === 'ENOENT') return 'missing';
    return 'error';
  };

  const str = (v, max = 200) => (typeof v === 'string' && v.length <= max ? v : '');

  function resolve(arg) {
    const source = str(arg?.source, 40);
    const profileId = str(arg?.profileId, 200);
    const r = source && profileId ? mod('sources').resolveProfile(source, profileId) : null;
    if (!r) throw new Error('Profilo non trovato');
    return r;
  }

  /** il servizio di destinazione deve esistere ed essere un servizio Browser */
  function targetService(id) {
    ctx.partitionFor(id); // valida l'id (lancia un errore se non valido)
    const svc = (ctx.store.get('services') || []).find((s) => s && s.id === id);
    if (!svc || !(svc.kind === 'browser' || svc.recipe === 'browser')) throw new Error('Servizio Browser non trovato');
    return svc;
  }

  const historySupported = () => typeof ctx.use('browser')?.addHistory === 'function';
  const hasAppBound = (browser) => !!mod('chromium').readLocalState(browser.root)?.os_crypt?.app_bound_encrypted_key;

  ctx.ipcMain.handle('feat:browser-import:detect', async () => {
    const list = mod('sources').detectAll();
    return list.map((b) => ({
      browser: b.browser, name: b.name, family: b.family,
      profiles: b.profiles.map((p) => ({ id: p.id, name: p.name === 'Predefinito' ? ctx.T(p.name) : p.name, path: p.path, lastUsed: !!p.lastUsed })),
    }));
  });

  ctx.ipcMain.handle('feat:browser-import:counts', async (_e, arg) => {
    const { browser, profile } = resolve(arg);
    const out = { bookmarks: null, history: null, cookies: null, errors: {}, historySupported: historySupported(), family: browser.family };
    const step = async (key, fn) => { try { out[key] = await fn(); } catch (err) { out.errors[key] = errCode(err); } };
    if (browser.family === 'chromium') {
      const cr = mod('chromium');
      await step('bookmarks', () => cr.readBookmarks(profile.path, labels()).length);
      await step('history', async () => (await cr.readHistory(profile.path)).length);
      await step('cookies', async () => {
        const c = await cr.countCookies(profile.path);
        return { total: c.total, importable: c.legacy + c.plain, appBound: c.appBound };
      });
      // file bloccato dal browser aperto: se usa la cifratura app-bound chiuderlo non servirebbe
      if (out.errors.cookies === 'busy' && hasAppBound(browser)) {
        delete out.errors.cookies;
        out.cookies = { total: null, importable: 0, appBound: null };
      }
    } else {
      const ff = mod('firefox');
      await step('bookmarks', async () => {
        const r = await ff.readPlaces(profile.path, (db) => ({ b: ff.bookmarksFromDb(db, labels()).length, h: ff.historyFromDb(db).length }));
        out.history = r ? r.h : 0;
        return r ? r.b : 0;
      });
      if (out.errors.bookmarks) out.errors.history = out.errors.bookmarks;
      await step('cookies', async () => {
        const { cookies } = await ff.readCookies(profile.path);
        return { total: cookies.length, importable: cookies.length, appBound: 0 };
      });
    }
    return out;
  });

  /** imposta i cookie nella sessione del servizio (a blocchi, senza bloccare l'interfaccia) */
  async function setCookies(ses, list) {
    const { toElectronCookie } = mod('common');
    const nowSec = Date.now() / 1000;
    const details = list.map((c) => toElectronCookie(c, nowSec)).filter(Boolean);
    let imported = 0;
    let rejected = list.length - details.length;
    for (let i = 0; i < details.length; i += 50) {
      const chunk = details.slice(i, i + 50);
      const res = await Promise.allSettled(chunk.map((d) => ses.cookies.set(d)));
      for (const r of res) { if (r.status === 'fulfilled') imported++; else rejected++; }
      progress('cookies', Math.min(i + 50, details.length), details.length);
    }
    try { await ses.cookies.flushStore(); } catch { /* scritto comunque al prossimo flush */ }
    return { imported, rejected };
  }

  async function runImport(arg) {
    const { browser, profile } = resolve(arg);
    const serviceId = str(arg?.targetServiceId, 64);
    targetService(serviceId);
    const what = { bookmarks: !!arg?.what?.bookmarks, history: !!arg?.what?.history, cookies: !!arg?.what?.cookies };
    const chromium = browser.family === 'chromium';
    const reader = chromium ? mod('chromium') : mod('firefox');
    const result = {
      source: browser.browser, sourceName: browser.name, family: browser.family, serviceId,
      bookmarks: [], bookmarksCount: 0, historyCount: 0, historyAvailable: true,
      cookies: { imported: 0, skipped: 0, reason: null, appBound: 0 }, errors: {},
    };

    if (what.bookmarks) {
      progress('bookmarks');
      try {
        result.bookmarks = await reader.readBookmarks(profile.path, labels());
        result.bookmarksCount = result.bookmarks.length;
      } catch (err) { result.errors.bookmarks = errCode(err); }
    }

    if (what.history) {
      progress('history');
      const api = ctx.use('browser');
      if (!api || typeof api.addHistory !== 'function') {
        result.historyAvailable = false;
        result.errors.history = 'unavailable';
      } else {
        try {
          const entries = await reader.readHistory(profile.path);
          const n = await api.addHistory(serviceId, entries);
          result.historyCount = Number.isFinite(n) ? n : entries.length;
        } catch (err) { result.errors.history = errCode(err); }
      }
    }

    if (what.cookies) {
      progress('cookies');
      try {
        let list = [];
        let skipped = 0;
        if (chromium) {
          const ls = reader.readLocalState(browser.root);
          let key = null;
          let keyError = false;
          // la chiave serve solo se ci sono cookie "v10" (prima di Chrome 127 o browser senza cifratura app-bound)
          const counts = await reader.countCookies(profile.path);
          if (counts.legacy > 0) {
            try { key = await mod('dpapi').chromiumV10Key(ls); } catch { keyError = true; }
          }
          const { cookies, stats } = await reader.readCookies(profile.path, key);
          list = cookies;
          skipped = stats.appBound + stats.failed;
          result.cookies.appBound = stats.appBound;
          if (stats.appBound) result.cookies.reason = 'app-bound';
          else if (keyError || stats.failed) result.cookies.reason = 'decrypt';
        } else {
          const { cookies } = await reader.readCookies(profile.path);
          list = cookies;
        }
        const ses = ctx.session.fromPartition(ctx.partitionFor(serviceId));
        const { imported, rejected } = await setCookies(ses, list);
        result.cookies.imported = imported;
        result.cookies.skipped = skipped + rejected;
        if (!list.length && !result.cookies.reason) result.cookies.reason = 'none';
      } catch (err) {
        const code = errCode(err);
        // file bloccato da un browser con cifratura app-bound: i cookie non sarebbero leggibili comunque
        result.cookies.reason = code === 'busy' && chromium && hasAppBound(browser) ? 'app-bound' : code;
        if (result.cookies.reason !== 'app-bound') result.errors.cookies = code;
      }
    }
    progress('done');
    return result;
  }

  ctx.ipcMain.handle('feat:browser-import:run', async (_e, arg) => {
    if (ctx.isLocked()) throw new Error('App bloccata');
    if (running) throw new Error('Importazione già in corso');
    running = true;
    try {
      return await runImport(arg);
    } finally {
      running = false;
    }
  });
};
