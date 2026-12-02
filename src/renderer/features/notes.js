'use strict';
/* global CTRL */
/** Note: elenco + editor Markdown, sincronizzate tra PC (CTRL.store('notes')). */
(() => {
  const { ui: { h, ICON, toast, openModal }, app, store } = CTRL;
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    note: P('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    pin: P('<path d="M12 17v5M9 10.76V6h6v4.76a2 2 0 0 0 1.11 1.79l1.78.9A2 2 0 0 1 19 15.24V17H5v-1.76a2 2 0 0 1 1.11-1.79l1.78-.9A2 2 0 0 0 9 10.76z"/><path d="M8 3h8"/>'),
    eye: P('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    pen: ICON.edit,
    sparkle: P('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
    wand: P('<path d="m15 4-1 1M19 8l1-1M18 3v2M20 5h2M4 20 15 9l2 2L6 22z"/>'),
  };
  const COLORS = [
    ['', 'Nessun colore'], ['red', 'Rosso'], ['orange', 'Arancione'], ['yellow', 'Giallo'],
    ['green', 'Verde'], ['blue', 'Blu'], ['purple', 'Viola'],
  ];
  const MAX_NOTE = 50000;
  const MAX_NOTES = 2000;

  CTRL.i18n.extend({
    Note: 'Notes', 'Nuova nota': 'New note', 'Cerca nelle note…': 'Search notes…', 'Note fissate': 'Pinned notes',
    'Nessuna nota': 'No notes', 'Nessuna nota trovata': 'No notes found',
    'Scrivi qui… (Markdown: # titolo, **grassetto**, - [ ] da fare)': 'Write here… (Markdown: # heading, **bold**, - [ ] to do)',
    'Seleziona una nota o creane una nuova.': 'Select a note or create a new one.',
    'Le note sono sincronizzate tra i tuoi PC se la sincronizzazione è attiva.': 'Notes are synced between your PCs when sync is on.',
    Fissa: 'Pin', 'Togli dai fissati': 'Unpin', Colore: 'Color', Anteprima: 'Preview', Modifica: 'Edit',
    'Anteprima (Ctrl+E)': 'Preview (Ctrl+E)', 'Modifica (Ctrl+E)': 'Edit (Ctrl+E)',
    'Trasforma in attività': 'Turn into tasks', 'Elimina nota': 'Delete note', 'Nota eliminata': 'Note deleted', Annulla: 'Undo',
    Salvato: 'Saved', 'Salvataggio…': 'Saving…', Riassumi: 'Summarize', 'Migliora testo': 'Improve text',
    'Riassunto': 'Summary', 'Testo migliorato': 'Improved text', 'Aggiungi alla nota': 'Add to note', Sostituisci: 'Replace',
    'Sto pensando…': 'Thinking…', 'Risposta vuota': 'Empty answer', Chiudi: 'Close', 'Copia': 'Copy',
    'Nessuna riga da trasformare': 'No lines to turn into tasks',
    'Seleziona delle righe (o metti il cursore su una riga) e premi di nuovo.': 'Select some lines (or put the cursor on a line) and press again.',
    'Nessuna casella da spuntare in questa nota.': 'No unchecked boxes in this note.',
    'Nota troppo lunga: il testo oltre 50.000 caratteri non viene salvato.': 'Note too long: text beyond 50,000 characters is not saved.',
    'Nessun colore': 'No color', Rosso: 'Red', Arancione: 'Orange', Giallo: 'Yellow', Verde: 'Green', Blu: 'Blue', Viola: 'Purple',
    'Filtra per colore': 'Filter by color', 'Tutte': 'All',
    'Senza titolo': 'Untitled', 'Fissa una nota per vederla qui.': 'Pin a note to see it here.', 'Apri le note': 'Open notes',
    'Apri le note (Ctrl+Shift+E)': 'Open notes (Ctrl+Shift+E)',
    oggi: 'today', ieri: 'yesterday',
  }, [
    [/^(\d+) parole · (\d+) caratteri$/, '$1 words · $2 characters'], [/^1 parola · (\d+) caratteri$/, '1 word · $1 characters'],
    [/^(\d+) note$/, '$1 notes'], [/^1 nota$/, '1 note'],
    [/^(\d+) attività create$/, '$1 tasks created'], [/^1 attività creata$/, '1 task created'],
    [/^oggi (.+)$/, 'today $1'], [/^ieri (.+)$/, 'yesterday $1'],
  ]);

  // ---------------------------------------------------------------- dati
  const load = () => {
    const d = store.get('notes', null);
    return d && Array.isArray(d.items) ? d.items.filter((n) => n && n.id && typeof n.body === 'string') : [];
  };
  const getNote = (id) => load().find((n) => n.id === id) || null;
  const writeNotes = (fn) => store.update('notes', (d) => {
    const items = d && Array.isArray(d.items) ? d.items.slice() : [];
    return { ...(d && typeof d === 'object' ? d : {}), v: 1, items: fn(items).slice(0, MAX_NOTES) };
  }, null);
  const patchNote = (id, patch) => writeNotes((items) => items.map((n) => (n.id === id ? { ...n, ...patch } : n)));
  function createNote(body = '', extra = {}) {
    const now = Date.now();
    const note = { id: CTRL.uid(), body: String(body).slice(0, MAX_NOTE), color: '', pinned: false, created: now, updated: now, ...extra };
    writeNotes((items) => [note, ...items]);
    return note;
  }

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function titleOf(n) {
    const line = (n.body || '').split('\n').find((l) => l.trim()) || '';
    return line.replace(/^\s*(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|>\s*)/, '').replace(/[*_`~]/g, '').trim().slice(0, 120) || CTRL.tr('Senza titolo');
  }
  function snippetOf(n, q) {
    const body = (n.body || '').replace(/\s+/g, ' ').trim();
    if (q) {
      const i = norm(body).indexOf(q);
      if (i > 30) return `…${body.slice(i - 30, i + 110)}`;
    }
    const lines = (n.body || '').split('\n').filter((l) => l.trim());
    return lines.slice(1).join(' ').replace(/[#*_`>~]|\[[ xX]\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
  }
  function sorted(items) {
    return items.slice().sort((a, b) => (!!b.pinned - !!a.pinned) || (b.updated || 0) - (a.updated || 0));
  }
  function when(ts) {
    const d = new Date(ts || 0);
    const now = new Date();
    const time = d.toLocaleTimeString(CTRL.locale, { hour: '2-digit', minute: '2-digit' });
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(d)) / 86400000);
    if (diff === 0) return CTRL.tr(`oggi ${time}`);
    if (diff === 1) return CTRL.tr(`ieri ${time}`);
    return d.toLocaleDateString(CTRL.locale, { day: 'numeric', month: 'short', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) });
  }
  const wordsLabel = (body) => {
    const w = (body.trim().match(/\S+/g) || []).length;
    return w === 1 ? `1 parola · ${body.length} caratteri` : `${w} parole · ${body.length} caratteri`;
  };

  // ---------------------------------------------------------------- Markdown minimo e sicuro
  // Costruisce nodi DOM (mai innerHTML): il testo dell'utente resta sempre testo.
  const SAFE_URL = /^(https?:\/\/|mailto:)[^\s]+$/i;
  const INLINE = [
    ['code', /`([^`\n]+)`/],
    ['link', /\[([^\]\n]+)\]\(([^)\s]+)\)/],
    ['url', /\bhttps?:\/\/[^\s<>()]*[^\s<>().,;:!?'"]/],
    ['bold', /\*\*([^\n]+?)\*\*|__([^\n]+?)__/],
    ['strike', /~~([^\n]+?)~~/],
    ['em', /\*([^*\n]+)\*|(?:^|(?<=\W))_([^_\n]+)_(?=\W|$)/],
  ];
  function linkEl(text, url) {
    if (!SAFE_URL.test(url)) return document.createTextNode(text);
    return h('a', { class: 'notes-link', href: url, title: url, onclick: (e) => { e.preventDefault(); app.openExternal(url); } }, text);
  }
  function inline(text, depth = 0) {
    const out = [];
    let rest = text;
    while (rest) {
      let best = null;
      if (depth < 4) {
        for (const [kind, re] of INLINE) {
          const m = re.exec(rest);
          if (m && (!best || m.index < best.m.index)) best = { kind, m };
        }
      }
      if (!best) { out.push(document.createTextNode(rest)); break; }
      const { kind, m } = best;
      if (m.index) out.push(document.createTextNode(rest.slice(0, m.index)));
      if (kind === 'code') out.push(h('code', {}, m[1]));
      else if (kind === 'link') out.push(SAFE_URL.test(m[2]) ? linkEl(m[1], m[2]) : document.createTextNode(m[0]));
      else if (kind === 'url') out.push(linkEl(m[0], m[0]));
      else if (kind === 'bold') out.push(h('strong', {}, inline(m[1] ?? m[2], depth + 1)));
      else if (kind === 'strike') out.push(h('s', {}, inline(m[1], depth + 1)));
      else out.push(h('em', {}, inline(m[1] ?? m[2], depth + 1)));
      rest = rest.slice(m.index + m[0].length);
    }
    return out;
  }
  const RE_LIST = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
  const RE_TASK = /^\[( |x|X)\]\s+(.*)$/;
  function renderMarkdown(src, onToggle) {
    const lines = src.split('\n');
    const frag = document.createDocumentFragment();
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^\s*```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        frag.append(h('pre', {}, h('code', {}, buf.join('\n'))));
        continue;
      }
      let m = /^(#{1,6})\s+(.*)$/.exec(line);
      if (m) { frag.append(h(`h${m[1].length}`, {}, inline(m[2]))); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { frag.append(h('hr')); i++; continue; }
      if (/^\s*>/.test(line)) {
        const q = h('blockquote');
        while (i < lines.length && /^\s*>/.test(lines[i])) {
          if (q.childNodes.length) q.append(h('br'));
          q.append(...inline(lines[i].replace(/^\s*>\s?/, '')));
          i++;
        }
        frag.append(q);
        continue;
      }
      if (RE_LIST.test(line)) {
        const ordered = /^\s*\d/.test(line);
        const list = h(ordered ? 'ol' : 'ul');
        while (i < lines.length && RE_LIST.test(lines[i]) && /^\s*\d/.test(lines[i]) === ordered) {
          const [, indent, , content] = RE_LIST.exec(lines[i]);
          const lvl = Math.min(4, Math.floor(indent.replace(/\t/g, '  ').length / 2));
          const t = RE_TASK.exec(content);
          const lineNo = i;
          if (t) {
            const done = t[1] !== ' ';
            list.append(h('li', { class: `notes-task${done ? ' done' : ''}`, style: lvl ? { marginLeft: `${lvl * 18}px` } : null },
              h('input', { type: 'checkbox', checked: done, onchange: (e) => onToggle(lineNo, e.target.checked) }),
              h('span', {}, inline(t[2]))));
          } else {
            list.append(h('li', { style: lvl ? { marginLeft: `${lvl * 18}px` } : null }, inline(content)));
          }
          i++;
        }
        if (list.querySelector('.notes-task')) list.classList.add('notes-tasks');
        frag.append(list);
        continue;
      }
      if (!line.trim()) { i++; continue; }
      const p = h('p');
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*```|\s*>)/.test(lines[i]) && !RE_LIST.test(lines[i])) {
        if (p.childNodes.length) p.append(h('br'));
        p.append(...inline(lines[i]));
        i++;
      }
      frag.append(p);
    }
    return frag;
  }

  // ---------------------------------------------------------------- attività dalle righe
  function linesToTasks(text) {
    return text.split('\n')
      .filter((l) => !/^\s*([-*+]|\d{1,3}[.)])\s+\[[xX]\]/.test(l))
      .map((l) => l.replace(/^\s*(#{1,6}\s+|>\s*)/, '').replace(/^\s*([-*+]|\d{1,3}[.)])\s+(\[ \]\s+)?/, '').replace(/^\[ \]\s+/, '').trim())
      .filter((l) => l && !/^```/.test(l) && !/^([-*_])\1{2,}$/.test(l))
      .slice(0, 50);
  }
  function addTasks(list) {
    if (!list.length) { toast('Nessuna riga da trasformare'); return; }
    for (const t of list.slice().reverse()) app.addTodo(t.slice(0, 500));
    toast(list.length === 1 ? '1 attività creata' : `${list.length} attività create`);
  }

  // ---------------------------------------------------------------- intelligenza artificiale (facoltativa)
  let aiState = null; // null = non controllato, false = non disponibile, true = pronta
  async function checkAI() {
    if (aiState !== null) return aiState;
    try {
      const s = await CTRL.invoke('feat:ai:status');
      aiState = !!(s && s.ok !== false && (s.configured === true || ((s.provider || s.defaultProvider) && s.configured !== false)));
    } catch {
      aiState = false;
    }
    return aiState;
  }
  async function askAI(prompt) {
    const r = await CTRL.invoke('feat:ai:complete', { prompt });
    if (r && typeof r === 'object' && r.error) throw new Error(String(r.error));
    const text = typeof r === 'string' ? r : (r && (r.text || r.content || r.result || r.output)) || '';
    if (!String(text).trim()) throw new Error(CTRL.tr('Risposta vuota'));
    return String(text).trim();
  }

  // ---------------------------------------------------------------- vista
  const ui = {
    container: null, selected: null, query: '', color: '', preview: false, saveTimer: null, dirty: false,
    els: {},
  };
  try { ui.selected = localStorage.getItem('controllo.notes.selected') || null; ui.preview = localStorage.getItem('controllo.notes.preview') === '1'; } catch { /* ignore */ }
  const remember = () => { try { localStorage.setItem('controllo.notes.selected', ui.selected || ''); localStorage.setItem('controllo.notes.preview', ui.preview ? '1' : '0'); } catch { /* ignore */ } };

  function flush() {
    clearTimeout(ui.saveTimer);
    ui.saveTimer = null;
    if (!ui.dirty || !ui.selected || !ui.els.text) return;
    const body = ui.els.text.value.slice(0, MAX_NOTE);
    const note = getNote(ui.selected);
    ui.dirty = false;
    if (!note || note.body === body) { setStatus('Salvato'); return; }
    patchNote(ui.selected, { body, updated: Date.now() });
    setStatus('Salvato');
    renderList();
  }
  function setStatus(s) { if (ui.els.status) ui.els.status.textContent = CTRL.tr(s); }
  function scheduleSave() {
    ui.dirty = true;
    setStatus('Salvataggio…');
    clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(flush, 600);
  }

  function render(container) {
    ui.container = container;
    container.classList.add('notes-view');
    const search = h('input', { type: 'search', class: 'notes-search', placeholder: 'Cerca nelle note…', spellcheck: 'false', value: ui.query });
    search.addEventListener('input', () => { ui.query = search.value; renderList(); });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && search.value) { e.stopPropagation(); search.value = ''; ui.query = ''; renderList(); }
      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        const first = ui.els.list.querySelector('.notes-item');
        if (first) { e.preventDefault(); first.click(); ui.els.text?.focus(); }
      }
    });
    const colors = h('div', { class: 'notes-colors', title: 'Filtra per colore' });
    const list = h('ul', { class: 'notes-list', 'data-no-i18n': '' });
    const count = h('span', { class: 'notes-count' });
    const main = h('div', { class: 'notes-main' });
    ui.els = { search, colors, list, count, main };
    container.replaceChildren(h('div', { class: 'notes-wrap' },
      h('aside', { class: 'notes-side' },
        h('header', { class: 'notes-head' }, h('h2', {}, 'Note'),
          h('button', { class: 'btn primary notes-new', title: 'Nuova nota', onclick: () => newNote() }, h('span', { html: ICON.plus }), 'Nuova nota')),
        h('div', { class: 'notes-searchbox' }, search),
        colors, list, h('footer', { class: 'notes-side-foot' }, count)),
      main));
    container.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'e') { e.preventDefault(); togglePreview(); }
    });
    renderColors();
    renderList();
    renderEditor();
  }

  function renderColors() {
    const c = ui.els.colors;
    if (!c) return;
    c.replaceChildren(
      h('button', { class: `notes-cf all${ui.color ? '' : ' on'}`, onclick: () => { ui.color = ''; renderColors(); renderList(); } }, 'Tutte'),
      ...COLORS.slice(1).map(([k, label]) => h('button', {
        class: `notes-cf notes-c-${k}${ui.color === k ? ' on' : ''}`, title: label,
        onclick: () => { ui.color = ui.color === k ? '' : k; renderColors(); renderList(); },
      })));
  }

  function visibleNotes() {
    const q = norm(ui.query.trim());
    return sorted(load()).filter((n) => (!ui.color || n.color === ui.color) && (!q || norm(n.body).includes(q)));
  }

  function renderList() {
    const { list, count } = ui.els;
    if (!list) return;
    const q = norm(ui.query.trim());
    const all = load();
    const notes = visibleNotes();
    count.textContent = CTRL.tr(all.length === 1 ? '1 nota' : `${all.length} note`);
    if (!notes.length) {
      list.replaceChildren(h('li', { class: 'empty-hint' }, CTRL.tr(all.length ? 'Nessuna nota trovata' : 'Nessuna nota')));
      return;
    }
    list.replaceChildren(...notes.slice(0, 400).map((n) => h('li', {
      class: `notes-item${n.id === ui.selected ? ' active' : ''}${n.color ? ` notes-c-${n.color}` : ''}`,
      tabindex: '0',
      onclick: () => select(n.id),
      onkeydown: (e) => { if (e.key === 'Enter') select(n.id); },
    },
    h('div', { class: 'notes-item-top' },
      h('span', { class: 'notes-item-title' }, titleOf(n)),
      n.pinned ? h('span', { class: 'notes-item-pin', html: IC.pin }) : null),
    h('div', { class: 'notes-item-snip' }, snippetOf(n, q) || ' '),
    h('div', { class: 'notes-item-date' }, when(n.updated)))));
  }

  function select(id) {
    if (ui.selected === id) return;
    flush();
    ui.selected = id;
    remember();
    renderList();
    renderEditor();
  }

  function newNote(body = '') {
    flush();
    const n = createNote(body);
    ui.selected = n.id;
    ui.query = '';
    ui.color = '';
    if (ui.els.search) ui.els.search.value = '';
    ui.preview = false;
    remember();
    renderColors();
    renderList();
    renderEditor();
    setTimeout(() => ui.els.text?.focus(), 20);
    return n;
  }

  function togglePreview() {
    if (!ui.selected) return;
    flush();
    ui.preview = !ui.preview;
    remember();
    renderEditor();
    if (!ui.preview) ui.els.text?.focus();
  }

  function toggleCheckbox(lineNo, checked) {
    const note = getNote(ui.selected);
    if (!note) return;
    const lines = note.body.split('\n');
    if (lineNo >= lines.length) return;
    lines[lineNo] = lines[lineNo].replace(/^(\s*([-*+]|\d{1,3}[.)])\s+\[)[ xX](\])/, `$1${checked ? 'x' : ' '}$3`);
    patchNote(note.id, { body: lines.join('\n'), updated: Date.now() });
    renderList();
    renderEditor();
  }

  function selectedLines() {
    const ta = ui.els.text;
    const v = ta.value;
    let s = ta.selectionStart;
    let e = ta.selectionEnd;
    s = v.lastIndexOf('\n', s - 1) + 1;
    if (e > s && v[e - 1] === '\n') e--;
    const end = v.indexOf('\n', e);
    return v.slice(s, end < 0 ? v.length : end);
  }

  async function toTasks() {
    const note = getNote(ui.selected);
    if (!note) return;
    if (ui.preview) {
      const open = note.body.split('\n').filter((l) => /^\s*([-*+]|\d{1,3}[.)])\s+\[ \]\s+\S/.test(l));
      if (!open.length) { toast('Nessuna casella da spuntare in questa nota.'); return; }
      addTasks(linesToTasks(open.join('\n')));
      return;
    }
    const text = selectedLines();
    if (!text.trim()) { toast('Seleziona delle righe (o metti il cursore su una riga) e premi di nuovo.'); return; }
    addTasks(linesToTasks(text));
  }

  async function runAI(kind, btn) {
    flush();
    const note = getNote(ui.selected);
    if (!note || !note.body.trim()) return;
    const ta = ui.els.text;
    const hasSel = !ui.preview && ta && ta.selectionEnd > ta.selectionStart;
    const part = kind === 'improve' && hasSel ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : note.body;
    const range = kind === 'improve' && hasSel ? [ta.selectionStart, ta.selectionEnd] : null;
    const en = CTRL.lang === 'en';
    const prompt = kind === 'summary'
      ? `${en ? 'Summarize the following note in a few short bullet points, in the same language as the note. Reply only with the bullet points.' : 'Riassumi la nota seguente in pochi punti elenco brevi, nella stessa lingua della nota. Rispondi solo con i punti elenco.'}\n\n${part.slice(0, 12000)}`
      : `${en ? 'Improve the following text: fix mistakes and make it clearer, keeping the original language, meaning and Markdown formatting. Reply only with the improved text.' : 'Migliora il testo seguente: correggi gli errori e rendilo più chiaro, mantenendo la lingua, il significato e la formattazione Markdown originali. Rispondi solo con il testo migliorato.'}\n\n${part.slice(0, 12000)}`;
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = CTRL.tr('Sto pensando…');
    let result;
    try {
      result = await askAI(prompt);
    } catch (err) {
      toast(String(err.message || err), { error: true });
      return;
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
    const box = h('div', { class: 'notes-ai-result', 'data-no-i18n': '' }, result);
    openModal({
      title: kind === 'summary' ? 'Riassunto' : 'Testo migliorato',
      body: box,
      footer: (close) => [
        h('button', { class: 'btn', onclick: close }, 'Chiudi'),
        h('button', { class: 'btn primary', onclick: () => {
          const cur = getNote(note.id);
          if (!cur) { close(); return; }
          let body;
          if (kind === 'summary') body = `${cur.body.replace(/\s+$/, '')}\n\n## ${CTRL.tr('Riassunto')}\n${result}\n`;
          else if (range && cur.body === note.body) body = cur.body.slice(0, range[0]) + result + cur.body.slice(range[1]);
          else body = result;
          patchNote(note.id, { body: body.slice(0, MAX_NOTE), updated: Date.now() });
          close();
          renderList();
          renderEditor();
        } }, kind === 'summary' ? 'Aggiungi alla nota' : 'Sostituisci'),
      ],
    });
  }

  function renderEditor() {
    const { main } = ui.els;
    if (!main) return;
    const note = ui.selected ? getNote(ui.selected) : null;
    if (!note) {
      ui.selected = null;
      ui.els.text = null;
      ui.els.status = null;
      main.replaceChildren(h('div', { class: 'notes-empty' },
        h('div', { class: 'notes-empty-icon', html: IC.note }),
        h('p', {}, 'Seleziona una nota o creane una nuova.'),
        h('button', { class: 'btn primary', onclick: () => newNote() }, h('span', { html: ICON.plus }), 'Nuova nota'),
        h('p', { class: 'hint' }, 'Le note sono sincronizzate tra i tuoi PC se la sincronizzazione è attiva.')));
      return;
    }
    const status = h('span', { class: 'notes-saved' }, 'Salvato');
    const words = h('span', { class: 'notes-words' }, wordsLabel(note.body));
    ui.els.status = status;

    const colorBtns = h('div', { class: 'notes-swatches', title: 'Colore' }, COLORS.map(([k, label]) => h('button', {
      class: `notes-sw notes-c-${k || 'none'}${(note.color || '') === k ? ' on' : ''}`, title: label,
      onclick: () => { flush(); patchNote(note.id, { color: k }); renderList(); renderEditor(); },
    })));
    const aiBox = h('div', { class: 'notes-ai', hidden: true });
    const sumBtn = h('button', { class: 'btn', onclick: () => runAI('summary', sumBtn) }, h('span', { html: IC.sparkle }), 'Riassumi');
    const impBtn = h('button', { class: 'btn', onclick: () => runAI('improve', impBtn) }, h('span', { html: IC.wand }), 'Migliora testo');
    aiBox.append(sumBtn, impBtn);
    checkAI().then((ok) => { aiBox.hidden = !ok; });

    const toolbar = h('div', { class: 'notes-toolbar' },
      h('button', { class: `icon-btn${note.pinned ? ' on' : ''}`, title: note.pinned ? 'Togli dai fissati' : 'Fissa', html: IC.pin,
        onclick: () => { flush(); patchNote(note.id, { pinned: !note.pinned }); renderList(); renderEditor(); } }),
      colorBtns,
      h('div', { class: 'grow' }),
      aiBox,
      h('button', { class: 'btn', onclick: toTasks }, h('span', { html: ICON.todo }), 'Trasforma in attività'),
      h('button', { class: `btn${ui.preview ? ' on' : ''}`, title: ui.preview ? 'Modifica (Ctrl+E)' : 'Anteprima (Ctrl+E)', onclick: togglePreview },
        h('span', { html: ui.preview ? IC.pen : IC.eye }), ui.preview ? 'Modifica' : 'Anteprima'),
      h('button', { class: 'icon-btn', title: 'Elimina nota', html: ICON.trash, onclick: () => deleteNote(note.id) }));

    let body;
    if (ui.preview) {
      ui.els.text = null;
      body = h('div', { class: 'notes-preview', 'data-no-i18n': '', tabindex: '0' }, renderMarkdown(note.body, toggleCheckbox));
      body.addEventListener('dblclick', (e) => { if (!e.target.closest('a, input')) togglePreview(); });
    } else {
      const ta = h('textarea', {
        class: 'notes-text', spellcheck: 'true', maxlength: String(MAX_NOTE), value: note.body,
        placeholder: 'Scrivi qui… (Markdown: # titolo, **grassetto**, - [ ] da fare)',
      });
      ta.addEventListener('input', () => {
        words.textContent = CTRL.tr(wordsLabel(ta.value));
        if (ta.value.length >= MAX_NOTE) toast('Nota troppo lunga: il testo oltre 50.000 caratteri non viene salvato.', { error: true });
        scheduleSave();
      });
      ta.addEventListener('blur', flush);
      ta.addEventListener('keydown', (e) => {
        // Invio in un elenco continua l'elenco (e la casella da spuntare)
        if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
          const v = ta.value;
          const s = ta.selectionStart;
          if (s !== ta.selectionEnd) return;
          const ls = v.lastIndexOf('\n', s - 1) + 1;
          const cur = v.slice(ls, s);
          const m = /^(\s*)([-*+]|(\d{1,3})([.)]))\s+(\[[ xX]\]\s+)?/.exec(cur);
          if (!m) return;
          e.preventDefault();
          if (cur.trim() === m[0].trim()) {
            ta.setRangeText('', ls, s, 'end'); // elenco vuoto: esce dall'elenco
          } else {
            const bullet = m[3] ? `${Number(m[3]) + 1}${m[4]}` : m[2];
            ta.setRangeText(`\n${m[1]}${bullet} ${m[5] ? '[ ] ' : ''}`, s, s, 'end');
          }
          ta.dispatchEvent(new Event('input'));
        } else if (e.key === 'Tab' && !e.ctrlKey) {
          e.preventDefault();
          ta.setRangeText('  ', ta.selectionStart, ta.selectionEnd, 'end');
          ta.dispatchEvent(new Event('input'));
        }
      });
      ui.els.text = ta;
      body = ta;
    }
    main.replaceChildren(toolbar, h('div', { class: 'notes-body' }, body),
      h('footer', { class: 'notes-foot' }, words, h('span', { class: 'notes-dot' }, '·'), h('span', {}, when(note.updated)), h('span', { class: 'grow' }), status));
  }

  function deleteNote(id) {
    const note = getNote(id);
    if (!note) return;
    clearTimeout(ui.saveTimer);
    ui.dirty = false;
    writeNotes((items) => items.filter((n) => n.id !== id));
    const next = visibleNotes()[0];
    ui.selected = next ? next.id : null;
    remember();
    renderList();
    renderEditor();
    toast('Nota eliminata', { duration: 6000, action: { label: CTRL.tr('Annulla'), fn: () => {
      writeNotes((items) => (items.some((n) => n.id === note.id) ? items : [note, ...items]));
      ui.selected = note.id;
      remember();
      renderList();
      renderEditor();
    } } });
  }

  function openNote(id) {
    if (id && getNote(id)) { flush(); ui.selected = id; ui.preview = ui.preview && true; remember(); }
    if (app.currentView() !== 'notes') app.showView('notes');
    else { renderList(); renderEditor(); }
  }

  // ---------------------------------------------------------------- registrazioni
  CTRL.registerView({
    id: 'notes', title: 'Note', icon: IC.note, sidebar: true, shortcut: 'Ctrl+Shift+E',
    render,
    onShow: () => {
      renderList();
      renderEditor();
      setTimeout(() => (ui.els.text || ui.els.search)?.focus(), 30);
    },
    onHide: () => flush(),
  });

  CTRL.on('update:prepare', flush);

  CTRL.registerCommand({
    id: 'notes-open', label: 'Apri le note', icon: IC.note, keywords: 'note notes appunti memo blocco', shortcut: 'Ctrl+Shift+E',
    run: () => {
      if (app.currentView() === 'notes') { ui.els.search?.focus(); ui.els.search?.select(); } else app.showView('notes');
    },
  });
  CTRL.registerCommand({
    id: 'notes-new', label: 'Nuova nota', icon: ICON.plus, keywords: 'note nota nuova new memo',
    run: () => { if (app.currentView() !== 'notes') app.showView('notes'); newNote(); },
  });

  CTRL.registerSearchProvider({
    id: 'notes', label: 'Note', limit: 6,
    search: (_raw, q) => sorted(load()).filter((n) => norm(n.body).includes(q)).slice(0, 20).map((n) => ({
      title: titleOf(n), subtitle: snippetOf(n, q), meta: when(n.updated), icon: IC.note, run: () => openNote(n.id),
    })),
  });

  CTRL.registerWidget({
    id: 'notes', title: 'Note fissate', size: 'm',
    render(container) {
      const draw = () => {
        const pinned = sorted(load()).filter((n) => n.pinned).slice(0, 6);
        container.replaceChildren(h('div', { class: 'notes-widget' },
          pinned.length
            ? h('ul', { class: 'notes-widget-list', 'data-no-i18n': '' }, pinned.map((n) => h('li', { class: n.color ? `notes-c-${n.color}` : '', onclick: () => openNote(n.id) },
              h('div', { class: 'notes-item-title' }, titleOf(n)),
              h('div', { class: 'notes-item-snip' }, snippetOf(n) || ' '))))
            : h('div', { class: 'empty-hint' }, 'Fissa una nota per vederla qui.'),
          h('button', { class: 'btn notes-widget-open', onclick: () => openNote(null) }, h('span', { html: IC.note }), 'Apri le note')));
      };
      draw();
      this._draw = draw;
    },
    dispose() { this._draw = null; },
  });

  // Appunto rapido (e altre funzioni): CTRL.emit('notes:add', { text }) crea una nota
  CTRL.on('custom:notes:add', (req) => {
    if (!req || typeof req.text !== 'string' || !req.text.trim()) return;
    createNote(req.text.trim());
    req.handled = true;
    if (ui.container && !ui.container.hidden) renderList();
  });
})();
