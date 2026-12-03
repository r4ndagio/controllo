'use strict';
/* global CTRL */
/**
 * Password manager (1Password, Bitwarden, Passbolt): scelta della voce da compilare nelle pagine dei
 * servizi e impostazioni. Qui arrivano solo titoli, nomi utente e indirizzi: le password passano
 * direttamente dal processo principale alla pagina.
 */
(() => {
  const { ui: { h, ICON, toast, openModal }, tr } = CTRL;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    key: P('<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/>'),
    globe: P('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>'),
    warn: P('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    lock: P('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'),
  };

  CTRL.i18n.extend({
    'Password manager': 'Password manager', 'Compila con': 'Fill with', 'Cerca una voce…': 'Search an item…',
    'Per questo sito': 'For this site', 'Altre voci': 'Other items', 'Nessuna voce trovata.': 'No items found.',
    'Caricamento delle voci…': 'Loading items…', 'Conferma nel password manager se richiesto.': 'Confirm in your password manager if asked.',
    'Questa voce è di un altro sito': 'This item belongs to another site',
    'Compilarla comunque in questa pagina? Fallo solo se sei sicuro che sia il sito giusto.': 'Fill it into this page anyway? Only do this if you are sure it is the right site.',
    'Compila comunque': 'Fill anyway', Annulla: 'Cancel', Compilato: 'Filled', Aggiorna: 'Refresh',
    'Sblocca Bitwarden': 'Unlock Bitwarden', 'Password principale': 'Master password', Sblocca: 'Unlock', Blocca: 'Lock',
    'Collega il tuo password manager': 'Connect your password manager',
    'CONTROLLO. usa il programma ufficiale a riga di comando del tuo password manager. Nei campi di accesso dei servizi compare una chiave: cliccala (o usa il tasto destro › «Compila con il password manager») per scegliere la voce. Le password non vengono mai salvate in CONTROLLO.':
      'CONTROLLO. uses the official command-line tool of your password manager. A key appears in the sign-in fields of your services: click it (or right-click › "Fill with password manager") to pick an item. Passwords are never stored in CONTROLLO.',
    Nessuno: 'None', 'Password manager in uso': 'Password manager in use', 'Pulsante nei campi di accesso': 'Button in sign-in fields',
    'Mostra la chiave nei campi utente e password delle pagine.': 'Shows the key in the user and password fields of pages.',
    Pronto: 'Ready', 'Da installare': 'Not installed', 'Da configurare': 'Needs setup', 'Bloccato': 'Locked', 'Accesso da fare': 'Sign-in needed',
    'Installa con': 'Install with', 'Guida': 'Guide', 'Apri il terminale per accedere': 'Open the terminal to sign in', 'Controlla di nuovo': 'Check again',
    'Si è aperto il terminale: completa l\'accesso, poi premi «Controlla di nuovo».': 'A terminal opened: sign in there, then press "Check again".',
    'Nessun password manager collegato.': 'No password manager connected.', 'Apri impostazioni': 'Open settings',
    'Password manager da configurare.': 'Password manager needs setup.', 'Programma non installato.': 'Program not installed.',
    'Bitwarden è bloccato.': 'Bitwarden is locked.', 'Accesso alla CLI non ancora effettuato.': 'Not signed in to the CLI yet.',
    'Richiesta scaduta: riprova dalla pagina.': 'Request expired: try again from the page.', 'La pagina è cambiata: riprova.': 'The page changed: try again.',
    'La pagina non è più aperta.': 'The page is no longer open.', 'Voce non trovata.': 'Item not found.',
    'Password principale errata o sblocco non riuscito.': 'Wrong master password or unlock failed.', 'Inserisci la password principale.': 'Enter the master password.',
  });

  const invoke = (ch, arg) => CTRL.invoke(ch, arg);

  // ------------------------------------------------------------ scelta della voce
  async function unlockDialog() {
    return new Promise((resolve) => {
      let ok = false;
      const input = h('input', { type: 'password', autofocus: true, autocomplete: 'off', spellcheck: 'false' });
      const err = h('div', { class: 'pm-err' });
      let close;
      const go = async () => {
        if (!input.value) return;
        err.textContent = '';
        const r = await invoke('feat:passwords:unlock', { password: input.value });
        input.value = '';
        if (r?.ok) { ok = true; close(); } else err.textContent = tr(r?.error || 'Errore');
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      close = openModal({
        title: tr('Sblocca Bitwarden'), size: 'sm',
        body: h('div', { class: 'field' }, h('label', {}, tr('Password principale')), input, err),
        onClose: () => resolve(ok),
        footer: (c) => [h('button', { class: 'btn', onclick: c }, tr('Annulla')), h('button', { class: 'btn primary', onclick: go }, tr('Sblocca'))],
      });
    });
  }

  function openPicker({ token, host }) {
    let all = [];
    let q = '';
    let busy = true;
    let errState = null;
    const search = h('input', { type: 'search', placeholder: tr('Cerca una voce…'), autofocus: true, oninput: (e) => { q = e.target.value.trim().toLowerCase(); draw(); } });
    const list = h('div', { class: 'pm-list' });
    const head = h('div', { class: 'pm-host' }, h('span', { html: IC.globe }), h('b', { 'data-no-i18n': '' }, host || ''));
    let closeFn;

    const row = (it) => h('button', { class: `pm-item${it.match ? ' match' : ''}`, onclick: () => fill(it) },
      h('span', { class: 'pm-ic', html: IC.key }),
      h('span', { class: 'pm-txt' }, h('span', { class: 'pm-title', 'data-no-i18n': '' }, it.title || '—'),
        h('span', { class: 'pm-sub', 'data-no-i18n': '' }, [it.username, it.vault].filter(Boolean).join(' · ') || (it.urls[0] || ''))),
      it.match ? null : h('span', { class: 'pm-other', title: tr('Questa voce è di un altro sito'), html: IC.warn }));

    function draw() {
      if (busy) { list.replaceChildren(h('div', { class: 'pm-empty' }, h('div', { class: 'spinner' }), h('p', {}, tr('Caricamento delle voci…')), h('p', { class: 'pm-hint' }, tr('Conferma nel password manager se richiesto.')))); return; }
      if (errState) {
        const btns = [];
        if (errState.code === 'unlock') btns.push(h('button', { class: 'btn primary', onclick: async () => { if (await unlockDialog()) load(true); } }, h('span', { html: IC.lock }), tr('Sblocca')));
        else btns.push(h('button', { class: 'btn', onclick: () => { closeFn(); CTRL.app.openSettings('passwords'); } }, tr('Apri impostazioni')));
        btns.push(h('button', { class: 'btn', onclick: () => load(true) }, tr('Aggiorna')));
        list.replaceChildren(h('div', { class: 'pm-empty' }, h('p', {}, tr(errState.error)), errState.detail ? h('p', { class: 'pm-hint', 'data-no-i18n': '' }, errState.detail) : null, h('div', { class: 'row', style: { justifyContent: 'center' } }, btns)));
        return;
      }
      const f = (it) => !q || `${it.title} ${it.username} ${it.urls.join(' ')}`.toLowerCase().includes(q);
      const mine = all.filter((it) => it.match && f(it));
      const other = q ? all.filter((it) => !it.match && f(it)).slice(0, 60) : [];
      const out = [];
      if (mine.length) out.push(h('div', { class: 'pm-group' }, tr('Per questo sito')), ...mine.map(row));
      if (other.length) out.push(h('div', { class: 'pm-group' }, tr('Altre voci')), ...other.map(row));
      if (!out.length) out.push(h('div', { class: 'pm-empty' }, h('p', {}, tr('Nessuna voce trovata.'))));
      list.replaceChildren(...out);
    }

    async function load(refresh) {
      busy = true; errState = null; draw();
      const r = await invoke('feat:passwords:search', { token, refresh: !!refresh });
      busy = false;
      if (r?.ok) all = r.items || []; else errState = r || { error: 'Errore' };
      draw();
    }

    async function fill(it, allowMismatch = false) {
      if (!it.match && !allowMismatch) {
        const ok = await CTRL.ui.confirmDialog(tr('Questa voce è di un altro sito'), tr('Compilarla comunque in questa pagina? Fallo solo se sei sicuro che sia il sito giusto.'), tr('Compila comunque'), true);
        if (!ok) return;
        allowMismatch = true;
      }
      busy = true; draw();
      const r = await invoke('feat:passwords:fill', { token, itemId: it.id, allowMismatch });
      if (r?.ok) { closeFn(); toast(tr('Compilato')); return; }
      busy = false; draw();
      toast(tr(r?.error || 'Errore'), { error: true });
    }

    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const first = list.querySelector('.pm-item'); if (first) first.click(); }
    });
    closeFn = openModal({ title: tr('Compila con il password manager'), size: 'md', className: 'pm-modal', body: h('div', { class: 'pm-picker' }, head, search, list) });
    load(false);
  }

  CTRL.onMain('feat:passwords:request', (req) => { if (req && req.token) openPicker(req); });

  // ------------------------------------------------------------ impostazioni
  function render(rerender) {
    const root = h('div', { class: 'pm-settings' }, h('div', { class: 'empty-hint' }, h('div', { class: 'spinner' })));
    const draw = (st) => {
      const cur = st.provider;
      const badge = (p) => {
        const [cls, label] = !p.installed ? ['off', 'Da installare'] : p.ready ? ['ok', 'Pronto'] : p.needs === 'unlock' ? ['warn', 'Bloccato'] : p.needs === 'login' ? ['warn', 'Accesso da fare'] : ['warn', 'Da configurare'];
        return h('span', { class: `pm-badge ${cls}` }, tr(label));
      };
      const sel = st.providers.find((p) => p.id === cur);
      const detail = sel ? h('div', { class: 'card pad pm-detail' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, sel.name), badge(sel)),
        !sel.installed ? h('div', { class: 'pm-step' }, h('span', {}, tr('Installa con')), h('code', { 'data-no-i18n': '' }, sel.install)) : null,
        h('p', { class: 'pm-hint' }, tr(sel.setup)),
        sel.detail ? h('p', { class: 'pm-hint', 'data-no-i18n': '' }, sel.detail) : null,
        h('div', { class: 'row', style: { flexWrap: 'wrap' } },
          sel.installed && sel.needsUnlock && sel.needs === 'unlock' ? h('button', { class: 'btn primary', onclick: async () => { if (await unlockDialog()) refresh(); } }, h('span', { html: IC.lock }), tr('Sblocca')) : null,
          sel.installed && sel.needsUnlock && sel.ready ? h('button', { class: 'btn', onclick: async () => { await invoke('feat:passwords:lock'); refresh(); } }, tr('Blocca')) : null,
          sel.installed && !sel.ready && sel.needs !== 'unlock' ? h('button', { class: 'btn', onclick: async () => { const r = await invoke('feat:passwords:open-login'); if (r?.ok) toast(tr('Si è aperto il terminale: completa l\'accesso, poi premi «Controlla di nuovo».'), { duration: 8000 }); } }, tr('Apri il terminale per accedere')) : null,
          h('button', { class: 'btn', onclick: () => refresh(true) }, h('span', { html: ICON.refresh }), tr('Controlla di nuovo')),
          h('button', { class: 'btn', onclick: () => CTRL.app.openExternal(sel.docs) }, tr('Guida')))) : null;
      root.replaceChildren(
        h('div', { class: 'section-title' }, tr('Collega il tuo password manager')),
        h('p', { class: 'pm-intro' }, tr('CONTROLLO. usa il programma ufficiale a riga di comando del tuo password manager. Nei campi di accesso dei servizi compare una chiave: cliccala (o usa il tasto destro › «Compila con il password manager») per scegliere la voce. Le password non vengono mai salvate in CONTROLLO.')),
        h('div', { class: 'card' },
          CTRL.ui.selectRow(tr('Password manager in uso'), null, cur, [['', tr('Nessuno')], ...st.providers.map((p) => [p.id, p.name])], async (v) => { await invoke('feat:passwords:configure', { provider: v }); refresh(); }),
          CTRL.ui.toggleRow(tr('Pulsante nei campi di accesso'), tr('Mostra la chiave nei campi utente e password delle pagine.'), st.inline, async (v) => { await invoke('feat:passwords:configure', { inline: v }); })),
        detail || h('span'));
    };
    const refresh = async (force) => {
      const st = await invoke('feat:passwords:status', { refresh: !!force });
      if (st?.ok && root.isConnected !== false) draw(st);
    };
    refresh();
    return [root];
  }

  CTRL.registerSettingsTab({ id: 'passwords', label: 'Password manager', icon: IC.key, render });
})();
