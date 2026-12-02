/* Blocco pubblicità: impostazioni, statistiche e widget. Il blocco vero e proprio gira nel processo principale. */
(() => {
  const { ui: { h, ICON, toast, confirmDialog }, app, store } = CTRL;

  CTRL.i18n.extend({
    'Blocco pubblicità': 'Ad blocker',
    'Pubblicità bloccate': 'Blocked ads',
    'Bloccati oggi': 'Blocked today',
    'In totale': 'In total',
    'Popup bloccati oggi': 'Popups blocked today',
    'Livello di blocco': 'Blocking level',
    'Spento': 'Off',
    'Standard': 'Standard',
    'Aggressivo': 'Aggressive',
    'Massimo': 'Maximum',
    'Consigliato': 'Recommended',
    'Nessun blocco: le pagine si caricano così come sono.': 'No blocking: pages load as they are.',
    'Blocca pubblicità e tracciatori, con la massima compatibilità.': 'Blocks ads and trackers, with maximum compatibility.',
    'Anche avvisi sui cookie, banner fastidiosi e popup pubblicitari.': 'Also cookie notices, annoying banners and ad popups.',
    'Anche pulsanti social, avvisi anti-adblock e nuove finestre verso altri siti. Qualche sito potrebbe non funzionare.': 'Also social buttons, anti-adblock warnings and new windows to other sites. Some sites may not work.',
    'Opzioni': 'Options',
    'Blocca popup e nuove schede': 'Block popups and new tabs',
    'Ferma le finestre e le schede pubblicitarie aperte dai siti (livelli Aggressivo e Massimo). Gli accessi (Google, Microsoft…) e i pagamenti restano consentiti.': 'Stops ad windows and tabs opened by websites (Aggressive and Maximum levels). Sign-ins (Google, Microsoft…) and payments stay allowed.',
    'Blocca la pubblicità su YouTube': 'Block ads on YouTube',
    'Salta gli spot nei video e nasconde gli annunci della pagina. Disattivalo se un video non parte.': 'Skips video ads and hides ads on the page. Turn it off if a video does not start.',
    'Siti esclusi': 'Excluded sites',
    'Su questi siti il blocco è disattivato (anche "Disattiva su questo sito" nel browser).': 'Blocking is off on these sites (also "Turn off on this site" in the browser).',
    'Nessun sito escluso.': 'No excluded sites.',
    'es. esempio.it': 'e.g. example.com',
    'Aggiungi': 'Add',
    'Indirizzo non valido': 'Invalid address',
    'Rimuovi': 'Remove',
    'Servizi': 'Services',
    'Blocca pubblicità anche nei servizi': 'Block ads in services too',
    'Normalmente il blocco vale solo per il browser, per non rischiare di rompere WhatsApp, Gmail e gli altri servizi. Scegli i servizi in cui attivarlo.': 'Normally blocking only applies to the browser, so WhatsApp, Gmail and other services do not break. Choose the services where you want it.',
    'Nessun servizio web da mostrare.': 'No web services to show.',
    'Ricarica il servizio per applicare del tutto la modifica.': 'Reload the service to fully apply the change.',
    'Liste dei filtri': 'Filter lists',
    'Ultimo aggiornamento': 'Last update',
    'mai': 'never',
    'Aggiorna ora': 'Update now',
    'Aggiornamento…': 'Updating…',
    'Liste aggiornate': 'Lists updated',
    'Aggiornamento non riuscito': 'Update failed',
    'Le liste si aggiornano da sole ogni giorno.': 'Lists update automatically every day.',
    'regole': 'rules',
    'Stato': 'Status',
    'pronto': 'ready',
    'in caricamento': 'loading',
    'download delle liste': 'downloading lists',
    'preparazione': 'preparing',
    'errore': 'error',
    'non ancora caricato (si carica alla prima pagina)': 'not loaded yet (loads with the first page)',
    'Azzera statistiche': 'Reset statistics',
    'Azzerare le statistiche?': 'Reset statistics?',
    'I contatori delle pubblicità bloccate ripartiranno da zero.': 'Blocked ad counters will start again from zero.',
    'Azzera': 'Reset',
    'popup': 'popups',
    'livello': 'level',
    'Blocco spento': 'Blocking off',
  });

  const KEY = 'adblock';
  const DEF = { level: 'aggressive', popups: true, youtube: true, allowlist: [], services: [] };
  const LEVELS = [
    ['off', 'Spento', 'Nessun blocco: le pagine si caricano così come sono.'],
    ['standard', 'Standard', 'Blocca pubblicità e tracciatori, con la massima compatibilità.'],
    ['aggressive', 'Aggressivo', 'Anche avvisi sui cookie, banner fastidiosi e popup pubblicitari.'],
    ['max', 'Massimo', 'Anche pulsanti social, avvisi anti-adblock e nuove finestre verso altri siti. Qualche sito potrebbe non funzionare.'],
  ];
  const LEVEL_ICON = {
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z"/><path d="M4 4l16 16"/></svg>',
    standard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z"/></svg>',
    aggressive: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>',
    max: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6l7-3z" fill="currentColor" fill-opacity=".18"/><path d="M9 12l2 2 4-4"/></svg>',
  };
  const STATE_LABEL = { ready: 'pronto', loading: 'in caricamento', downloading: 'download delle liste', building: 'preparazione', error: 'errore', idle: 'non ancora caricato (si carica alla prima pagina)' };
  const HOST_RE = /^(?=.{1,253}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

  let state = null;
  const subs = new Set();
  const notify = () => { for (const fn of subs) { try { fn(); } catch (err) { console.error(err); } } };
  const settings = () => ({ ...DEF, ...(state ? state.settings : {}), ...(store.get(KEY) || {}) });
  const fmt = (n) => (Number(n) || 0).toLocaleString(CTRL.locale);

  async function save(patch) {
    const next = { ...settings(), ...patch };
    store.set(KEY, next);
    try { state = await CTRL.invoke('feat:adblock:settings', next); } catch (err) { console.error(err); }
    if (state) store.set(KEY, state.settings);
    notify();
  }

  // modifiche partite dal processo principale (es. "Disattiva su questo sito" nel browser)
  CTRL.onMain('feat:adblock:settings-changed', (s) => {
    if (s && typeof s === 'object') store.set(KEY, s);
    if (state) state.settings = s;
    notify();
  });
  CTRL.onMain('feat:adblock:changed', (st) => {
    if (!st || typeof st !== 'object') return;
    state = st;
    notify();
  });

  CTRL.registerFeature({
    id: 'adblock',
    init: async () => {
      const saved = store.get(KEY);
      try {
        if (saved && typeof saved === 'object') state = await CTRL.invoke('feat:adblock:settings', saved);
        else { state = await CTRL.invoke('feat:adblock:state'); store.set(KEY, state.settings); }
      } catch (err) { console.error('[adblock]', err); }
      notify();
    },
  });

  // servizi web (escluse posta e browser, che hanno un proprio motore o nessuna pubblicità)
  function webServices() {
    const recipes = window.RECIPES || [];
    return app.services().filter((s) => {
      const kind = s.kind || (recipes.find((r) => r.id === s.recipe) || {}).kind;
      return kind !== 'browser' && kind !== 'mail';
    });
  }

  // ------------------------------------------------------------ impostazioni
  function render(rerender) {
    const root = h('div', { class: 'adblock-settings' });
    let servicesOpen = settings().services.length > 0;

    const draw = () => {
      const s = settings();
      const st = (state && state.stats) || {};
      const eng = (state && state.engine) || {};
      const nodes = [];

      nodes.push(h('div', { class: 'adblock-stats' },
        stat(fmt(st.today), 'Bloccati oggi', true),
        stat(fmt(st.total), 'In totale'),
        stat(fmt(st.popupsToday), 'Popup bloccati oggi')));

      nodes.push(CTRL.ui.section('Livello di blocco'));
      nodes.push(h('div', { class: 'adblock-levels', role: 'radiogroup' }, LEVELS.map(([id, label, desc]) => h('button', {
        class: `adblock-level${s.level === id ? ' on' : ''}`,
        role: 'radio',
        'aria-checked': s.level === id ? 'true' : 'false',
        onclick: () => { if (s.level !== id) save({ level: id }); },
      },
      h('span', { class: `adblock-level-icon lv-${id}`, html: LEVEL_ICON[id] }),
      h('span', { class: 'adblock-level-text' },
        h('span', { class: 'adblock-level-title' }, label, id === 'aggressive' ? h('span', { class: 'adblock-badge' }, 'Consigliato') : null),
        h('span', { class: 'adblock-level-desc' }, desc))))));

      nodes.push(CTRL.ui.section('Opzioni'));
      nodes.push(h('div', { class: 'card' },
        CTRL.ui.toggleRow('Blocca popup e nuove schede', 'Ferma le finestre e le schede pubblicitarie aperte dai siti (livelli Aggressivo e Massimo). Gli accessi (Google, Microsoft…) e i pagamenti restano consentiti.', s.popups, (v) => save({ popups: v })),
        CTRL.ui.toggleRow('Blocca la pubblicità su YouTube', 'Salta gli spot nei video e nasconde gli annunci della pagina. Disattivalo se un video non parte.', s.youtube, (v) => save({ youtube: v }))));

      // siti esclusi
      nodes.push(CTRL.ui.section('Siti esclusi'));
      const input = h('input', { type: 'text', placeholder: 'es. esempio.it', spellcheck: false });
      const add = () => {
        let v = input.value.trim().toLowerCase();
        try { if (/^[a-z]+:\/\//.test(v)) v = new URL(v).hostname; } catch { v = ''; }
        v = v.replace(/^www\./, '').replace(/\/.*$/, '');
        if (!HOST_RE.test(v)) { toast('Indirizzo non valido', { error: true }); return; }
        if (!s.allowlist.includes(v)) save({ allowlist: [...s.allowlist, v] });
        input.value = '';
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
      nodes.push(h('div', { class: 'card pad' },
        h('div', { class: 'hint adblock-hint' }, 'Su questi siti il blocco è disattivato (anche "Disattiva su questo sito" nel browser).'),
        s.allowlist.length
          ? h('div', { class: 'adblock-allow' }, s.allowlist.slice().sort().map((host) => h('span', { class: 'chip adblock-host' },
            h('span', { 'data-no-i18n': '' }, host),
            h('button', { class: 'icon-btn adblock-x', title: 'Rimuovi', html: ICON.x, onclick: () => save({ allowlist: s.allowlist.filter((x) => x !== host) }) }))))
          : h('div', { class: 'empty-hint adblock-empty' }, 'Nessun sito escluso.'),
        h('div', { class: 'row adblock-add' }, input, h('button', { class: 'btn', onclick: add }, h('span', { html: ICON.plus }), 'Aggiungi'))));

      // servizi
      nodes.push(CTRL.ui.section('Servizi'));
      const svcs = webServices();
      nodes.push(h('div', { class: 'card' },
        CTRL.ui.toggleRow('Blocca pubblicità anche nei servizi', 'Normalmente il blocco vale solo per il browser, per non rischiare di rompere WhatsApp, Gmail e gli altri servizi. Scegli i servizi in cui attivarlo.', servicesOpen, (v) => {
          servicesOpen = v;
          if (!v && s.services.length) save({ services: [] }); else draw();
        }),
        servicesOpen ? h('div', { class: 'adblock-svcs' },
          svcs.length ? svcs.map((svc) => {
            const on = s.services.includes(svc.id);
            return h('label', { class: `chip${on ? ' on' : ''}` },
              h('input', { type: 'checkbox', checked: on, onchange: (e) => {
                const list = e.target.checked ? [...s.services, svc.id] : s.services.filter((x) => x !== svc.id);
                save({ services: list });
                toast('Ricarica il servizio per applicare del tutto la modifica.');
              } }),
              h('span', { class: 'chip-user', 'data-no-i18n': '' }, svc.name || svc.id));
          }) : h('div', { class: 'empty-hint' }, 'Nessun servizio web da mostrare.')) : null));

      // liste
      nodes.push(CTRL.ui.section('Liste dei filtri'));
      const btn = h('button', { class: 'btn', onclick: async () => {
        btn.disabled = true;
        btn.lastChild.textContent = CTRL.tr('Aggiornamento…');
        const r = await CTRL.invoke('feat:adblock:update-now').catch((err) => ({ ok: false, error: err.message }));
        if (r && r.state) state = r.state;
        toast(r && r.ok ? 'Liste aggiornate' : 'Aggiornamento non riuscito', { error: !(r && r.ok) });
        draw();
      } }, h('span', { html: ICON.refresh }), h('span', {}, eng.state === 'downloading' || eng.state === 'building' ? 'Aggiornamento…' : 'Aggiorna ora'));
      if (eng.state === 'downloading' || eng.state === 'building') btn.disabled = true;
      const when = eng.builtAt ? new Date(eng.builtAt).toLocaleString(CTRL.locale, { dateStyle: 'short', timeStyle: 'short' }) : null;
      nodes.push(h('div', { class: 'card pad adblock-lists' },
        h('div', { class: 'adblock-kv' }, h('span', {}, 'Ultimo aggiornamento'), when ? h('b', { 'data-no-i18n': '' }, when) : h('b', {}, 'mai')),
        h('div', { class: 'adblock-kv' }, h('span', {}, 'Stato'), h('b', {}, STATE_LABEL[eng.state] || STATE_LABEL.idle)),
        eng.rules ? h('div', { class: 'adblock-kv' }, h('span', {}, 'Liste dei filtri'),
          h('b', { 'data-no-i18n': '' }, `${eng.lists} · ${fmt(eng.rules)} `, h('span', {}, 'regole'))) : null,
        eng.error && eng.state === 'error' ? h('div', { class: 'hint adblock-err', 'data-no-i18n': '' }, String(eng.error)) : null,
        h('div', { class: 'row adblock-actions' }, btn, h('span', { class: 'hint' }, 'Le liste si aggiornano da sole ogni giorno.'), h('span', { class: 'spacer grow' }),
          h('button', { class: 'btn', onclick: async () => {
            if (!(await confirmDialog('Azzerare le statistiche?', 'I contatori delle pubblicità bloccate ripartiranno da zero.', 'Azzera', true))) return;
            state = await CTRL.invoke('feat:adblock:reset-stats');
            draw();
          } }, 'Azzera statistiche'))));

      root.replaceChildren(...nodes.filter(Boolean));
    };

    // aggiornamento in tempo reale mentre la scheda è aperta
    let pending = false;
    const onUpdate = () => {
      if (!root.isConnected) { subs.delete(onUpdate); return; }
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        // non ridisegnare mentre si scrive un indirizzo
        if (root.contains(document.activeElement) && document.activeElement.tagName === 'INPUT' && document.activeElement.type === 'text') {
          const st = (state && state.stats) || {};
          const vals = root.querySelectorAll('.adblock-stat-n');
          [st.today, st.total, st.popupsToday].forEach((v, i) => { if (vals[i]) vals[i].textContent = fmt(v); });
          return;
        }
        draw();
      });
    };
    subs.add(onUpdate);
    draw();
    CTRL.invoke('feat:adblock:state').then((st) => { state = st; draw(); }).catch(() => {});
    return [root];
  }

  function stat(n, label, main) {
    return h('div', { class: `adblock-stat${main ? ' main' : ''}` }, h('div', { class: 'adblock-stat-n', 'data-no-i18n': '' }, n), h('div', { class: 'adblock-stat-l' }, label));
  }

  CTRL.registerSettingsTab({ id: 'adblock', label: 'Blocco pubblicità', icon: LEVEL_ICON.aggressive, render });

  // ------------------------------------------------------------ widget
  let widgetSub = null;
  CTRL.registerWidget({
    id: 'adblock',
    title: 'Pubblicità bloccate',
    size: 's',
    render(container) {
      const draw = () => {
        const s = settings();
        const st = (state && state.stats) || {};
        const lv = LEVELS.find((l) => l[0] === s.level) || LEVELS[2];
        container.replaceChildren(h('button', { class: 'adblock-widget', title: 'Blocco pubblicità', onclick: () => app.openSettings('adblock') },
          h('span', { class: `adblock-widget-icon lv-${s.level}`, html: LEVEL_ICON[s.level] || LEVEL_ICON.aggressive }),
          h('span', { class: 'adblock-widget-n', 'data-no-i18n': '' }, fmt(st.today)),
          h('span', { class: 'adblock-widget-l' }, s.level === 'off' ? 'Blocco spento' : 'Bloccati oggi'),
          h('span', { class: 'adblock-widget-sub' },
            h('span', { 'data-no-i18n': '' }, `${fmt(st.popupsToday)} `), h('span', {}, 'popup'), h('span', { 'data-no-i18n': '' }, ' · '), h('span', {}, lv[1]))));
      };
      let raf = 0;
      if (widgetSub) subs.delete(widgetSub);
      widgetSub = () => { if (!container.isConnected) return; if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
      subs.add(widgetSub);
      draw();
      if (!state) CTRL.invoke('feat:adblock:state').then((st) => { state = st; draw(); }).catch(() => {});
    },
    dispose() { if (widgetSub) subs.delete(widgetSub); widgetSub = null; },
  });
})();
