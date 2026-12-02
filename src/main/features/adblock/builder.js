'use strict';
/**
 * Costruzione del motore di blocco a partire dal testo delle liste.
 * Gira in un processo separato (utilityProcess) così l'analisi di ~150.000 regole non blocca
 * l'interfaccia; si può usare anche direttamente da Node (test).
 *
 * Ingresso: { lists: [{ id, text }], resources: string|null, env: {}, extra: [regole] }
 * Uscita:   { ok, engine: Uint8Array, popupHosts: [host], popupExceptions: [host], info: {...} }
 */

const HOST_POPUP_RE = /^(@@)?\|\|([a-z0-9][a-z0-9.-]*[a-z0-9])\^?\$([a-z0-9,~=_-]+)$/i;
const POPUP_OPTS_OK = new Set(['popup', 'third-party', '3p', 'all', 'important']);

/** estrae le regole "$popup" legate a un dominio (il motore non le gestisce: le usiamo per i popup) */
function extractPopupHosts(text, hosts, exceptions) {
  let i = text.indexOf('popup');
  while (i !== -1) {
    const start = text.lastIndexOf('\n', i) + 1;
    let end = text.indexOf('\n', i);
    if (end === -1) end = text.length;
    const line = text.slice(start, end).trim();
    const m = HOST_POPUP_RE.exec(line);
    if (m) {
      const opts = m[3].toLowerCase().split(',');
      if (opts.includes('popup') && opts.every((o) => POPUP_OPTS_OK.has(o))) {
        (m[1] ? exceptions : hosts).add(m[2].toLowerCase());
      }
    }
    i = text.indexOf('popup', end);
  }
}

/** numero (approssimato) di regole: righe non vuote che non sono commenti */
function countRules(parts) {
  let n = 0;
  for (const text of parts) {
    for (const line of text.split('\n')) {
      const c = line.charCodeAt(0);
      if (line.length > 1 && c !== 33 /* ! */ && c !== 91 /* [ */) n += 1;
    }
  }
  return n;
}

function build({ lists = [], resources = null, env = {}, extra = [] } = {}) {
  const { FiltersEngine } = require('@ghostery/adblocker');
  const t0 = Date.now();
  const popupHosts = new Set();
  const popupExceptions = new Set();
  const parts = [];
  for (const l of lists) {
    if (!l || typeof l.text !== 'string') continue;
    // "!#include" non è supportato dal motore: le liste incluse sono scaricate a parte
    parts.push(l.text);
    extractPopupHosts(l.text, popupHosts, popupExceptions);
  }
  parts.push(extra.join('\n'));
  const engine = FiltersEngine.parse(parts.join('\n'), {
    loadPreprocessors: true,
    loadCosmeticFilters: true,
    loadNetworkFilters: true,
    loadCSPFilters: true,
    loadGenericCosmeticsFilters: true,
    loadExtendedSelectors: false,
    enableMutationObserver: true,
    enableHtmlFiltering: false,
    guessRequestTypeFromUrl: false,
    integrityCheck: true,
  });
  engine.updateEnv(new Map(Object.entries(env)));
  if (resources) {
    try { engine.updateResources(resources, String(resources.length)); } catch (err) { /* risorse non valide: niente scriptlet */ }
  }
  const t1 = Date.now();
  const buf = engine.serialize();
  for (const h of popupExceptions) popupHosts.delete(h);
  return {
    ok: true,
    engine: buf,
    popupHosts: Array.from(popupHosts),
    popupExceptions: Array.from(popupExceptions),
    info: {
      parseMs: t1 - t0,
      serializeMs: Date.now() - t1,
      bytes: buf.length,
      rules: countRules(parts),
    },
  };
}

module.exports = { build, extractPopupHosts };

// ---- come processo separato (utilityProcess.fork)
if (process.parentPort) {
  process.parentPort.on('message', (e) => {
    const msg = e.data || {};
    try {
      const res = build(msg);
      process.parentPort.postMessage(res);
    } catch (err) {
      process.parentPort.postMessage({ ok: false, error: String(err && err.message || err) });
    }
    // un processo per costruzione: si chiude da solo
    setTimeout(() => process.exit(0), 50);
  });
}
