'use strict';
/**
 * Calendari ICS/iCal per "Oggi": scarica, interpreta (node-ical, caricato solo quando serve),
 * espande le ricorrenze dei prossimi 14 giorni e tiene una cache locale.
 * I link dei calendari sono segreti: restano qui, cifrati con safeStorage (DPAPI).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { fileURLToPath } = require('url');

const DAYS_AHEAD = 14;
const MAX_CALENDARS = 20;
const MAX_EVENTS_PER_CAL = 600;
const MAX_BYTES = 20 * 1024 * 1024;
const FETCH_TIMEOUT = 25000;

// link delle riunioni online (Google Meet, Microsoft Teams, Zoom, Webex, Whereby, Jitsi, GoTo)
const JOIN_RE = /https:\/\/(?:[a-z0-9-]+\.)*(?:meet\.google\.com\/[a-z]{3,}-[a-z]{3,}-[a-z]{3,}|meet\.google\.com\/lookup\/[^\s"'<>]+|teams\.microsoft\.com\/(?:l\/meetup-join|meet)\/[^\s"'<>]+|teams\.live\.com\/meet\/[^\s"'<>]+|zoom\.us\/(?:j|w|my|s|wc)\/[^\s"'<>]+|zoomgov\.com\/j\/[^\s"'<>]+|webex\.com\/(?:meet|join|[a-z0-9-]+\/j\.php|wbxmjs|[a-z0-9-]+\/e\.php)[^\s"'<>]*|whereby\.com\/[^\s"'<>]+|meet\.jit\.si\/[^\s"'<>]+|meet\.goto\.com\/[^\s"'<>]+|global\.gotomeeting\.com\/join\/[^\s"'<>]+)/i;

const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const cleanName = (s) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);

/** normalizza e valida il link inserito dall'utente */
function normalizeUrl(raw) {
  let s = String(raw || '').trim();
  if (!s || s.length > 4000) return null;
  if (/^[a-z]:\\/i.test(s)) { try { s = require('url').pathToFileURL(s).href; } catch { return null; } }
  s = s.replace(/^webcals?:\/\//i, 'https://');
  let u;
  try { u = new URL(s); } catch { return null; }
  if (u.protocol === 'https:' || u.protocol === 'http:') return u.href;
  if (u.protocol === 'file:' && /\.(ics|ical|ifb|icalendar)$/i.test(u.pathname)) return u.href;
  return null;
}

/** testo semplice da un valore node-ical (stringa o { val, params }) */
function txt(v) {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'object' && 'val' in v) return txt(v.val);
  return String(v);
}

/** le descrizioni (Google, Outlook) a volte contengono HTML: lo trasformiamo in testo */
function plain(s) {
  return String(s || '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]{0,500}>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function httpUrl(s) {
  try { const u = new URL(String(s || '').trim()); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
}

function findJoin(...texts) {
  for (const t of texts) {
    const m = String(t || '').match(JOIN_RE);
    if (m) return m[0].replace(/[).,;\]>]+$/, '');
  }
  return '';
}

function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** VEVENT → istanze (già filtrate nella finestra) in formato compatto per l'interfaccia */
function expandEvent(ical, ev, calId, from, to) {
  if (!ev || ev.type !== 'VEVENT' || !ev.start) return [];
  if (String(txt(ev.status)).toUpperCase() === 'CANCELLED') return [];
  // eventi singoli fuori finestra: scartati subito (i calendari di Google contengono anni di storia)
  if (!ev.rrule) {
    const s = +ev.start;
    const e = ev.end ? +ev.end : s;
    if (Number.isNaN(s) || s > +to || Math.max(e, s) < +from) return [];
  }
  let list;
  try {
    list = ical.expandRecurringEvent(ev, { from, to, expandOngoing: true, maxIterations: 20000 });
  } catch (err) {
    console.warn('[today] ricorrenza non espansa', err.message);
    return [];
  }
  const out = [];
  for (const inst of list) {
    const src = inst.event || ev;
    if (String(txt(src.status)).toUpperCase() === 'CANCELLED') continue;
    const start = inst.start ? +inst.start : NaN;
    if (Number.isNaN(start)) continue;
    const allDay = !!inst.isFullDay;
    let end = inst.end ? +inst.end : NaN;
    if (Number.isNaN(end) || end < start) end = allDay ? start + 86400000 : start;
    if (end <= +from && !(end === start && start >= +from)) continue;
    const xProps = Object.entries(src).filter(([k]) => /^x-/i.test(k)).map(([, v]) => txt(v)).join('\n');
    const location = plain(txt(src.location)).slice(0, 300);
    const rawDesc = txt(src.description);
    const description = plain(rawDesc).slice(0, 2000);
    const url = httpUrl(txt(src.url));
    const join = findJoin(xProps, location, url, rawDesc);
    const uid = String(src.uid || ev.uid || '');
    const id = crypto.createHash('sha1').update(`${calId}|${uid}|${start}`).digest('hex').slice(0, 16);
    out.push({
      id, cal: calId,
      title: plain(txt(inst.summary || src.summary)).slice(0, 300) || '',
      start, end, allDay,
      day: allDay ? dayKey(new Date(start)) : undefined,
      location, description, url, join,
      transparent: String(txt(src.transparency)).toUpperCase() === 'TRANSPARENT',
    });
  }
  return out;
}

async function parseCalendar(text, calId) {
  const ical = require('node-ical'); // pesante: solo quando serve
  const data = await ical.async.parseICS(text);
  const from = startOfToday();
  const to = new Date(+from + (DAYS_AHEAD + 1) * 86400000);
  let events = [];
  for (const ev of Object.values(data)) {
    events.push(...expandEvent(ical, ev, calId, from, to));
    if (events.length > MAX_EVENTS_PER_CAL * 3) break;
  }
  // stesso id (es. un'occorrenza sovrascritta presente due volte): tieni la prima
  const seen = new Set();
  events = events.filter((e) => (seen.has(e.id) ? false : seen.add(e.id)));
  events.sort((a, b) => a.start - b.start);
  return events.slice(0, MAX_EVENTS_PER_CAL);
}

function createCalendar(ctx, { T }) {
  const cacheFile = path.join(ctx.userData, 'today-calendar-cache.json');
  let cache = null; // { [calId]: { fetchedAt, events } }
  let refreshing = null;
  let lastRefresh = 0;
  const status = new Map(); // calId → { error, fetchedAt }

  // ---- dati (nello store principale, chiave featMain_today)
  const data = () => {
    const d = ctx.getData();
    return d && typeof d === 'object' ? d : {};
  };
  const calendars = () => (Array.isArray(data().calendars) ? data().calendars : []);
  const saveCalendars = (list) => ctx.setData({ ...data(), calendars: list });

  function encrypt(url) {
    if (!ctx.safeStorage.isEncryptionAvailable()) throw new Error(T('Cifratura non disponibile su questo PC.'));
    return ctx.safeStorage.encryptString(url).toString('base64');
  }
  function decrypt(cal) {
    try { return ctx.safeStorage.decryptString(Buffer.from(cal.enc, 'base64')); } catch { return null; }
  }

  // ---- cache su disco
  function loadCache() {
    if (cache) return cache;
    cache = {};
    try {
      const raw = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (raw && typeof raw === 'object') cache = raw;
    } catch { /* nessuna cache */ }
    return cache;
  }
  let cacheTimer = null;
  function saveCache() {
    clearTimeout(cacheTimer);
    cacheTimer = setTimeout(() => {
      try {
        const tmp = `${cacheFile}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(cache || {}));
        fs.renameSync(tmp, cacheFile);
      } catch (err) { console.warn('[today] cache', err.message); }
    }, 500);
  }
  function flushCache() {
    if (!cacheTimer) return;
    clearTimeout(cacheTimer);
    try { fs.writeFileSync(cacheFile, JSON.stringify(cache || {})); } catch { /* ignore */ }
  }

  // ---- scaricamento
  async function download(url) {
    if (url.startsWith('file:')) {
      const p = fileURLToPath(url);
      const st = await fs.promises.stat(p);
      if (st.size > MAX_BYTES) throw new Error(T('Il calendario è troppo grande.'));
      return fs.promises.readFile(p, 'utf8');
    }
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT);
    try {
      const res = await ctx.net.fetch(url, {
        signal: ac.signal,
        headers: { Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5' },
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) throw new Error(T('Accesso negato: il link non è più valido o non è pubblico.'));
      if (res.status === 404) throw new Error(T('Calendario non trovato (404): controlla il link.'));
      if (!res.ok) throw new Error(T(`Errore del server (${res.status})`));
      const len = Number(res.headers.get('content-length') || 0);
      if (len > MAX_BYTES) throw new Error(T('Il calendario è troppo grande.'));
      const text = await res.text();
      if (text.length > MAX_BYTES) throw new Error(T('Il calendario è troppo grande.'));
      return text;
    } catch (err) {
      if (err.name === 'AbortError') throw new Error(T('Il server non risponde (tempo scaduto).'));
      if (/ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|ERR_CONNECTION/i.test(err.message)) {
        throw new Error(T('Connessione non riuscita: controlla la rete.'));
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function load(url, calId) {
    const text = await download(url);
    if (!/BEGIN:VCALENDAR/i.test(text.slice(0, 5000))) {
      throw new Error(T('Il link non restituisce un calendario (.ics): controlla di aver copiato l\'indirizzo giusto.'));
    }
    return parseCalendar(text, calId);
  }

  // calendari degli account collegati (Google / Microsoft): caricati solo se servono
  let remoteApi = null;
  const remote = () => (remoteApi ||= require('./remote').createRemote(ctx, { T }));

  async function refreshOne(cal) {
    if (cal.source) {
      try {
        const events = await remote().fetchEvents(cal, { plain, findJoin });
        loadCache()[cal.id] = { fetchedAt: Date.now(), events };
        status.set(cal.id, { error: null, fetchedAt: Date.now() });
      } catch (err) {
        status.set(cal.id, { error: String(err.message || err).slice(0, 300), fetchedAt: loadCache()[cal.id]?.fetchedAt || 0 });
      }
      return;
    }
    const url = decrypt(cal);
    if (!url) { status.set(cal.id, { error: T('Link illeggibile: ricollega il calendario.'), fetchedAt: 0 }); return; }
    try {
      const events = await load(url, cal.id);
      loadCache()[cal.id] = { fetchedAt: Date.now(), events };
      status.set(cal.id, { error: null, fetchedAt: Date.now() });
    } catch (err) {
      status.set(cal.id, { error: String(err.message || err).slice(0, 300), fetchedAt: loadCache()[cal.id]?.fetchedAt || 0 });
    }
  }

  /** aggiorna tutti i calendari (o uno solo); le chiamate concorrenti condividono lo stesso lavoro */
  function refresh(onlyId) {
    if (refreshing && !onlyId) return refreshing;
    const job = (async () => {
      const list = calendars().filter((c) => c.enabled !== false && (!onlyId || c.id === onlyId));
      await Promise.all(list.map(refreshOne));
      // rimuove dalla cache i calendari eliminati
      const ids = new Set(calendars().map((c) => c.id));
      for (const k of Object.keys(loadCache())) if (!ids.has(k)) delete cache[k];
      if (!onlyId) lastRefresh = Date.now();
      saveCache();
    })();
    if (!onlyId) { refreshing = job; job.finally(() => { refreshing = null; }); }
    return job;
  }

  /** eventi di tutti i calendari attivi, dal giorno corrente in poi */
  function events() {
    const c = loadCache();
    const from = +startOfToday();
    const out = [];
    for (const cal of calendars()) {
      if (cal.enabled === false) continue;
      for (const e of c[cal.id]?.events || []) if (e.end > from || (e.end === e.start && e.start >= from)) out.push(e);
    }
    return out.sort((a, b) => a.start - b.start || (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0));
  }

  function publicList() {
    const c = loadCache();
    return calendars().map((cal) => {
      const st = status.get(cal.id) || {};
      return {
        id: cal.id, name: cal.name, color: cal.color, enabled: cal.enabled !== false,
        fetchedAt: st.fetchedAt || c[cal.id]?.fetchedAt || 0,
        error: st.error || null,
        count: (c[cal.id]?.events || []).length,
        kind: cal.kind || 'ics',
        source: cal.source ? 'account' : 'ics',
        account: cal.source ? accountEmail(cal.source.accountId) : undefined,
      };
    });
  }

  function accountEmail(id) {
    try { return ctx.use('accounts')?.get(id)?.email || ''; } catch { return ''; }
  }

  /** calendari disponibili in un account collegato (per la scelta nell'interfaccia) */
  async function accountCalendars(accountId) {
    try {
      const res = await remote().listCalendars(accountId);
      const linked = new Set(calendars().filter((c) => c.source && c.source.accountId === accountId).map((c) => c.source.calendarId));
      return { ok: true, ...res, calendars: res.calendars.map((c) => ({ ...c, linked: linked.has(c.id) })) };
    } catch (err) {
      return { ok: false, error: String(err.message || err).slice(0, 300) };
    }
  }

  /** collega uno o più calendari di un account (verificati scaricando gli eventi) */
  async function addFromAccount(accountId, picks) {
    const info = ctx.use('accounts')?.get(accountId);
    if (!info) return { ok: false, error: T('Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.') };
    const existing = new Set(calendars().filter((c) => c.source && c.source.accountId === accountId).map((c) => c.source.calendarId));
    const todo = picks.filter((p) => !existing.has(p.id));
    if (!todo.length) return { ok: true, count: 0, added: 0 };
    if (calendars().length + todo.length > MAX_CALENDARS) return { ok: false, error: T('Hai raggiunto il numero massimo di calendari.') };
    const kind = info.provider === 'google' ? 'google' : 'outlook';
    const created = todo.map((p) => ({
      id: `cal-${crypto.randomBytes(5).toString('hex')}`, name: cleanName(p.name) || T('Calendario'), color: isColor(p.color) ? p.color : '#6d5dfc',
      enabled: true, kind, source: { accountId, calendarId: p.id }, added: Date.now(),
    }));
    let results;
    try {
      results = await Promise.all(created.map((cal) => remote().fetchEvents(cal, { plain, findJoin })));
    } catch (err) {
      return { ok: false, error: String(err.message || err).slice(0, 300) };
    }
    saveCalendars([...calendars(), ...created]);
    let count = 0;
    created.forEach((cal, i) => {
      loadCache()[cal.id] = { fetchedAt: Date.now(), events: results[i] };
      status.set(cal.id, { error: null, fetchedAt: Date.now() });
      count += results[i].length;
    });
    saveCache();
    return { ok: true, count, added: created.length };
  }

  function snapshot() {
    return { calendars: publicList(), events: events(), updatedAt: lastRefresh || Date.now() };
  }

  async function add({ name, color, url } = {}) {
    const u = normalizeUrl(url);
    if (!u) return { ok: false, error: T('Link non valido: incolla l\'indirizzo che inizia con https:// (o webcal://).') };
    if (calendars().length >= MAX_CALENDARS) return { ok: false, error: T('Hai raggiunto il numero massimo di calendari.') };
    const id = `cal-${crypto.randomBytes(5).toString('hex')}`;
    let events;
    try {
      events = await load(u, id);
    } catch (err) {
      return { ok: false, error: String(err.message || err).slice(0, 300) };
    }
    let host = '';
    try { host = new URL(u).hostname; } catch { /* ignore */ }
    const kind = /google\.com$/i.test(host) ? 'google' : /(outlook|office365|office|live|hotmail)\.com$/i.test(host) ? 'outlook' : /icloud\.com$/i.test(host) ? 'icloud' : 'ics';
    const cal = {
      id, name: cleanName(name) || T('Calendario'), color: isColor(color) ? color : '#6d5dfc',
      enabled: true, enc: encrypt(u), kind, added: Date.now(),
    };
    saveCalendars([...calendars(), cal]);
    loadCache()[id] = { fetchedAt: Date.now(), events };
    status.set(id, { error: null, fetchedAt: Date.now() });
    saveCache();
    return { ok: true, id, count: events.length };
  }

  async function update({ id, name, color, enabled, url } = {}) {
    const list = calendars().slice();
    const i = list.findIndex((c) => c.id === id);
    if (i < 0) return { ok: false, error: T('Calendario non trovato.') };
    const cal = { ...list[i] };
    if (name !== undefined) cal.name = cleanName(name) || cal.name;
    if (color !== undefined && isColor(color)) cal.color = color;
    if (enabled !== undefined) cal.enabled = !!enabled;
    if (url !== undefined && String(url).trim() && !cal.source) {
      const u = normalizeUrl(url);
      if (!u) return { ok: false, error: T('Link non valido: incolla l\'indirizzo che inizia con https:// (o webcal://).') };
      try {
        const events = await load(u, cal.id);
        loadCache()[cal.id] = { fetchedAt: Date.now(), events };
        status.set(cal.id, { error: null, fetchedAt: Date.now() });
        saveCache();
      } catch (err) {
        return { ok: false, error: String(err.message || err).slice(0, 300) };
      }
      cal.enc = encrypt(u);
    }
    list[i] = cal;
    saveCalendars(list);
    if (cal.enabled && !loadCache()[cal.id]) await refresh(cal.id);
    return { ok: true };
  }

  function remove(id) {
    saveCalendars(calendars().filter((c) => c.id !== id));
    delete loadCache()[id];
    status.delete(id);
    saveCache();
    return { ok: true };
  }

  function move(id, dir) {
    const list = calendars().slice();
    const i = list.findIndex((c) => c.id === id);
    const j = i + (dir < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= list.length) return { ok: false };
    [list[i], list[j]] = [list[j], list[i]];
    saveCalendars(list);
    return { ok: true };
  }

  return {
    refresh, events, snapshot, add, update, remove, move, flushCache, accountCalendars, addFromAccount,
    hasCalendars: () => calendars().some((c) => c.enabled !== false),
    lastRefresh: () => lastRefresh,
    cacheAge: () => {
      const c = loadCache();
      const times = calendars().filter((x) => x.enabled !== false).map((x) => c[x.id]?.fetchedAt || 0);
      return times.length ? Date.now() - Math.min(...times) : Infinity;
    },
  };
}

module.exports = { createCalendar, parseCalendar, normalizeUrl, findJoin, plain };
