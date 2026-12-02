'use strict';

(() => {
  const { app, ui: { h, ICON }, tr } = CTRL;
  const steps = [
    { target: '#ws-btn', title: 'Aree di lavoro', text: 'Raggruppa i servizi per progetto o per area, ad esempio Lavoro e Personale.' },
    { target: '.catalog-search input', title: 'Aggiungi un servizio', text: 'Nel catalogo trovi chat, strumenti di lavoro e siti da aggiungere. Ogni servizio ha una sessione separata.', enter: () => app.addService() },
    { target: '#view-today .today-head', title: 'Oggi', text: 'La dashboard riunisce appuntamenti, attività e messaggi non letti.', enter: () => app.showView('today') },
    { target: '.unified-mail-filters', title: 'Posta unificata', text: 'Consulta le caselle collegate, filtra per account e apri il messaggio nella casella corretta.', enter: () => app.showView('unified-mail') },
    { target: '#inbox-btn', title: 'Centro notifiche', text: 'Ritrova gli avvisi dei servizi anche dopo averli chiusi. Nelle impostazioni di un servizio puoi renderli prioritari.', enter() {
      const wasOpen = app.settings().inboxOpen;
      app.openInbox();
      if (!wasOpen) return app.closeInbox;
    } },
    { target: '.update-controls', title: 'Controlla aggiornamenti', text: 'In Informazioni trovi la versione installata e puoi cercare aggiornamenti per Windows.', enter: () => app.openSettings('info') },
  ];
  let closeTour;

  function start() {
    if (closeTour || app.isLocked()) return;
    const previousView = app.currentView();
    const previousFocus = document.activeElement;
    let index = 0, leaveStep, frame;
    const spot = h('div', { class: 'tour-spot', 'aria-hidden': 'true' });
    const title = h('h2', { id: 'tour-title' });
    const description = h('p', { id: 'tour-description' });
    const count = h('small', { class: 'hint' });
    const prev = h('button', { class: 'btn', onclick: () => show(index - 1) }, 'Indietro');
    const next = h('button', { class: 'btn primary', onclick: () => index === steps.length - 1 ? closeTour() : show(index + 1) });
    const quit = h('button', { class: 'btn', onclick: () => closeTour() }, 'Esci dal tutorial');
    const card = h('div', { class: 'tour-card' }, count, title, description, h('div', { class: 'row tour-actions' }, quit, prev, next));
    const overlay = h('div', { class: 'tour-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': title.id, 'aria-describedby': description.id }, spot, card);

    function position() {
      const rect = document.querySelector(steps[index].target)?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) {
        spot.style.cssText = 'inset: 0; background: rgba(15, 17, 30, .65)';
        card.style.cssText = 'left: 50%; top: 50%; transform: translate(-50%, -50%)';
        return;
      }
      spot.style.cssText = `left:${rect.left - 4}px;top:${rect.top - 4}px;width:${rect.width + 8}px;height:${rect.height + 8}px`;
      const left = rect.right + card.offsetWidth + 18 < innerWidth ? rect.right + 14
        : Math.max(12, Math.min(rect.left, innerWidth - card.offsetWidth - 12));
      const above = rect.top - card.offsetHeight - 14;
      const top = left > rect.right ? rect.top : (rect.bottom + card.offsetHeight + 14 < innerHeight ? rect.bottom + 14 : above);
      card.style.cssText = `left:${left}px;top:${Math.max(12, Math.min(top, innerHeight - card.offsetHeight - 12))}px`;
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
      next.focus();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    }

    function keyboard(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeTour();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        const buttons = [quit, prev, next].filter((button) => !button.disabled);
        const at = buttons.indexOf(document.activeElement);
        buttons[(at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
      } else if (!overlay.contains(event.target)) {
        event.stopImmediatePropagation();
        event.preventDefault();
        next.focus();
      }
    }

    closeTour = () => {
      leaveStep?.();
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('resize', position);
      overlay.remove();
      closeTour = null;
      if (app.isLocked()) return;
      if (previousView) app.showView(previousView);
      else if (app.activeService()) void app.activate(app.activeService());
      else if (app.currentView()) app.hideView();
      if (previousFocus?.isConnected) previousFocus.focus();
    };
    document.body.append(overlay);
    window.addEventListener('resize', position);
    window.addEventListener('keydown', keyboard, true);
    overlay.addEventListener('focusout', (event) => {
      if (closeTour && !overlay.contains(event.relatedTarget)) requestAnimationFrame(() => { if (closeTour) next.focus(); });
    });
    show(0);
  }

  CTRL.registerCommand({ id: 'app-tour', label: 'Tutorial interattivo', icon: ICON.info, keywords: 'tutorial guida tour onboarding', run: start });
  CTRL.on('lock', (locked) => { if (locked) closeTour?.(); });
})();
