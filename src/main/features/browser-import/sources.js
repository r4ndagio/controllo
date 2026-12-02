'use strict';
/**
 * Rileva i browser installati su questo PC e i loro profili (solo lettura).
 * Famiglia Chromium: "User Data\<Profilo>" con i nomi in "Local State".
 * Firefox: profiles.ini in %APPDATA%\Mozilla\Firefox.
 */
const fs = require('fs');
const path = require('path');

const LOCAL = process.env.LOCALAPPDATA || '';
const ROAMING = process.env.APPDATA || '';

/** browser supportati. single: un solo profilo nella cartella stessa (Opera) */
const CHROMIUM = [
  { id: 'chrome', name: 'Google Chrome', dir: () => path.join(LOCAL, 'Google', 'Chrome', 'User Data') },
  { id: 'edge', name: 'Microsoft Edge', dir: () => path.join(LOCAL, 'Microsoft', 'Edge', 'User Data') },
  { id: 'brave', name: 'Brave', dir: () => path.join(LOCAL, 'BraveSoftware', 'Brave-Browser', 'User Data') },
  { id: 'vivaldi', name: 'Vivaldi', dir: () => path.join(LOCAL, 'Vivaldi', 'User Data') },
  { id: 'opera', name: 'Opera', dir: () => path.join(ROAMING, 'Opera Software', 'Opera Stable'), single: true },
  { id: 'operagx', name: 'Opera GX', dir: () => path.join(ROAMING, 'Opera Software', 'Opera GX Stable'), single: true },
  { id: 'chromium', name: 'Chromium', dir: () => path.join(LOCAL, 'Chromium', 'User Data') },
];

const FIREFOX = { id: 'firefox', name: 'Mozilla Firefox', dir: () => path.join(ROAMING, 'Mozilla', 'Firefox') };

const exists = (p) => { try { fs.accessSync(p); return true; } catch { return false; } };
const isDir = (p) => { try { return fs.statSync(p).isDirectory(); } catch { return false; } };

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, '')); } catch { return null; }
}

/** un profilo è utile se ha almeno uno dei file che sappiamo leggere */
function chromiumProfileHasData(p) {
  return ['Bookmarks', 'History', path.join('Network', 'Cookies'), 'Cookies'].some((f) => exists(path.join(p, f)));
}

function detectChromium(def) {
  const root = def.dir();
  if (!isDir(root)) return null;
  const localState = readJson(path.join(root, 'Local State')) || {};
  const profiles = [];
  if (def.single) {
    if (chromiumProfileHasData(root)) profiles.push({ id: 'Default', name: 'Predefinito', path: root });
    const side = path.join(root, '_side_profiles');
    if (isDir(side)) {
      for (const d of fs.readdirSync(side)) {
        const p = path.join(side, d);
        if (isDir(p) && chromiumProfileHasData(p)) profiles.push({ id: `_side_profiles/${d}`, name: d, path: p });
      }
    }
  } else {
    const cache = localState?.profile?.info_cache || {};
    const ids = new Set(Object.keys(cache));
    // profili presenti su disco ma non elencati (Local State mancante o vecchio)
    try {
      for (const d of fs.readdirSync(root)) if (/^(Default|Profile \d+)$/.test(d)) ids.add(d);
    } catch { /* cartella non leggibile */ }
    for (const id of ids) {
      if (!/^[^\\/:*?"<>|]{1,80}$/.test(id) || id === '.' || id === '..') continue;
      const p = path.join(root, id);
      if (!isDir(p) || !chromiumProfileHasData(p)) continue;
      const info = cache[id] || {};
      const name = String(info.name || info.gaia_name || (id === 'Default' ? 'Predefinito' : id)).slice(0, 80);
      profiles.push({ id, name, path: p, lastUsed: localState?.profile?.last_used === id });
    }
    profiles.sort((a, b) => (b.lastUsed - a.lastUsed) || a.id.localeCompare(b.id, 'en', { numeric: true }));
  }
  if (!profiles.length) return null;
  return { browser: def.id, name: def.name, family: 'chromium', root, profiles };
}

/** profiles.ini → [{ Name, Path, IsRelative, Default }] */
function parseIni(text) {
  const sections = [];
  let cur = null;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(';') || line.startsWith('#')) continue;
    const m = line.match(/^\[(.+)\]$/);
    if (m) { cur = { _section: m[1] }; sections.push(cur); continue; }
    const i = line.indexOf('=');
    if (cur && i > 0) cur[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return sections;
}

function detectFirefox() {
  const root = FIREFOX.dir();
  const ini = path.join(root, 'profiles.ini');
  if (!exists(ini)) return null;
  let sections;
  try { sections = parseIni(fs.readFileSync(ini, 'utf8')); } catch { return null; }
  const installDefaults = new Set(sections.filter((s) => /^Install/i.test(s._section) && s.Default).map((s) => s.Default));
  const profiles = [];
  for (const s of sections) {
    if (!/^Profile\d+$/i.test(s._section) || !s.Path) continue;
    const rel = s.IsRelative !== '0';
    const p = rel ? path.join(root, ...s.Path.split(/[\\/]/)) : s.Path;
    if (!isDir(p)) continue;
    if (!exists(path.join(p, 'places.sqlite')) && !exists(path.join(p, 'cookies.sqlite'))) continue;
    profiles.push({
      id: s.Path.replace(/\\/g, '/').slice(0, 200),
      name: String(s.Name || path.basename(p)).slice(0, 80),
      path: p,
      lastUsed: installDefaults.has(s.Path) || s.Default === '1',
    });
  }
  profiles.sort((a, b) => b.lastUsed - a.lastUsed);
  if (!profiles.length) return null;
  return { browser: FIREFOX.id, name: FIREFOX.name, family: 'firefox', root, profiles };
}

/** tutti i browser trovati, con i profili (percorsi inclusi: restano nel processo principale) */
function detectAll() {
  const out = [];
  for (const def of CHROMIUM) {
    try { const r = detectChromium(def); if (r) out.push(r); } catch { /* ignora */ }
  }
  try { const f = detectFirefox(); if (f) out.push(f); } catch { /* ignora */ }
  return out;
}

/** risolve sorgente e profilo scelti dall'interfaccia (mai un percorso arbitrario) */
function resolveProfile(source, profileId) {
  const b = detectAll().find((x) => x.browser === source);
  const p = b?.profiles.find((x) => x.id === profileId);
  return b && p ? { browser: b, profile: p } : null;
}

module.exports = { detectAll, resolveProfile, parseIni, CHROMIUM, FIREFOX };
