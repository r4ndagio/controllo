'use strict';
/**
 * Lettura di preferiti, cronologia (places.sqlite) e cookie (cookies.sqlite) di Firefox.
 * Solo lettura, sempre su copie temporanee. I cookie di Firefox non sono cifrati.
 */
const fs = require('fs');
const path = require('path');
const { withDatabase, all, hasTable, columns } = require('./sqlite');
const { cleanUrl, cleanTitle, HISTORY_DAYS, HISTORY_CAP, BOOKMARK_CAP } = require('./common');

const ROOTS = { 'toolbar_____': 'toolbar', 'menu________': 'menu', 'unfiled_____': 'unfiled', 'mobile______': 'mobile' };

/** moz_bookmarks + moz_places → [{ title, url, folder, path, added }] */
function bookmarksFromDb(db, labels = {}) {
  if (!hasTable(db, 'moz_bookmarks') || !hasTable(db, 'moz_places')) return [];
  const rows = all(db, `SELECT b.id, b.type, b.parent, b.position, b.title, b.guid, b.dateAdded AS added, p.url
    FROM moz_bookmarks b LEFT JOIN moz_places p ON p.id = b.fk ORDER BY b.parent, b.position`);
  const folders = new Map();
  for (const r of rows) if (r.type === 2) folders.set(r.id, r);
  const trailCache = new Map();
  // percorso delle cartelle; null = fuori dalle radici utili (es. etichette/tag)
  const trailOf = (id, depth = 0) => {
    if (trailCache.has(id)) return trailCache.get(id);
    const f = folders.get(id);
    let res = null;
    if (f && depth < 64) {
      if (ROOTS[f.guid]) res = [labels[ROOTS[f.guid]] || cleanTitle(f.title) || ROOTS[f.guid]];
      else if (f.guid === 'root________' || f.guid === 'tags________') res = null;
      else {
        const up = trailOf(f.parent, depth + 1);
        res = up ? [...up, cleanTitle(f.title) || '…'] : null;
      }
    }
    trailCache.set(id, res);
    return res;
  };
  const out = [];
  for (const r of rows) {
    if (r.type !== 1 || out.length >= BOOKMARK_CAP) continue;
    const url = cleanUrl(r.url);
    if (!url) continue;
    const trail = trailOf(r.parent);
    if (!trail) continue;
    const added = Number(r.added) ? Math.round(Number(r.added) / 1000) : 0;
    out.push({ title: cleanTitle(r.title) || url, url, folder: trail.join('/'), path: trail, added });
  }
  return out;
}

/** cronologia degli ultimi 90 giorni (massimo 5000 indirizzi) */
function historyFromDb(db, now = Date.now()) {
  if (!hasTable(db, 'moz_places')) return [];
  const cols = columns(db, 'moz_places');
  const since = (now - HISTORY_DAYS * 86400000) * 1000; // microsecondi dal 1970
  const hidden = cols.has('hidden') ? 'AND hidden = 0' : '';
  const rows = all(db, `SELECT url, title, visit_count AS visits, last_visit_date AS t FROM moz_places
    WHERE last_visit_date > ? ${hidden} ORDER BY last_visit_date DESC LIMIT ?`, [since, HISTORY_CAP * 2]);
  const out = [];
  for (const r of rows) {
    const url = cleanUrl(r.url);
    if (!url) continue;
    out.push({ url, title: cleanTitle(r.title), ts: Math.round(Number(r.t) / 1000), visits: Math.max(1, Number(r.visits) || 1) });
    if (out.length >= HISTORY_CAP) break;
  }
  return out;
}

// sameSite di Firefox: 0 = None, 1 = Lax, 2 = Strict (altri valori: non impostato)
function mapSameSite(v, secure) {
  if (v === 1) return 'lax';
  if (v === 2) return 'strict';
  if (v === 0) return secure ? 'no_restriction' : 'unspecified';
  return 'unspecified';
}

/** scadenza in secondi (le versioni recenti di Firefox la salvano in millisecondi) */
function expirySeconds(v) {
  const n = Number(v) || 0;
  return n > 1e11 ? Math.floor(n / 1000) : n;
}

function cookiesFromDb(db, now = Date.now()) {
  const stats = { total: 0, expired: 0, containers: 0 };
  const cookies = [];
  if (!hasTable(db, 'moz_cookies')) return { cookies, stats };
  const cols = columns(db, 'moz_cookies');
  const sel = ['name', 'value', 'host', 'path', 'expiry', 'isSecure', 'isHttpOnly']
    .concat(['sameSite', 'originAttributes'].filter((c) => cols.has(c)));
  const nowSec = now / 1000;
  const st = db.prepare(`SELECT ${sel.join(', ')} FROM moz_cookies`);
  try {
    while (st.step()) {
      const r = st.getAsObject();
      stats.total++;
      const exp = expirySeconds(r.expiry);
      if (exp && exp <= nowSec) { stats.expired++; continue; }
      // cookie delle "schede contenitore" o partizionati: non appartengono alla sessione normale
      if (r.originAttributes) { stats.containers++; continue; }
      const secure = !!r.isSecure;
      cookies.push({
        host: String(r.host || ''),
        name: String(r.name ?? ''),
        value: String(r.value ?? ''),
        path: String(r.path || '/') || '/',
        secure,
        httpOnly: !!r.isHttpOnly,
        sameSite: mapSameSite(r.sameSite == null ? -1 : Number(r.sameSite), secure),
        expires: exp || null,
      });
    }
  } finally {
    st.free();
  }
  return { cookies, stats };
}

function placesFile(profilePath) {
  const f = path.join(profilePath, 'places.sqlite');
  return fs.existsSync(f) ? f : null;
}

function cookiesFile(profilePath) {
  const f = path.join(profilePath, 'cookies.sqlite');
  return fs.existsSync(f) ? f : null;
}

async function readPlaces(profilePath, fn) {
  const f = placesFile(profilePath);
  return f ? withDatabase(f, fn) : null;
}

async function readBookmarks(profilePath, labels) {
  return (await readPlaces(profilePath, (db) => bookmarksFromDb(db, labels))) || [];
}

async function readHistory(profilePath, now) {
  return (await readPlaces(profilePath, (db) => historyFromDb(db, now))) || [];
}

async function readCookies(profilePath, now) {
  const f = cookiesFile(profilePath);
  if (!f) return { cookies: [], stats: { total: 0, expired: 0, containers: 0 } };
  return withDatabase(f, (db) => cookiesFromDb(db, now));
}

module.exports = { bookmarksFromDb, historyFromDb, cookiesFromDb, readPlaces, readBookmarks, readHistory, readCookies, placesFile, cookiesFile, expirySeconds };
