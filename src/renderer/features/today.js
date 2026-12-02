'use strict';
/* global CTRL */
/**
 * "Oggi": cruscotto operativo (impegni del calendario, messaggi da leggere, attività,
 * ultime notifiche e widget di tutte le funzioni) + impostazioni del calendario.
 * I widget "Orologi", "Meteo" e "Sistema" sono in features/today/widgets.js.
 */
(() => {
  const { ui, app, store } = CTRL;
  const { h, ICON, toast, openModal, confirmDialog } = ui;

  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const I = {
    dashboard: P('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    clipboard: P('<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2M9 11h6M9 15h6"/>'),
    calendar: P('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    video: P('<path d="m16 13 5.2 3.1a.5.5 0 0 0 .8-.4V8.3a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>'),
    eye: P('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: P('<path d="M9.9 4.2A10.4 10.4 0 0 1 12 4c6.5 0 10 8 10 8a17.6 17.6 0 0 1-2.2 3.2M6.6 6.6A17.4 17.4 0 0 0 2 12s3.5 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><path d="M14.1 14.1a3 3 0 1 1-4.2-4.2"/><path d="m2 2 20 20"/>'),
    grip: P('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>'),
    msg: P('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    check: P('<path d="M20 6 9 17l-5-5"/>'),
    pin: P('<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>'),
    link: P('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  };

  // ------------------------------------------------------------------ traduzioni
  CTRL.i18n.extend({
    'Priorità di oggi': 'Today’s priorities', 'Scegli una priorità': 'Choose a priority',
    'Fissa tra le priorità': 'Pin as a priority', 'Rimuovi dalla priorità': 'Unpin priority',
    'Completa attività': 'Complete task', 'Riapri attività': 'Reopen task', 'Priorità completate': 'Completed priorities',
    'Aggiungi un’attività per fissarla tra le priorità di oggi.': 'Add a task to pin it as a priority for today.',
    'Apri attività': 'Open tasks', 'Collegamenti di lavoro': 'Work links',
    'Aggiungi collegamento': 'Add link', 'Modifica collegamento': 'Edit link', 'Indirizzo web': 'Web address',
    'Inserisci un indirizzo HTTP o HTTPS valido.': 'Enter a valid HTTP or HTTPS address.',
    'Tieni a portata di mano ticket, documenti condivisi e portali di lavoro.': 'Keep tickets, shared documents and work portals within reach.',
    'Azioni rapide': 'Quick actions', 'Avvia Focus': 'Start Focus', 'Cerca in CONTROLLO': 'Search CONTROLLO',
    'Impegni rimanenti': 'Remaining events', 'Messaggi da leggere': 'Unread messages', 'Attività aperte': 'Open tasks',
    Oggi: 'Today', 'Apri Oggi': 'Open Today', Buongiorno: 'Good morning', 'Buon pomeriggio': 'Good afternoon', Buonasera: 'Good evening',
    'oggi è': 'today is', Personalizza: 'Customize', Fine: 'Done',
    'Prossimi impegni': 'Upcoming', 'Da leggere': 'Unread', Attività: 'Tasks', 'Ultime notifiche': 'Latest notifications',
    'Trascina le schede o usa le frecce per riordinarle; usa l\'occhio per mostrarle o nasconderle.': 'Drag the cards or use the arrows to reorder them; use the eye to show or hide them.',
    "Apri Oggi all'avvio": 'Open Today at startup', 'Ripristina disposizione': 'Reset layout', 'Scheda nascosta': 'Hidden card',
    'Sposta su': 'Move up', 'Sposta giù': 'Move down', Mostra: 'Show', Nascondi: 'Hide',
    'Tutte le schede sono nascoste. Clicca "Personalizza" per mostrarle.': 'All cards are hidden. Click "Customize" to show them.',
    'Collega il tuo calendario (Google, Outlook, iCloud) per vedere qui gli impegni di oggi e domani.': 'Connect your calendar (Google, Outlook, iCloud) to see today\'s and tomorrow\'s events here.',
    'Collega calendario': 'Connect calendar', 'Aggiorna calendari': 'Refresh calendars', 'Impostazioni del calendario': 'Calendar settings',
    'In corso': 'In progress', 'Prossima riunione': 'Next meeting', 'Prossimo impegno': 'Next event', Partecipa: 'Join',
    Domani: 'Tomorrow', 'Tutto il giorno': 'All day', 'Nessun impegno oggi': 'No events today', 'Nessun impegno domani': 'No events tomorrow',
    'Nessun altro impegno oggi': 'No more events today', adesso: 'now', 'Apri evento': 'Open event', Chiudi: 'Close',
    'Partecipa alla prossima riunione': 'Join the next meeting', 'Nessuna riunione online in programma': 'No online meetings coming up',
    'Non hai ancora aggiunto servizi.': 'You have not added any services yet.',
    'Usa il pulsante + nella barra laterale per aggiungerne uno.': 'Use the + button in the sidebar to add one.',
    'Tutto letto': 'All caught up', 'Nessun messaggio in attesa.': 'No messages waiting.', 'menzioni o attività': 'mentions or activity',
    "Aggiungi un'attività… (Invio)": 'Add a task… (Enter)', Aggiungi: 'Add', 'Attività completata': 'Task completed', Annulla: 'Undo',
    'Niente da fare. Annota qui le cose da ricordare.': 'Nothing to do. Jot down things to remember here.',
    'Nessuna notifica recente.': 'No recent notifications.', scaduta: 'overdue',
    'Non disturbare attivato per la riunione': 'Do not disturb turned on for the meeting',
    'Riunione finita: Non disturbare disattivato': 'Meeting over: Do not disturb turned off',
    Calendario: 'Calendar', 'Calendari collegati': 'Connected calendars', 'Collega un calendario': 'Connect a calendar',
    'Nessun calendario collegato.': 'No calendars connected.',
    'I link dei calendari sono privati come una password: restano solo su questo PC, cifrati con Windows, e non vengono sincronizzati con gli altri PC.': 'Calendar links are private like a password: they stay only on this PC, encrypted by Windows, and are not synced to other PCs.',
    'Promemoria e riunioni': 'Reminders and meetings', 'Avvisami prima delle riunioni': 'Remind me before meetings',
    "Una notifica poco prima dell'inizio: un clic apre il link della riunione.": 'A notification shortly before the start: one click opens the meeting link.',
    'Quanto prima': 'How early', '1 minuto': '1 minute', '5 minuti': '5 minutes', '10 minuti': '10 minutes', '15 minuti': '15 minutes',
    'Non disturbare durante le riunioni': 'Do not disturb during meetings',
    'Silenzia le notifiche dei servizi mentre è in corso una riunione del calendario e le riattiva alla fine.': 'Silences service notifications while a calendar meeting is in progress and turns them back on at the end.',
    'Mostra il cruscotto quando apri CONTROLLO.': 'Shows the dashboard when you open CONTROLLO.',
    Modifica: 'Edit', Aggiorna: 'Refresh', Rimuovi: 'Remove', Attivo: 'Enabled', 'Mai aggiornato': 'Never updated',
    'Modifica calendario': 'Edit calendar', Nome: 'Name', Colore: 'Color', Salva: 'Save', Collega: 'Connect',
    'Link del calendario (ICS / iCal)': 'Calendar link (ICS / iCal)', 'Nuovo link (facoltativo)': 'New link (optional)',
    'Lascia vuoto per mantenere il link attuale.': 'Leave empty to keep the current link.',
    'Il link è privato come una password: resta solo su questo PC, cifrato.': 'The link is private like a password: it stays only on this PC, encrypted.',
    'Verifica in corso…': 'Checking…', 'Calendario collegato': 'Calendar connected', 'Calendario rimosso': 'Calendar removed',
    'Rimuovere il calendario?': 'Remove the calendar?', 'Gli impegni di questo calendario non verranno più mostrati.': 'Events from this calendar will no longer be shown.',
    'Come trovo il link?': 'Where do I find the link?', Altro: 'Other', Lavoro: 'Work', Personale: 'Personal',
    'Apri Google Calendar sul web (calendar.google.com) dal computer.': 'Open Google Calendar on the web (calendar.google.com) on your computer.',
    'Nell\'elenco a sinistra passa sul calendario, clicca i tre puntini ⋮ e scegli "Impostazioni e condivisione".': 'In the list on the left, hover the calendar, click the three dots ⋮ and choose "Settings and sharing".',
    'Scorri fino a "Integra il calendario".': 'Scroll down to "Integrate calendar".',
    'Copia "Indirizzo segreto in formato iCal" (finisce con .ics) e incollalo qui sotto.': 'Copy "Secret address in iCal format" (it ends with .ics) and paste it below.',
    'Apri Outlook sul web (outlook.office.com o outlook.live.com).': 'Open Outlook on the web (outlook.office.com or outlook.live.com).',
    'Vai su Impostazioni ⚙ › Calendario › Calendari condivisi.': 'Go to Settings ⚙ › Calendar › Shared calendars.',
    'In "Pubblica un calendario" scegli il calendario e "Può visualizzare tutti i dettagli", poi clicca Pubblica.': 'Under "Publish a calendar" choose the calendar and "Can view all details", then click Publish.',
    'Copia il link ICS e incollalo qui sotto.': 'Copy the ICS link and paste it below.',
    "Se l'opzione non c'è, l'amministratore della tua azienda potrebbe averla disattivata.": 'If the option is missing, your company administrator may have turned it off.',
    "Apri l'app Calendario su iPhone o il sito iCloud.com.": 'Open the Calendar app on iPhone or the iCloud.com website.',
    'Tocca ⓘ accanto al calendario e attiva "Calendario pubblico".': 'Tap ⓘ next to the calendar and turn on "Public Calendar".',
    'Copia il link (inizia con webcal://) e incollalo qui sotto.': 'Copy the link (it starts with webcal://) and paste it below.',
    'Incolla qualsiasi link a un calendario .ics o webcal://. Funziona anche con un file .ics sul PC (es. C:\\Documenti\\calendario.ics).': 'Paste any link to an .ics or webcal:// calendar. A .ics file on this PC works too (e.g. C:\\Documents\\calendar.ics).',
    'Incolla il link del calendario.': 'Paste the calendar link.',
    'Da un account collegato': 'From a connected account', 'Da un link (ICS)': 'From a link (ICS)', Account: 'Account',
    'Collega account Google': 'Connect Google account', 'Collega account Microsoft': 'Connect Microsoft account',
    'Nessun account collegato con il calendario. Collegane uno:': 'No account connected with calendar access. Connect one:',
    'Calendari da mostrare': 'Calendars to show', 'Carico i calendari…': 'Loading calendars…', 'Già collegato': 'Already connected',
    'Nessun calendario trovato in questo account.': 'No calendars found in this account.', 'Da ricollegare': 'Needs reconnecting', Ricollega: 'Reconnect',
    'L\'accesso a questo account è scaduto: ricollegalo per vedere i calendari.': 'Sign-in to this account expired: reconnect it to see the calendars.',
    'La funzione Account e accessi non è disponibile.': 'The Accounts and sign-in feature is not available.',
    'Accesso all\'account scaduto: ricollegalo in Impostazioni › Account e accessi.': 'Account sign-in expired: reconnect it in Settings › Accounts and sign-in.',
    'L\'account non ha il permesso Calendario: ricollegalo attivando «Calendario».': 'The account does not have the Calendar permission: reconnect it with "Calendar" turned on.',
    'Accesso negato al calendario: ricollega l\'account in Impostazioni › Account e accessi.': 'Access to the calendar denied: reconnect the account in Settings › Accounts and sign-in.',
  }, [
    [/^(\d+) impegni oggi$/, '$1 events today'], [/^1 impegno oggi$/, '1 event today'],
    [/^(\d+) messaggi da leggere$/, '$1 unread messages'], [/^1 messaggio da leggere$/, '1 unread message'],
    [/^(\d+) attività da fare$/, '$1 tasks to do'], [/^1 attività da fare$/, '1 task to do'],
    [/^tra (\d+ h(?: \d+ min)?|\d+ min)$/, 'in $1'], [/^termina tra (\d+ h(?: \d+ min)?|\d+ min)$/, 'ends in $1'],
    [/^fino alle (.+)$/, 'until $1'], [/^(\d+) già conclusi$/, '$1 already finished'], [/^1 già concluso$/, '1 already finished'],
    [/^\+(\d+) altre$/, '+$1 more'], [/^\+(\d+) altri$/, '+$1 more'],
    [/^Aggiornato alle (.+)$/, 'Updated at $1'], [/^Aggiornato il (.+)$/, 'Updated on $1'],
    [/^(\d+) eventi nei prossimi 14 giorni$/, '$1 events in the next 14 days'], [/^1 evento nei prossimi 14 giorni$/, '1 event in the next 14 days'],
    [/^Collegato: 1 eventi trovati$/, 'Connected: 1 event found'],
    [/^Impossibile aggiornare: (.+)$/, 'Could not refresh: $1'], [/^Collegato: (\d+) eventi trovati$/, 'Connected: $1 events found'],
  ]);

  // ------------------------------------------------------------------ dati
  const ST = () => { const v = store.get('today', null); return v && typeof v === 'object' ? v : {}; };
  const setST = (patch) => store.update('today', (o) => ({ ...(o && typeof o === 'object' ? o : {}), ...patch }), {});
  let CAL = { calendars: [], events: [], updatedAt: 0 };
  let refreshingCal = false;

  const loc = () => CTRL.locale;
  const DAY = 86400000;
  const startOfDay = (ts = Date.now()) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d; };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const hm = (ts) => new Date(ts).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' });
  const fmtDur = (ms) => {
    const m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return `${m} min`;
    const hh = Math.floor(m / 60);
    const mm = m % 60;
    return mm ? `${hh} h ${mm} min` : `${hh} h`;
  };
  const calOf = (id) => CAL.calendars.find((c) => c.id === id);
  const calColor = (e) => calOf(e.cal)?.color || 'var(--accent)';
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const overlaps = (e, a, b) => e.start < +b && (e.end > +a || (e.end === e.start && e.start >= +a));
  const openLink = (url) => { if (/^https?:\/\//i.test(url || '')) app.openExternal(url); };

  function pushConfig() {
    const s = ST();
    CTRL.invoke('feat:today:config', {
      reminders: s.reminders !== false, minutes: Number(s.reminderMinutes) || 5,
      dndMeetings: !!s.dndMeetings, autoDnd: !!s.dndAuto,
    }).catch(() => {});
  }

  function setCal(snap) {
    if (!snap || !Array.isArray(snap.events)) return;
    CAL = snap;
    scheduleRefresh();
    settingsRerender();
  }

  async function refreshCalendars(id) {
    if (refreshingCal) return;
    refreshingCal = true;
    scheduleRefresh(true);
    try { setCal(await CTRL.invoke('feat:today:cal-refresh', id)); } catch (err) { console.error(err); }
    refreshingCal = false;
    scheduleRefresh(true);
  }

  /** prossima riunione (in corso o in arrivo) entro domani */
  function nextMeeting(onlyJoin) {
    const now = Date.now();
    const limit = +addDays(startOfDay(), 2);
    return CAL.events.find((e) => !e.allDay && e.end > now && e.start < limit && e.end - e.start <= 12 * 3600000 && (!onlyJoin || e.join)) || null;
  }

  // ------------------------------------------------------------------ dettaglio evento
  function whenText(e) {
    const d = new Date(e.start);
    const day = d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
    if (e.allDay) {
      const lastDay = new Date(e.end - 1);
      if (e.end - e.start > DAY) return `${day} – ${lastDay.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' })}`;
      return day;
    }
    return `${day}, ${hm(e.start)} – ${hm(e.end)}`;
  }

  function openEvent(e) {
    const cal = calOf(e.cal);
    openModal({
      title: 'Calendario',
      size: 'sm',
      body: h('div', { class: 'today-evd' },
        h('div', { class: 'today-evd-title', 'data-no-i18n': '' }, h('span', { class: 'today-dot', style: { background: calColor(e) } }), e.title || '—'),
        h('div', { class: 'today-evd-row' }, h('span', { html: I.calendar }), h('span', { 'data-no-i18n': '' }, whenText(e)), e.allDay ? h('span', { class: 'today-chip' }, 'Tutto il giorno') : null),
        cal ? h('div', { class: 'today-evd-row muted' }, h('span', { class: 'today-dot', style: { background: cal.color } }), h('span', { 'data-no-i18n': '' }, cal.name)) : null,
        e.location ? h('div', { class: 'today-evd-row' }, h('span', { html: I.pin }), h('span', { 'data-no-i18n': '' }, e.location)) : null,
        e.description ? h('div', { class: 'today-evd-desc', 'data-no-i18n': '' }, e.description) : null),
      footer: (close) => [
        e.url && e.url !== e.join ? h('button', { class: 'btn', onclick: () => openLink(e.url) }, h('span', { html: ICON.external }), 'Apri evento') : null,
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn', onclick: close }, 'Chiudi'),
        e.join ? h('button', { class: 'btn primary', onclick: () => { openLink(e.join); close(); } }, h('span', { html: I.video }), 'Partecipa') : null,
      ],
    });
  }

  // ------------------------------------------------------------------ schede predefinite
  function eventRow(e, dayStart, dayEnd) {
    const now = Date.now();
    const past = e.end <= now && !e.allDay;
    const ongoing = !e.allDay && e.start <= now && e.end > now;
    let time;
    if (e.allDay) time = h('span', { class: 'today-ev-time small' }, 'Tutto il giorno');
    else if (e.start < +dayStart) time = h('span', { class: 'today-ev-time small' }, `fino alle ${hm(e.end)}`);
    else time = h('span', { class: 'today-ev-time', 'data-no-i18n': '' }, hm(e.start), h('small', {}, e.end > e.start && e.end <= +dayEnd ? hm(e.end) : ''));
    return h('div', {
      class: `today-ev${past ? ' past' : ''}${ongoing ? ' now' : ''}`, role: 'button', tabindex: '0',
      onclick: () => openEvent(e), onkeydown: (ev) => { if (ev.key === 'Enter') openEvent(e); },
    },
    h('span', { class: 'today-ev-bar', style: { background: calColor(e) } }),
    time,
    h('span', { class: 'today-ev-main' },
      h('span', { class: 'today-ev-title', 'data-no-i18n': '' }, e.title || '—'),
      e.location ? h('span', { class: 'today-ev-loc', 'data-no-i18n': '' }, e.location) : null),
    e.join && !past ? h('button', {
      class: 'icon-btn today-join-mini', title: 'Partecipa', html: I.video,
      onclick: (ev) => { ev.stopPropagation(); openLink(e.join); },
    }) : null);
  }

  function renderAgenda(body) {
    if (!CAL.calendars.length) {
      body.replaceChildren(h('div', { class: 'today-empty' },
        h('div', { class: 'today-empty-icon', html: I.calendar }),
        h('p', {}, 'Collega il tuo calendario (Google, Outlook, iCloud) per vedere qui gli impegni di oggi e domani.'),
        h('button', { class: 'btn primary', onclick: () => app.openSettings('calendar') }, h('span', { html: ICON.plus }), 'Collega calendario')));
      return;
    }
    const now = Date.now();
    const d0 = startOfDay();
    const d1 = addDays(d0, 1);
    const d2 = addDays(d0, 2);
    const today = CAL.events.filter((e) => overlaps(e, d0, d1));
    const tomorrow = CAL.events.filter((e) => overlaps(e, d1, d2));
    const out = [];

    const next = nextMeeting(false);
    if (next) {
      const ongoing = next.start <= now;
      const label = ongoing ? 'In corso' : (next.join ? 'Prossima riunione' : 'Prossimo impegno');
      const count = ongoing ? `termina tra ${fmtDur(next.end - now)}` : (next.start - now < 60000 ? 'adesso' : `tra ${fmtDur(next.start - now)}`);
      const dayTxt = next.start >= +d1 ? `${new Date(next.start).toLocaleDateString(loc(), { weekday: 'long' })}, ` : '';
      out.push(h('div', { class: `today-next${ongoing ? ' live' : ''}${!ongoing && next.start - now <= 15 * 60000 ? ' soon' : ''}`, style: { '--cal': calColor(next) } },
        h('div', { class: 'today-next-text', role: 'button', tabindex: '0', onclick: () => openEvent(next) },
          h('div', { class: 'today-next-label' }, h('span', {}, label), h('span', { class: 'today-next-count' }, count)),
          h('div', { class: 'today-next-title', 'data-no-i18n': '' }, next.title || '—'),
          h('div', { class: 'today-next-meta', 'data-no-i18n': '' }, `${dayTxt}${hm(next.start)} – ${hm(next.end)}${next.location && !/^https?:/i.test(next.location) ? ` · ${next.location}` : ''}`)),
        next.join ? h('button', { class: 'btn primary today-join', onclick: () => openLink(next.join) }, h('span', { html: I.video }), 'Partecipa') : null));
    }

    // oggi
    const done = today.filter((e) => !e.allDay && e.end <= now);
    const rest = today.filter((e) => !done.includes(e));
    out.push(h('div', { class: 'today-day-label' }, 'Oggi'));
    if (!today.length) out.push(h('div', { class: 'today-none' }, 'Nessun impegno oggi'));
    else if (!rest.length) out.push(h('div', { class: 'today-none' }, 'Nessun altro impegno oggi'));
    const list = h('div', { class: 'today-ev-list' }, rest.slice(0, 12).map((e) => eventRow(e, d0, d1)));
    out.push(list);
    if (done.length) {
      const doneList = h('div', { class: 'today-ev-list', hidden: true }, done.map((e) => eventRow(e, d0, d1)));
      out.push(h('button', { class: 'today-link', onclick: (ev) => { doneList.hidden = !doneList.hidden; ev.currentTarget.classList.toggle('open', !doneList.hidden); } },
        done.length === 1 ? '1 già concluso' : `${done.length} già conclusi`), doneList);
    }
    // domani
    out.push(h('div', { class: 'today-day-label' }, h('span', {}, 'Domani'), h('span', { class: 'today-day-date', 'data-no-i18n': '' }, d1.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' }))));
    if (!tomorrow.length) out.push(h('div', { class: 'today-none' }, 'Nessun impegno domani'));
    else out.push(h('div', { class: 'today-ev-list' }, tomorrow.slice(0, 10).map((e) => eventRow(e, d1, d2))));
    const more = tomorrow.length - 10;
    if (more > 0) out.push(h('div', { class: 'today-more' }, `+${more} altri`));

    for (const c of CAL.calendars.filter((x) => x.error && x.enabled)) {
      out.push(h('button', { class: 'today-warn', onclick: () => app.openSettings('calendar') }, h('span', { html: ICON.info }),
        h('span', { 'data-no-i18n': '' }, `${c.name}: `), h('span', {}, c.error)));
    }
    body.replaceChildren(...out);
  }

  function unreadRows() {
    return app.services().filter((s) => s.enabled !== false)
      .map((s) => ({ s, u: app.unread(s.id) || { direct: 0, indirect: 0 } }))
      .filter((x) => (x.u.direct || 0) + (x.u.indirect || 0) > 0)
      .sort((a, b) => b.u.direct - a.u.direct || b.u.indirect - a.u.indirect);
  }

  function renderUnread(body) {
    const services = app.services();
    if (!services.length) {
      body.replaceChildren(h('div', { class: 'today-empty' }, h('div', { class: 'today-empty-icon', html: I.msg }),
        h('p', {}, 'Non hai ancora aggiunto servizi.'), h('p', { class: 'today-hint' }, 'Usa il pulsante + nella barra laterale per aggiungerne uno.')));
      return;
    }
    const rows = unreadRows();
    if (!rows.length) {
      body.replaceChildren(h('div', { class: 'today-empty ok' }, h('div', { class: 'today-empty-icon', html: I.check }),
        h('p', { class: 'today-strong' }, 'Tutto letto'), h('p', { class: 'today-hint' }, 'Nessun messaggio in attesa.')));
      return;
    }
    body.replaceChildren(h('div', { class: 'today-list' }, rows.slice(0, 8).map(({ s, u }) => h('button', {
      class: 'today-row', onclick: () => app.activate(s.id), title: s.name,
    },
    ui.serviceIcon ? ui.serviceIcon(s, 'today-svc') : null,
    h('span', { class: 'today-row-main' }, h('span', { class: 'today-row-title', 'data-no-i18n': '' }, s.name),
      !u.direct && u.indirect ? h('span', { class: 'today-row-sub' }, 'menzioni o attività') : null),
    u.direct ? h('span', { class: 'today-pill', 'data-no-i18n': '' }, u.direct > 999 ? '999+' : u.direct.toLocaleString(loc())) : h('span', { class: 'today-dot-ind' })))),
    ...(rows.length > 8 ? [h('div', { class: 'today-more' }, `+${rows.length - 8} altri`)] : []));
  }

  const taskState = new WeakMap();
  function renderTasks(body) {
    let st = taskState.get(body);
    if (!st) {
      const input = h('input', { type: 'text', placeholder: "Aggiungi un'attività… (Invio)", maxlength: '500' });
      const add = () => {
        const t = input.value.trim();
        if (!t) return;
        app.addTodo(t);
        input.value = '';
        scheduleRefresh(true);
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
      const list = h('div', { class: 'today-tasks' });
      body.replaceChildren(h('div', { class: 'today-task-add' }, input, h('button', { class: 'icon-btn', title: 'Aggiungi', html: ICON.plus, onclick: add })), list);
      st = { list };
      taskState.set(body, st);
    }
    const open = app.todos().filter((t) => !t.done);
    const today0 = +startOfDay();
    const complete = (t, row) => {
      row.classList.add('done');
      setTimeout(() => {
        app.updateTodos((list) => list.map((x) => (x.id === t.id ? { ...x, done: true, doneAt: Date.now() } : x)));
        toast('Attività completata', {
          action: { label: 'Annulla', fn: () => app.updateTodos((list) => list.map((x) => (x.id === t.id ? { ...x, done: false } : x))) },
        });
      }, 220);
    };
    if (!open.length) {
      st.list.replaceChildren(h('div', { class: 'today-none' }, 'Niente da fare. Annota qui le cose da ricordare.'));
      return;
    }
    st.list.replaceChildren(...open.slice(0, 8).map((t) => {
      let due = null;
      if (t.due) {
        const d = new Date(t.due);
        if (!Number.isNaN(+d)) {
          const late = +d < today0;
          due = h('span', { class: `today-chip${late ? ' late' : ''}`, 'data-no-i18n': '' }, d.toLocaleDateString(loc(), { day: 'numeric', month: 'short' }));
        }
      }
      const row = h('div', { class: 'today-task' });
      row.append(
        h('button', { class: 'today-check', title: 'Attività completata', html: I.check, onclick: () => complete(t, row) }),
        h('span', { class: 'today-task-text', 'data-no-i18n': '' }, t.text), ...(due ? [due] : []));
      return row;
    }), ...(open.length > 8 ? [h('div', { class: 'today-more' }, `+${open.length - 8} altre`)] : []));
  }

  function relTime(ts) {
    const rtf = new Intl.RelativeTimeFormat(loc(), { numeric: 'auto', style: 'short' });
    const s = Math.round((ts - Date.now()) / 1000);
    if (Math.abs(s) < 60) return rtf.format(0, 'minute');
    const m = Math.round(s / 60);
    if (Math.abs(m) < 60) return rtf.format(m, 'minute');
    const hh = Math.round(m / 60);
    if (Math.abs(hh) < 24) return rtf.format(hh, 'hour');
    return new Date(ts).toLocaleDateString(loc(), { day: 'numeric', month: 'short' });
  }

  function topNotifications() {
    return app.notifications().filter((n) => app.service(n.serviceId))
      .sort((a, b) => (a.read === b.read ? b.ts - a.ts : a.read ? 1 : -1)).slice(0, 6);
  }

  function renderNotifications(body) {
    const list = topNotifications();
    if (!list.length) { body.replaceChildren(h('div', { class: 'today-none center' }, 'Nessuna notifica recente.')); return; }
    body.replaceChildren(h('div', { class: 'today-list' }, list.map((n) => {
      const svc = app.service(n.serviceId);
      return h('button', { class: `today-row notif${n.read ? '' : ' unread'}`, onclick: () => { app.openNotification(n); scheduleRefresh(true); } },
        ui.serviceIcon ? ui.serviceIcon(svc, 'today-svc') : null,
        h('span', { class: 'today-row-main' },
          h('span', { class: 'today-row-title', 'data-no-i18n': '' }, n.title || svc.name),
          n.body ? h('span', { class: 'today-row-sub', 'data-no-i18n': '' }, n.body) : null),
        h('span', { class: 'today-row-time', 'data-no-i18n': '' }, relTime(n.ts)));
    })));
  }

  function priorityDate() {
    const date = startOfDay();
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  }
  function priorityIds() {
    const priorities = ST().priorities;
    return priorities?.day === priorityDate() && Array.isArray(priorities.ids) ? priorities.ids : [];
  }
  function savePriorities(ids) {
    setST({ priorities: { day: priorityDate(), ids } });
    scheduleRefresh();
  }

  function renderPriorities(body) {
    const tasks = app.todos();
    const byId = new Map(tasks.map((task) => [task.id, task]));
    const pinned = priorityIds().map((id) => byId.get(id)).filter(Boolean);
    const ids = pinned.map((task) => task.id);
    const candidates = tasks.filter((task) => !task.done && !ids.includes(task.id));
    const completed = pinned.filter((task) => task.done).length;
    const select = h('select', { 'aria-label': 'Scegli una priorità' },
      h('option', { value: '' }, 'Scegli una priorità'),
      candidates.map((task) => h('option', { value: task.id, 'data-no-i18n': '' }, task.text)));
    const add = h('button', { class: 'icon-btn', title: 'Fissa tra le priorità', 'aria-label': 'Fissa tra le priorità', html: ICON.plus, disabled: true, onclick: () => {
      if (select.value && candidates.some((task) => task.id === select.value)) savePriorities([...ids, select.value]);
    } });
    select.addEventListener('change', () => { add.disabled = !select.value; });
    const list = pinned.map((task) => h('div', { class: `today-task priority-row${task.done ? ' done' : ''}` },
      h('button', { class: 'today-check', title: task.done ? 'Riapri attività' : 'Completa attività',
        'aria-label': task.done ? 'Riapri attività' : 'Completa attività', 'aria-pressed': String(!!task.done), html: I.check,
        onclick: () => app.updateTodos((all) => all.map((item) => item.id === task.id ? { ...item, done: !item.done, doneAt: item.done ? null : Date.now() } : item)) }),
      h('span', { class: 'today-task-text', 'data-no-i18n': '', title: task.text }, task.text),
      h('button', { class: 'icon-btn', title: 'Rimuovi dalla priorità', 'aria-label': 'Rimuovi dalla priorità', html: ICON.x,
        onclick: () => savePriorities(ids.filter((id) => id !== task.id)) })));
    body.replaceChildren(
      pinned.length ? h('div', { class: 'today-priority-progress' },
        h('progress', { max: pinned.length, value: completed, 'aria-label': 'Priorità completate' }),
        h('span', { class: 'today-hint' }, `${completed} / ${pinned.length}`)) : null,
      h('div', { class: 'today-tasks' }, list),
      pinned.length < 3 && candidates.length ? h('div', { class: 'today-priority-picker' }, select, add) : null,
      !pinned.length && !candidates.length ? h('div', { class: 'today-none' }, 'Aggiungi un’attività per fissarla tra le priorità di oggi.') : null,
      !pinned.length && !candidates.length ? h('button', { class: 'today-link', onclick: () => app.openTodos() }, 'Apri attività') : null);
  }

  const workLinks = () => Array.isArray(ST().workLinks) ? ST().workLinks : [];
  function workUrl(raw) {
    try {
      const url = new URL(raw);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url : null;
    } catch { return null; }
  }

  function editWorkLink(item) {
    const name = h('input', { type: 'text', value: item?.name || '', maxlength: '80', autofocus: true });
    const url = h('input', { type: 'url', value: item?.url || '', placeholder: 'https://', maxlength: '2048' });
    const error = h('p', { class: 'today-err', role: 'alert', hidden: true });
    let close;
    const form = h('form', { class: 'today-link-form', onsubmit: (event) => {
      event.preventDefault();
      const parsed = workUrl(url.value.trim());
      if (!parsed) {
        error.textContent = CTRL.tr('Inserisci un indirizzo HTTP o HTTPS valido.');
        error.hidden = false;
        url.focus();
        return;
      }
      const link = { id: item?.id || CTRL.uid(), name: name.value.trim() || parsed.hostname, url: parsed.href };
      if (app.isLocked()) return;
      const links = workLinks();
      setST({ workLinks: item ? links.map((entry) => entry.id === item.id ? link : entry) : [...links, link] });
      scheduleRefresh();
      close();
    } },
    h('label', {}, 'Nome', name), h('label', {}, 'Indirizzo web', url), error,
    h('div', { class: 'row today-link-form-actions' },
      item ? h('button', { class: 'btn', type: 'button', onclick: () => {
        setST({ workLinks: workLinks().filter((entry) => entry.id !== item.id) });
        scheduleRefresh();
        close();
      } }, 'Rimuovi') : null,
      h('button', { class: 'btn primary', type: 'submit' }, 'Salva')));
    close = openModal({ title: item ? 'Modifica collegamento' : 'Aggiungi collegamento', body: form, size: 'sm' });
  }

  function renderWorkLinks(body) {
    const links = workLinks().flatMap((item) => {
      const url = workUrl(item?.url);
      return url ? [{ item, url }] : [];
    });
    body.replaceChildren(links.length
      ? h('div', { class: 'today-work-links' }, links.map(({ item, url }) => h('div', { class: 'today-work-link' },
        h('button', { class: 'today-row', onclick: () => openLink(url.href) },
          h('span', { class: 'today-row-main', 'data-no-i18n': '' },
            h('span', { class: 'today-row-title' }, item.name || url.hostname),
            h('span', { class: 'today-row-sub' }, url.hostname))),
        h('button', { class: 'icon-btn', title: 'Modifica collegamento', 'aria-label': 'Modifica collegamento', html: ICON.edit,
          onclick: () => editWorkLink(item) }))))
      : h('div', { class: 'today-none' }, 'Tieni a portata di mano ticket, documenti condivisi e portali di lavoro.'));
  }

  const quickActions = [
    ['focus-start', 'Avvia Focus', I.clock],
    ['notes-new', 'Nuova nota', ICON.plus],
    ['unified-mail', 'Posta unificata', ICON.inbox],
    ['clipboard-open', 'Cronologia appunti', I.clipboard],
  ];
  function renderQuickActions(body) {
    body.replaceChildren(h('div', { class: 'today-quick-actions' },
      quickActions.filter(([id]) => app.hasCommand(id)).map(([id, label, icon]) =>
        h('button', { class: 'btn', onclick: () => app.runCommand(id) }, h('span', { html: icon }), label)),
      h('button', { class: 'btn', onclick: () => app.openPalette() }, h('span', { html: ICON.search }), 'Cerca in CONTROLLO')));
  }

  const minute = () => Math.floor(Date.now() / 60000);
  const BUILTIN = [
    {
      id: 'agenda', title: 'Prossimi impegni', size: 'l', icon: I.calendar, render: renderAgenda,
      sig: () => `${CAL.updatedAt}|${CAL.calendars.map((c) => c.id + c.color + c.error).join()}|${CAL.events.length}|${minute()}|${refreshingCal}`,
      tools: () => [
        CAL.calendars.length ? h('button', { class: `icon-btn${refreshingCal ? ' today-spin' : ''}`, title: 'Aggiorna calendari', html: ICON.refresh, onclick: () => refreshCalendars() }) : null,
        h('button', { class: 'icon-btn', title: 'Impostazioni del calendario', html: ICON.gear, onclick: () => app.openSettings('calendar') }),
      ],
    },
    {
      id: 'priorities', title: 'Priorità di oggi', size: 'm', icon: I.check, render: renderPriorities,
      sig: () => JSON.stringify([priorityDate(), priorityIds(), app.todos()]),
    },
    {
      id: 'work-links', title: 'Collegamenti di lavoro', size: 'm', icon: I.link, render: renderWorkLinks,
      sig: () => JSON.stringify(workLinks()),
      tools: () => [h('button', { class: 'icon-btn', title: 'Aggiungi collegamento', 'aria-label': 'Aggiungi collegamento', html: ICON.plus, onclick: () => editWorkLink() })],
    },
    {
      id: 'quick-actions', title: 'Azioni rapide', size: 'm', icon: ICON.bolt, render: renderQuickActions,
      sig: () => quickActions.map(([id]) => app.hasCommand(id)).join('|'),
    },
    {
      id: 'unread', title: 'Da leggere', size: 'm', icon: I.msg, render: renderUnread,
      sig: () => app.services().map((s) => { const u = app.unread(s.id) || {}; return `${s.id}:${s.name}:${s.enabled}:${u.direct}:${u.indirect}`; }).join('|'),
    },
    {
      id: 'tasks', title: 'Attività', size: 'm', icon: ICON.todo, render: renderTasks,
      sig: () => `${app.todos().filter((t) => !t.done).map((t) => `${t.id}:${t.text}:${t.due || ''}`).join('|')}|${new Date().getDate()}`,
    },
    {
      id: 'notifications', title: 'Ultime notifiche', size: 'm', icon: ICON.bell, render: renderNotifications,
      sig: () => `${topNotifications().map((n) => `${n.id}:${n.read}`).join('|')}|${minute()}`,
    },
  ];

  // ------------------------------------------------------------------ vista
  const V = { container: null, head: null, editBar: null, grid: null, visible: false, edit: false, timer: null, mounted: new Map(), sigs: {}, dragId: null, pending: null };

  function cardDefs() {
    const ws = CTRL.widgets().map((w) => ({ id: `w:${w.id}`, title: w.title || w.id, size: w.size || 'm', icon: w.icon, widget: w }));
    return [...BUILTIN, ...ws];
  }
  function layout() {
    const l = ST().layout || {};
    return { order: Array.isArray(l.order) ? l.order : [], hidden: Array.isArray(l.hidden) ? l.hidden : [] };
  }
  function orderedDefs() {
    const defs = cardDefs();
    const { order } = layout();
    const pos = (d, i) => { const k = order.indexOf(d.id); return k < 0 ? 1000 + i : k; };
    return defs.map((d, i) => [d, pos(d, i)]).sort((a, b) => a[1] - b[1]).map(([d]) => d);
  }
  const saveLayout = (patch) => setST({ layout: { ...layout(), ...patch } });

  function moveCard(id, delta) {
    const ids = orderedDefs().map((d) => d.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    saveLayout({ order: ids });
    buildGrid();
  }
  function toggleHidden(id) {
    const hidden = new Set(layout().hidden);
    if (hidden.has(id)) hidden.delete(id); else hidden.add(id);
    saveLayout({ hidden: [...hidden] });
    buildGrid();
  }

  function unmountWidgets() {
    for (const m of V.mounted.values()) {
      if (m.def.widget && m.live) { try { m.def.widget.dispose?.(m.body); } catch (err) { console.error(err); } }
    }
    V.mounted.clear();
  }

  function makeCard(def, hidden, index, total) {
    const body = h('div', { class: 'today-card-body' });
    const tools = h('div', { class: 'today-card-tools' });
    const etools = h('div', { class: 'today-card-tools' });
    const card = h('section', { class: `today-card size-${def.size}${hidden ? ' is-hidden' : ''}${V.edit ? ' editing' : ''}`, 'data-id': def.id, tabindex: '-1' },
      h('header', { class: 'today-card-head' },
        V.edit ? h('span', { class: 'today-grip', html: I.grip }) : null,
        def.icon ? h('span', { class: 'today-card-icon', html: def.icon }) : null,
        h('h2', {}, def.title), V.edit ? null : tools, etools),
      body);
    if (V.edit) {
      card.draggable = true;
      etools.append(
        h('button', { class: 'icon-btn', title: 'Sposta su', html: ICON.up, disabled: index === 0, onclick: () => moveCard(def.id, -1) }),
        h('button', { class: 'icon-btn', title: 'Sposta giù', html: ICON.down, disabled: index === total - 1, onclick: () => moveCard(def.id, 1) }),
        h('button', { class: 'icon-btn', title: hidden ? 'Mostra' : 'Nascondi', html: hidden ? I.eyeOff : I.eye, onclick: () => toggleHidden(def.id) }));
      bindDrag(card, def.id);
    }
    const m = { def, card, body, tools, live: false };
    if (hidden) {
      body.append(h('div', { class: 'today-none center' }, 'Scheda nascosta'));
    } else if (def.widget) {
      try { def.widget.render(body); m.live = true; } catch (err) { console.error(err); body.append(h('div', { class: 'today-none' }, String(err.message || err))); }
    } else {
      m.live = true;
    }
    V.mounted.set(def.id, m);
    return card;
  }

  function bindDrag(card, id) {
    const clear = () => V.grid.querySelectorAll('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
    card.addEventListener('dragstart', (e) => {
      V.dragId = id;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); V.dragId = null; clear(); });
    card.addEventListener('dragover', (e) => {
      if (!V.dragId || V.dragId === id) return;
      e.preventDefault();
      const r = card.getBoundingClientRect();
      const after = (e.clientX - r.left) / r.width > 0.5;
      clear();
      card.classList.add(after ? 'drop-after' : 'drop-before');
    });
    card.addEventListener('drop', (e) => {
      if (!V.dragId || V.dragId === id) return;
      e.preventDefault();
      const after = card.classList.contains('drop-after');
      const ids = orderedDefs().map((d) => d.id).filter((x) => x !== V.dragId);
      const at = ids.indexOf(id);
      ids.splice(after ? at + 1 : at, 0, V.dragId);
      V.dragId = null;
      saveLayout({ order: ids });
      buildGrid();
    });
  }

  function buildGrid() {
    if (!V.grid) return;
    unmountWidgets();
    V.sigs = {};
    const hidden = new Set(layout().hidden);
    const defs = orderedDefs().filter((d) => V.edit || !hidden.has(d.id));
    V.grid.replaceChildren(...defs.map((d, i) => makeCard(d, hidden.has(d.id), i, defs.length)));
    if (!defs.length) V.grid.append(h('div', { class: 'today-none center today-allhidden' }, 'Tutte le schede sono nascoste. Clicca "Personalizza" per mostrarle.'));
    renderHead();
    refreshCards(true);
  }

  function refreshCards(force) {
    if (!V.visible) return;
    for (const m of V.mounted.values()) {
      const d = m.def;
      if (d.widget || !m.live) continue;
      let sig = '';
      try { sig = d.sig ? d.sig() : String(Math.random()); } catch { sig = String(Math.random()); }
      if (!force && V.sigs[d.id] === sig) continue;
      V.sigs[d.id] = sig;
      try {
        d.render(m.body);
        if (d.tools && !V.edit) m.tools.replaceChildren(...d.tools().filter(Boolean));
      } catch (err) { console.error('[today]', err); }
    }
    renderHead();
  }

  function scheduleRefresh(force) {
    if (!V.visible) return;
    if (force) V.force = true;
    clearTimeout(V.pending);
    V.pending = setTimeout(() => { const f = V.force; V.force = false; refreshCards(f); }, 120);
  }

  function focusCard(id) {
    const card = V.mounted.get(id)?.card;
    if (!card || card.classList.contains('is-hidden')) {
      if (!V.edit) setEdit(true);
      V.mounted.get(id)?.card.scrollIntoView({ block: 'nearest' });
      V.mounted.get(id)?.card.querySelector('.today-card-tools button:last-child')?.focus({ preventScroll: true });
      return;
    }
    card.scrollIntoView({ block: 'nearest' });
    card.focus({ preventScroll: true });
  }

  function renderHead() {
    if (!V.head) return;
    const now = new Date();
    const hr = now.getHours();
    const greet = hr >= 5 && hr < 13 ? 'Buongiorno' : hr >= 13 && hr < 18 ? 'Buon pomeriggio' : 'Buonasera';
    const date = now.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long' });
    const d = startOfDay();
    const nextDay = addDays(d, 1);
    const events = CAL.events.filter((e) => overlaps(e, d, nextDay) && e.end > +now).length;
    const unread = unreadRows().reduce((sum, item) => sum + (item.u.direct || 0), 0);
    const todo = app.todos().filter((t) => !t.done).length;
    const sig = `${greet}|${date}|${events}|${CAL.calendars.length}|${unread}|${todo}|${V.edit}|${CTRL.lang}`;
    if (V.head.dataset.sig === sig) return;
    V.head.dataset.sig = sig;
    const metric = (icon, value, label, action) => h('button', { class: 'today-metric', onclick: action },
      h('span', { class: 'today-metric-icon', html: icon }),
      h('span', {}, h('strong', {}, value), h('small', {}, label)));
    V.head.replaceChildren(
      h('div', { class: 'today-hello' },
        h('p', { class: 'today-date', 'data-no-i18n': '' }, date),
        h('h1', {}, greet),
        h('div', { class: 'today-metrics' },
          metric(I.calendar, CAL.calendars.length ? events : '–', 'Impegni rimanenti', () => {
            if (!CAL.calendars.length) app.openSettings('calendar');
            else focusCard('agenda');
          }),
          metric(I.msg, unread, 'Messaggi da leggere', () => focusCard('unread')),
          metric(ICON.todo, todo, 'Attività aperte', () => app.openTodos()))),
      h('div', { class: 'today-actions' },
        V.edit
          ? h('button', { class: 'btn primary', onclick: () => setEdit(false) }, h('span', { html: I.check }), 'Fine')
          : h('button', { class: 'btn', onclick: () => setEdit(true) }, h('span', { html: ICON.sliders || ICON.gear }), 'Personalizza')));
  }

  function setEdit(on) {
    V.edit = !!on;
    V.editBar.hidden = !V.edit;
    if (V.edit) {
      V.editBar.replaceChildren(
        h('span', { class: 'today-edit-hint' }, 'Trascina le schede o usa le frecce per riordinarle; usa l\'occhio per mostrarle o nasconderle.'),
        h('label', { class: 'today-edit-toggle' },
          h('span', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!ST().openOnStart, onchange: (e) => setST({ openOnStart: e.target.checked }) }), h('span')),
          h('span', {}, "Apri Oggi all'avvio")),
        h('button', { class: 'btn', onclick: () => { saveLayout({ order: [], hidden: [] }); buildGrid(); } }, 'Ripristina disposizione'));
    }
    buildGrid();
  }

  function startTimer() {
    stopTimer();
    V.timer = setInterval(() => { if (!document.hidden) refreshCards(false); }, 30000);
  }
  function stopTimer() { clearInterval(V.timer); V.timer = null; }

  CTRL.registerView({
    id: 'today', title: 'Oggi', icon: I.dashboard, sidebar: true, shortcut: 'Ctrl+Shift+O', order: 0,
    render(container) {
      V.container = container;
      container.classList.add('today-view');
      V.head = h('header', { class: 'today-head' });
      V.editBar = h('div', { class: 'today-editbar', hidden: true });
      V.grid = h('div', { class: 'today-grid' });
      container.append(h('div', { class: 'today-wrap' }, V.head, V.editBar, V.grid));
    },
    onShow() {
      V.visible = true;
      buildGrid();
      startTimer();
      // dati del calendario vecchi (es. dopo la sospensione del PC): aggiorna
      if (CAL.calendars.length && Date.now() - (CAL.updatedAt || 0) > 20 * 60000) refreshCalendars();
    },
    onHide() {
      V.visible = false;
      stopTimer();
      unmountWidgets();
      if (V.edit) { V.edit = false; V.editBar.hidden = true; }
    },
  });

  CTRL.on('notification', () => scheduleRefresh());
  CTRL.on('todos', () => scheduleRefresh());
  CTRL.on('service', () => scheduleRefresh());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleRefresh(); });

  // ------------------------------------------------------------------ comandi e ricerca
  CTRL.registerCommand({ id: 'today-open', label: 'Apri Oggi', icon: I.dashboard, keywords: 'oggi today dashboard cruscotto home agenda', shortcut: 'Ctrl+Shift+O', run: () => app.showView('today') });
  CTRL.registerCommand({ id: 'today-calendar-refresh', label: 'Aggiorna calendari', icon: I.calendar, keywords: 'calendario calendar ics refresh', run: () => refreshCalendars() });
  CTRL.registerCommand({
    id: 'today-join-next', label: 'Partecipa alla prossima riunione', icon: I.video, keywords: 'meet teams zoom webex riunione meeting join',
    run: () => { const n = nextMeeting(true); if (n) openLink(n.join); else toast('Nessuna riunione online in programma'); },
  });

  CTRL.registerSearchProvider({
    id: 'today-events', label: 'Calendario', limit: 6,
    search: (_raw, q) => CAL.events.filter((e) => e.end > Date.now() && norm(`${e.title} ${e.location}`).includes(q)).slice(0, 6).map((e) => ({
      title: e.title || '—',
      subtitle: whenText(e) + (e.location ? ` · ${e.location}` : ''),
      meta: new Date(e.start).toLocaleDateString(loc(), { day: 'numeric', month: 'short' }),
      icon: I.calendar,
      run: () => { app.showView('today'); openEvent(e); },
    })),
  });

  // ------------------------------------------------------------------ Non disturbare durante le riunioni
  let selfDnd = false;
  let meeting = { active: false };
  function setDndSelf(v) { selfDnd = true; try { app.setDnd(v); } finally { selfDnd = false; } }
  CTRL.onMain('feat:today:meeting', (m) => {
    meeting = m && typeof m === 'object' ? m : { active: false };
    const s = ST();
    if (meeting.active) {
      if (s.dndMeetings && !app.isDnd() && !s.dndAuto && s.dndSkip !== meeting.id && !app.isLocked()) {
        setDndSelf(true);
        setST({ dndAuto: meeting.id });
        pushConfig();
        toast('Non disturbare attivato per la riunione');
      }
    } else if (s.dndAuto) {
      if (app.isDnd()) { setDndSelf(false); toast('Riunione finita: Non disturbare disattivato'); }
      setST({ dndAuto: null });
      pushConfig();
    }
    scheduleRefresh(true);
  });
  CTRL.on('dnd', (on) => {
    if (selfDnd) return;
    // l'utente ha cambiato "Non disturbare" a mano: da qui in poi decide lui per questa riunione
    if (ST().dndAuto) {
      setST({ dndAuto: null, dndSkip: meeting.active ? meeting.id : null });
      pushConfig();
    } else if (on === false && meeting.active) {
      setST({ dndSkip: meeting.id });
    }
  });

  CTRL.onMain('feat:today:events', (snap) => setCal(snap));
  CTRL.onMain('feat:today:show', (p) => {
    app.showView('today');
    const e = CAL.events.find((x) => x.id === p?.event);
    if (e) openEvent(e);
  });

  // ------------------------------------------------------------------ impostazioni: Calendario
  const COLORS = ['#6d5dfc', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
  let settingsRef = null; // { rerender, node }
  function settingsRerender() {
    if (settingsRef && settingsRef.node?.isConnected) { try { settingsRef.rerender(); } catch { /* ignore */ } }
  }

  function colorPicker(value, onChange) {
    let cur = value;
    const wrap = h('div', { class: 'today-colors' });
    const draw = () => wrap.replaceChildren(...COLORS.map((c) => h('button', {
      type: 'button', class: `today-swatch${c === cur ? ' on' : ''}`, style: { background: c }, title: c,
      onclick: () => { cur = c; onChange(c); draw(); },
    })));
    draw();
    return wrap;
  }

  const HELP = {
    google: { label: 'Google', name: 'Google Calendar', steps: [
      'Apri Google Calendar sul web (calendar.google.com) dal computer.',
      'Nell\'elenco a sinistra passa sul calendario, clicca i tre puntini ⋮ e scegli "Impostazioni e condivisione".',
      'Scorri fino a "Integra il calendario".',
      'Copia "Indirizzo segreto in formato iCal" (finisce con .ics) e incollalo qui sotto.',
    ], placeholder: 'https://calendar.google.com/calendar/ical/…/private-…/basic.ics' },
    outlook: { label: 'Outlook', name: 'Outlook', steps: [
      'Apri Outlook sul web (outlook.office.com o outlook.live.com).',
      'Vai su Impostazioni ⚙ › Calendario › Calendari condivisi.',
      'In "Pubblica un calendario" scegli il calendario e "Può visualizzare tutti i dettagli", poi clicca Pubblica.',
      'Copia il link ICS e incollalo qui sotto.',
    ], note: "Se l'opzione non c'è, l'amministratore della tua azienda potrebbe averla disattivata.", placeholder: 'https://outlook.office365.com/owa/calendar/…/calendar.ics' },
    icloud: { label: 'iCloud', name: 'iCloud', steps: [
      "Apri l'app Calendario su iPhone o il sito iCloud.com.",
      'Tocca ⓘ accanto al calendario e attiva "Calendario pubblico".',
      'Copia il link (inizia con webcal://) e incollalo qui sotto.',
    ], placeholder: 'webcal://p…-caldav.icloud.com/published/2/…' },
    other: { label: 'Altro', name: 'Calendario', steps: [
      'Incolla qualsiasi link a un calendario .ics o webcal://. Funziona anche con un file .ics sul PC (es. C:\\Documenti\\calendario.ics).',
    ], placeholder: 'https://… .ics' },
  };

  const PLOGO = {
    google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.9 10.9 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
    microsoft: '<svg viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  };

  /** "Collega un calendario": da un account collegato (Google / Microsoft) oppure da un link ICS */
  async function openAddCalendar(onDone) {
    let acc = null;
    try { acc = await CTRL.invoke('feat:today:cal-accounts'); } catch { acc = null; }
    const withCal = (acc?.accounts || []).filter((a) => a.calendar);
    // "Da un account collegato" solo se l'app include l'accesso con Google o Microsoft
    const accountMode = !!(acc && acc.available && acc.configured);
    let mode = accountMode ? 'account' : 'link';
    let closeFn = null;
    const tabs = h('div', { class: 'today-addmode', hidden: !accountMode });
    const pane = h('div', { class: 'today-addpane' });
    const foot = h('div', { class: 'today-addfoot' });
    const draw = () => {
      if (!accountMode) { linkPane(); return; }
      tabs.replaceChildren(...[['account', 'Da un account collegato', I.user], ['link', 'Da un link (ICS)', I.link]].map(([k, label, icon]) => h('button', {
        type: 'button', class: `today-addmode-btn${mode === k ? ' on' : ''}`, onclick: () => { if (mode !== k) { mode = k; draw(); } },
      }, h('span', { html: icon }), label)));
      if (mode === 'account') accountPane(); else linkPane();
    };
    closeFn = openModal({ title: 'Collega un calendario', body: h('div', { class: 'today-add' }, tabs, pane), footer: foot });
    const finish = () => { closeFn(); onDone?.(); };

    // ---- da un account Google / Microsoft collegato
    let selAccount = withCal.find((a) => a.status === 'ok')?.id || null;
    let listToken = 0;
    function accountPane() {
      const err = h('div', { class: 'today-err', hidden: true });
      const accountsApi = window.CTRLAccounts;
      const connectBtn = (p) => h('button', { class: 'btn today-acc-connect', type: 'button', onclick: async () => {
        const r = await accountsApi.connect({ provider: p, uses: ['calendar'] });
        if (!r || !r.ok) return;
        acc = await CTRL.invoke('feat:today:cal-accounts').catch(() => acc);
        selAccount = r.account.id;
        accountPane();
      } }, h('span', { class: 'today-plogo', html: PLOGO[p] }), p === 'google' ? 'Collega account Google' : 'Collega account Microsoft');
      const list = (acc.accounts || []).filter((a) => a.calendar);
      const accRow = h('div', { class: 'today-acc-list' }, list.map((a) => h('button', {
        type: 'button', class: `today-acc${a.id === selAccount ? ' on' : ''}${a.status !== 'ok' ? ' bad' : ''}`,
        onclick: () => { selAccount = a.id; accountPane(); },
      }, h('span', { class: 'today-plogo', html: PLOGO[a.provider] }), h('span', { class: 'today-acc-mail', 'data-no-i18n': '' }, a.email),
      a.status !== 'ok' ? h('span', { class: 'today-chip' }, 'Da ricollegare') : null)));
      const connectRow = h('div', { class: 'row today-acc-connects' },
        acc.clients.google && accountsApi ? connectBtn('google') : null,
        acc.clients.microsoft && accountsApi ? connectBtn('microsoft') : null);
      const cals = h('div', { class: 'today-acc-cals' });
      const okBtn = h('button', { class: 'btn primary', disabled: true }, 'Collega');
      const picked = new Map();
      pane.replaceChildren(
        list.length ? h('div', { class: 'field' }, h('div', { class: 'label' }, 'Account'), accRow) : h('p', { class: 'today-hint' }, 'Nessun account collegato con il calendario. Collegane uno:'),
        connectRow,
        selAccount ? h('div', { class: 'field' }, h('div', { class: 'label' }, 'Calendari da mostrare'), cals) : null,
        err);
      foot.replaceChildren(h('button', { class: 'btn', onclick: () => closeFn() }, 'Annulla'), okBtn);
      const sel = list.find((a) => a.id === selAccount);
      if (!sel) return;
      if (sel.status !== 'ok') {
        cals.replaceChildren(h('p', { class: 'today-hint' }, 'L\'accesso a questo account è scaduto: ricollegalo per vedere i calendari.'),
          accountsApi ? h('button', { class: 'btn', onclick: async () => {
            const r = await accountsApi.connect({ provider: sel.provider, uses: ['calendar'], loginHint: sel.email });
            if (r && r.ok) { acc = await CTRL.invoke('feat:today:cal-accounts').catch(() => acc); accountPane(); }
          } }, 'Ricollega') : null);
        return;
      }
      cals.replaceChildren(h('div', { class: 'today-acc-loading' }, h('span', { class: 'today-spin-dot' }), h('span', {}, 'Carico i calendari…')));
      const my = ++listToken;
      CTRL.invoke('feat:today:cal-account-list', sel.id).catch((e) => ({ ok: false, error: e.message })).then((res) => {
        if (my !== listToken || !cals.isConnected) return;
        if (!res?.ok) { cals.replaceChildren(h('div', { class: 'today-err' }, res?.error || '?')); return; }
        if (!res.calendars.length) { cals.replaceChildren(h('p', { class: 'today-hint' }, 'Nessun calendario trovato in questo account.')); return; }
        let i = CAL.calendars.length;
        const update = () => { okBtn.disabled = !picked.size; };
        cals.replaceChildren(...res.calendars.map((c) => {
          const color = c.color || COLORS[i++ % COLORS.length];
          if (c.primary && !c.linked) picked.set(c.id, { id: c.id, name: c.name, color });
          return h('label', { class: `today-acc-cal${c.linked ? ' linked' : ''}` },
            h('input', { type: 'checkbox', checked: c.linked || picked.has(c.id), disabled: c.linked, onchange: (e) => {
              if (e.target.checked) picked.set(c.id, { id: c.id, name: c.name, color }); else picked.delete(c.id);
              update();
            } }),
            h('span', { class: 'today-dot', style: { background: color } }),
            h('span', { class: 'today-acc-cal-name', 'data-no-i18n': '' }, c.name),
            c.linked ? h('span', { class: 'today-chip' }, 'Già collegato') : null);
        }));
        update();
      });
      okBtn.addEventListener('click', async () => {
        if (!picked.size) return;
        okBtn.disabled = true;
        okBtn.textContent = CTRL.tr('Verifica in corso…');
        err.hidden = true;
        const res = await CTRL.invoke('feat:today:cal-add-account', { accountId: sel.id, calendars: [...picked.values()] }).catch((e) => ({ ok: false, error: e.message }));
        okBtn.disabled = false;
        okBtn.textContent = CTRL.tr('Collega');
        if (!res?.ok) { err.hidden = false; err.textContent = res?.error || '?'; return; }
        toast(`Collegato: ${res.count} eventi trovati`);
        try { setCal(await CTRL.invoke('feat:today:cal-list')); } catch { /* ignore */ }
        finish();
      });
    }

    // ---- da un link ICS
    function linkPane() {
      const p = linkForm(finish, () => closeFn());
      pane.replaceChildren(p.body);
      foot.replaceChildren(...p.footer);
      setTimeout(() => p.focus(), 30);
    }

    draw();
  }

  function linkForm(onDone, onCancel) {
    let provider = 'google';
    let color = COLORS[CAL.calendars.length % COLORS.length];
    let nameTouched = false;
    const nameIn = h('input', { type: 'text', maxlength: '60', value: HELP.google.name, oninput: () => { nameTouched = true; } });
    const urlIn = h('input', { type: 'url', autofocus: true, spellcheck: 'false', placeholder: HELP.google.placeholder, 'data-no-i18n': '' });
    const err = h('div', { class: 'today-err', hidden: true });
    const steps = h('div', { class: 'today-steps' });
    const tabs = h('div', { class: 'chips' });
    const drawHelp = () => {
      const p = HELP[provider];
      tabs.replaceChildren(...Object.entries(HELP).map(([k, v]) => h('button', {
        type: 'button', class: `chip${k === provider ? ' on' : ''}`,
        onclick: () => { provider = k; if (!nameTouched) nameIn.value = CTRL.tr(HELP[k].name); urlIn.placeholder = HELP[k].placeholder; drawHelp(); },
      }, v.label)));
      steps.replaceChildren(
        p.steps.length > 1 ? h('ol', {}, p.steps.map((s) => h('li', {}, s))) : h('p', {}, p.steps[0]),
        p.note ? h('p', { class: 'today-hint' }, p.note) : null);
    };
    drawHelp();
    let busy = false;
    const okBtn = h('button', { class: 'btn primary' }, 'Collega');
    const body = h('div', { class: 'form-grid' },
      h('div', { class: 'field' }, h('div', { class: 'label' }, 'Come trovo il link?'), tabs, steps),
      h('div', { class: 'field' }, h('label', {}, 'Link del calendario (ICS / iCal)'), urlIn,
        h('div', { class: 'hint' }, 'Il link è privato come una password: resta solo su questo PC, cifrato.')),
      h('div', { class: 'row' },
        h('div', { class: 'field grow' }, h('label', {}, 'Nome'), nameIn),
        h('div', { class: 'field' }, h('div', { class: 'label' }, 'Colore'), colorPicker(color, (c) => { color = c; }))),
      err);
    const submit = async () => {
      if (busy) return;
      const url = urlIn.value.trim();
      if (!url) { err.hidden = false; err.textContent = CTRL.tr('Incolla il link del calendario.'); urlIn.focus(); return; }
      busy = true;
      okBtn.disabled = true;
      okBtn.textContent = CTRL.tr('Verifica in corso…');
      err.hidden = true;
      let res;
      try { res = await CTRL.invoke('feat:today:cal-add', { name: nameIn.value.trim(), color, url }); } catch (e) { res = { ok: false, error: e.message }; }
      busy = false;
      okBtn.disabled = false;
      okBtn.textContent = CTRL.tr('Collega');
      if (!res?.ok) { err.hidden = false; err.textContent = res?.error || '?'; return; }
      toast(`Collegato: ${res.count} eventi trovati`);
      try { setCal(await CTRL.invoke('feat:today:cal-list')); } catch { /* ignore */ }
      onDone?.();
    };
    okBtn.addEventListener('click', submit);
    urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    return { body, footer: [h('button', { class: 'btn', onclick: () => onCancel() }, 'Annulla'), okBtn], focus: () => urlIn.focus() };
  }

  function openEditCalendar(cal, onDone) {
    let color = cal.color;
    const nameIn = h('input', { type: 'text', maxlength: '60', value: cal.name, autofocus: true });
    const urlIn = h('input', { type: 'url', spellcheck: 'false', placeholder: 'https://… .ics' });
    const err = h('div', { class: 'today-err', hidden: true });
    const okBtn = h('button', { class: 'btn primary' }, 'Salva');
    const close = openModal({
      title: 'Modifica calendario', size: 'sm',
      body: h('div', { class: 'form-grid' },
        h('div', { class: 'field' }, h('label', {}, 'Nome'), nameIn),
        h('div', { class: 'field' }, h('div', { class: 'label' }, 'Colore'), colorPicker(color, (c) => { color = c; })),
        cal.source === 'account' ? null : h('div', { class: 'field' }, h('label', {}, 'Nuovo link (facoltativo)'), urlIn, h('div', { class: 'hint' }, 'Lascia vuoto per mantenere il link attuale.')),
        err),
      footer: (cl) => [h('button', { class: 'btn', onclick: cl }, 'Annulla'), okBtn],
    });
    okBtn.addEventListener('click', async () => {
      okBtn.disabled = true;
      const res = await CTRL.invoke('feat:today:cal-update', { id: cal.id, name: nameIn.value.trim(), color, url: urlIn.value.trim() || undefined }).catch((e) => ({ ok: false, error: e.message }));
      okBtn.disabled = false;
      if (!res?.ok) { err.hidden = false; err.textContent = res?.error || '?'; return; }
      close();
      try { setCal(await CTRL.invoke('feat:today:cal-list')); } catch { /* ignore */ }
      onDone?.();
    });
  }

  function calStatus(c) {
    if (c.error) return h('div', { class: 'tr-desc today-err-text' }, `Impossibile aggiornare: ${c.error}`);
    if (!c.fetchedAt) return h('div', { class: 'tr-desc' }, 'Mai aggiornato');
    const d = new Date(c.fetchedAt);
    const sameDay = startOfDay(+d).getTime() === startOfDay().getTime();
    return h('div', { class: 'tr-desc' },
      c.account ? h('span', { 'data-no-i18n': '' }, `${c.account} · `) : null,
      h('span', {}, sameDay ? `Aggiornato alle ${hm(+d)}` : `Aggiornato il ${d.toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`),
      ' · ', h('span', {}, c.count === 1 ? '1 evento nei prossimi 14 giorni' : `${c.count} eventi nei prossimi 14 giorni`));
  }

  CTRL.registerSettingsTab({
    id: 'calendar', label: 'Calendario', icon: I.calendar,
    render(rerender) {
      const s = ST();
      const list = CAL.calendars.length
        ? h('div', { class: 'card' }, CAL.calendars.map((c) => h('div', { class: 'toggle-row today-cal-row' },
          h('span', { class: 'today-dot big', style: { background: c.color } }),
          h('div', { class: 'tr-text' }, h('div', { class: 'tr-title', 'data-no-i18n': '' }, c.name), calStatus(c)),
          h('button', { class: 'icon-btn', title: 'Aggiorna', html: ICON.refresh, onclick: async (e) => { e.currentTarget.classList.add('today-spin'); await refreshCalendars(c.id); rerender(); } }),
          h('button', { class: 'icon-btn', title: 'Modifica', html: ICON.edit, onclick: () => openEditCalendar(c, rerender) }),
          h('button', { class: 'icon-btn', title: 'Rimuovi', html: ICON.trash, onclick: async () => {
            if (!(await confirmDialog('Rimuovere il calendario?', 'Gli impegni di questo calendario non verranno più mostrati.', 'Rimuovi', true))) return;
            await CTRL.invoke('feat:today:cal-remove', c.id);
            setCal(await CTRL.invoke('feat:today:cal-list'));
            toast('Calendario rimosso');
            rerender();
          } }),
          h('span', { class: 'switch', title: 'Attivo' }, h('input', { type: 'checkbox', checked: c.enabled, onchange: async (e) => {
            await CTRL.invoke('feat:today:cal-update', { id: c.id, enabled: e.target.checked });
            setCal(await CTRL.invoke('feat:today:cal-list'));
            rerender();
          } }), h('span')))))
        : h('div', { class: 'card pad today-none' }, 'Nessun calendario collegato.');
      const nodes = [
        ui.section('Calendari collegati'),
        list,
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => openAddCalendar(rerender) }, h('span', { html: ICON.plus }), 'Collega un calendario'),
          CAL.calendars.length ? h('button', { class: 'btn', onclick: async () => { await refreshCalendars(); rerender(); } }, h('span', { html: ICON.refresh }), 'Aggiorna calendari') : null),
        h('p', { class: 'today-hint today-privacy' }, h('span', { html: ICON.shield }), h('span', {}, 'I link dei calendari sono privati come una password: restano solo su questo PC, cifrati con Windows, e non vengono sincronizzati con gli altri PC.')),
        ui.section('Promemoria e riunioni'),
        h('div', { class: 'card' },
          ui.toggleRow('Avvisami prima delle riunioni', "Una notifica poco prima dell'inizio: un clic apre il link della riunione.", s.reminders !== false, (v) => { setST({ reminders: v }); pushConfig(); rerender(); }),
          s.reminders !== false ? ui.selectRow('Quanto prima', '', String(s.reminderMinutes || 5), [['1', '1 minuto'], ['5', '5 minuti'], ['10', '10 minuti'], ['15', '15 minuti']], (v) => { setST({ reminderMinutes: Number(v) }); pushConfig(); }) : null,
          ui.toggleRow('Non disturbare durante le riunioni', 'Silenzia le notifiche dei servizi mentre è in corso una riunione del calendario e le riattiva alla fine.', !!s.dndMeetings, (v) => { setST({ dndMeetings: v, dndSkip: null }); pushConfig(); })),
        ui.section('Oggi'),
        h('div', { class: 'card' },
          ui.toggleRow("Apri Oggi all'avvio", 'Mostra il cruscotto quando apri CONTROLLO.', !!s.openOnStart, (v) => setST({ openOnStart: v }))),
      ];
      const anchor = h('div', { class: 'today-settings-anchor' });
      nodes.push(anchor);
      settingsRef = { rerender, node: anchor };
      return nodes;
    },
  });

  // ------------------------------------------------------------------ avvio
  // widget "Orologi", "Meteo", "Sistema" (file separato, caricato subito in parallelo)
  const widgetsLoaded = new Promise((resolve) => {
    const sc = document.createElement('script');
    sc.src = 'features/today/widgets.js';
    sc.onload = resolve;
    sc.onerror = () => { console.error('[today] widget non caricati'); resolve(); };
    document.head.append(sc);
  });

  CTRL.registerFeature({
    id: 'today',
    init: async () => {
      await Promise.race([widgetsLoaded, new Promise((r) => setTimeout(r, 3000))]);
      CTRL.invoke('feat:today:cal-list').then(setCal).catch((err) => console.warn('[today]', err));
      pushConfig();
      if (ST().openOnStart) app.showView('today');
    },
  });
})();
