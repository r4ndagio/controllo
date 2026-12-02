'use strict';

(() => {
  const { app, store, ui: { h, ICON }, tr } = CTRL;
  const sidebar = (id) => `[data-sidebar-feature="${id}"]`;
  const view = (id) => () => { app.showView(id); };
  const steps = [
    { targets: ['#ws-btn'], title: 'Aree di lavoro', text: 'Raggruppa i servizi per progetto o per area, ad esempio Lavoro e Personale.' },
    { targets: ['.add-item', '.catalog-search input'], title: 'Aggiungi un servizio', text: 'Cerca un’app nel catalogo o aggiungi un sito. Ogni servizio ha una sessione separata, così puoi usare più account.', enter: () => app.addService() },
    { targets: [sidebar('today'), '#view-today .today-head'], title: 'Oggi', text: 'La dashboard riunisce appuntamenti, attività e messaggi non letti.', enter: view('today') },
    { targets: [sidebar('today'), '#view-today [data-id="priorities"]'], title: 'Priorità di oggi', text: 'Fissa fino a tre attività e spuntale dalla dashboard. Da Personalizza puoi riordinare o nascondere i widget.', enter: view('today') },
    { targets: [sidebar('unified-mail'), '.unified-mail-account-select'], title: 'Posta unificata', text: 'Passa da tutti gli account a una singola casella. Seleziona un messaggio per leggerlo accanto alla lista.', enter: view('unified-mail') },
    { targets: [sidebar('notes'), '#view-notes header'], title: 'Note', text: 'Raccogli appunti, checklist e idee. Fissa le note importanti per ritrovarle nella dashboard Oggi.', enter: view('notes') },
    { targets: [sidebar('focus'), '#panel-focus .focus-ring-box'], title: 'Focus', text: 'Avvia un timer di concentrazione per alternare lavoro e pause.', enter() {
      app.openPanel('focus');
      return app.closePanel;
    } },
    { targets: ['#inbox-btn', '#inbox .inbox-filters'], title: 'Centro notifiche', text: 'Ritrova gli avvisi dei servizi anche dopo averli chiusi. Nelle impostazioni di un servizio puoi renderli prioritari.', enter() {
      const wasOpen = app.settings().inboxOpen;
      app.openInbox();
      if (!wasOpen) return app.closeInbox;
    } },
    { targets: ['#settings-btn', '.settings-nav [data-tab="sidebar"]'], title: 'Personalizza la barra laterale', text: 'Scegli quali pulsanti mostrare in Impostazioni → Barra laterale.', enter: () => app.openSettings('sidebar') },
    { targets: ['#settings-btn', '.update-controls'], title: 'Controlla aggiornamenti', text: 'In Informazioni trovi la versione installata e puoi cercare aggiornamenti per Windows.', enter: () => app.openSettings('info') },
  ];
  let closeTour, ready = false, autoStarted = false;

  function start() {
    if (closeTour || app.isLocked()) return;
    const previousView = app.currentView();
    const previousFocus = document.activeElement;
    let index = 0, leaveStep, frame, lastGeometry;
    const title = h('h2', { id: 'tour-title' });
    const description = h('p', { id: 'tour-description' });
    const count = h('small', { class: 'hint' });
    const disabled = h('input', { type: 'checkbox', checked: !!store.get('tour', {}).disabled, onchange: () => {
      store.update('tour', (state) => ({ ...state, disabled: disabled.checked }), {});
    } });
    const prev = h('button', { class: 'btn', onclick: () => show(index - 1) }, 'Indietro');
    const next = h('button', { class: 'btn primary', onclick: () => index === steps.length - 1 ? closeTour(true) : show(index + 1) });
    const quit = h('button', { class: 'btn', onclick: () => closeTour() }, 'Esci dal tutorial');
    const card = h('div', { class: 'tour-card' }, count, title, description,
      h('label', { class: 'tour-auto' }, disabled, 'Non mostrare all’avvio'), h('div', { class: 'row tour-actions' }, quit, prev, next));
    const shade = h('div', { html: '<svg class="tour-mask" aria-hidden="true"><defs><mask id="tour-cutouts" maskUnits="userSpaceOnUse"><rect width="100%" height="100%" fill="white"/><g fill="black"></g></mask></defs><rect width="100%" height="100%" fill="rgba(15,17,30,.69)" mask="url(#tour-cutouts)"/><g class="tour-outline"></g></svg>' });
    const cutouts = shade.querySelector('mask g');
    const outlines = shade.querySelector('.tour-outline');
    const overlay = h('div', { class: 'tour-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': title.id, 'aria-describedby': description.id }, shade, card);

    function position() {
      const viewport = overlay.getBoundingClientRect();
      const bounds = steps[index].targets.flatMap((selector) => {
        const rect = document.querySelector(selector)?.getBoundingClientRect();
        if (!rect?.width || !rect.height) return [];
        const left = Math.max(2, rect.left - viewport.left - 4);
        const top = Math.max(2, rect.top - viewport.top - 4);
        const right = Math.min(viewport.width - 2, rect.right - viewport.left + 4);
        const bottom = Math.min(viewport.height - 2, rect.bottom - viewport.top + 4);
        return right > left && bottom > top ? [{ left, top, right, bottom }] : [];
      });
      const { offsetWidth: w, offsetHeight: h } = card;
      const geometry = JSON.stringify([viewport.width, viewport.height, w, h, bounds]);
      if (geometry !== lastGeometry) {
        lastGeometry = geometry;
        cutouts.replaceChildren();
        outlines.replaceChildren();
        for (const r of bounds) {
          const shape = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
          for (const [k, v] of Object.entries({ x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top, rx: 9 })) shape.setAttribute(k, v);
          cutouts.append(shape);
          outlines.append(shape.cloneNode());
        }
        const target = bounds.at(-1);
        const clamp = (value, max) => Math.max(12, Math.min(value, max - 12));
        const places = target ? [[target.right + 12, target.top], [target.left - w - 12, target.top],
          [target.left, target.bottom + 12], [target.left, target.top - h - 12]] : [[(viewport.width - w) / 2, (viewport.height - h) / 2]];
        const overlap = ([x, y]) => bounds.reduce((sum, r) => sum + Math.max(0, Math.min(x + w, r.right) - Math.max(x, r.left))
          * Math.max(0, Math.min(y + h, r.bottom) - Math.max(y, r.top)), 0);
        const [left, top] = places.map(([x, y]) => [clamp(x, viewport.width - w), clamp(y, viewport.height - h)])
          .sort((a, b) => overlap(a) - overlap(b))[0];
        card.style.left = `${left}px`;
        card.style.top = `${top}px`;
      }
      frame = requestAnimationFrame(position);
    }

    function show(i) {
      leaveStep?.();
      index = i;
      const step = steps[i];
      leaveStep = step.enter?.();
      title.textContent = tr(step.title);
      description.textContent = tr(step.text);
      count.textContent = `${i + 1} / ${steps.length}`;
      prev.disabled = i === 0;
      next.textContent = i === steps.length - 1 ? tr('Fine') : (CTRL.lang === 'en' ? 'Next' : 'Avanti');
      document.querySelector(step.targets.at(-1))?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      next.focus({ preventScroll: true });
    }

    function keyboard(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeTour();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        const controls = [disabled, quit, prev, next].filter((control) => !control.disabled);
        const at = controls.indexOf(document.activeElement);
        controls[(at + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
      } else if (!overlay.contains(event.target)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        next.focus();
      }
    }

    closeTour = (complete) => {
      if (complete) store.update('tour', (state) => ({ ...state, completed: true }), {});
      leaveStep?.();
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keyboard, true);
      document.body.classList.remove('tour-active');
      overlay.remove();
      closeTour = null;
      if (app.isLocked()) return;
      if (previousView) app.showView(previousView);
      else if (app.activeService()) void app.activate(app.activeService());
      else if (app.currentView()) app.hideView();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
    document.body.classList.add('tour-active');
    document.body.append(overlay);
    window.addEventListener('keydown', keyboard, true);
    show(0);
    position();
  }

  function tryAuto() {
    if (!ready || autoStarted || closeTour || app.isLocked() || !document.hasFocus()) return;
    const pref = store.get('tour', {});
    if (pref.disabled || pref.completed) return;
    autoStarted = true;
    start();
  }

  CTRL.registerCommand({ id: 'app-tour', label: 'Tutorial interattivo', icon: ICON.info, keywords: 'tutorial guida tour onboarding', run: start });
  CTRL.on('ready', () => { ready = true; tryAuto(); });
  window.addEventListener('focus', tryAuto);
  CTRL.on('lock', (locked) => { if (locked) closeTour?.(); else tryAuto(); });
})();
