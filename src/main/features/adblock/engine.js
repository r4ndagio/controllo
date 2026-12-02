'use strict';
/**
 * Motore di blocco condiviso: un solo motore per tutta l'app.
 *  - all'avvio non fa nulla: si carica alla prima richiesta (ensure)
 *  - cache su disco: <userData>/adblock/engine-<livello>.bin (motore serializzato, ~15 ms per caricarlo)
 *  - liste grezze in <userData>/adblock/lists/<id>.txt, aggiornate ogni 24 ore in background
 *  - l'analisi delle liste gira in un processo separato (utilityProcess) per non bloccare l'interfaccia
 */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const L = require('./lists');

const DAY = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT = 45000;
const BUILD_TIMEOUT = 180000;

function createEngineManager(ctx, { onChange, log = () => {} } = {}) {
  const dir = path.join(ctx.userData, 'adblock');
  const listDir = path.join(dir, 'lists');
  const metaFile = path.join(dir, 'meta.json');

  let meta = null; // { lists: { id: { fetchedAt, etag, lastModified, bytes } }, engines: { level: { builtAt, recipe, info } }, lastCheck }
  let engine = null; // ElectronBlocker / FiltersEngine
  let engineLevel = null;
  let popupHosts = new Set();
  let loadMs = null;
  let pending = null; // Promise in corso (caricamento o costruzione)
  let wanted = null; // livello richiesto
  let status = { state: 'idle', error: null }; // idle | loading | downloading | building | ready | error

  const setStatus = (state, error = null) => { status = { state, error }; onChange?.('engine'); };

  // "ricetta": se cambiano liste, regole extra o ambiente, il motore in cache va ricostruito
  const recipeOf = (level) => crypto.createHash('sha1')
    .update(JSON.stringify([L.listsFor(level), L.EXTRA_RULES, L.ENV, require('@ghostery/adblocker').ENGINE_VERSION]))
    .digest('hex').slice(0, 16);

  function readMeta() {
    if (meta) return meta;
    try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { meta = {}; }
    meta.lists = meta.lists || {};
    meta.engines = meta.engines || {};
    return meta;
  }
  function writeMeta() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(`${metaFile}.tmp`, JSON.stringify(meta));
      fs.renameSync(`${metaFile}.tmp`, metaFile);
    } catch (err) { log('meta', err.message); }
  }

  const engineFile = (level) => path.join(dir, `engine-${level}.bin`);
  const popupFile = (level) => path.join(dir, `popups-${level}.json`);

  async function loadCached(level) {
    const m = readMeta().engines[level];
    if (!m || m.recipe !== recipeOf(level)) return false;
    try {
      const buf = await fs.promises.readFile(engineFile(level));
      const t = Date.now();
      const { ElectronBlocker } = require('@ghostery/adblocker-electron');
      const eng = ElectronBlocker.deserialize(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
      loadMs = Date.now() - t;
      let hosts = [];
      try { hosts = JSON.parse(await fs.promises.readFile(popupFile(level), 'utf8')); } catch { /* facoltativo */ }
      install(eng, level, hosts);
      log(`motore "${level}" caricato dalla cache in ${loadMs} ms (${Math.round(buf.length / 1024)} KB)`);
      return true;
    } catch (err) {
      log('cache non valida', err.message);
      return false;
    }
  }

  function install(eng, level, hosts) {
    engine = eng;
    engineLevel = level;
    popupHosts = new Set(Array.isArray(hosts) ? hosts : []);
    setStatus('ready');
  }

  // ------------------------------------------------------------ download
  async function fetchText(urls, prev) {
    let lastErr = null;
    for (const url of urls) {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT);
      try {
        const headers = {};
        if (prev && prev.url === url && prev.etag) headers['If-None-Match'] = prev.etag;
        if (prev && prev.url === url && prev.lastModified) headers['If-Modified-Since'] = prev.lastModified;
        const res = await ctx.net.fetch(url, { headers, signal: ac.signal, cache: 'no-store' });
        if (res.status === 304) return { notModified: true, url };
        if (!res.ok) { lastErr = new Error(`HTTP ${res.status}`); continue; }
        const text = await res.text();
        if (text.length < 20 || /^\s*</.test(text)) { lastErr = new Error('contenuto non valido'); continue; }
        return { text, url, etag: res.headers.get('etag') || '', lastModified: res.headers.get('last-modified') || '' };
      } catch (err) {
        lastErr = err;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastErr || new Error('download non riuscito');
  }

  const listPath = (id) => path.join(listDir, `${id}.txt`);
  const hasList = (id) => fs.existsSync(listPath(id));

  /** scarica (se serve) le liste del livello; ritorna true se qualcosa è cambiato */
  async function downloadLists(level, force) {
    readMeta();
    fs.mkdirSync(listDir, { recursive: true });
    const ids = [...L.listsFor(level), '__resources'];
    let changed = false;
    let failures = 0;
    // pochi download alla volta
    const queue = ids.slice();
    const worker = async () => {
      while (queue.length) {
        const id = queue.shift();
        const def = id === '__resources' ? L.RESOURCES : L.LISTS[id];
        const prev = meta.lists[id];
        const fresh = prev && hasList(id) && Date.now() - (prev.fetchedAt || 0) < DAY;
        if (fresh && !force) continue;
        try {
          const r = await fetchText(def.urls, hasList(id) ? prev : null);
          if (r.notModified) {
            meta.lists[id] = { ...prev, fetchedAt: Date.now() };
          } else {
            await fs.promises.writeFile(listPath(id), r.text);
            meta.lists[id] = { fetchedAt: Date.now(), url: r.url, etag: r.etag, lastModified: r.lastModified, bytes: r.text.length };
            changed = true;
          }
        } catch (err) {
          if (!def.optional) failures += 1;
          log(`lista ${id}:`, err.message);
        }
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    meta.lastCheck = Date.now();
    writeMeta();
    return { changed, failures };
  }

  // ------------------------------------------------------------ costruzione
  function runBuilder(payload) {
    const builderPath = path.join(__dirname, 'builder.js');
    const { utilityProcess } = ctx.electron;
    if (!utilityProcess) return Promise.resolve(require('./builder').build(payload));
    return new Promise((resolve, reject) => {
      let child;
      try {
        child = utilityProcess.fork(builderPath, [], { serviceName: 'CONTROLLO adblock', stdio: 'ignore' });
      } catch (err) {
        // ripiego: nello stesso processo (blocca per ~0,5 s)
        try { resolve(require('./builder').build(payload)); } catch (e) { reject(e); }
        return;
      }
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; try { child.kill(); } catch { /* ignore */ } reject(new Error('costruzione troppo lenta')); } }, BUILD_TIMEOUT);
      child.on('message', (res) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (res && res.ok) resolve(res); else reject(new Error((res && res.error) || 'costruzione non riuscita'));
      });
      child.on('exit', (code) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error(`processo terminato (${code})`));
      });
      child.on('spawn', () => child.postMessage(payload));
    });
  }

  async function build(level) {
    const ids = L.listsFor(level).filter(hasList);
    if (!ids.length) throw new Error('nessuna lista disponibile');
    const lists = await Promise.all(ids.map(async (id) => ({ id, text: await fs.promises.readFile(listPath(id), 'utf8') })));
    let resources = null;
    try { resources = await fs.promises.readFile(listPath('__resources'), 'utf8'); } catch { /* niente scriptlet */ }
    setStatus('building');
    const t = Date.now();
    const res = await runBuilder({ lists, resources, env: L.ENV, extra: [...L.EXTRA_RULES.standard, ...(L.rank(level) >= 2 ? L.EXTRA_RULES.aggressive : []), ...(L.rank(level) >= 3 ? L.EXTRA_RULES.max : [])] });
    const buildMs = Date.now() - t;
    const bytes = Buffer.from(res.engine.buffer, res.engine.byteOffset, res.engine.byteLength);
    fs.mkdirSync(dir, { recursive: true });
    await fs.promises.writeFile(`${engineFile(level)}.tmp`, bytes);
    await fs.promises.rename(`${engineFile(level)}.tmp`, engineFile(level));
    await fs.promises.writeFile(popupFile(level), JSON.stringify(res.popupHosts));
    readMeta().engines[level] = { builtAt: Date.now(), recipe: recipeOf(level), info: { ...res.info, buildMs, lists: ids.length } };
    writeMeta();
    const { ElectronBlocker } = require('@ghostery/adblocker-electron');
    const t2 = Date.now();
    const eng = ElectronBlocker.deserialize(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    loadMs = Date.now() - t2;
    log(`motore "${level}" costruito in ${buildMs} ms (${ids.length} liste, ${Math.round(bytes.length / 1024)} KB), caricato in ${loadMs} ms`);
    return { eng, hosts: res.popupHosts };
  }

  /** scarica + ricostruisce; se il livello richiesto cambia nel frattempo, il risultato vale comunque per la cache */
  async function refresh(level, { force = false } = {}) {
    setStatus('downloading');
    const { changed, failures } = await downloadLists(level, force);
    const m = readMeta().engines[level];
    const needBuild = changed || !m || m.recipe !== recipeOf(level) || !fs.existsSync(engineFile(level));
    if (!needBuild) {
      m.builtAt = Date.now();
      writeMeta();
      if (engineLevel !== level) await loadCached(level);
      else setStatus('ready');
      return { changed: false, failures };
    }
    const { eng, hosts } = await build(level);
    if (wanted === level) install(eng, level, hosts);
    else setStatus(engine ? 'ready' : 'idle');
    return { changed: true, failures };
  }

  /** garantisce un motore per il livello (dalla cache, oppure lo costruisce) */
  function ensure(level) {
    wanted = level;
    if (level === 'off') return Promise.resolve(null);
    if (engine && engineLevel === level) return Promise.resolve(engine);
    if (pending) return pending.then(() => (wanted === level && engineLevel !== level ? ensure(level) : engine));
    pending = (async () => {
      try {
        if (!engine) setStatus('loading');
        if (await loadCached(level)) {
          scheduleCheck(30000);
          return engine;
        }
        await refresh(level);
        scheduleCheck(60 * 60 * 1000);
        return engine;
      } catch (err) {
        log('motore', err.message);
        setStatus('error', err.message);
        return engine;
      } finally {
        pending = null;
      }
    })();
    return pending;
  }

  /** aggiornamento manuale ("Aggiorna ora") */
  async function updateNow() {
    const level = wanted && wanted !== 'off' ? wanted : 'aggressive';
    if (pending) await pending.catch(() => {});
    pending = refresh(level, { force: true })
      .catch((err) => { setStatus('error', err.message); throw err; })
      .finally(() => { pending = null; });
    return pending;
  }

  // ---- controllo periodico (ogni ora verifica se sono passate 24 ore)
  let checkTimer = null;
  let hourly = null;
  function scheduleCheck(delay) {
    clearTimeout(checkTimer);
    checkTimer = setTimeout(maybeRefresh, delay);
    checkTimer.unref?.();
    if (!hourly) {
      hourly = setInterval(maybeRefresh, 60 * 60 * 1000);
      hourly.unref?.();
    }
  }
  function maybeRefresh() {
    const level = wanted;
    if (!level || level === 'off' || pending) return;
    const m = readMeta().engines[level];
    if (m && Date.now() - (m.builtAt || 0) < DAY) return;
    pending = refresh(level).catch((err) => { log('aggiornamento', err.message); setStatus(engine ? 'ready' : 'error', err.message); })
      .finally(() => { pending = null; });
  }

  function info() {
    const m = readMeta();
    const e = engineLevel ? m.engines[engineLevel] : null;
    return {
      state: status.state,
      error: status.error,
      level: engineLevel,
      builtAt: e ? e.builtAt : null,
      lastCheck: m.lastCheck || null,
      loadMs,
      buildMs: e && e.info ? e.info.buildMs : null,
      bytes: e && e.info ? e.info.bytes : null,
      lists: e && e.info ? e.info.lists : null,
      rules: e && e.info ? e.info.rules : null,
      popupRules: popupHosts.size,
    };
  }

  function dispose() {
    clearTimeout(checkTimer);
    clearInterval(hourly);
    hourly = null;
  }

  return {
    ensure,
    updateNow,
    get: () => engine,
    level: () => engineLevel,
    popupHosts: () => popupHosts,
    info,
    dispose,
  };
}

module.exports = { createEngineManager };
