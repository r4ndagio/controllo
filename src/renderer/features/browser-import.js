/* global CTRL */
/**
 * "Importa dal browser": procedura guidata per portare preferiti, cronologia e accessi ai siti
 * dai browser installati su questo PC dentro un servizio Browser di CONTROLLO.
 * I dati vengono letti dal processo principale (solo copie temporanee, tutto resta sul PC).
 */
(() => {
  const { ui: { h, ICON, toast, openModal }, app } = CTRL;

  CTRL.i18n.extend({
    'Importa dal browser': 'Import from browser', 'Importa dal browser…': 'Import from browser…', 'Importa dati': 'Import data',
    'Da quale browser?': 'From which browser?', 'Cosa importare?': 'What to import?', 'Importazione…': 'Importing…', 'Fatto': 'Done',
    'Browser': 'Browser', 'Cosa': 'What', 'Importazione': 'Import',
    'Cerco i browser installati…': 'Looking for installed browsers…', 'Conto i dati…': 'Counting your data…',
    'Nessun browser trovato su questo PC.': 'No browsers found on this PC.',
    'Supportati: Chrome, Edge, Brave, Opera, Vivaldi e Firefox.': 'Supported: Chrome, Edge, Brave, Opera, Vivaldi and Firefox.',
    'Tutto resta su questo PC: CONTROLLO legge solo copie temporanee dei dati, non li invia da nessuna parte e non importa mai le password salvate.':
      'Everything stays on this PC: CONTROLLO only reads temporary copies of the data, never sends them anywhere and never imports saved passwords.',
    'Importa in': 'Import into', 'Indietro': 'Back', 'Avanti': 'Next', 'Importa': 'Import', 'Chiudi': 'Close', 'Riprova': 'Retry',
    'Apri il browser': 'Open the browser', 'Apri il catalogo': 'Open the catalog', 'Importa altro': 'Import more',
    'Preferiti': 'Bookmarks', 'Cronologia': 'History', 'Accessi ai siti (cookie)': 'Site sign-ins (cookies)',
    'Con le cartelle, come nel browser.': 'With folders, as in the browser.',
    'Le pagine visitate negli ultimi 90 giorni (al massimo 5000).': 'Pages visited in the last 90 days (up to 5000).',
    'Per restare connesso ai siti senza rifare l\'accesso.': 'To stay signed in to websites without logging in again.',
    'Cronologia non disponibile': 'History not available',
    'Il servizio Browser di questa versione non accetta ancora la cronologia.': 'The Browser service in this version does not accept history yet.',
    'I cookie di Chrome/Edge/Brave sono protetti dal browser e non si possono importare: dovrai rifare l\'accesso ai siti. Da Firefox invece sì.':
      'Chrome/Edge/Brave cookies are protected by the browser and cannot be imported: you will need to sign in to websites again. From Firefox you can.',
    'Nessun accesso da importare.': 'No sign-ins to import.', 'Niente da importare.': 'Nothing to import.',
    'Non è stato possibile leggere questi dati.': 'This data could not be read.',
    'Il file è troppo grande da importare.': 'The file is too large to import.',
    'Alcuni cookie non si sono potuti decifrare.': 'Some cookies could not be decrypted.',
    'Prima aggiungi il servizio Browser': 'First add the Browser service',
    'Aggiungi prima il servizio Browser dal catalogo: poi potrai importare qui preferiti, cronologia e accessi dagli altri browser.':
      'First add the Browser service from the catalog: then you can import bookmarks, history and sign-ins from your other browsers here.',
    'Leggo i preferiti…': 'Reading bookmarks…', 'Leggo la cronologia…': 'Reading history…', 'Importo gli accessi ai siti…': 'Importing site sign-ins…',
    'Quasi finito…': 'Almost done…', 'Importazione completata': 'Import complete', 'Importazione non riuscita': 'Import failed',
    'Seleziona almeno una voce.': 'Select at least one item.', 'non selezionati': 'not selected', 'non selezionata': 'not selected', 'Predefinito': 'Default',
    'Porta in CONTROLLO preferiti, cronologia e accessi ai siti da Chrome, Edge, Brave, Opera, Vivaldi o Firefox.':
      'Bring bookmarks, history and site sign-ins from Chrome, Edge, Brave, Opera, Vivaldi or Firefox into CONTROLLO.',
    'Browser trovati su questo PC': 'Browsers found on this PC', 'Nessun servizio Browser': 'No Browser service',
    'Le password salvate non vengono mai importate.': 'Saved passwords are never imported.',
    'Le altre informazioni sono state importate.': 'The rest was imported.',
  }, [
    [/^Chiudi (.+) e riprova\.$/, 'Close $1 and try again.'],
    [/^(.+) è aperto e tiene bloccati i file: chiudilo e riprova\.$/, '$1 is open and keeps the files locked: close it and try again.'],
    [/^([\d.,]+) preferiti importati$/, '$1 bookmarks imported'],
    [/^([\d.,]+) pagine di cronologia importate$/, '$1 history pages imported'],
    [/^([\d.,]+) accessi ai siti importati$/, '$1 site sign-ins imported'],
    [/^([\d.,]+) cookie saltati$/, '$1 cookies skipped'],
    [/^([\d.,]+) profili$/, '$1 profiles'],
    [/^Importa da (.+)$/, 'Import from $1'],
  ]);

  const BRAND = {
    chrome: '#4285f4', edge: '#0c8ce9', brave: '#fb542b', opera: '#ff1b2d', operagx: '#fa1e4e', vivaldi: '#ef3939', chromium: '#4f86ec', firefox: '#ff7139',
  };
  const ICON_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>';
  const ICON_STAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>';
  const ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
  const ICON_KEY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const ICON_ALERT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg>';
  const ICON_MINUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 12h12"/></svg>';

  const APP_BOUND_MSG = 'I cookie di Chrome/Edge/Brave sono protetti dal browser e non si possono importare: dovrai rifare l\'accesso ai siti. Da Firefox invece sì.';
  const fmt = (n) => Number(n || 0).toLocaleString(CTRL.locale);
  const browserServices = () => app.services().filter((s) => s.kind === 'browser' || s.recipe === 'browser');

  function errorText(code, sourceName) {
    if (code === 'busy') return `${sourceName} è aperto e tiene bloccati i file: chiudilo e riprova.`;
    if (code === 'too-large') return 'Il file è troppo grande da importare.';
    if (code === 'unavailable') return 'Il servizio Browser di questa versione non accetta ancora la cronologia.';
    return 'Non è stato possibile leggere questi dati.';
  }

  function badge(browserId, name) {
    return h('span', { class: 'bimp-badge', style: { background: BRAND[browserId] || 'var(--accent)' } }, String(name || '?').replace(/^(Google|Microsoft|Mozilla) /, '').slice(0, 1));
  }

  let openWizard = null; // chiude la procedura aperta (una sola alla volta)

  function open(opts = {}) {
    if (app.isLocked()) return;
    if (openWizard) openWizard();
    const targets = browserServices();
    if (!targets.length) { noBrowserService(); return; }

    const st = {
      step: 'browser', detected: null, sel: null, counts: null, countsFor: null,
      target: targets.some((s) => s.id === opts.serviceId) ? opts.serviceId : (targets.find((s) => s.id === app.activeService()) || targets[0]).id,
      what: { bookmarks: true, history: true, cookies: true }, progress: null, result: null, error: null,
    };
    const body = h('div', { class: 'bimp' });
    const foot = h('div', { class: 'bimp-foot' });
    let unProgress = null;
    const close = openModal({
      title: 'Importa dal browser', body, footer: foot, className: 'bimp-modal',
      onClose: () => { openWizard = null; unProgress?.(); },
    });
    openWizard = close;
    unProgress = CTRL.onMain('feat:browser-import:progress', (p) => { if (st.step === 'run') { st.progress = p; render(); } });

    const steps = [['browser', 'Browser'], ['what', 'Cosa'], ['run', 'Importazione']];
    const stepper = () => {
      const idx = st.step === 'done' ? 3 : steps.findIndex(([id]) => id === st.step);
      return h('ol', { class: 'bimp-steps' }, steps.map(([, label], i) => h('li', { class: i < idx ? 'done' : i === idx ? 'cur' : '' },
        h('span', { class: 'bimp-dot', html: i < idx ? ICON_CHECK : '' }, i < idx ? null : String(i + 1)), h('span', {}, label))));
    };

    const btn = (label, onclick, cls = '') => h('button', { class: `btn ${cls}`, onclick }, label);
    const sourceName = () => st.detected?.find((b) => b.browser === st.sel?.browser)?.name || '';

    // ---------------------------------------------------------------- passo 1: da quale browser?
    function renderBrowser() {
      const list = [];
      if (!st.detected) list.push(h('div', { class: 'bimp-loading' }, h('span', { class: 'bimp-spin' }), 'Cerco i browser installati…'));
      else if (!st.detected.length) {
        list.push(h('div', { class: 'empty-hint' }, h('div', {}, 'Nessun browser trovato su questo PC.'), h('div', { class: 'bimp-sub' }, 'Supportati: Chrome, Edge, Brave, Opera, Vivaldi e Firefox.')));
      } else {
        for (const b of st.detected) {
          for (const p of b.profiles) {
            const on = st.sel?.browser === b.browser && st.sel?.profileId === p.id;
            list.push(h('button', {
              class: `bimp-option${on ? ' on' : ''}`, type: 'button',
              onclick: () => { st.sel = { browser: b.browser, profileId: p.id }; render(); },
              ondblclick: () => { st.sel = { browser: b.browser, profileId: p.id }; goWhat(); },
            },
            badge(b.browser, b.name),
            h('span', { class: 'bimp-opt-text' },
              h('span', { class: 'bimp-opt-title', 'data-no-i18n': '' }, b.name),
              b.profiles.length > 1 || p.name !== CTRL.tr('Predefinito') ? h('span', { class: 'bimp-opt-desc', 'data-no-i18n': '' }, p.name) : null),
            h('span', { class: 'bimp-radio' })));
          }
        }
      }
      const svcs = browserServices();
      return [
        h('h3', { class: 'bimp-h' }, 'Da quale browser?'),
        h('div', { class: 'bimp-list' }, list),
        svcs.length > 1 ? h('div', { class: 'field bimp-target' }, h('label', {}, 'Importa in'),
          h('select', { 'data-no-i18n': '', onchange: (e) => { st.target = e.target.value; } },
            svcs.map((s) => h('option', { value: s.id, selected: s.id === st.target }, s.name)))) : null,
        h('div', { class: 'bimp-privacy' }, h('span', { html: ICON.shield }),
          h('span', {}, 'Tutto resta su questo PC: CONTROLLO legge solo copie temporanee dei dati, non li invia da nessuna parte e non importa mai le password salvate.')),
      ];
    }

    async function goWhat() {
      if (!st.sel) return;
      st.step = 'what';
      const key = `${st.sel.browser}|${st.sel.profileId}`;
      if (st.countsFor !== key) {
        st.counts = null; st.countsFor = key; st.error = null;
        render();
        try {
          const c = await CTRL.invoke('feat:browser-import:counts', { source: st.sel.browser, profileId: st.sel.profileId });
          if (st.countsFor !== key) return;
          st.counts = c;
          st.what = {
            bookmarks: !!c.bookmarks,
            history: !!c.history && c.historySupported,
            cookies: !!c.cookies?.importable,
          };
        } catch (err) {
          st.error = String(err?.message || err);
          st.counts = { errors: { bookmarks: 'error', history: 'error', cookies: 'error' } };
          st.what = { bookmarks: false, history: false, cookies: false };
        }
      }
      render();
    }

    // ---------------------------------------------------------------- passo 2: cosa importare?
    function renderWhat() {
      const c = st.counts;
      if (!c) return [h('h3', { class: 'bimp-h' }, 'Cosa importare?'), h('div', { class: 'bimp-loading' }, h('span', { class: 'bimp-spin' }), 'Conto i dati…')];
      const name = sourceName();
      const row = (key, icon, title, desc, count, disabled, note) => h('label', { class: `bimp-check${disabled ? ' off' : ''}` },
        h('input', { type: 'checkbox', checked: !disabled && st.what[key], disabled: !!disabled, onchange: (e) => { st.what[key] = e.target.checked; renderFoot(); } }),
        h('span', { class: 'bimp-check-ico', html: icon }),
        h('span', { class: 'bimp-opt-text' },
          h('span', { class: 'bimp-opt-title' }, h('span', {}, title), count != null ? h('span', { class: 'bimp-count' }, fmt(count)) : null),
          h('span', { class: 'bimp-opt-desc' }, desc),
          note ? h('span', { class: 'bimp-note' }, note) : null));

      const e = c.errors || {};
      const bmErr = e.bookmarks ? errorText(e.bookmarks, name) : null;
      const hErr = !c.historySupported ? 'Cronologia non disponibile' : e.history ? errorText(e.history, name) : null;
      let ckNote = null;
      let ckOff = false;
      const ck = c.cookies;
      if (e.cookies) { ckNote = errorText(e.cookies, name); ckOff = true; }
      else if (ck && !ck.importable && (ck.appBound == null || ck.appBound > 0)) { ckNote = APP_BOUND_MSG; ckOff = true; }
      else if (ck && !ck.importable) ckOff = 'empty';
      else if (ck && ck.appBound > 0) ckNote = APP_BOUND_MSG;

      return [
        h('h3', { class: 'bimp-h' }, h('span', {}, 'Cosa importare?'), h('span', { class: 'bimp-from' }, badge(st.sel.browser, name), h('span', { 'data-no-i18n': '' }, name))),
        h('div', { class: 'bimp-list' },
          row('bookmarks', ICON_STAR, 'Preferiti', !bmErr && !c.bookmarks ? 'Niente da importare.' : 'Con le cartelle, come nel browser.', bmErr || !c.bookmarks ? null : c.bookmarks, bmErr || !c.bookmarks, bmErr),
          row('history', ICON_CLOCK, 'Cronologia', !hErr && !c.history ? 'Niente da importare.' : 'Le pagine visitate negli ultimi 90 giorni (al massimo 5000).', hErr || !c.history ? null : c.history, hErr || !c.history, hErr),
          row('cookies', ICON_KEY, 'Accessi ai siti (cookie)', ckOff === 'empty' ? 'Nessun accesso da importare.' : 'Per restare connesso ai siti senza rifare l\'accesso.', ckOff ? null : ck?.importable, !!ckOff, ckNote)),
        h('div', { class: 'bimp-privacy' }, h('span', { html: ICON.shield }), h('span', {}, 'Le password salvate non vengono mai importate.')),
      ];
    }

    // ---------------------------------------------------------------- passo 3: importazione
    async function run() {
      if (!Object.values(st.what).some(Boolean)) { toast('Seleziona almeno una voce.'); return; }
      st.step = 'run'; st.progress = null; st.result = null; st.error = null;
      render();
      const what = { ...st.what };
      try {
        const res = await CTRL.invoke('feat:browser-import:run', { source: st.sel.browser, profileId: st.sel.profileId, targetServiceId: st.target, what });
        if (res.bookmarks?.length) {
          CTRL.emit('browser-import', {
            serviceId: st.target, source: res.source,
            bookmarks: res.bookmarks.map((b) => ({ title: b.title, url: b.url, folder: b.folder, path: b.path, added: b.added })),
          });
        }
        st.result = { ...res, what };
        if (res.bookmarks) st.result.bookmarks = null; // non teniamo in memoria l'elenco
      } catch (err) {
        st.error = String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      }
      st.step = 'done';
      if (close && openWizard === close) render();
    }

    function renderRun() {
      const p = st.progress || {};
      const label = { bookmarks: 'Leggo i preferiti…', history: 'Leggo la cronologia…', cookies: 'Importo gli accessi ai siti…', done: 'Quasi finito…' }[p.phase] || 'Importazione…';
      const pct = p.total ? Math.round((p.done / p.total) * 100) : null;
      return [
        h('h3', { class: 'bimp-h' }, 'Importazione…'),
        h('div', { class: 'bimp-running' },
          h('span', { class: 'bimp-spin big' }),
          h('div', { class: 'bimp-run-label' }, label),
          h('div', { class: `bimp-bar${pct == null ? ' indet' : ''}` }, h('span', { style: { width: pct == null ? '' : `${pct}%` } }))),
      ];
    }

    // ---------------------------------------------------------------- fatto
    function renderDone() {
      if (st.error) {
        return [h('div', { class: 'bimp-done' }, h('span', { class: 'bimp-big-ico err', html: ICON_ALERT }), h('h3', {}, 'Importazione non riuscita'), h('p', { class: 'bimp-sub', 'data-no-i18n': '' }, st.error))];
      }
      const r = st.result;
      const name = r.sourceName || sourceName();
      const line = (state, icon, title, detail) => h('div', { class: `bimp-res ${state}` }, h('span', { class: 'bimp-res-ico', html: state === 'ok' ? ICON_CHECK : state === 'skip' ? ICON_MINUS : ICON_ALERT }),
        h('span', { class: 'bimp-res-ico2', html: icon }),
        h('span', { class: 'bimp-opt-text' }, h('span', { class: 'bimp-opt-title' }, title), detail ? h('span', { class: 'bimp-opt-desc' }, detail) : null));
      const rows = [];
      // preferiti
      if (!r.what.bookmarks) rows.push(line('skip', ICON_STAR, 'Preferiti', 'non selezionati'));
      else if (r.errors.bookmarks) rows.push(line('warn', ICON_STAR, 'Preferiti', errorText(r.errors.bookmarks, name)));
      else if (r.bookmarksCount) rows.push(line('ok', ICON_STAR, `${fmt(r.bookmarksCount)} preferiti importati`));
      else rows.push(line('skip', ICON_STAR, 'Preferiti', 'Niente da importare.'));
      // cronologia
      if (!r.what.history) {
        rows.push(st.counts && !st.counts.historySupported ? line('warn', ICON_CLOCK, 'Cronologia non disponibile', errorText('unavailable', name))
          : line('skip', ICON_CLOCK, 'Cronologia', 'non selezionata'));
      }
      else if (r.errors.history) rows.push(line('warn', ICON_CLOCK, r.errors.history === 'unavailable' ? 'Cronologia non disponibile' : 'Cronologia', errorText(r.errors.history, name)));
      else if (r.historyCount) rows.push(line('ok', ICON_CLOCK, `${fmt(r.historyCount)} pagine di cronologia importate`));
      else rows.push(line('skip', ICON_CLOCK, 'Cronologia', 'Niente da importare.'));
      // cookie
      const ck = r.cookies || {};
      const counted = st.counts?.cookies;
      const protectedOnly = r.family === 'chromium' && counted && !counted.importable && (counted.appBound == null || counted.appBound > 0);
      if (!r.what.cookies) {
        rows.push(protectedOnly ? line('warn', ICON_KEY, 'Accessi ai siti (cookie)', APP_BOUND_MSG)
          : line('skip', ICON_KEY, 'Accessi ai siti (cookie)', counted && !counted.importable ? 'Nessun accesso da importare.' : 'non selezionati'));
      } else if (r.errors.cookies) rows.push(line('warn', ICON_KEY, 'Accessi ai siti (cookie)', errorText(r.errors.cookies, name)));
      else if (ck.imported) {
        const extra = ck.reason === 'app-bound' ? APP_BOUND_MSG : ck.reason === 'decrypt' ? 'Alcuni cookie non si sono potuti decifrare.' : ck.skipped ? `${fmt(ck.skipped)} cookie saltati` : null;
        rows.push(line('ok', ICON_KEY, `${fmt(ck.imported)} accessi ai siti importati`, extra));
      } else if (ck.reason === 'app-bound') rows.push(line('warn', ICON_KEY, 'Accessi ai siti (cookie)', APP_BOUND_MSG));
      else if (ck.reason === 'decrypt') rows.push(line('warn', ICON_KEY, 'Accessi ai siti (cookie)', 'Alcuni cookie non si sono potuti decifrare.'));
      else rows.push(line('skip', ICON_KEY, 'Accessi ai siti (cookie)', 'Nessun accesso da importare.'));

      const anyOk = rows.some((x) => x.classList.contains('ok'));
      return [h('div', { class: 'bimp-done' },
        h('span', { class: `bimp-big-ico ${anyOk ? 'ok' : 'warn'}`, html: anyOk ? ICON_CHECK : ICON_ALERT }),
        h('h3', {}, anyOk ? 'Importazione completata' : 'Niente da importare.')),
      h('div', { class: 'bimp-list' }, rows)];
    }

    function renderFoot() {
      const items = [];
      if (st.step === 'browser') {
        items.push(h('span', { class: 'spacer' }), btn('Annulla', close),
          h('button', { class: 'btn primary', disabled: !st.sel, onclick: goWhat }, 'Avanti'));
      } else if (st.step === 'what') {
        const any = Object.values(st.what).some(Boolean);
        items.push(btn('Indietro', () => { st.step = 'browser'; render(); }), h('span', { class: 'spacer' }),
          st.counts && Object.values(st.counts.errors || {}).includes('busy') ? btn('Riprova', () => { st.countsFor = null; goWhat(); }) : null,
          h('button', { class: 'btn primary', disabled: !st.counts || !any, onclick: run }, h('span', { html: ICON.download }), 'Importa'));
      } else if (st.step === 'run') {
        items.push(h('span', { class: 'spacer' }), h('button', { class: 'btn', disabled: true }, 'Importazione…'));
      } else {
        items.push(btn('Importa altro', () => { st.step = 'browser'; st.countsFor = null; render(); }), h('span', { class: 'spacer' }),
          st.result && !st.error ? btn('Apri il browser', () => { close(); app.activate(st.target); }) : null,
          btn('Chiudi', close, 'primary'));
      }
      foot.replaceChildren(...items.filter(Boolean));
    }

    function render() {
      const content = { browser: renderBrowser, what: renderWhat, run: renderRun, done: renderDone }[st.step]();
      body.replaceChildren(stepper(), h('div', { class: 'bimp-pane' }, content));
      renderFoot();
    }

    render();
    CTRL.invoke('feat:browser-import:detect').then((list) => {
      st.detected = Array.isArray(list) ? list : [];
      if (!st.sel) {
        const pref = opts.source && st.detected.find((b) => b.browser === opts.source);
        const b = pref || st.detected[0];
        if (b?.profiles[0]) st.sel = { browser: b.browser, profileId: b.profiles[0].id };
      }
      if (st.step === 'browser') render();
    }).catch(() => { st.detected = []; render(); });
  }

  function noBrowserService() {
    openModal({
      title: 'Importa dal browser', size: 'sm', className: 'bimp-modal',
      body: h('div', { class: 'bimp-done' },
        h('span', { class: 'bimp-big-ico', html: ICON_GLOBE }),
        h('h3', {}, 'Prima aggiungi il servizio Browser'),
        h('p', { class: 'bimp-sub' }, 'Aggiungi prima il servizio Browser dal catalogo: poi potrai importare qui preferiti, cronologia e accessi dagli altri browser.')),
      footer: (close) => [
        h('button', { class: 'btn', onclick: close }, 'Chiudi'),
        h('button', { class: 'btn primary', onclick: () => { close(); app.openSettings('services'); } }, h('span', { html: ICON.plus }), 'Apri il catalogo'),
      ],
    });
  }

  // ---------------------------------------------------------------- punti di accesso
  CTRL.registerCommand({ id: 'browser-import-open', label: 'Importa dal browser…', icon: ICON.download, keywords: 'importa import chrome edge firefox brave opera vivaldi preferiti bookmarks cronologia history cookie', run: () => open() });
  CTRL.on('custom:browser-import-open', (p) => open({ serviceId: p?.serviceId, source: p?.source }));

  CTRL.registerSettingsTab({
    id: 'browser-import', label: 'Importa dati', icon: ICON.download,
    render() {
      const found = h('div', { class: 'bimp-found' }, h('div', { class: 'bimp-loading' }, h('span', { class: 'bimp-spin' }), 'Cerco i browser installati…'));
      CTRL.invoke('feat:browser-import:detect').then((list) => {
        found.replaceChildren(...(list.length ? list.map((b) => h('button', { class: 'bimp-chip', type: 'button', title: `Importa da ${b.name}`, onclick: () => open({ source: b.browser }) },
          badge(b.browser, b.name), h('span', { 'data-no-i18n': '' }, b.name), b.profiles.length > 1 ? h('span', { class: 'bimp-count' }, `${b.profiles.length} profili`) : null))
          : [h('div', { class: 'hint' }, 'Nessun browser trovato su questo PC.')]));
      }).catch(() => found.replaceChildren());
      const hasTarget = browserServices().length > 0;
      return [
        h('div', { class: 'section-title' }, 'Importa dal browser'),
        h('div', { class: 'card pad' },
          h('p', { class: 'bimp-intro' }, 'Porta in CONTROLLO preferiti, cronologia e accessi ai siti da Chrome, Edge, Brave, Opera, Vivaldi o Firefox.'),
          h('div', { class: 'bimp-privacy' }, h('span', { html: ICON.shield }),
            h('span', {}, 'Tutto resta su questo PC: CONTROLLO legge solo copie temporanee dei dati, non li invia da nessuna parte e non importa mai le password salvate.')),
          h('div', { class: 'section-title' }, 'Browser trovati su questo PC'),
          found,
          h('div', { class: 'row bimp-actions' },
            h('button', { class: 'btn primary', onclick: () => open() }, h('span', { html: ICON.download }), 'Importa dal browser…'),
            hasTarget ? null : h('span', { class: 'hint' }, 'Nessun servizio Browser'))),
      ];
    },
  });
})();
