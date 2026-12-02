'use strict';
/* global capture */
(() => {
  const $ = (id) => document.getElementById(id);
  const input = $('cap-input');
  const card = $('cap');
  const btnTask = $('cap-task');
  const btnNote = $('cap-note');
  const hint = $('cap-hint');
  const status = $('cap-status');
  let mode = 'task';
  let info = {};
  let busy = false;

  function renderHint() {
    const parts = (mode === 'task' ? info.hintTask : info.hintNote) || [];
    hint.replaceChildren();
    parts.forEach((p, i) => {
      if (i) hint.append(Object.assign(document.createElement('span'), { className: 'sep', textContent: '·' }));
      const [k, ...rest] = String(p).split(':');
      const kbd = document.createElement('kbd');
      kbd.textContent = k;
      hint.append(kbd, document.createTextNode(rest.length ? `${rest.join(':')}` : ''));
    });
  }

  function setMode(m) {
    mode = m === 'note' ? 'note' : 'task';
    btnTask.classList.toggle('on', mode === 'task');
    btnNote.classList.toggle('on', mode === 'note');
    btnTask.setAttribute('aria-checked', String(mode === 'task'));
    btnNote.setAttribute('aria-checked', String(mode === 'note'));
    renderHint();
    input.focus();
  }

  function save(type) {
    const text = input.value.trim();
    if (!text || busy) return;
    busy = true;
    capture.submit(type, text);
    input.value = '';
    card.classList.add('saved');
    status.classList.remove('warn');
    status.textContent = `✓ ${info.saved || 'Salvato'}`;
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save(e.ctrlKey || e.metaKey ? 'note' : mode);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      capture.close();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      setMode(mode === 'task' ? 'note' : 'task');
    }
  });
  btnTask.addEventListener('click', () => setMode('task'));
  btnNote.addEventListener('click', () => setMode('note'));
  // niente trascinamento di file o link nella finestra
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());

  capture.onShow((i) => {
    info = i || {};
    document.documentElement.dataset.theme = info.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.lang = info.lang || 'it';
    input.placeholder = info.placeholder || '';
    btnTask.textContent = info.task || 'Attività';
    btnNote.textContent = info.note || 'Nota';
    busy = false;
    card.classList.remove('saved');
    status.textContent = info.locked ? info.lockedHint : '';
    status.classList.toggle('warn', !!info.locked);
    // riavvia l'animazione di comparsa
    card.style.animation = 'none';
    void card.offsetWidth;
    card.style.animation = '';
    setMode(mode);
    input.select();
  });

  capture.onHidden((i) => {
    busy = false;
    card.classList.remove('saved');
    status.textContent = '';
    if (i && i.clear) input.value = '';
  });
})();
