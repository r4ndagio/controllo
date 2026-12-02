'use strict';
/**
 * Lettura di preferiti, cronologia e cookie dei browser della famiglia Chromium
 * (Chrome, Edge, Brave, Opera, Vivaldi). Solo lettura, sempre su copie temporanee.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { withDatabase, all, hasTable, columns } = require('./sqlite');
const { cleanUrl, cleanTitle, HISTORY_DAYS, HISTORY_CAP, BOOKMARK_CAP } = require('./common');

// tempi Chromium: microsecondi dal 1601-01-01
const EPOCH_DELTA_US = 11644473600000000;
const toUnixMs = (us) => Math.round((Number(us) - EPOCH_DELTA_US) / 1000);
const fromUnixMs = (ms) => Math.round(ms * 1000 + EPOCH_DELTA_US);

const ROOT_KEYS = ['bookmark_bar', 'other', 'synced'];

/** Bookmarks (JSON) → [{ title, url, folder, path, added }] con le cartelle */
function parseBookmarks(json, labels = {}) {
  const out = [];
  const roots = json && json.roots ? json.roots : {};
  const walk = (node, trail) => {
    if (!node || out.length >= BOOKMARK_CAP) return;
    if (node.type === 'url') {
      const url = cleanUrl(node.url);
      if (!url) return;
      const added = node.date_added ? toUnixMs(node.date_added) : 0;
      out.push({ title: cleanTitle(node.name) || url, url, folder: trail.join('/'), path: trail.slice(), added: added > 0 ? added : 0 });
      return;
    }
    if (Array.isArray(node.children)) {
      for (const c of node.children) walk(c, c.type === 'folder' ? [...trail, cleanTitle(c.name) || '…'] : trail);
    }
  };
  for (const key of ROOT_KEYS) {
    const r = roots[key];
    if (r) walk(r, [labels[key] || cleanTitle(r.name) || key]);
  }
  return out;
}

function readBookmarks(profilePath, labels) {
  const file = path.join(profilePath, 'Bookmarks');
  if (!fs.existsSync(file)) return [];
  const json = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  return parseBookmarks(json, labels);
}

/** cronologia degli ultimi 90 giorni (massimo 5000 indirizzi, i più recenti) */
async function readHistory(profilePath, now = Date.now()) {
  const file = path.join(profilePath, 'History');
  if (!fs.existsSync(file)) return [];
  return withDatabase(file, (db) => historyFromDb(db, now));
}

function historyFromDb(db, now = Date.now()) {
  if (!hasTable(db, 'urls')) return [];
  const cols = columns(db, 'urls');
  const since = fromUnixMs(now - HISTORY_DAYS * 86400000);
  const hidden = cols.has('hidden') ? 'AND hidden = 0' : '';
  const rows = all(db, `SELECT url, title, visit_count AS visits, last_visit_time AS t FROM urls
    WHERE last_visit_time > ? ${hidden} ORDER BY last_visit_time DESC LIMIT ?`, [since, HISTORY_CAP * 2]);
  const out = [];
  for (const r of rows) {
    const url = cleanUrl(r.url);
    if (!url) continue;
    out.push({ url, title: cleanTitle(r.title), ts: toUnixMs(r.t), visits: Math.max(1, Number(r.visits) || 1) });
    if (out.length >= HISTORY_CAP) break;
  }
  return out;
}

function cookieFile(profilePath) {
  const a = path.join(profilePath, 'Network', 'Cookies');
  if (fs.existsSync(a)) return a;
  const b = path.join(profilePath, 'Cookies');
  return fs.existsSync(b) ? b : null;
}

const SAMESITE = { '-1': 'unspecified', 0: 'no_restriction', 1: 'lax', 2: 'strict' };

/** decifra un valore "v10" (AES-256-GCM); null se non riesce */
function decryptV10(enc, key, hostKey, stripHash) {
  try {
    const nonce = enc.subarray(3, 15);
    const tag = enc.subarray(enc.length - 16);
    const data = enc.subarray(15, enc.length - 16);
    const d = crypto.createDecipheriv('aes-256-gcm', key, nonce);
    d.setAuthTag(tag);
    let plain = Buffer.concat([d.update(data), d.final()]);
    // dal database versione 24 il valore è preceduto dallo SHA-256 del dominio
    if (stripHash && plain.length >= 32) {
      const h = crypto.createHash('sha256').update(String(hostKey)).digest();
      if (plain.subarray(0, 32).equals(h)) plain = plain.subarray(32);
    }
    return plain.toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Cookie Chromium. key: chiave v10 (o null). Restituisce i cookie importabili e il motivo
 * per cui gli altri vengono saltati. I cookie "v20" (cifratura app-bound) non si possono leggere.
 */
async function readCookies(profilePath, key, now = Date.now()) {
  const file = cookieFile(profilePath);
  const stats = { total: 0, expired: 0, appBound: 0, legacy: 0, failed: 0, partitioned: 0, plain: 0 };
  if (!file) return { cookies: [], stats };
  return withDatabase(file, (db) => cookiesFromDb(db, key, now, stats));
}

function cookiesFromDb(db, key, now, stats) {
  const cookies = [];
  if (!hasTable(db, 'cookies')) return { cookies, stats };
  const cols = columns(db, 'cookies');
  let version = 0;
  if (hasTable(db, 'meta')) {
    const v = all(db, "SELECT value FROM meta WHERE key = 'version'")[0];
    version = Number(v?.value) || 0;
  }
  const sel = ['host_key', 'name', 'value', 'encrypted_value', 'path', 'expires_utc', 'is_secure', 'is_httponly']
    .concat(['samesite', 'has_expires', 'is_persistent', 'top_frame_site_key'].filter((c) => cols.has(c)));
  const nowUs = fromUnixMs(now);
  const st = db.prepare(`SELECT ${sel.join(', ')} FROM cookies`);
  try {
    while (st.step()) {
      const r = st.getAsObject();
      stats.total++;
      const persistent = cols.has('has_expires') ? !!r.has_expires : (cols.has('is_persistent') ? !!r.is_persistent : Number(r.expires_utc) > 0);
      if (persistent && Number(r.expires_utc) <= nowUs) { stats.expired++; continue; }
      if (r.top_frame_site_key) { stats.partitioned++; continue; }
      const enc = r.encrypted_value instanceof Uint8Array ? Buffer.from(r.encrypted_value) : Buffer.alloc(0);
      let value = null;
      const prefix = enc.subarray(0, 3).toString('latin1');
      if (!enc.length) { value = String(r.value ?? ''); stats.plain++; }
      else if (prefix === 'v20') { stats.appBound++; continue; }
      else if (prefix === 'v10' || prefix === 'v11') {
        stats.legacy++;
        value = key ? decryptV10(enc, key, r.host_key, version >= 24) : null;
      }
      if (value == null) { stats.failed++; continue; }
      cookies.push({
        host: String(r.host_key || ''),
        name: String(r.name || ''),
        value,
        path: String(r.path || '/') || '/',
        secure: !!r.is_secure,
        httpOnly: !!r.is_httponly,
        sameSite: SAMESITE[String(r.samesite ?? -1)] || 'unspecified',
        expires: persistent ? Math.floor(toUnixMs(r.expires_utc) / 1000) : null,
      });
    }
  } finally {
    st.free();
  }
  return { cookies, stats };
}

/** conteggi veloci per la schermata "Cosa importare?" */
async function countCookies(profilePath, now = Date.now()) {
  const file = cookieFile(profilePath);
  const res = { total: 0, appBound: 0, legacy: 0, plain: 0 };
  if (!file) return res;
  return withDatabase(file, (db) => {
    if (!hasTable(db, 'cookies')) return res;
    const cols = columns(db, 'cookies');
    const nowUs = fromUnixMs(now);
    const live = cols.has('has_expires') ? '(has_expires = 0 OR expires_utc > ?)' : '(expires_utc = 0 OR expires_utc > ?)';
    const rows = all(db, `SELECT substr(encrypted_value, 1, 3) AS v, length(encrypted_value) AS n, COUNT(*) AS c
      FROM cookies WHERE ${live} GROUP BY v, n = 0`, [nowUs]);
    for (const r of rows) {
      const c = Number(r.c) || 0;
      res.total += c;
      const v = r.v instanceof Uint8Array ? Buffer.from(r.v).toString('latin1') : String(r.v || '');
      if (!Number(r.n)) res.plain += c;
      else if (v === 'v20') res.appBound += c;
      else if (v === 'v10' || v === 'v11') res.legacy += c;
    }
    return res;
  });
}

function readLocalState(root) {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'Local State'), 'utf8').replace(/^﻿/, '')); } catch { return null; }
}

module.exports = { parseBookmarks, readBookmarks, readHistory, historyFromDb, readCookies, cookiesFromDb, countCookies, readLocalState, decryptV10, cookieFile, toUnixMs, fromUnixMs };
