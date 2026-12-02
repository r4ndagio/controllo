'use strict';
/**
 * Calendari degli account collegati (Google Calendar API, Microsoft Graph) per "Oggi".
 * Gli eventi diventano lo stesso formato del percorso ICS (vedi calendar.js).
 * I token arrivano da ctx.use('accounts'); la rete solo con ctx.net.fetch.
 */
const crypto = require('crypto');

const DAYS_AHEAD = 14;
const MAX_EVENTS = 600;
const FETCH_TIMEOUT = 25000;

const PROD = { google: 'https://www.googleapis.com/calendar/v3', graph: 'https://graph.microsoft.com/v1.0' };

/** stessi indirizzi di prova della funzione "Account e accessi" (solo loopback) */
function bases() {
  const raw = process.env.CONTROLLO_OAUTH_TEST_BASE;
  if (raw) {
    try {
      const u = new URL(raw);
      if (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)) {
        return { google: `${u.origin}/gcal/calendar/v3`, graph: `${u.origin}/graph/v1.0` };
      }
    } catch { /* ignore */ }
  }
  return PROD;
}

const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
const clean = (s, max) => String(s || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').trim().slice(0, max);

function dayKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** "2026-12-02" → mezzanotte locale (come gli eventi "tutto il giorno" del percorso ICS) */
function localDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
function httpsUrl(s) {
  try { const u = new URL(String(s || '').trim()); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
}
const eventId = (calId, uid, start) => crypto.createHash('sha1').update(`${calId}|${uid}|${start}`).digest('hex').slice(0, 16);

// ---------------------------------------------------------------- conversione eventi
/** evento di Google Calendar API → formato di "Oggi" (o null se da scartare) */
function mapGoogleEvent(ev, calId, { plain, findJoin }) {
  if (!ev || typeof ev !== 'object' || ev.status === 'cancelled') return null;
  const self = Array.isArray(ev.attendees) ? ev.attendees.find((a) => a && a.self) : null;
  if (self && self.responseStatus === 'declined') return null;
  const s = ev.start || {};
  const e = ev.end || {};
  const allDay = !s.dateTime && !!s.date;
  let start;
  let end;
  if (allDay) {
    const sd = localDate(s.date);
    if (!sd) return null;
    start = +sd;
    const ed = localDate(e.date);
    end = ed && +ed > start ? +ed : start + 86400000;
  } else {
    start = Date.parse(s.dateTime);
    end = Date.parse(e.dateTime);
    if (Number.isNaN(start)) return null;
    if (Number.isNaN(end) || end < start) end = start;
  }
  const location = clean(plain(ev.location || ''), 300);
  const rawDesc = String(ev.description || '').slice(0, 20000);
  const description = clean(plain(rawDesc), 2000);
  const video = (ev.conferenceData?.entryPoints || []).find((p) => p && p.entryPointType === 'video' && p.uri);
  const join = httpsUrl(ev.hangoutLink) || httpsUrl(video && video.uri) || findJoin(location, rawDesc);
  return {
    id: eventId(calId, ev.id || ev.iCalUID || '', start), cal: calId,
    title: clean(plain(ev.summary || ''), 300),
    start, end, allDay,
    day: allDay ? dayKey(new Date(start)) : undefined,
    location, description, url: httpsUrl(ev.htmlLink), join,
    transparent: ev.transparency === 'transparent',
  };
}

/** Graph: "2026-12-02T09:00:00.0000000" in UTC (Prefer: outlook.timezone="UTC") → ms */
function graphTime(dt) {
  const s = String(dt || '');
  if (!s) return NaN;
  return Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s.replace(/(\.\d{3})\d*$/, '$1')}Z`);
}

/** evento di Microsoft Graph → formato di "Oggi" (o null se da scartare) */
function mapGraphEvent(ev, calId, { plain, findJoin }) {
  if (!ev || typeof ev !== 'object' || ev.isCancelled) return null;
  if (ev.responseStatus && ev.responseStatus.response === 'declined') return null;
  const allDay = !!ev.isAllDay;
  let start;
  let end;
  if (allDay) {
    const sd = localDate(ev.start?.dateTime);
    if (!sd) return null;
    start = +sd;
    const ed = localDate(ev.end?.dateTime);
    end = ed && +ed > start ? +ed : start + 86400000;
  } else {
    start = graphTime(ev.start?.dateTime);
    end = graphTime(ev.end?.dateTime);
    if (Number.isNaN(start)) return null;
    if (Number.isNaN(end) || end < start) end = start;
  }
  const location = clean(plain(ev.location?.displayName || ''), 300);
  const preview = String(ev.bodyPreview || '').slice(0, 4000);
  const join = httpsUrl(ev.onlineMeeting?.joinUrl) || httpsUrl(ev.onlineMeetingUrl) || findJoin(location, preview);
  return {
    id: eventId(calId, ev.iCalUId || ev.id || '', start), cal: calId,
    title: clean(plain(ev.subject || ''), 300),
    start, end, allDay,
    day: allDay ? dayKey(new Date(start)) : undefined,
    location, description: clean(preview, 2000), url: httpsUrl(ev.webLink), join,
    transparent: ev.showAs === 'free',
  };
}

function finish(list) {
  const seen = new Set();
  return list.filter((e) => e && (seen.has(e.id) ? false : seen.add(e.id))).sort((a, b) => a.start - b.start).slice(0, MAX_EVENTS);
}

// ---------------------------------------------------------------- richieste
function createRemote(ctx, { T }) {
  const accounts = () => {
    const api = ctx.use('accounts');
    if (!api) throw new Error(T('La funzione Account e accessi non è disponibile.'));
    return api;
  };

  /** errore del token → messaggio per l'utente */
  async function token(accountId, force) {
    try {
      return await accounts().getAccessToken(accountId, 'calendar', { force });
    } catch (e) {
      if (e.code === 'network') throw new Error(T('Connessione non riuscita: controlla la rete.'));
      if (e.code === 'reauth' || e.code === 'notfound' || e.code === 'client') throw new Error(T('Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.'));
      if (e.code === 'scope' || e.code === 'consent') throw new Error(T('L\'account non ha il permesso Calendario: ricollegalo attivando «Calendario».'));
      throw new Error(T(e.message || 'Errore'));
    }
  }

  async function getJson(accountId, url, headers = {}) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const t = await token(accountId, attempt > 0);
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT);
      let res;
      try {
        res = await ctx.net.fetch(url, { signal: ac.signal, cache: 'no-store', headers: { Authorization: `Bearer ${t.token}`, Accept: 'application/json', ...headers } });
      } catch (err) {
        if (err.name === 'AbortError') throw new Error(T('Il server non risponde (tempo scaduto).'));
        throw new Error(T('Connessione non riuscita: controlla la rete.'));
      } finally {
        clearTimeout(timer);
      }
      if (res.status === 401 && attempt === 0) continue; // token rifiutato: uno nuovo e si riprova
      if (res.status === 401 || res.status === 403) throw new Error(T('Accesso negato al calendario: ricollega l\'account in Impostazioni › Account e accessi.'));
      if (res.status === 404) throw new Error(T('Calendario non trovato.'));
      if (!res.ok) throw new Error(T(`Errore del server (${res.status})`));
      const text = await res.text();
      if (text.length > 20 * 1024 * 1024) throw new Error(T('Il calendario è troppo grande.'));
      try { return JSON.parse(text); } catch { throw new Error(T(`Errore del server (${res.status})`)); }
    }
    throw new Error(T('Accesso negato al calendario: ricollega l\'account in Impostazioni › Account e accessi.'));
  }

  /** calendari di un account: [{ id, name, color, primary }] */
  async function listCalendars(accountId) {
    const info = accounts().get(accountId);
    if (!info) throw new Error(T('Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.'));
    const B = bases();
    const out = [];
    if (info.provider === 'google') {
      let page = '';
      for (let i = 0; i < 5; i++) {
        const q = new URLSearchParams({ maxResults: '250', minAccessRole: 'reader' });
        if (page) q.set('pageToken', page);
        const j = await getJson(accountId, `${B.google}/users/me/calendarList?${q}`);
        for (const c of Array.isArray(j.items) ? j.items : []) {
          if (!c || typeof c.id !== 'string' || c.deleted) continue;
          out.push({ id: c.id.slice(0, 1000), name: clean(c.summaryOverride || c.summary || c.id, 60), color: isColor(c.backgroundColor) ? c.backgroundColor.toLowerCase() : '', primary: !!c.primary });
        }
        page = typeof j.nextPageToken === 'string' ? j.nextPageToken : '';
        if (!page) break;
      }
    } else {
      let url = `${B.graph}/me/calendars?$top=100&$select=id,name,hexColor,isDefaultCalendar`;
      for (let i = 0; i < 5 && url; i++) {
        const j = await getJson(accountId, url);
        for (const c of Array.isArray(j.value) ? j.value : []) {
          if (!c || typeof c.id !== 'string') continue;
          out.push({ id: c.id.slice(0, 1000), name: clean(c.name || 'Calendario', 60), color: isColor(c.hexColor) ? c.hexColor.toLowerCase() : '', primary: !!c.isDefaultCalendar });
        }
        url = sameOrigin(j['@odata.nextLink'], B.graph);
      }
    }
    out.sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0));
    return { provider: info.provider, email: info.email, calendars: out.slice(0, 200) };
  }

  /** il link della pagina successiva deve restare sullo stesso server */
  function sameOrigin(link, base) {
    if (typeof link !== 'string' || !link) return '';
    try { return new URL(link).origin === new URL(base).origin ? link : ''; } catch { return ''; }
  }

  /** eventi dei prossimi 14 giorni di un calendario collegato */
  async function fetchEvents(cal, helpers) {
    const src = cal.source || {};
    const info = accounts().get(src.accountId);
    if (!info) throw new Error(T('Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.'));
    const B = bases();
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = new Date(+from + (DAYS_AHEAD + 1) * 86400000);
    const list = [];
    if (info.provider === 'google') {
      let page = '';
      for (let i = 0; i < 4; i++) {
        const q = new URLSearchParams({
          singleEvents: 'true', orderBy: 'startTime', timeMin: from.toISOString(), timeMax: to.toISOString(), maxResults: '250',
        });
        if (page) q.set('pageToken', page);
        const j = await getJson(src.accountId, `${B.google}/calendars/${encodeURIComponent(src.calendarId)}/events?${q}`);
        for (const ev of Array.isArray(j.items) ? j.items : []) list.push(mapGoogleEvent(ev, cal.id, helpers));
        page = typeof j.nextPageToken === 'string' ? j.nextPageToken : '';
        if (!page || list.length > MAX_EVENTS) break;
      }
    } else {
      const q = new URLSearchParams({ startDateTime: from.toISOString(), endDateTime: to.toISOString(), $top: '200',
        $select: 'id,iCalUId,subject,start,end,isAllDay,location,bodyPreview,webLink,onlineMeeting,onlineMeetingUrl,showAs,isCancelled,responseStatus' });
      let url = `${B.graph}/me/calendars/${encodeURIComponent(src.calendarId)}/calendarView?${q}`;
      for (let i = 0; i < 5 && url; i++) {
        const j = await getJson(src.accountId, url, { Prefer: 'outlook.timezone="UTC"' });
        for (const ev of Array.isArray(j.value) ? j.value : []) list.push(mapGraphEvent(ev, cal.id, helpers));
        url = list.length > MAX_EVENTS ? '' : sameOrigin(j['@odata.nextLink'], B.graph);
      }
    }
    return finish(list);
  }

  return { listCalendars, fetchEvents };
}

module.exports = { createRemote, mapGoogleEvent, mapGraphEvent, graphTime };
