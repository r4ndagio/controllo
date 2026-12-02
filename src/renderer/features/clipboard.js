'use strict';
/* global CTRL */
/** Cronologia appunti: i dati vivono solo nel processo principale (mai sincronizzati). */
(() => {
  const { ui: { h, ICON, toast, confirmDialog }, app } = CTRL;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    clip: P('<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>'),
    pin: P('<path d="M12 17v5M9 10.76V6h6v4.76a2 2 0 0 0 1.11 1.79l1.78.9A2 2 0 0 1 19 15.24V17H5v-1.76a2 2 0 0 1 1.11-1.79l1.78-.9A2 2 0 0 0 9 10.76z"/><path d="M8 3h8"/>'),
    copy: P('<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'),
  };

  CTRL.i18n.extend({
    Appunti: 'Clipboard', 'Cronologia appunti': 'Clipboard history', 'Cerca negli appunti…': 'Search clipboard…',
    'Apri la cronologia appunti': 'Open clipboard history', Copiato: 'Copied', 'Copia di nuovo': 'Copy again',
    Fissa: 'Pin', 'Togli dai fissati': 'Unpin', Elimina: 'Delete', 'Svuota': 'Clear', 'Svuotare la cronologia?': 'Clear the history?',
    'Le voci fissate restano.': 'Pinned items are kept.', 'Svuota cronologia': 'Clear history',
    'Niente da mostrare. Copia un testo (Ctrl+C) e lo ritroverai qui.': 'Nothing yet. Copy some text (Ctrl+C) and you will find it here.',
    'Nessun risultato': 'No results', Impostazioni: 'Settings', Chiudi: 'Close',
    'Registra gli appunti': 'Record the clipboard', 'Tiene le ultime 50 cose copiate (testi e piccole immagini).': 'Keeps the last 50 things you copied (text and small images).',
    'Non salvare su disco': 'Do not save to disk', 'La cronologia resta solo in memoria e si cancella alla chiusura.': 'History stays in memory only and is erased when you quit.',
    'Includi le immagini': 'Include images', 'Le immagini grandi vengono ridotte.': 'Large images are reduced.',
    'Cronologia in pausa: la registrazione è disattivata.': 'History paused: recording is turned off.',
    'Solo su questo PC: mai sincronizzati. I testi segnati come riservati dai gestori di password vengono ignorati.':
      'Only on this PC: never synced. Text marked private by password managers is ignored.',
    'Solo in memoria: si cancellano alla chiusura.': 'Memory only: erased when you quit.',
    Immagine: 'Image', ridotta: 'reduced', 'Copia non riuscita': 'Copy failed',
  }, [[/^(\d+) caratteri$/, '$1 characters'], [/^Immagine (\d+)×(\d+)$/, 'Image $1×$2']]);

  const st = { items: [], settings: {}, query: '', open: false, showSettings: false, els: {} };

  async function refresh() {
    try {
      const r = await CTRL.invoke('feat:clipboard:list');
      st.items = Array.isArray(r?.items) ? r.items : [];
      st.settings = r?.settings || {};
    } catch { st.items = []; }
    renderList();
  }

  async function copy(it) {
    const ok = await CTRL.invoke('feat:clipboard:copy', it.id).catch(() => false);
    toast(ok ? 'Copiato' : 'Copia non riuscita', ok ? { duration: 1500 } : { error: true });
  }

  function when(ts) {
    const d = new Date(ts || 0);
    const same = d.toDateString() === new Date().toDateString();
    return same ? d.toLocaleTimeString(CTRL.locale, { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString(CTRL.locale, { day: 'numeric', month: 'short' });
  }

  function itemEl(it) {
    const body = it.type === 'image'
      ? h('div', { class: 'clip-img' }, h('img', { src: it.data, alt: '', draggable: 'false' }))
      : h('div', { class: 'clip-text', 'data-no-i18n': '' }, it.text.length > 600 ? `${it.text.slice(0, 600)}…` : it.text);
    const meta = it.type === 'image'
      ? `${CTRL.tr(`Immagine ${it.w}×${it.h}`)}${it.reduced ? ` · ${CTRL.tr('ridotta')}` : ''}`
      : (it.text.length > 80 ? CTRL.tr(`${it.text.length} caratteri`) : '');
    return h('li', { class: `clip-item${it.pinned ? ' pinned' : ''}`, tabindex: '0', title: CTRL.tr('Copia di nuovo'),
      onclick: () => copy(it), onkeydown: (e) => { if (e.key === 'Enter') copy(it); if (e.key === 'Delete') del(it); } },
    body,
    h('div', { class: 'clip-meta' },
      h('span', {}, when(it.ts)), meta ? h('span', {}, `· ${meta}`) : null, h('span', { class: 'grow' }),
      h('button', { class: `icon-btn${it.pinned ? ' on' : ''}`, title: it.pinned ? 'Togli dai fissati' : 'Fissa', html: IC.pin,
        onclick: async (e) => { e.stopPropagation(); await CTRL.invoke('feat:clipboard:pin', it.id, !it.pinned); refresh(); } }),
      h('button', { class: 'icon-btn', title: 'Elimina', html: ICON.trash, onclick: (e) => { e.stopPropagation(); del(it); } })));
  }

  async function del(it) {
    await CTRL.invoke('feat:clipboard:delete', it.id);
    refresh();
  }

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  function renderList() {
    const { list, paused } = st.els;
    if (!list) return;
    if (paused) paused.hidden = st.settings.enabled !== false;
    const q = norm(st.query.trim());
    const items = q ? st.items.filter((it) => it.type === 'text' && norm(it.text).includes(q)) : st.items;
    const sortedItems = [...items.filter((x) => x.pinned), ...items.filter((x) => !x.pinned)];
    list.replaceChildren(...(sortedItems.length ? sortedItems.map(itemEl)
      : [h('li', { class: 'empty-hint' }, q ? 'Nessun risultato' : 'Niente da mostrare. Copia un testo (Ctrl+C) e lo ritroverai qui.')]));
    st.els.foot.textContent = CTRL.tr(st.settings.memoryOnly ? 'Solo in memoria: si cancellano alla chiusura.'
      : 'Solo su questo PC: mai sincronizzati. I testi segnati come riservati dai gestori di password vengono ignorati.');
    renderSettings();
  }

  async function setOpt(patch) {
    st.settings = await CTRL.invoke('feat:clipboard:settings', patch);
    refresh();
  }

  function renderSettings() {
    const box = st.els.settings;
    if (!box) return;
    box.hidden = !st.showSettings;
    if (!st.showSettings) return;
    const s = st.settings;
    box.replaceChildren(
      CTRL.ui.toggleRow('Registra gli appunti', 'Tiene le ultime 50 cose copiate (testi e piccole immagini).', s.enabled !== false, (v) => setOpt({ enabled: v })),
      CTRL.ui.toggleRow('Non salvare su disco', 'La cronologia resta solo in memoria e si cancella alla chiusura.', !!s.memoryOnly, (v) => setOpt({ memoryOnly: v })),
      CTRL.ui.toggleRow('Includi le immagini', 'Le immagini grandi vengono ridotte.', s.images !== false, (v) => setOpt({ images: v })));
  }

  function render(container) {
    const search = h('input', { type: 'search', placeholder: 'Cerca negli appunti…', spellcheck: 'false' });
    search.addEventListener('input', () => { st.query = search.value; renderList(); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { if (search.value) { search.value = ''; st.query = ''; renderList(); } else app.closePanel(); }
      if (e.key === 'Enter' || e.key === 'ArrowDown') { const f = st.els.list.querySelector('.clip-item'); if (f) { e.preventDefault(); if (e.key === 'Enter') f.click(); else f.focus(); } }
    });
    const list = h('ul', { class: 'clip-list' });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const cur = document.activeElement?.closest('.clip-item');
      const next = e.key === 'ArrowDown' ? cur?.nextElementSibling : cur?.previousElementSibling;
      if (next) { e.preventDefault(); next.focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); search.focus(); }
    });
    const settings = h('div', { class: 'card clip-settings', hidden: true });
    const paused = h('div', { class: 'clip-paused', hidden: true }, 'Cronologia in pausa: la registrazione è disattivata.');
    const foot = h('span', { class: 'clip-privacy' });
    st.els = { search, list, settings, paused, foot };
    container.replaceChildren(
      h('header', {}, h('h3', {}, 'Appunti'), h('div', { class: 'row', style: { gap: '2px' } },
        h('button', { class: 'icon-btn', title: 'Impostazioni', html: ICON.gear, onclick: () => { st.showSettings = !st.showSettings; renderSettings(); } }),
        h('button', { class: 'icon-btn', title: 'Svuota cronologia', html: ICON.eraser, onclick: async () => {
          if (await confirmDialog('Svuotare la cronologia?', 'Le voci fissate restano.', 'Svuota', true)) { await CTRL.invoke('feat:clipboard:clear', true); refresh(); }
        } }),
        h('button', { class: 'icon-btn', title: 'Chiudi', html: ICON.x, onclick: () => app.closePanel() }))),
      h('div', { class: 'clip-search' }, search),
      settings, paused, list,
      h('footer', { class: 'clip-foot' }, h('span', { class: 'clip-lock', html: ICON.shield }), foot));
  }

  CTRL.registerPanel({
    id: 'clipboard', title: 'Appunti', icon: IC.clip, shortcut: 'Ctrl+Shift+V', className: 'clip-panel',
    render,
    onShow: () => { st.open = true; refresh(); setTimeout(() => st.els.search?.focus(), 30); },
    onHide: () => { st.open = false; },
  });

  CTRL.registerCommand({
    id: 'clipboard-open', label: 'Apri la cronologia appunti', icon: IC.clip, keywords: 'appunti clipboard copia incolla cronologia storia',
    shortcut: 'Ctrl+Shift+V', run: () => app.togglePanel('clipboard'),
  });

  CTRL.registerSearchProvider({
    id: 'clipboard', label: 'Appunti', limit: 5,
    search: async (raw) => {
      const r = await CTRL.invoke('feat:clipboard:list', raw);
      return (r?.items || []).filter((it) => it.type === 'text').slice(0, 10).map((it) => ({
        title: it.text.replace(/\s+/g, ' ').slice(0, 120), subtitle: it.text.length > 120 ? `${it.text.length} caratteri` : '',
        meta: when(it.ts), icon: IC.copy, run: () => copy(it),
      }));
    },
  });

  CTRL.onMain('feat:clipboard:changed', () => { if (st.open) refresh(); });
})();
