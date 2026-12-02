'use strict';
/**
 * Cronologia locale del browser: una voce per indirizzo (ultima visita, numero di visite, titolo, icona).
 * Max 5000 indirizzi per profilo; scrittura su file ritardata (debounce) e atomica.
 */
const fs = require('fs');

const CAP = 5000;
const ID_RE = /^[a-z0-9-]{1,64}$/i;
const isWeb = (u) => typeof u === 'string' && /^https?:\/\//i.test(u) && u.length <= 4096;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const SEARCH_URL = /[?&](q|query|search_query|p)=/i;

function createHistory(file) {
  let H = null; // Map serviceId → Map url → { u, t, f, ts, n }
  let timer = null;

  function load() {
    if (H) return;
    H = new Map();
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      for (const [sid, arr] of Object.entries(raw.services || {})) {
        if (!ID_RE.test(sid) || !Array.isArray(arr)) continue;
        const m = new Map();
        arr.filter((e) => e && isWeb(e.u)).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0)).slice(-CAP).forEach((e) => {
          m.set(e.u, { u: e.u, t: String(e.t || '').slice(0, 300), f: isWeb(e.f) ? e.f : '', ts: Number(e.ts) || 0, n: Math.max(1, Number(e.n) || 1) });
        });
        H.set(sid, m);
      }
    } catch { /* primo avvio o file non leggibile */ }
  }

  function of(sid) {
    load();
    if (!H.has(sid)) H.set(sid, new Map());
    return H.get(sid);
  }

  function flush() {
    clearTimeout(timer);
    timer = null;
    if (!H) return;
    const out = { version: 1, services: {} };
    for (const [sid, m] of H) if (m.size) out.services[sid] = [...m.values()].map(({ u, t, f, ts, n }) => ({ u, t, f, ts, n }));
    try {
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(out));
      fs.renameSync(tmp, file);
    } catch (err) { console.warn('[browser] cronologia', err.message); }
  }
  const saveSoon = () => { clearTimeout(timer); timer = setTimeout(flush, 4000); };

  function trim(m) {
    if (m.size <= CAP + 50) return;
    const keep = [...m.values()].sort((a, b) => a.ts - b.ts).slice(-CAP);
    m.clear();
    keep.forEach((e) => m.set(e.u, e));
  }

  function visit(sid, url, title, opts = {}) {
    if (!isWeb(url)) return;
    const m = of(sid);
    const e = m.get(url);
    const ts = Date.now();
    if (e) {
      if (!opts.soft) e.n += 1;
      e.ts = ts;
      if (title) e.t = String(title).slice(0, 300);
      m.delete(url);
      m.set(url, e);
    } else {
      m.set(url, { u: url, t: String(title || '').slice(0, 300), f: '', ts, n: 1 });
      trim(m);
    }
    saveSoon();
  }

  function update(sid, url, patch) {
    if (!isWeb(url)) return;
    const e = of(sid).get(url);
    if (!e) return;
    if (patch.t != null) e.t = String(patch.t).slice(0, 300);
    if (patch.f != null) e.f = patch.f;
    e._k = null;
    saveSoon();
  }

  function importEntries(sid, entries) {
    const m = of(sid);
    let added = 0;
    for (const x of entries.slice(0, 20000)) {
      if (!x || !isWeb(x.url)) continue;
      const ts = Math.min(Date.now(), Number(x.ts) || Date.now());
      const e = m.get(x.url);
      if (e) {
        if (!e.t && x.title) e.t = String(x.title).slice(0, 300);
        continue;
      }
      m.set(x.url, { u: x.url, t: String(x.title || '').slice(0, 300), f: '', ts, n: Math.max(1, Math.min(1000, Number(x.visits) || 1)) });
      added += 1;
    }
    if (m.size > CAP) {
      const keep = [...m.values()].sort((a, b) => a.ts - b.ts).slice(-CAP);
      m.clear();
      keep.forEach((e) => m.set(e.u, e));
    }
    saveSoon();
    return added;
  }

  const key = (e) => (e._k ||= norm(`${e.t} ${e.u.replace(/^https?:\/\/(www\.)?/i, '')}`));

  /** ricerca su uno o più profili (null = tutti) */
  function search(sids, q, limit = 8) {
    load();
    const words = norm(q).split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const now = Date.now();
    const out = [];
    for (const [sid, m] of H) {
      if (sids && !sids.includes(sid)) continue;
      for (const e of m.values()) {
        const k = key(e);
        if (!words.every((w) => k.includes(w))) continue;
        const bare = e.u.replace(/^https?:\/\/(www\.)?/i, '').toLowerCase();
        let score = Math.log2(1 + e.n) * 2 - (now - e.ts) / (7 * 864e5);
        if (bare.startsWith(words[0])) score += 8;
        if (hostOf(e.u).startsWith(words[0])) score += 4;
        if (SEARCH_URL.test(e.u)) score -= 3;
        out.push({ sid, url: e.u, title: e.t, favicon: e.f, ts: e.ts, score });
      }
    }
    return out.sort((a, b) => b.score - a.score).slice(0, limit).map(({ score, ...r }) => r);
  }

  function list(sid, { q = '', offset = 0, limit = 150 } = {}) {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const all = [...of(sid).values()].filter((e) => !words.length || words.every((w) => key(e).includes(w)));
    all.sort((a, b) => b.ts - a.ts);
    return {
      total: all.length,
      items: all.slice(offset, offset + limit).map((e) => ({ url: e.u, title: e.t, favicon: e.f, ts: e.ts, visits: e.n })),
    };
  }

  function top(sid, n = 8) {
    const byHost = new Map();
    for (const e of of(sid).values()) {
      if (SEARCH_URL.test(e.u)) continue;
      const h = hostOf(e.u);
      if (!h) continue;
      const cur = byHost.get(h);
      if (!cur) byHost.set(h, { best: e, score: e.n });
      else {
        cur.score += e.n;
        if (e.n > cur.best.n) cur.best = e;
      }
    }
    return [...byHost.values()].sort((a, b) => b.score - a.score).slice(0, n)
      .map(({ best }) => ({ url: best.u, title: best.t, favicon: best.f }));
  }

  function remove(sid, url) {
    const ok = of(sid).delete(url);
    if (ok) saveSoon();
    return ok;
  }

  function clear(sid) {
    of(sid).clear();
    saveSoon();
  }

  return { visit, update, importEntries, search, list, top, remove, clear, flush };
}

module.exports = { createHistory };
