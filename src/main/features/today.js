'use strict';
/**
 * "Oggi": cruscotto operativo. Processo principale: calendari ICS (link segreti cifrati),
 * promemoria delle riunioni, meteo (open-meteo.com) e stato del sistema per i widget.
 */
const { createCalendar } = require('./today/calendar');
const { createWeather } = require('./today/weather');
const { createSystem } = require('./today/system');

const REFRESH_MS = 15 * 60 * 1000;
const TICK_MS = 30 * 1000;

exports.register = (ctx) => {
  ctx.I18N_EN.extend({
    Oggi: 'Today',
    'Cifratura non disponibile su questo PC.': 'Encryption is not available on this PC.',
    'Il calendario è troppo grande.': 'The calendar is too large.',
    'Accesso negato: il link non è più valido o non è pubblico.': 'Access denied: the link is no longer valid or not public.',
    'Calendario non trovato (404): controlla il link.': 'Calendar not found (404): check the link.',
    'Il server non risponde (tempo scaduto).': 'The server is not responding (timed out).',
    'Connessione non riuscita: controlla la rete.': 'Connection failed: check your network.',
    "Il link non restituisce un calendario (.ics): controlla di aver copiato l'indirizzo giusto.": "The link does not return a calendar (.ics): make sure you copied the right address.",
    'Link illeggibile: ricollega il calendario.': 'Unreadable link: connect the calendar again.',
    "Link non valido: incolla l'indirizzo che inizia con https:// (o webcal://).": 'Invalid link: paste the address starting with https:// (or webcal://).',
    'Hai raggiunto il numero massimo di calendari.': 'You have reached the maximum number of calendars.',
    Calendario: 'Calendar',
    'Calendario non trovato.': 'Calendar not found.',
    'Località non valida.': 'Invalid location.',
    'Riunione tra poco': 'Meeting soon',
    'Clic per partecipare': 'Click to join',
    'Inizia ora': 'Starting now',
    'La funzione Account e accessi non è disponibile.': 'The Accounts and sign-in feature is not available.',
    'Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.': 'Account sign-in expired: reconnect it in Settings › Accounts and sign-in.',
    'L\'account non ha il permesso Calendario: ricollegalo attivando «Calendario».': 'The account does not have the Calendar permission: reconnect it with "Calendar" turned on.',
    'Accesso negato al calendario: ricollega l\'account in Impostazioni › Account e accessi.': 'Access to the calendar denied: reconnect the account in Settings › Accounts and sign-in.',
    Errore: 'Error',
  }, [
    [/^Errore del server \((\d+)\)$/, 'Server error ($1)'],
    [/^Tra (\d+) min: (.+)$/, 'In $1 min: $2'],
    [/^Riunione tra (\d+) min$/, 'Meeting in $1 min'],
  ]);

  const deps = { T: ctx.T };
  const cal = createCalendar(ctx, deps);
  const weather = createWeather(ctx, deps);
  const sys = createSystem(ctx);

  // impostazioni ricevute dall'interfaccia (salvate in CTRL.store('today'))
  const cfg = { reminders: true, minutes: 5, dndMeetings: false, autoDnd: false };
  let started = false;
  let refreshTimer = null;
  let tickTimer = null;
  const reminded = new Map(); // id evento → inizio (per non ripetere i promemoria)
  let activeMeeting; // undefined: il primo controllo comunica sempre lo stato all'interfaccia

  const push = () => ctx.send('feat:today:events', cal.snapshot());

  async function refreshAll() {
    await cal.refresh();
    push();
    tick();
  }

  function ensureTimers() {
    const need = cal.hasCalendars();
    if (need && !refreshTimer) refreshTimer = setInterval(() => refreshAll().catch(() => {}), REFRESH_MS);
    if (!need && refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
    const needTick = need && (cfg.reminders || cfg.dndMeetings);
    if (needTick && !tickTimer) tickTimer = setInterval(tick, TICK_MS);
    if (!needTick && tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  }

  function start() {
    if (started) return;
    started = true;
    ensureTimers();
    // all'avvio: usa la cache, aggiorna in background se è vecchia
    if (cal.hasCalendars() && cal.cacheAge() > REFRESH_MS) setTimeout(() => refreshAll().catch(() => {}), 4000);
    ctx.powerMonitor.on('resume', () => setTimeout(() => refreshAll().catch(() => {}), 8000));
  }

  /** promemoria e stato "in riunione" */
  function tick() {
    if (!started) return;
    const now = Date.now();
    const events = cal.events().filter((e) => !e.allDay && !e.transparent);
    if (cfg.reminders) {
      const lead = cfg.minutes * 60000;
      for (const e of events) {
        if (e.start <= now || e.start - lead > now) continue;
        if (reminded.get(e.id) === e.start) continue;
        reminded.set(e.id, e.start);
        remind(e, Math.max(0, Math.round((e.start - now) / 60000)));
      }
      for (const [id, st] of reminded) if (st < now - 6 * 3600000) reminded.delete(id);
    }
    // riunione in corso (esclusi blocchi più lunghi di 8 ore)
    const cur = events.find((e) => e.start <= now && e.end > now && e.end - e.start <= 8 * 3600000) || null;
    const key = cur ? `${cur.id}|${cur.start}` : null;
    if (key !== activeMeeting) {
      activeMeeting = key;
      ctx.send('feat:today:meeting', cur ? { active: true, id: cur.id, title: cur.title, end: cur.end } : { active: false });
    }
  }

  function remind(e, mins) {
    const s = ctx.settings();
    if (!s.notifications) return;
    if (s.dnd && !cfg.autoDnd) return; // "Non disturbare" attivato dall'utente: niente promemoria
    const hide = ctx.isLocked() || !s.notificationPreview;
    const title = hide ? ctx.T(mins > 0 ? `Riunione tra ${mins} min` : 'Inizia ora')
      : (mins > 0 ? ctx.T(`Tra ${mins} min: ${e.title || ctx.T('Riunione tra poco')}`) : `${ctx.T('Inizia ora')}: ${e.title}`);
    const time = new Date(e.start).toLocaleTimeString(ctx.uiLang() === 'en' ? 'en-US' : 'it-IT', { hour: '2-digit', minute: '2-digit' });
    const body = hide ? '' : [time, e.location && !/^https?:/i.test(e.location) ? e.location : '', e.join ? ctx.T('Clic per partecipare') : ''].filter(Boolean).join(' · ');
    ctx.notify({
      title, body,
      onClick: () => {
        if (e.join && !ctx.isLocked()) ctx.openExternal(e.join);
        else ctx.send('feat:today:show', { event: e.id });
      },
    });
  }

  // ---- IPC (argomenti sempre validati)
  const str = (v, max = 4000) => (typeof v === 'string' ? v.slice(0, max) : undefined);
  const ipc = (name, fn) => ctx.ipcMain.handle(`feat:today:${name}`, async (_e, ...args) => {
    try { return await fn(...args); } catch (err) { console.error(`[today] ${name}`, err); return { ok: false, error: String(err.message || err) }; }
  });

  ipc('config', (c = {}) => {
    if (c && typeof c === 'object') {
      if ('reminders' in c) cfg.reminders = !!c.reminders;
      if ('minutes' in c) cfg.minutes = Math.min(60, Math.max(1, Math.round(Number(c.minutes) || 5)));
      if ('dndMeetings' in c) cfg.dndMeetings = !!c.dndMeetings;
      if ('autoDnd' in c) cfg.autoDnd = !!c.autoDnd;
    }
    start();
    ensureTimers();
    activeMeeting = undefined; // l'interfaccia potrebbe essere stata ricaricata: ricomunica lo stato
    tick();
    return { ok: true };
  });
  ipc('cal-list', () => { start(); return cal.snapshot(); });
  ipc('cal-refresh', async (id) => {
    start();
    await cal.refresh(typeof id === 'string' ? id : undefined);
    push();
    tick();
    return cal.snapshot();
  });
  ipc('cal-add', async (arg = {}) => {
    if (!arg || typeof arg !== 'object') return { ok: false };
    const res = await cal.add({ name: str(arg.name, 200), color: str(arg.color, 10), url: str(arg.url) });
    if (res.ok) { start(); ensureTimers(); push(); tick(); }
    return res;
  });
  // calendari degli account collegati (Google / Microsoft) in "Account e accessi"
  const ACC_ID_RE = /^acc-[0-9a-f]{10}$/;
  ipc('cal-accounts', () => {
    const api = ctx.use('accounts');
    if (!api) return { ok: false, available: false, accounts: [] };
    const clients = api.clients();
    return {
      ok: true, available: true,
      configured: !!(clients.google?.configured || clients.microsoft?.configured),
      clients: { google: !!clients.google?.configured, microsoft: !!clients.microsoft?.configured },
      accounts: api.list().map((a) => ({ id: a.id, provider: a.provider, email: a.email, status: a.status, calendar: a.uses.includes('calendar') })),
    };
  });
  ipc('cal-account-list', (accountId) => {
    if (typeof accountId !== 'string' || !ACC_ID_RE.test(accountId)) return { ok: false, error: 'Dati non validi.' };
    return cal.accountCalendars(accountId);
  });
  ipc('cal-add-account', async (arg = {}) => {
    if (!arg || typeof arg !== 'object' || typeof arg.accountId !== 'string' || !ACC_ID_RE.test(arg.accountId) || !Array.isArray(arg.calendars)) return { ok: false, error: 'Dati non validi.' };
    const picks = arg.calendars.slice(0, 50)
      .filter((c) => c && typeof c.id === 'string' && c.id.length > 0 && c.id.length <= 1000 && !/[\r\n\0]/.test(c.id))
      .map((c) => ({ id: c.id, name: str(c.name, 200) || '', color: str(c.color, 10) || '' }));
    if (!picks.length) return { ok: false, error: 'Dati non validi.' };
    const res = await cal.addFromAccount(arg.accountId, picks);
    if (res.ok) { start(); ensureTimers(); push(); tick(); }
    return res;
  });
  ipc('cal-update', async (arg = {}) => {
    if (!arg || typeof arg !== 'object' || typeof arg.id !== 'string') return { ok: false };
    const res = await cal.update({
      id: arg.id, name: str(arg.name, 200), color: str(arg.color, 10),
      enabled: typeof arg.enabled === 'boolean' ? arg.enabled : undefined, url: str(arg.url),
    });
    ensureTimers();
    push();
    tick();
    return res;
  });
  ipc('cal-remove', (id) => {
    if (typeof id !== 'string') return { ok: false };
    const res = cal.remove(id);
    ensureTimers();
    push();
    tick();
    return res;
  });
  ipc('cal-move', (id, dir) => {
    if (typeof id !== 'string') return { ok: false };
    const res = cal.move(id, Number(dir) < 0 ? -1 : 1);
    push();
    return res;
  });
  ipc('geocode', (q) => weather.geocode(str(q, 100)));
  ipc('weather', (arg = {}) => weather.forecast(arg && typeof arg === 'object' ? arg : {}));
  ipc('sys', () => sys.read());
  ipc('sys-prime', () => { sys.prime(); return { ok: true }; });

  ctx.addMenuItem({ label: 'Oggi', accelerator: 'CmdOrCtrl+Shift+O', command: 'today-open' });
  ctx.onShutdown(() => cal.flushCache());
};
