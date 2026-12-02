'use strict';
/* global CTRL */
/** Appunto rapido: riceve dal processo principale ciò che è stato scritto nella finestrella e lo salva. */
(() => {
  const { ui: { h, toast, ICON }, app } = CTRL;
  const ICON_CAPTURE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9z"/></svg>';

  CTRL.i18n.extend({
    'Appunto rapido': 'Quick capture',
    'Apri appunto rapido': 'Open quick capture',
    'Attività aggiunta': 'Task added',
    'Nota salvata': 'Note saved',
    'Scorciatoia globale': 'Global shortcut',
    'Attiva la scorciatoia globale': 'Enable the global shortcut',
    'Apre la finestrella da qualsiasi programma, anche con CONTROLLO. nascosto.': 'Opens the small window from any program, even when CONTROLLO. is hidden.',
    Combinazione: 'Key combination',
    'Fai clic e premi i tasti': 'Click and press the keys',
    'Premi la combinazione…': 'Press the combination…',
    Ripristina: 'Reset',
    Prova: 'Try it',
    'Attiva e funzionante': 'Active and working',
    'Combinazione già usata da un altro programma: scegline un\'altra.': 'Combination already used by another program: choose another one.',
    'Combinazione non valida.': 'Invalid combination.',
    'Scorciatoia disattivata': 'Shortcut disabled',
    'Usa almeno Ctrl o Alt più un tasto.': 'Use at least Ctrl or Alt plus a key.',
    'Come funziona': 'How it works',
    'Scrivi e premi Invio per creare un\'attività, Ctrl+Invio per salvare una nota. Esc chiude la finestra. Tab passa da Attività a Nota.':
      'Type and press Enter to create a task, Ctrl+Enter to save a note. Esc closes the window. Tab switches between Task and Note.',
    'Se CONTROLLO. è bloccato puoi comunque aggiungere, ma non vedi i dati esistenti.': 'If CONTROLLO. is locked you can still add, but you cannot see existing data.',
    Cambia: 'Change',
  }, [[/^Appunto rapido: (.+) è già usata da un altro programma\.$/, 'Quick capture: $1 is already used by another program.']]);

  const seen = new Set();
  function handle(item) {
    if (!item || typeof item !== 'object' || typeof item.text !== 'string' || seen.has(item.id)) return;
    seen.add(item.id);
    const text = item.text.trim().slice(0, 4000);
    if (text) {
      if (item.type === 'note') {
        const req = { text, handled: false };
        CTRL.emit('notes:add', req);
        // se la funzione Note non c'è, il testo diventa comunque un'attività (niente va perso)
        if (!req.handled) app.addTodo(text);
        if (!app.isLocked()) toast(req.handled ? 'Nota salvata' : 'Attività aggiunta');
      } else {
        app.addTodo(text);
        if (!app.isLocked()) toast('Attività aggiunta');
      }
    }
    CTRL.invoke('feat:capture:ack', item.id).catch(() => {});
  }

  CTRL.onMain('feat:capture:add', handle);

  CTRL.registerCommand({
    id: 'capture-open', label: 'Apri appunto rapido', icon: ICON_CAPTURE, keywords: 'appunto rapido quick capture nota attività veloce',
    shortcut: 'Ctrl+Alt+Space', run: () => CTRL.invoke('feat:capture:open').catch(() => {}),
  });

  CTRL.registerFeature({
    id: 'capture',
    init: async () => {
      // voci arrivate mentre l'interfaccia si stava caricando
      try { (await CTRL.invoke('feat:capture:pending')).forEach(handle); } catch { /* ignore */ }
      // scorciatoia occupata da un altro programma: lo si dice una volta sola (per combinazione)
      try {
        const s = await CTRL.invoke('feat:capture:status');
        const key = `controllo.capture.warned:${s.shortcut}`;
        if (s.enabled && s.error === 'busy' && !localStorage.getItem(key)) {
          localStorage.setItem(key, '1');
          toast(CTRL.tr(`Appunto rapido: ${fmt(s.shortcut)} è già usata da un altro programma.`), {
            duration: 8000, action: { label: CTRL.tr('Cambia'), fn: () => app.openSettings('capture') },
          });
        }
      } catch { /* ignore */ }
    },
  });

  // ---------------------------------------------------------------- impostazioni
  const fmt = (acc) => String(acc || '').replace(/CommandOrControl|CmdOrCtrl/g, 'Ctrl').replace(/\+/g, ' + ');

  function accelFromEvent(e) {
    const keyMap = { ' ': 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Escape: 'Esc', '+': 'Plus' };
    if (['Control', 'Shift', 'Alt', 'Meta', 'AltGraph'].includes(e.key)) return null;
    let key = keyMap[e.key] || e.key;
    if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
    else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
    else if (/^F\d{1,2}$/.test(e.key)) key = e.key;
    else if (e.code === 'Space') key = 'Space';
    if (!/^[A-Za-z0-9]+$/.test(key)) return null;
    const mods = [];
    if (e.ctrlKey) mods.push('CommandOrControl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (!e.ctrlKey && !e.altKey && !e.metaKey) return 'invalid';
    return [...mods, key.length === 1 ? key.toUpperCase() : key].join('+');
  }

  let status = null;
  CTRL.registerSettingsTab({
    id: 'capture', label: 'Appunto rapido', icon: ICON_CAPTURE,
    render: (rerender) => {
      const msg = h('div', { class: 'tr-desc capture-msg' });
      const showStatus = (s) => {
        msg.className = 'tr-desc capture-msg';
        if (!s) return;
        if (!s.enabled) msg.textContent = 'Scorciatoia disattivata';
        else if (s.error === 'busy') { msg.textContent = 'Combinazione già usata da un altro programma: scegline un\'altra.'; msg.classList.add('err'); }
        else if (s.error === 'invalid') { msg.textContent = 'Combinazione non valida.'; msg.classList.add('err'); }
        else if (s.active) { msg.textContent = 'Attiva e funzionante'; msg.classList.add('ok'); }
      };
      const keyBtn = h('button', { class: 'btn capture-key', title: 'Fai clic e premi i tasti', 'data-no-i18n': '' }, fmt(status?.shortcut || 'CommandOrControl+Alt+Space'));
      let recording = false;
      const stopRec = () => { recording = false; keyBtn.classList.remove('rec'); keyBtn.textContent = fmt(status?.shortcut); };
      keyBtn.addEventListener('click', () => {
        recording = true;
        keyBtn.classList.add('rec');
        keyBtn.textContent = CTRL.tr('Premi la combinazione…');
      });
      keyBtn.addEventListener('blur', () => { if (recording) stopRec(); });
      keyBtn.addEventListener('keydown', async (e) => {
        if (!recording) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopRec(); return; }
        e.preventDefault();
        e.stopPropagation();
        const acc = accelFromEvent(e);
        if (!acc) return;
        if (acc === 'invalid') { msg.textContent = CTRL.tr('Usa almeno Ctrl o Alt più un tasto.'); msg.className = 'tr-desc capture-msg err'; return; }
        recording = false;
        keyBtn.classList.remove('rec');
        status = await CTRL.invoke('feat:capture:configure', { shortcut: acc, enabled: true });
        keyBtn.textContent = fmt(status.shortcut);
        showStatus(status);
      });

      CTRL.invoke('feat:capture:status').then((s) => {
        const first = !status;
        status = s;
        if (first) rerender(); else { keyBtn.textContent = fmt(s.shortcut); showStatus(s); }
      }).catch(() => {});
      showStatus(status);

      return [
        h('div', { class: 'section-title' }, 'Scorciatoia globale'),
        h('div', { class: 'card' },
          CTRL.ui.toggleRow('Attiva la scorciatoia globale', 'Apre la finestrella da qualsiasi programma, anche con CONTROLLO. nascosto.', status ? status.enabled : true, async (v) => {
            status = await CTRL.invoke('feat:capture:configure', { enabled: v });
            showStatus(status);
          }),
          h('div', { class: 'toggle-row' },
            h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Combinazione'), msg),
            keyBtn,
            h('button', { class: 'btn', title: 'Ripristina', onclick: async () => {
              status = await CTRL.invoke('feat:capture:configure', { shortcut: status?.defaultShortcut || 'CommandOrControl+Alt+Space', enabled: true });
              keyBtn.textContent = fmt(status.shortcut);
              showStatus(status);
            } }, 'Ripristina'),
            h('button', { class: 'btn primary', onclick: () => CTRL.invoke('feat:capture:open') }, h('span', { html: ICON.bolt }), 'Prova'))),
        h('div', { class: 'section-title' }, 'Come funziona'),
        h('p', { class: 'capture-help' }, 'Scrivi e premi Invio per creare un\'attività, Ctrl+Invio per salvare una nota. Esc chiude la finestra. Tab passa da Attività a Nota.'),
        h('p', { class: 'capture-help' }, 'Se CONTROLLO. è bloccato puoi comunque aggiungere, ma non vedi i dati esistenti.'),
      ];
    },
  });
})();
