'use strict';
/* global CTRL */
/** Focus / Pomodoro: sessioni con Non disturbare, riepilogo delle notifiche arrivate e statistiche del giorno. */
(() => {
  const { ui: { h, ICON, toast }, app, store } = CTRL;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    focus: P('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4M12 2v3"/>'),
    play: P('<path d="M7 4v16l13-8z"/>'),
    stop: P('<rect x="6" y="6" width="12" height="12" rx="2"/>'),
  };
  const PRESETS = [['25', 25, 5], ['50', 50, 10]];
  const RUN_KEY = 'controllo.focus.run';
  const MAX_DAYS = 90;

  CTRL.i18n.extend({
    Focus: 'Focus', 'Inizia': 'Start', 'Interrompi': 'Stop', 'Concentrazione': 'Focus time', Pausa: 'Break', Pronto: 'Ready',
    Personalizzato: 'Custom', 'minuti di lavoro': 'work minutes', 'minuti di pausa': 'break minutes',
    'Avvia la pausa automaticamente': 'Start the break automatically',
    'Durante la concentrazione è attivo Non disturbare: le notifiche arrivano in silenzio e le ritrovi qui alla fine.':
      'Do Not Disturb is on while you focus: notifications arrive silently and you find them here at the end.',
    'Salta la pausa': 'Skip break', '+5 min': '+5 min', Oggi: 'Today', 'Ultimi 7 giorni': 'Last 7 days',
    'Arrivate durante la sessione': 'Arrived during the session', Apri: 'Open', 'Nascondi': 'Dismiss',
    'Nessuna notifica durante la sessione.': 'No notifications during the session.',
    'Sessione completata': 'Session complete', 'Pausa finita': 'Break is over', 'Pronto per la prossima sessione?': 'Ready for the next session?',
    'Sessione di concentrazione avviata': 'Focus session started', 'Sessione interrotta': 'Session stopped',
    'Avvia una sessione di concentrazione': 'Start a focus session', 'Interrompi la sessione di concentrazione': 'Stop the focus session',
    'Apri Focus': 'Open Focus', 'Fine alle': 'Ends at', 'min oggi': 'min today', Chiudi: 'Close',
  }, [
    [/^Pausa di (\d+) minuti\.(.*)$/, 'Break of $1 minutes.$2'],
    [/^ (\d+) notifiche arrivate durante la sessione\.$/, ' $1 notifications arrived during the session.'],
    [/^ 1 notifica arrivata durante la sessione\.$/, ' 1 notification arrived during the session.'],
    [/^(\d+) sessioni · (\d+) min$/, '$1 sessions · $2 min'], [/^1 sessione · (\d+) min$/, '1 session · $1 min'],
    [/^Arrivate durante la sessione \((\d+)\)$/, 'Arrived during the session ($1)'],
    [/^Fine alle (.+)$/, 'Ends at $1'],
  ]);

  // ---------------------------------------------------------------- dati
  const conf = () => ({ preset: '25', work: 25, brk: 5, autoBreak: true, days: {}, ...(store.get('focus', {}) || {}) });
  const setConf = (patch) => store.update('focus', (d) => ({ ...(d || {}), ...patch }), {});
  const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function addStats(minutes, sessions) {
    if (minutes <= 0 && !sessions) return;
    store.update('focus', (d) => {
      const days = { ...((d && d.days) || {}) };
      const k = dayKey();
      const cur = days[k] || { sessions: 0, minutes: 0 };
      days[k] = { sessions: cur.sessions + sessions, minutes: cur.minutes + Math.max(0, Math.round(minutes)) };
      const keys = Object.keys(days).sort();
      while (keys.length > MAX_DAYS) delete days[keys.shift()];
      return { ...(d || {}), days };
    }, {});
  }
  const today = () => conf().days[dayKey()] || { sessions: 0, minutes: 0 };

  // ---------------------------------------------------------------- sessione (in memoria + localStorage, mai sincronizzata)
  let run = null; // { phase, startedAt, endAt, work, brk, prevDnd }
  let notifs = []; // notifiche arrivate durante la concentrazione
  let summary = null; // { items, ended }
  let endTimer = null;
  let tickTimer = null;
  let lastBadge = -1;
  const views = new Set(); // funzioni di disegno visibili (pannello, widget)

  const saveRun = () => { try { if (run) localStorage.setItem(RUN_KEY, JSON.stringify(run)); else localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } };
  const remaining = () => (run ? Math.max(0, run.endAt - Date.now()) : 0);

  function schedule() {
    clearTimeout(endTimer);
    clearInterval(tickTimer);
    endTimer = null;
    tickTimer = null;
    if (run) {
      endTimer = setTimeout(checkEnd, Math.min(remaining() + 50, 2 ** 31 - 1));
      // 1 secondo solo se il conto alla rovescia è visibile, altrimenti basta aggiornare il badge
      tickTimer = setInterval(tick, views.size ? 1000 : 15000);
    }
    tick();
  }

  function tick() {
    if (run && remaining() <= 0) { checkEnd(); return; }
    const mins = run ? Math.ceil(remaining() / 60000) : 0;
    if (mins !== lastBadge) { lastBadge = mins; app.refreshChrome(); }
    for (const draw of views) { try { draw(); } catch (err) { console.error(err); } }
  }

  function notifyMain(title, body) {
    CTRL.invoke('feat:focus:notify', { title: CTRL.tr(title), body }).catch(() => {});
  }

  function start(work, brk) {
    work = Math.min(240, Math.max(1, Math.round(Number(work) || 25)));
    brk = Math.min(60, Math.max(0, Math.round(Number(brk) || 0)));
    const prevDnd = run ? run.prevDnd : app.isDnd();
    run = { phase: 'work', startedAt: Date.now(), endAt: Date.now() + work * 60000, work, brk, prevDnd };
    notifs = [];
    summary = null;
    app.setDnd(true);
    saveRun();
    schedule();
    toast('Sessione di concentrazione avviata', { duration: 1800 });
  }

  function restoreDnd() {
    if (run && !run.prevDnd) app.setDnd(false);
  }

  function endWork(completed) {
    if (!run || run.phase !== 'work') return;
    const elapsed = Math.min(run.work * 60000, Date.now() - run.startedAt);
    addStats(completed ? run.work : Math.floor(elapsed / 60000), completed ? 1 : 0);
    restoreDnd();
    summary = { items: notifs.slice(), ended: Date.now() };
    notifs = [];
  }

  function checkEnd() {
    if (!run || remaining() > 0) { if (run) schedule(); return; }
    if (run.phase === 'work') {
      const r = run;
      endWork(true);
      const n = summary.items.length;
      const extra = n ? CTRL.tr(n === 1 ? ' 1 notifica arrivata durante la sessione.' : ` ${n} notifiche arrivate durante la sessione.`) : '';
      const autoBreak = conf().autoBreak !== false && r.brk > 0;
      notifyMain('Sessione completata', autoBreak ? CTRL.tr(`Pausa di ${r.brk} minuti.${extra}`) : `${CTRL.tr('Pronto per la prossima sessione?')}${extra}`);
      run = autoBreak ? { ...r, phase: 'break', startedAt: Date.now(), endAt: Date.now() + r.brk * 60000 } : null;
    } else {
      run = null;
      notifyMain('Pausa finita', CTRL.tr('Pronto per la prossima sessione?'));
    }
    saveRun();
    schedule();
  }

  function stop() {
    if (!run) return;
    if (run.phase === 'work') { endWork(false); toast('Sessione interrotta', { duration: 1800 }); }
    run = null;
    saveRun();
    schedule();
  }

  function extend(min) {
    if (!run) return;
    run.endAt += min * 60000;
    if (run.phase === 'work') run.work += min;
    saveRun();
    schedule();
  }

  // notifiche arrivate durante la concentrazione (registrate anche se silenziate)
  CTRL.on('notification', ({ service, notification }) => {
    if (!run || run.phase !== 'work' || !service) return;
    const title = String(notification?.title || service.name || '').slice(0, 200);
    const body = String(notification?.body || '').slice(0, 300);
    const hist = app.notifications().find((n) => n.serviceId === service.id && Date.now() - n.ts < 5000);
    notifs.unshift({ serviceId: service.id, title, body, ts: Date.now(), histId: hist?.id || null });
    if (notifs.length > 100) notifs.length = 100;
    for (const draw of views) { try { draw(); } catch { /* ignore */ } }
  });

  function openNotif(n) {
    const hist = n.histId && app.notifications().find((x) => x.id === n.histId);
    if (hist) app.openNotification(hist);
    else app.activate(n.serviceId);
  }

  // ---------------------------------------------------------------- interfaccia
  const fmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const statsLabel = (t) => (t.sessions === 1 ? `1 sessione · ${t.minutes} min` : `${t.sessions} sessioni · ${t.minutes} min`);

  function ring(size, frac, label, sub) {
    const r = size / 2 - 8;
    const c = 2 * Math.PI * r;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('class', 'focus-ring-svg');
    const mk = (cls, off) => {
      const el = document.createElementNS(NS, 'circle');
      el.setAttribute('cx', size / 2); el.setAttribute('cy', size / 2); el.setAttribute('r', r);
      el.setAttribute('class', cls);
      if (off != null) { el.setAttribute('stroke-dasharray', String(c)); el.setAttribute('stroke-dashoffset', String(off)); }
      return el;
    };
    svg.append(mk('focus-ring-bg'), mk('focus-ring-fg', c * (1 - Math.max(0, Math.min(1, frac)))));
    return h('div', { class: 'focus-ring', style: { width: `${size}px`, height: `${size}px` } }, svg,
      h('div', { class: 'focus-ring-txt' }, h('div', { class: 'focus-time' }, label), sub ? h('div', { class: 'focus-phase' }, sub) : null));
  }

  function summaryEl() {
    if (!summary) return null;
    const items = summary.items;
    return h('div', { class: 'focus-summary' },
      h('div', { class: 'focus-sum-head' }, h('div', { class: 'section-title' }, CTRL.tr(`Arrivate durante la sessione (${items.length})`)),
        h('button', { class: 'icon-btn', title: 'Nascondi', html: ICON.x, onclick: () => { summary = null; tick(); } })),
      items.length ? h('ul', { class: 'focus-sum-list' }, items.slice(0, 30).map((n) => {
        const svc = app.service(n.serviceId);
        return h('li', {},
          svc && CTRL.ui.serviceIcon ? CTRL.ui.serviceIcon(svc, 'focus-sum-icon') : null,
          h('div', { class: 'focus-sum-txt', 'data-no-i18n': '' }, h('div', { class: 'focus-sum-title' }, `${svc ? `${svc.name} · ` : ''}${n.title}`),
            n.body ? h('div', { class: 'focus-sum-body' }, n.body) : null),
          h('button', { class: 'btn', onclick: () => openNotif(n) }, 'Apri'));
      })) : h('div', { class: 'focus-sum-empty' }, 'Nessuna notifica durante la sessione.'));
  }

  function weekEl() {
    const days = conf().days;
    const list = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      list.push({ d, v: days[dayKey(d.getTime())]?.minutes || 0 });
    }
    const max = Math.max(25, ...list.map((x) => x.v));
    return h('div', { class: 'focus-week' }, list.map(({ d, v }) => h('div', { class: 'focus-bar', title: `${d.toLocaleDateString(CTRL.locale, { weekday: 'long', day: 'numeric' })}: ${v} min` },
      h('div', { class: 'focus-bar-fill', style: { height: `${Math.max(v ? 6 : 2, (v / max) * 100)}%` } }),
      h('div', { class: 'focus-bar-lbl' }, d.toLocaleDateString(CTRL.locale, { weekday: 'narrow' })))));
  }

  function renderPanel(container) {
    let built = null;
    const draw = () => {
      const c = conf();
      const key = run ? `${run.phase}` : `idle-${c.preset}-${c.work}-${c.brk}-${c.autoBreak}-${!!summary}-${summary?.items.length}`;
      // durante il conto alla rovescia aggiorna solo l'anello (non ricostruisce il pannello)
      if (built && built.key === key && run && built.ringBox) {
        const total = (run.phase === 'work' ? run.work : run.brk) * 60000;
        built.ringBox.replaceChildren(ring(190, remaining() / total, fmt(remaining()), CTRL.tr(run.phase === 'work' ? 'Concentrazione' : 'Pausa')));
        if (built.notifCount !== notifs.length) built = null; else return;
      }
      if (built && built.key === key && !run) return;
      const ringBox = h('div', { class: 'focus-ring-box' });
      let controls;
      if (run) {
        const total = (run.phase === 'work' ? run.work : run.brk) * 60000;
        ringBox.append(ring(190, remaining() / total, fmt(remaining()), CTRL.tr(run.phase === 'work' ? 'Concentrazione' : 'Pausa')));
        const endsAt = new Date(run.endAt).toLocaleTimeString(CTRL.locale, { hour: '2-digit', minute: '2-digit' });
        controls = h('div', { class: 'focus-controls' },
          h('div', { class: 'focus-ends' }, CTRL.tr(`Fine alle ${endsAt}`)),
          h('div', { class: 'row', style: { justifyContent: 'center', gap: '8px' } },
            h('button', { class: 'btn', onclick: () => extend(5) }, '+5 min'),
            run.phase === 'work'
              ? h('button', { class: 'btn danger', onclick: stop }, h('span', { html: IC.stop }), 'Interrompi')
              : h('button', { class: 'btn primary', onclick: stop }, 'Salta la pausa')),
          run.phase === 'work' && notifs.length ? h('div', { class: 'focus-waiting' }, h('span', { html: ICON.bellOff || ICON.bell }), `${notifs.length}`) : null);
      } else {
        ringBox.append(ring(190, 1, `${c.work}:00`, CTRL.tr('Pronto')));
        const presetChip = (id, w, b, label) => h('button', { class: `chip${c.preset === id ? ' on' : ''}`, onclick: () => { setConf({ preset: id, work: w, brk: b }); draw(); } }, label);
        const custom = c.preset === 'custom' ? h('div', { class: 'focus-custom' },
          h('label', {}, h('input', { type: 'number', min: '1', max: '240', value: String(c.work), onchange: (e) => { setConf({ work: Math.min(240, Math.max(1, Number(e.target.value) || 25)) }); draw(); } }), h('span', {}, 'minuti di lavoro')),
          h('label', {}, h('input', { type: 'number', min: '0', max: '60', value: String(c.brk), onchange: (e) => { setConf({ brk: Math.min(60, Math.max(0, Number(e.target.value) || 0)) }); draw(); } }), h('span', {}, 'minuti di pausa'))) : null;
        controls = h('div', { class: 'focus-controls' },
          h('div', { class: 'chips', style: { justifyContent: 'center' } },
            PRESETS.map(([id, w, b]) => presetChip(id, w, b, `${w} / ${b}`)),
            h('button', { class: `chip${c.preset === 'custom' ? ' on' : ''}`, onclick: () => { setConf({ preset: 'custom' }); draw(); } }, 'Personalizzato')),
          custom,
          h('button', { class: 'btn primary big focus-start', onclick: () => start(c.work, c.brk) }, h('span', { html: IC.play }), 'Inizia'),
          h('label', { class: 'focus-auto' }, h('input', { type: 'checkbox', checked: c.autoBreak !== false, onchange: (e) => setConf({ autoBreak: e.target.checked }) }), h('span', {}, 'Avvia la pausa automaticamente')),
          h('p', { class: 'focus-hint' }, 'Durante la concentrazione è attivo Non disturbare: le notifiche arrivano in silenzio e le ritrovi qui alla fine.'));
      }
      const t = today();
      const body = h('div', { class: 'focus-body' }, ringBox, controls, summaryEl(),
        h('div', { class: 'section-title' }, 'Ultimi 7 giorni'), weekEl());
      container.replaceChildren(
        h('header', {}, h('h3', {}, 'Focus'), h('button', { class: 'icon-btn', title: 'Chiudi', html: ICON.x, onclick: () => app.closePanel() })),
        body,
        h('footer', {}, h('span', {}, CTRL.tr('Oggi')), h('strong', { class: 'focus-today' }, CTRL.tr(statsLabel(t)))));
      built = { key, ringBox: run ? ringBox : null, notifCount: notifs.length };
    };
    return draw;
  }

  let panelDraw = null;
  CTRL.registerPanel({
    id: 'focus', title: 'Focus', icon: IC.focus, shortcut: 'Ctrl+Shift+F', className: 'focus-panel',
    badge: () => (run ? Math.max(1, Math.ceil(remaining() / 60000)) : 0),
    render(container) { panelDraw = renderPanel(container); },
    onShow() { views.add(panelDraw); schedule(); },
    onHide() { views.delete(panelDraw); schedule(); },
  });

  CTRL.registerCommand({ id: 'focus-open', label: 'Apri Focus', icon: IC.focus, keywords: 'focus pomodoro concentrazione timer', shortcut: 'Ctrl+Shift+F', run: () => app.togglePanel('focus') });
  CTRL.registerCommand({ id: 'focus-start', label: 'Avvia una sessione di concentrazione', icon: IC.play, keywords: 'focus pomodoro inizia start timer', run: () => { const c = conf(); start(c.work, c.brk); app.openPanel('focus'); } });
  CTRL.registerCommand({ id: 'focus-stop', label: 'Interrompi la sessione di concentrazione', icon: IC.stop, keywords: 'focus pomodoro stop', run: stop });

  CTRL.registerWidget({
    id: 'focus', title: 'Focus', size: 's',
    render(container) {
      const draw = () => {
        const t = today();
        container.replaceChildren(h('div', { class: 'focus-widget' },
          run ? h('div', { class: 'focus-w-time' }, fmt(remaining())) : h('div', { class: 'focus-w-time' }, `${t.minutes}`, h('small', {}, ` ${CTRL.tr('min oggi')}`)),
          h('div', { class: 'focus-w-sub' }, run ? CTRL.tr(run.phase === 'work' ? 'Concentrazione' : 'Pausa') : CTRL.tr(statsLabel(t))),
          run
            ? h('button', { class: 'btn', onclick: stop }, h('span', { html: IC.stop }), run.phase === 'work' ? 'Interrompi' : 'Salta la pausa')
            : h('button', { class: 'btn primary', onclick: () => { const c = conf(); start(c.work, c.brk); } }, h('span', { html: IC.play }), 'Inizia')));
      };
      this._draw = draw;
      views.add(draw);
      schedule();
    },
    dispose() { if (this._draw) views.delete(this._draw); this._draw = null; schedule(); },
  });

  CTRL.onMain('feat:focus:open', () => app.openPanel('focus'));

  CTRL.registerFeature({
    id: 'focus',
    init: () => {
      // sessione in corso prima di un riavvio dell'interfaccia
      try {
        const saved = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
        if (saved && saved.endAt && saved.phase && Number.isFinite(saved.endAt)) {
          run = saved;
          if (remaining() <= 0) checkEnd(); else schedule();
        }
      } catch { /* ignore */ }
    },
  });
})();
