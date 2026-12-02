'use strict';
/* Posta: client email integrato. Ogni servizio "mail" è un account (IMAP/SMTP nel processo principale). */
(() => {
  if (!window.CTRL) return;
  const { ui: { h, ICON, toast, openModal, confirmDialog, promptDialog } } = CTRL;
  const inv = (name, ...args) => CTRL.invoke(`feat:mail:${name}`, ...args);
  const tr = (s) => CTRL.tr(s);
  const instances = new Map(); // id servizio → client aperto
  const pendingOpen = new Map(); // id servizio → { folder, uid } da aprire appena pronto

  // ---------------------------------------------------------------- icone
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const MI = {
    mail: P('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'),
    compose: P('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    reply: P('<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>'),
    replyAll: P('<path d="m7 17-5-5 5-5"/><path d="m12 17-5-5 5-5"/><path d="M22 18v-2a4 4 0 0 0-4-4H7"/>'),
    forward: P('<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>'),
    archive: ICON.archive,
    trash: ICON.trash,
    star: P('<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'),
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
    clip: P('<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>'),
    folder: P('<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9l-.8-1.2A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>'),
    move: P('<path d="M2 9V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.7.9l.8 1.2a2 2 0 0 0 1.7.9H20a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-1"/><path d="M2 13h10"/><path d="m9 16 3-3-3-3"/>'),
    inbox: ICON.inbox,
    send: P('<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>'),
    draft: P('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>'),
    spam: P('<path d="M7.86 2h8.28L22 7.86v8.28L16.14 22H7.86L2 16.14V7.86z"/><path d="M12 8v4M12 16h.01"/>'),
    all: P('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.8 1.1z"/><path d="M8 8h8"/>'),
    read: P('<path d="M21.2 8.4c.5.38.8.97.8 1.6v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V10a2 2 0 0 1 .8-1.6l8-6a2 2 0 0 1 2.4 0l8 6z"/><path d="m22 10-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 10"/>'),
    unread: P('<path d="M22 13V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9"/><path d="m22 7-10 6L2 7"/><circle cx="19" cy="18" r="3" fill="currentColor"/>'),
    bold: P('<path d="M6 12h9a4 4 0 0 1 0 8H6zM6 4h8a4 4 0 0 1 0 8H6z"/>'),
    italic: P('<path d="M19 4h-9M14 20H5M15 4 9 20"/>'),
    link: P('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    list: P('<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'),
    back: P('<path d="m12 19-7-7 7-7M19 12H5"/>'),
    menu: P('<path d="M4 6h16M4 12h16M4 18h16"/>'),
    more: P('<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>'),
    image: P('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>'),
    eye: P('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    alert: P('<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>'),
    check: P('<path d="M20 6 9 17l-5-5"/>'),
    spark: P('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 1.7L21.5 17.5l-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>'),
    file: P('<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/>'),
  };

  const OAUTH_LOGO = {
    google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.9 10.9 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
    microsoft: '<svg viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  };

  // ---------------------------------------------------------------- utilità
  const SPECIAL = {
    '\\Inbox': ['Posta in arrivo', MI.inbox], '\\Drafts': ['Bozze', MI.draft], '\\Sent': ['Inviata', MI.send],
    '\\Archive': ['Archivio', MI.archive], '\\Flagged': ['Speciali', MI.star], '\\All': ['Tutti i messaggi', MI.all],
    '\\Junk': ['Spam', MI.spam], '\\Trash': ['Cestino', MI.trash],
  };
  const fmtSize = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString(CTRL.locale, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  function shortDate(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    if (sameDay(d, now)) return d.toLocaleTimeString(CTRL.locale, { hour: '2-digit', minute: '2-digit' });
    if (now - d < 6 * 864e5 && d < now) return d.toLocaleDateString(CTRL.locale, { weekday: 'short' });
    if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(CTRL.locale, { day: 'numeric', month: 'short' });
    return d.toLocaleDateString(CTRL.locale, { day: '2-digit', month: '2-digit', year: '2-digit' });
  }
  const longDate = (ts) => (ts ? new Date(ts).toLocaleString(CTRL.locale, { dateStyle: 'full', timeStyle: 'short' }) : '');
  const who = (a) => (a ? (a.name || a.address || '') : '');
  const fullAddr = (a) => (a ? (a.name && a.address ? `${a.name} <${a.address}>` : (a.address || a.name || '')) : '');
  function avatar(a) {
    const s = who(a) || '?';
    let hsh = 0;
    for (const c of (a?.address || s)) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
    const letter = (s.replace(/^["'\s]+/, '')[0] || '?').toUpperCase();
    return h('div', { class: 'mail-avatar', style: { background: `hsl(${hsh % 360} 55% 52%)` }, 'data-no-i18n': '' }, letter);
  }
  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
  const isEditable = (t) => !!(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)));
  const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
  function parseAddress(s) {
    const t = String(s || '').trim().replace(/^[,;]+|[,;]+$/g, '');
    if (!t) return null;
    const m = t.match(/^"?([^"<]*?)"?\s*<([^>]+)>$/);
    if (m) return { name: m[1].trim(), address: m[2].trim() };
    return { name: '', address: t };
  }
  const splitAddresses = (s) => String(s || '').split(/[,;\n]+(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(parseAddress).filter(Boolean);

  const prefs = () => CTRL.store.get('mail', {}) || {};
  const setPref = (k, v) => CTRL.store.update('mail', (o) => ({ ...(o || {}), [k]: v }), {});
  const allowedSenders = () => new Set((prefs().allowImages || []).map((x) => String(x).toLowerCase()));

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

  /** piccolo menu a comparsa vicino a un pulsante */
  function popMenu(anchor, items) {
    document.querySelectorAll('.mail-pop').forEach((x) => x.remove());
    const menu = h('div', { class: 'mail-pop', role: 'menu' }, items.map((it) => (it === '-' ? h('div', { class: 'mail-pop-sep' })
      : h('button', { class: `mail-pop-item${it.danger ? ' danger' : ''}`, style: it.level ? { paddingLeft: `${12 + it.level * 14}px` } : null, onclick: () => { close(); it.run(); } },
        it.icon ? h('span', { html: it.icon }) : null, h('span', it.raw ? { 'data-no-i18n': '' } : {}, it.label)))));
    document.body.append(menu);
    const r = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    menu.style.left = `${Math.max(8, Math.min(r.left, innerWidth - mw - 8))}px`;
    menu.style.top = `${r.bottom + mh + 6 > innerHeight ? Math.max(8, r.top - mh - 4) : r.bottom + 4}px`;
    const onDoc = (e) => { if (!menu.contains(e.target)) close(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    function close() { menu.remove(); document.removeEventListener('mousedown', onDoc, true); document.removeEventListener('keydown', onKey, true); }
    setTimeout(() => { document.addEventListener('mousedown', onDoc, true); document.addEventListener('keydown', onKey, true); }, 0);
    return close;
  }

  // ---------------------------------------------------------------- firme
  // Ogni account ha più firme formattate (HTML pulito) e una firma predefinita per i nuovi messaggi e per
  // risposte/inoltri. Dati in prefs().sigs[idServizio] = { list: [{ id, name, html }], defNew, defReply, dashes }.
  const SIG_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'BR', 'DIV', 'P', 'SPAN', 'A', 'IMG', 'UL', 'OL', 'LI', 'TABLE', 'TBODY',
    'THEAD', 'TR', 'TD', 'TH', 'FONT', 'HR', 'SMALL', 'SUB', 'SUP', 'CENTER', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE']);
  const SIG_DROP = 'script, style, iframe, frame, object, embed, link, meta, base, form, input, button, select, textarea, svg, math, template, noscript, title';
  const SIG_STYLE = /^(color|background-color|font-(family|size|weight|style)|text-(align|decoration(-line)?|transform)|line-height|letter-spacing|(padding|margin)(-(top|right|bottom|left))?|width|height|max-width|max-height|vertical-align|border(-(top|right|bottom|left))?(-(width|style|color))?|border-(collapse|radius)|white-space|display)$/;
  const SIG_ATTRS = { A: ['href', 'title'], IMG: ['src', 'alt', 'width', 'height'], FONT: ['color', 'face', 'size'], TD: ['colspan', 'rowspan', 'align', 'valign', 'width'],
    TH: ['colspan', 'rowspan', 'align', 'valign', 'width'], TABLE: ['cellpadding', 'cellspacing', 'border', 'width'], DIV: ['align'], P: ['align'] };
  const SIG_IMG_MAX = 400 * 1024;
  const okHref = (v) => /^(https?:|mailto:|tel:)/i.test(v.replace(/[\s\u0000-\u001f]+/g, ''));
  const okImg = (v) => /^https:\/\//i.test(v) || (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(v) && v.length <= SIG_IMG_MAX * 1.4);

  /** HTML di una firma ridotto a tag e stili innocui (anche da ciò che si incolla da Outlook, Gmail o Word) */
  function cleanSigHtml(html) {
    const doc = new DOMParser().parseFromString(`<div id="r">${String(html || '')}</div>`, 'text/html');
    const root = doc.getElementById('r');
    if (!root) return '';
    root.querySelectorAll(SIG_DROP).forEach((n) => n.remove());
    const walk = (node) => {
      for (const ch of [...node.childNodes]) {
        if (ch.nodeType === 8) { ch.remove(); continue; } // commenti (anche quelli condizionali di Word)
        if (ch.nodeType !== 1) continue;
        walk(ch);
        if (!SIG_TAGS.has(ch.tagName)) { ch.replaceWith(...ch.childNodes); continue; }
        const keep = SIG_ATTRS[ch.tagName] || [];
        for (const at of [...ch.attributes]) {
          const name = at.name.toLowerCase();
          if (name === 'style') {
            const kept = [];
            for (let i = 0; i < ch.style.length; i += 1) {
              const p = ch.style[i];
              const v = ch.style.getPropertyValue(p);
              if (SIG_STYLE.test(p) && !/url\(|expression|javascript:/i.test(v)) kept.push(`${p}:${v}`);
            }
            if (kept.length) ch.setAttribute('style', kept.join(';')); else ch.removeAttribute('style');
            continue;
          }
          if (!keep.includes(name)) { ch.removeAttribute(at.name); continue; }
          if (name === 'href' && !okHref(at.value)) ch.removeAttribute(at.name);
          if (name === 'src' && !okImg(at.value.trim())) ch.remove();
        }
        if (ch.tagName === 'IMG' && !ch.getAttribute('src')) ch.remove();
      }
    };
    walk(root);
    return root.innerHTML.trim().slice(0, 600 * 1024);
  }
  const escHtml = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const textToSigHtml = (t) => String(t || '').replace(/\r\n/g, '\n').split('\n').map((l) => `<div>${l ? escHtml(l) : '<br>'}</div>`).join('');
  const sigId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  function sigState(accountId) {
    const st = (prefs().sigs || {})[accountId];
    if (st && Array.isArray(st.list)) return st;
    // firma in testo semplice delle versioni precedenti
    const old = (prefs().signatures || {})[accountId];
    if (!old) return { list: [], defNew: '', defReply: '', dashes: false };
    return { list: [{ id: 's1', name: 'Firma', html: textToSigHtml(old) }], defNew: 's1', defReply: 's1', dashes: true };
  }
  const saveSigState = (accountId, st) => CTRL.store.update('mail', (o) => ({ ...(o || {}), sigs: { ...((o && o.sigs) || {}), [accountId]: st } }), {});

  /** blocco della firma da inserire nell'editor (vuoto se nessuna firma) */
  function sigBlock(st, sid) {
    const sig = st.list.find((x) => x.id === sid);
    const el = h('div', { class: 'ctrl-sig', 'data-sig': sig ? sig.id : '' });
    if (!sig) return el;
    el.innerHTML = `${st.dashes ? '<div>-- </div>' : ''}${cleanSigHtml(sig.html)}`;
    return el;
  }

  /** immagine scelta dal PC → data URL ridimensionato (al massimo 480 px di larghezza) */
  function readSigImage(file) {
    return new Promise((resolve, reject) => {
      if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) { reject(new Error('Formato non supportato')); return; }
      const rd = new FileReader();
      rd.onerror = () => reject(new Error('Lettura non riuscita'));
      rd.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Immagine non valida'));
        img.onload = () => {
          const w = Math.min(480, img.naturalWidth || 480);
          const hgt = Math.round((img.naturalHeight || w) * (w / (img.naturalWidth || w)));
          const c = document.createElement('canvas');
          c.width = w; c.height = hgt;
          c.getContext('2d').drawImage(img, 0, 0, w, hgt);
          const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
          const url = c.toDataURL(type, 0.9);
          if (url.length > SIG_IMG_MAX * 1.37) { reject(new Error('Immagine troppo grande anche dopo il ridimensionamento')); return; }
          resolve({ url, w: Math.min(w, 240) });
        };
        img.src = rd.result;
      };
      rd.readAsDataURL(file);
    });
  }

  /** editor delle firme di un account */
  function openSignatures(accountId, { onSaved, select } = {}) {
    const st = JSON.parse(JSON.stringify(sigState(accountId)));
    if (!st.list.length) st.list.push({ id: sigId(), name: tr('Firma'), html: '' });
    let cur = st.list.find((x) => x.id === select) || st.list[0];
    const tabs = h('div', { class: 'mail-sig-tabs' });
    const name = h('input', { type: 'text', maxlength: '60', placeholder: 'Nome della firma (es. Lavoro)', oninput: () => { cur.name = name.value; renderTabs(); } });
    const editor = h('div', { class: 'mail-sig-editor', contenteditable: 'true', spellcheck: 'true', 'data-no-i18n': '' });
    const defs = h('div', { class: 'mail-sig-defs' });
    const syncCur = () => { cur.html = cleanSigHtml(editor.innerHTML); };
    const load = () => { name.value = cur.name; editor.innerHTML = cleanSigHtml(cur.html); renderTabs(); renderDefs(); };
    function renderTabs() {
      fill(tabs, st.list.map((s) => h('button', { type: 'button', class: `chip${s === cur ? ' on' : ''}`, 'data-no-i18n': '', onclick: () => { syncCur(); cur = s; load(); } }, s.name || tr('Senza nome'))),
        h('button', { type: 'button', class: 'chip', onclick: () => { syncCur(); cur = { id: sigId(), name: '', html: '' }; st.list.push(cur); load(); name.focus(); } }, h('span', { html: ICON.plus }), 'Nuova firma'));
    }
    function renderDefs() {
      const opts = (v) => [h('option', { value: '', selected: !v }, 'Nessuna firma'), ...st.list.map((s) => h('option', { value: s.id, selected: v === s.id, 'data-no-i18n': '' }, s.name || tr('Senza nome')))];
      fill(defs,
        h('div', { class: 'field' }, h('label', {}, 'Nuovi messaggi'), h('select', { onchange: (e) => { st.defNew = e.target.value; } }, opts(st.defNew))),
        h('div', { class: 'field' }, h('label', {}, 'Risposte e inoltri'), h('select', { onchange: (e) => { st.defReply = e.target.value; } }, opts(st.defReply))),
        h('label', { class: 'mail-check' }, h('input', { type: 'checkbox', checked: !!st.dashes, onchange: (e) => { st.dashes = e.target.checked; } }), h('span', {}, 'Separatore «-- » prima della firma')));
    }

    // barra di formattazione
    let saved = null;
    const saveSel = () => { const s = getSelection(); saved = s.rangeCount && editor.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; };
    const restoreSel = () => { editor.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
    const exec = (c, v = null) => { restoreSel(); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); saveSel(); };
    const btn = (title, html, run) => h('button', { type: 'button', class: 'icon-btn', title, html, onmousedown: (e) => { e.preventDefault(); saveSel(); }, onclick: run });
    const U = P('<path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16"/>');
    const color = h('input', { type: 'color', value: '#1f2937', title: 'Colore del testo', onmousedown: saveSel, onchange: (e) => exec('foreColor', e.target.value) });
    const size = h('select', { title: 'Dimensione', onmousedown: saveSel, onchange: (e) => { if (e.target.value) exec('fontSize', e.target.value); e.target.value = ''; } },
      [['', 'Dimensione'], ['1', 'Molto piccolo'], ['2', 'Piccolo'], ['3', 'Normale'], ['4', 'Grande'], ['5', 'Molto grande']].map(([v, l]) => h('option', { value: v }, l)));
    const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/gif,image/webp', hidden: true, onchange: async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try {
        const { url, w } = await readSigImage(f);
        exec('insertHTML', `<img src="${url}" width="${w}" alt="">`);
      } catch (err) { toast(err.message, { error: true }); }
    } });
    const bar = h('div', { class: 'mail-fmt mail-sig-bar' },
      btn('Grassetto', MI.bold, () => exec('bold')), btn('Corsivo', MI.italic, () => exec('italic')), btn('Sottolineato', U, () => exec('underline')),
      color, size,
      btn('Link', MI.link, async () => {
        const url = await promptDialog('Inserisci link', 'Indirizzo (https://…, mailto:…, tel:…)', 'https://');
        if (!url || !okHref(url.trim())) { if (url) toast('Indirizzo non valido', { error: true }); return; }
        restoreSel();
        if (getSelection().isCollapsed) exec('insertHTML', `<a href="${escHtml(url.trim())}">${escHtml(url.trim().replace(/^(mailto|tel):/i, ''))}</a>`);
        else exec('createLink', url.trim());
      }),
      btn('Logo o immagine dal PC', MI.image, () => fileIn.click()),
      btn('Immagine da un indirizzo web', P('<path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/><path d="m16 5 3-3 3 3M19 2v8"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>'), async () => {
        const url = await promptDialog('Immagine da internet', 'Indirizzo dell\'immagine (https://…)', 'https://');
        if (!url) return;
        if (!/^https:\/\/\S+$/i.test(url.trim())) { toast('Serve un indirizzo https://', { error: true }); return; }
        exec('insertHTML', `<img src="${escHtml(url.trim())}" alt="" style="max-width:240px">`);
      }),
      btn('Rimuovi formattazione', P('<path d="M4 7V4h16v3M5 20h6M13 4 8 20M15 15l5 5M20 15l-5 5"/>'), () => exec('removeFormat')),
      fileIn);
    editor.addEventListener('paste', (e) => {
      // si può incollare una firma già pronta (da Outlook, Gmail, Word…): resta solo l'HTML innocuo
      e.preventDefault();
      const html = e.clipboardData.getData('text/html');
      const clean = html ? cleanSigHtml(html.replace(/^[\s\S]*<body[^>]*>|<\/body>[\s\S]*$/gi, '')) : textToSigHtml(e.clipboardData.getData('text/plain'));
      document.execCommand('insertHTML', false, clean);
    });
    editor.addEventListener('drop', (e) => e.preventDefault());
    editor.addEventListener('keyup', saveSel);
    editor.addEventListener('mouseup', saveSel);

    const del = h('button', { class: 'btn danger', onclick: async () => {
      if (!(await confirmDialog('Eliminare questa firma?', cur.name || '', 'Elimina', true))) return;
      st.list = st.list.filter((x) => x !== cur);
      if (st.defNew === cur.id) st.defNew = '';
      if (st.defReply === cur.id) st.defReply = '';
      if (!st.list.length) st.list.push({ id: sigId(), name: tr('Firma'), html: '' });
      cur = st.list[0];
      load();
    } }, 'Elimina');
    let close;
    const save = () => {
      syncCur();
      st.list = st.list.filter((s) => s.html || s === cur || s.name).map((s) => ({ id: s.id, name: (s.name || '').trim().slice(0, 60) || tr('Firma'), html: s.html }));
      // una firma appena creata diventa predefinita se non ce n'è nessuna
      const first = st.list.find((s) => s.html);
      if (first && !st.list.some((s) => s.id === st.defNew) && !(prefs().sigs || {})[accountId]) { st.defNew = first.id; st.defReply = first.id; }
      saveSigState(accountId, st);
      close();
      toast('Firme salvate');
      if (onSaved) onSaved(st);
    };
    close = openModal({
      title: 'Firme', size: 'md',
      body: [h('p', { class: 'hint' }, 'Formatta il testo, aggiungi link e il logo, oppure incolla una firma già pronta da Outlook, Gmail o Word.'),
        tabs, h('div', { class: 'field' }, h('label', {}, 'Nome'), name), bar, editor,
        h('div', { class: 'section-title' }, 'Firma predefinita'), defs],
      footer: [del, h('span', { class: 'spacer' }), h('button', { class: 'btn', onclick: () => close() }, 'Annulla'), h('button', { class: 'btn primary', onclick: save }, 'Salva')],
    });
    load();
    setTimeout(() => editor.focus(), 50);
  }

  // ---------------------------------------------------------------- HTML della mail (sandbox)
  const REMOTE_RE = /url\(\s*['"]?\s*(https?:)?\/\//i;
  /**
   * Prepara l'HTML di una mail per un iframe sandbox: niente script né form, link verso il browser,
   * immagini esterne bloccate (CSP) finché l'utente non le consente.
   */
  function buildSrcdoc(html, { allowRemote, inline = {} }) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('script, iframe, frame, frameset, object, embed, applet, meta, link, base, noscript, portal, template').forEach((n) => n.remove());
    doc.querySelectorAll('form').forEach((f) => f.replaceWith(...f.childNodes));
    doc.querySelectorAll('input, select, textarea, button').forEach((n) => n.setAttribute('disabled', ''));
    let remote = false;
    for (const el of doc.querySelectorAll('*')) {
      for (const at of [...el.attributes]) {
        const name = at.name.toLowerCase();
        const v = at.value.trim();
        if (name.startsWith('on') || name === 'formaction' || name === 'action' || name === 'ping') { el.removeAttribute(at.name); continue; }
        if (['href', 'src', 'xlink:href', 'background', 'poster', 'srcset', 'lowsrc', 'dynsrc', 'data'].includes(name)) {
          const compact = v.replace(/[\s\u0000-\u001f]+/g, '');
          if (/^(javascript|vbscript|file):/i.test(compact) || (/^data:/i.test(compact) && !/^data:image\/(png|jpe?g|gif|webp|bmp)[;,]/i.test(compact))) {
            el.removeAttribute(at.name);
            continue;
          }
          if (name !== 'href' && /^cid:/i.test(v)) {
            const cid = v.slice(4).replace(/^<|>$/g, '');
            if (inline[cid]) el.setAttribute(at.name, inline[cid]); else el.removeAttribute(at.name);
            continue;
          }
          if (name !== 'href' && /^(https?:)?\/\//i.test(v)) remote = true;
          if (name === 'srcset' && /(https?:)?\/\//i.test(v)) remote = true;
        }
        if (name === 'style' && REMOTE_RE.test(v)) remote = true;
      }
      if (el.tagName === 'A' && el.hasAttribute('href')) { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
    }
    const styles = [...doc.querySelectorAll('style')].map((s) => {
      const css = s.textContent || '';
      if (REMOTE_RE.test(css) || /@import/i.test(css)) remote = true;
      s.remove();
      return css.replace(/@import[^;]+;/gi, '');
    });
    const ext = allowRemote ? ' https: http:' : '';
    const csp = `default-src 'none'; img-src data:${ext}; style-src 'unsafe-inline'${ext}; font-src data:${ext}; media-src data:${ext}`;
    const base = 'html{overflow-x:auto;overflow-y:hidden}body{margin:0;padding:18px 20px;font:14px/1.5 "Segoe UI",system-ui,sans-serif;color:#1d1f27;background:#fff;word-wrap:break-word;overflow-wrap:anywhere}'
      + 'img{max-width:100%;height:auto}table img{max-width:none}pre{white-space:pre-wrap}blockquote{margin:0 0 0 .8ex;border-left:2px solid #c9ccd6;padding-left:1ex;color:#4a4e5c}a{color:#4f46e5}';
    const bodyAttrs = [...(doc.body?.attributes || [])].filter((a) => /^(style|bgcolor|text|link|class|dir)$/i.test(a.name)).map((a) => ` ${a.name}="${a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('');
    const srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><base target="_blank"><style>${base}</style>${styles.map((c) => `<style>${c.replace(/<\/style/gi, '')}</style>`).join('')}</head><body${bodyAttrs}>${doc.body ? doc.body.innerHTML : ''}</body></html>`;
    return { srcdoc, remote };
  }

  /** testo semplice con link cliccabili (solo nodi DOM, nessun HTML) */
  function renderPlain(text, onLink) {
    const box = h('div', { class: 'mail-plain', 'data-no-i18n': '' });
    const re = /\b(https?:\/\/[^\s<>"')\]]+|mailto:[^\s<>"')\]]+|www\.[^\s<>"')\]]+)/gi;
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    let quote = null;
    for (const line of lines) {
      const isQ = /^\s*>/.test(line);
      const target = isQ ? (quote ||= box.appendChild(h('blockquote', { class: 'mail-quote' }))) : box;
      if (!isQ) quote = null;
      const content = isQ ? line.replace(/^\s*>\s?/, '') : line;
      let last = 0;
      let m;
      re.lastIndex = 0;
      while ((m = re.exec(content))) {
        if (m.index > last) target.append(content.slice(last, m.index));
        const url = /^www\./i.test(m[0]) ? `https://${m[0]}` : m[0];
        target.append(h('a', { href: '#', title: url, onclick: (e) => { e.preventDefault(); onLink(url); } }, m[0]));
        last = m.index + m[0].length;
      }
      target.append(content.slice(last), '\n');
    }
    return box;
  }

  function htmlToPlain(html) {
    const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    doc.querySelectorAll('style, script, head').forEach((n) => n.remove());
    doc.querySelectorAll('br').forEach((b) => b.replaceWith('\n'));
    doc.querySelectorAll('p, div, tr, li, h1, h2, h3, h4, blockquote').forEach((b) => b.append('\n'));
    return (doc.body?.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  // ---------------------------------------------------------------- provider
  let providersP = null;
  const providers = () => (providersP ||= inv('providers').catch(() => []));

  // ================================================================ client
  async function mailAttachment(id, folder, uid, a, mode) {
    const res = await inv('attachment', id, folder, uid, a.idx, mode).catch((e) => ({ ok: false, error: String(e.message || e) }));
    if (res && res.ok && mode === 'save') toast('Allegato salvato', { action: { label: tr('Mostra'), fn: () => inv('show-file', res.path) } });
    else if (res && !res.ok && !res.canceled) toast(res.error || 'Operazione non riuscita', { error: true });
  }

  function readMessage(m, { showImages, isAllowedSender, allowImages, allowSender, openLink, onKey, attachment }) {
    const from = m.from[0];
    const sender = (from?.address || '').toLowerCase();
    const allow = showImages || !!(sender && isAllowedSender?.(sender));
    const body = h('div', { class: 'mail-body' });
    let remote = false;
    if (m.html) {
      const built = buildSrcdoc(m.html, { allowRemote: allow, inline: m.inline });
      remote = built.remote;
      body.append(htmlFrame(built.srcdoc, openLink, onKey));
    } else {
      body.append(renderPlain(m.text, openLink));
    }
    const recips = (label, list) => (list && list.length ? h('div', { class: 'mail-recips' }, h('span', { class: 'mail-recips-l' }, label),
      h('span', { 'data-no-i18n': '' }, list.map(fullAddr).join(', '))) : null);
    const imgBar = remote && !allow ? h('div', { class: 'mail-imgbar' }, h('span', { html: MI.image }), h('span', { class: 'grow' }, 'Immagini esterne bloccate'),
      h('button', { class: 'btn', onclick: allowImages }, 'Mostra'),
      sender && allowSender ? h('button', { class: 'btn', onclick: () => allowSender(sender) }, 'Sempre per questo mittente') : null) : null;
    const atts = m.attachments.length ? h('div', { class: 'mail-atts' }, m.attachments.map((a) => h('div', { class: 'mail-attch' },
      h('button', { class: 'mail-attch-open', title: 'Apri', onclick: () => attachment(a, 'open') }, h('span', { html: MI.file }),
        h('span', { class: 'mail-attch-name', 'data-no-i18n': '' }, a.filename), h('span', { class: 'mail-attch-size' }, fmtSize(a.size))),
      h('button', { class: 'icon-btn', title: 'Salva…', html: ICON.download, onclick: () => attachment(a, 'save') })))) : null;
    return h('div', { class: 'mail-read' },
      h('h1', { class: 'mail-read-subject', 'data-no-i18n': '' }, m.subject || tr('(senza oggetto)')),
      h('div', { class: 'mail-read-head' }, avatar(from),
        h('div', { class: 'grow mail-read-who' },
          h('div', { 'data-no-i18n': '' }, h('b', {}, who(from) || tr('(sconosciuto)')), from?.name && from?.address ? h('span', { class: 'mail-addr' }, ` <${from.address}>`) : null),
          recips('A:', m.to), recips('Cc:', m.cc), recips('Ccn:', m.bcc)),
        h('div', { class: 'mail-read-date', 'data-no-i18n': '' }, longDate(m.date))),
      imgBar, atts, body);
  }

  function htmlFrame(srcdoc, openLink, onKey) {
    const frame = h('iframe', { class: 'mail-frame', sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox', referrerpolicy: 'no-referrer', title: 'Messaggio' });
    frame.srcdoc = srcdoc;
    const fit = () => {
      try {
        const d = frame.contentDocument;
        if (!d || !d.documentElement) return;
        frame.style.height = `${Math.max(80, d.documentElement.scrollHeight + 4)}px`;
      } catch { /* contenuto non accessibile */ }
    };
    frame.addEventListener('load', () => {
      fit();
      try {
        const d = frame.contentDocument;
        d.addEventListener('click', (e) => {
          const a = e.target.closest && e.target.closest('a[href]');
          if (!a) return;
          e.preventDefault();
          const href = a.getAttribute('href') || '';
          if (href.startsWith('#')) return;
          openLink(href);
        });
        d.addEventListener('load', fit, true); // immagini
        if (onKey) d.addEventListener('keydown', onKey, true);
      } catch { /* ignore */ }
      setTimeout(fit, 300);
      setTimeout(fit, 1500);
    });
    return frame;
  }

  function createClient(el, ctx) {
    const id = ctx.service().id;
    const host = h('div', { class: 'mail-host' });
    const root = h('div', { class: 'mail' });
    host.append(root);
    el.append(host);
    const S = {
      info: null, folders: [], special: { inbox: 'INBOX' }, folder: 'INBOX',
      items: [], total: 0, hasMore: false, rendered: 0, loadingOlder: false,
      search: null, filter: '', current: null, message: null, conn: { state: 'idle' },
      compose: null, sideOpen: false, destroyed: false, showImages: false,
      sel: new Set(), selAnchor: null, // selezione multipla (uid)
    };
    let dom = {};
    let retryTick = null;

    const api = {
      onEvent,
      openMessage: (folder, uid) => openFromOutside(folder, uid),
      flushDraft: () => S.compose?.flushDraft(),
    };
    instances.set(id, api);

    // ---------------------------------------------------------- avvio
    async function boot() {
      fill(root, h('div', { class: 'mail-loading' }, h('div', { class: 'spinner' })));
      let res;
      try { res = await inv('open', id); } catch (err) { res = { configured: false }; }
      if (S.destroyed) return;
      if (!res || !res.configured) { renderSetup(null); return; }
      S.info = res;
      S.folders = res.folders || [];
      S.special = res.special || { inbox: 'INBOX' };
      S.folder = S.special.inbox || 'INBOX';
      S.conn = { state: res.state, error: res.error, nextRetry: res.nextRetry };
      renderMain();
      updateUnreadFromFolders();
      await loadList();
      const p = pendingOpen.get(id);
      if (p) { pendingOpen.delete(id); openFromOutside(p.folder, p.uid); }
    }

    function onEvent(ev) {
      if (S.destroyed || !S.info) return;
      if (ev.type === 'state') {
        S.conn = { state: ev.state, error: ev.error, nextRetry: ev.nextRetry };
        if (ev.special) S.special = { ...S.special, ...ev.special };
        renderConn();
      } else if (ev.type === 'folders') {
        S.folders = ev.folders || [];
        if (ev.special) S.special = ev.special;
        renderFolders();
        updateUnreadFromFolders();
      } else if (ev.type === 'folder') {
        if (ev.folder === S.folder && !S.search) loadList(false);
      } else if (ev.type === 'unread') {
        ctx.setUnread(Number(ev.count) || 0);
        const f = S.folders.find((x) => x.path === S.special.inbox);
        if (f && f.unseen !== ev.count) { f.unseen = ev.count; renderFolders(); }
      } else if (ev.type === 'new') {
        const looking = ctx.isActive() && document.hasFocus() && S.folder === S.special.inbox && !CTRL.app.isLocked();
        if (looking) return;
        const items = ev.items || [];
        if (items.length > 3) {
          ctx.notify({ title: S.info.email, body: tr(`${items.length} nuovi messaggi`) });
        } else {
          for (const it of items) ctx.notify({ title: who(it.from) || tr('Nuovo messaggio'), body: it.subject || tr('(senza oggetto)') });
        }
      }
    }

    function updateUnreadFromFolders() {
      const f = S.folders.find((x) => x.path === S.special.inbox);
      if (f) ctx.setUnread(f.unseen || 0);
    }

    // ---------------------------------------------------------- configurazione
    // ---------------------------------------------------------- accesso con account collegato (OAuth)
    const accountsApi = () => window.CTRLAccounts || null;
    const oauthProviderOf = (info) => (info?.provider === 'gmail' ? 'google' : 'microsoft');

    /** collega (o riusa) un account Google/Microsoft e configura la casella con XOAUTH2 */
    async function oauthSetup(provider, { accountId, name, loginHint, onBusy } = {}) {
      let accId = accountId;
      if (!accId) {
        const api = accountsApi();
        if (!api) return { ok: false, error: 'Verifica non riuscita.' };
        const r = await api.connect({ provider, uses: ['mail'], loginHint });
        if (!r || !r.ok) return null;
        accId = r.account.id;
      }
      if (onBusy) onBusy(true);
      let res;
      try { res = await inv('setup-oauth', id, { accountId: accId, name: name || '' }); } catch (err) { res = { ok: false, error: String(err.message || err) }; }
      if (onBusy) onBusy(false);
      return res;
    }

    async function signInAgain() {
      const res = await oauthSetup(oauthProviderOf(S.info), { name: S.info?.name, loginHint: S.info?.email });
      if (!res || S.destroyed) return;
      if (!res.ok) { toast(res.error || tr('Verifica non riuscita.'), { error: true, duration: 6000 }); return; }
      toast('Account collegato');
      S.info = null;
      boot();
    }

    async function renderSetup(existing) {
      const list = await providers();
      const acst = accountsApi() ? await accountsApi().state().catch(() => null) : null;
      if (S.destroyed) return;
      const clients = acst?.clients || {};
      const mailAccounts = (acst?.accounts || []).filter((a) => a.uses.includes('mail') && a.status === 'ok' && clients[a.provider]?.configured);
      const P = Object.fromEntries(list.map((p) => [p.id, p]));
      let prov = existing?.provider && P[existing.provider] ? existing.provider : 'gmail';
      let picked = !!existing;
      const f = {
        email: h('input', { type: 'text', placeholder: 'nome@esempio.it', autocomplete: 'off', spellcheck: 'false', value: existing?.email || '' }),
        name: h('input', { type: 'text', placeholder: 'Mario Rossi', value: existing?.name || '' }),
        pass: h('input', { type: 'password', autocomplete: 'new-password', placeholder: existing ? 'Lascia vuoto per mantenere quella attuale' : '' }),
        user: h('input', { type: 'text', spellcheck: 'false', placeholder: 'Uguale all\'indirizzo email', value: existing && existing.user !== existing.email ? existing.user : '' }),
        imapHost: h('input', { type: 'text', spellcheck: 'false', value: existing?.imap?.host || '' }),
        imapPort: h('input', { type: 'text', inputmode: 'numeric', value: String(existing?.imap?.port || '') }),
        imapSec: secSelect(existing?.imap?.security || 'tls'),
        smtpHost: h('input', { type: 'text', spellcheck: 'false', value: existing?.smtp?.host || '' }),
        smtpPort: h('input', { type: 'text', inputmode: 'numeric', value: String(existing?.smtp?.port || '') }),
        smtpSec: secSelect(existing?.smtp?.security || 'tls'),
        insecure: h('input', { type: 'checkbox', checked: !!existing?.allowInvalidCert }),
      };
      function secSelect(v) {
        return h('select', {}, [['tls', 'SSL/TLS'], ['starttls', 'STARTTLS'], ['none', 'Nessuna (sconsigliato)']].map(([k, l]) => h('option', { value: k, selected: k === v }, l)));
      }
      const provBox = h('div', { class: 'mail-providers' });
      const note = h('div', { class: 'mail-setup-note' });
      const passLabel = h('label', {}, 'Password');
      const adv = h('details', { class: 'mail-adv' });
      const errBox = h('div', { class: 'mail-setup-error', hidden: true });
      const submit = h('button', { class: 'btn primary big', onclick: save }, existing ? 'Salva e verifica' : 'Collega account');
      const showPw = h('button', { class: 'icon-btn', type: 'button', title: 'Mostra password', html: MI.eye, onclick: () => { f.pass.type = f.pass.type === 'password' ? 'text' : 'password'; } });

      function applyPreset(force) {
        const p = P[prov];
        if (!p) return;
        const domain = (f.email.value.split('@')[1] || '').trim().toLowerCase();
        if (force || !f.imapHost.value) f.imapHost.value = p.imap.host || (prov === 'custom' && domain ? `imap.${domain}` : '');
        if (force || !f.smtpHost.value) f.smtpHost.value = p.smtp.host || (prov === 'custom' && domain ? `smtp.${domain}` : '');
        if (force || !f.imapPort.value) f.imapPort.value = String(p.imap.port);
        if (force || !f.smtpPort.value) f.smtpPort.value = String(p.smtp.port);
        if (force) { f.imapSec.value = p.imap.security; f.smtpSec.value = p.smtp.security; }
      }
      function renderProviders() {
        fill(provBox, ...list.map((p) => h('button', {
          class: `mail-prov${p.id === prov ? ' on' : ''}`, type: 'button',
          onclick: () => { prov = p.id; picked = true; applyPreset(true); renderProviders(); renderNote(); },
        }, p.id === 'custom' ? 'Altro' : p.name)));
      }
      function renderNote() {
        const p = P[prov] || {};
        passLabel.textContent = tr(p.appPassword ? 'Password per le app' : 'Password');
        const link = (label) => h('button', { class: 'btn', type: 'button', onclick: () => CTRL.app.openExternal(p.appPasswordUrl) }, h('span', { html: ICON.external }), label);
        const parts = [];
        if (prov === 'gmail') {
          if (clients.google?.configured) parts.push(h('p', { class: 'mail-oauth-tip' }, h('span', { html: MI.check }), h('span', {}, 'Più semplice: usa «Accedi con Google» qui sopra, senza password.')));
          parts.push(h('p', {}, 'Gmail non accetta la password normale nelle app di posta: serve una «password per le app» (16 lettere). Per crearla deve essere attiva la verifica in due passaggi del tuo account Google.'), link('Crea una password per le app Google'));
        } else if (prov === 'icloud') {
          parts.push(h('p', {}, 'iCloud richiede una «password specifica per le app». Accedi al tuo account Apple, apri «Accesso e sicurezza» e scegli «Password specifiche per le app».'), link('Apri l\'account Apple'));
        } else if (prov === 'yahoo') {
          parts.push(h('p', {}, 'Yahoo richiede una «password per le app»: apri la sicurezza dell\'account Yahoo e scegli «Genera password per le app».'), link('Apri la sicurezza di Yahoo'));
        } else if (prov === 'outlook') {
          if (clients.microsoft?.configured) {
            parts.push(h('p', { class: 'warn' }, h('span', { html: MI.alert }), h('span', {}, 'Microsoft non permette più l\'accesso con password agli account personali Outlook.com, Hotmail e Live.')),
              h('p', { class: 'mail-oauth-tip' }, h('span', { html: MI.check }), h('span', {}, 'Usa «Accedi con Microsoft» qui sopra: funziona con Outlook.com, Hotmail, Live e Microsoft 365, senza password.')));
          } else {
            parts.push(h('p', { class: 'warn' }, h('span', { html: MI.alert }), h('span', {}, 'Microsoft non permette più l\'accesso con password agli account personali Outlook.com, Hotmail e Live.')),
              h('p', {}, 'Ti consigliamo di aggiungere invece il servizio «Outlook» dal catalogo (Aggiungi servizio → Email): funziona come il sito web. Se hai un account aziendale con IMAP abilitato puoi comunque provare qui.'));
          }
        } else if (prov === 'custom') {
          parts.push(h('p', {}, 'Inserisci i dati del server forniti dal tuo provider (di solito nella sua guida «configurare un programma di posta»). Abbiamo provato a indovinarli dal tuo indirizzo.'));
        } else {
          parts.push(h('p', {}, 'Usa la stessa password con cui accedi alla tua casella dal sito.'));
        }
        fill(note, ...parts);
        note.classList.toggle('outlook', prov === 'outlook');
        if (prov === 'custom') adv.open = true;
      }
      f.email.addEventListener('input', () => {
        const domain = (f.email.value.split('@')[1] || '').trim().toLowerCase();
        if (!domain || picked) { if (prov === 'custom' && domain) { f.imapHost.value = `imap.${domain}`; f.smtpHost.value = `smtp.${domain}`; } return; }
        const found = list.find((p) => p.domains.includes(domain));
        const next = found ? found.id : (domain.includes('.') ? 'custom' : prov);
        if (next !== prov) { prov = next; applyPreset(true); renderProviders(); renderNote(); }
        if (prov === 'custom') { f.imapHost.value = `imap.${domain}`; f.smtpHost.value = `smtp.${domain}`; }
      });
      [f.email, f.pass, f.name].forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); }));

      async function save() {
        errBox.hidden = true;
        const email = f.email.value.trim();
        if (!EMAIL_RE.test(email)) return showErr('Scrivi un indirizzo email valido, per esempio nome@esempio.it.');
        if (!existing && !f.pass.value) return showErr('Inserisci la password.');
        if (!f.imapHost.value.trim() || !f.smtpHost.value.trim()) { adv.open = true; return showErr('Inserisci i server di posta in arrivo e in uscita (Impostazioni avanzate).'); }
        const cfg = {
          email, name: f.name.value.trim(), provider: prov, user: f.user.value.trim() || email,
          imap: { host: f.imapHost.value.trim(), port: Number(f.imapPort.value) || 993, security: f.imapSec.value },
          smtp: { host: f.smtpHost.value.trim(), port: Number(f.smtpPort.value) || 465, security: f.smtpSec.value },
          allowInvalidCert: f.insecure.checked,
        };
        submit.disabled = true;
        const label = submit.textContent;
        fill(submit, h('span', { class: 'mail-spin' }), tr('Verifica della connessione…'));
        let res;
        try { res = await inv('setup', id, cfg, f.pass.value); } catch (err) { res = { ok: false, error: String(err.message || err) }; }
        submit.disabled = false;
        submit.textContent = label;
        if (S.destroyed) return;
        if (!res || !res.ok) {
          const hints = [];
          if (res?.kind === 'auth' && P[prov]?.appPassword) hints.push('Ricorda: serve la password per le app, non la password normale dell\'account.');
          if (res?.kind === 'auth' && prov === 'outlook') hints.push(clients.microsoft?.configured ? 'Gli account personali Microsoft non accettano più la password: usa «Accedi con Microsoft».' : 'Gli account personali Microsoft non accettano più la password: usa il servizio Outlook (web) dal catalogo.');
          if (res?.kind === 'network' || res?.kind === 'tls') { hints.push('Controlla server, porta e sicurezza in Impostazioni avanzate.'); adv.open = true; }
          showErr(res?.error || 'Verifica non riuscita.', res?.detail, hints, res?.where);
          return;
        }
        toast(existing ? 'Account aggiornato' : 'Account collegato');
        S.info = null;
        boot();
      }
      function showErr(msg, detail, hints = [], where) {
        errBox.hidden = false;
        fill(errBox, 
          h('div', { class: 'mail-err-title' }, h('span', { html: MI.alert }), h('span', {}, msg)),
          where ? h('div', { class: 'mail-err-where' }, where === 'smtp' ? 'Posta in uscita (SMTP)' : 'Posta in arrivo (IMAP)') : null,
          ...hints.map((x) => h('div', { class: 'mail-err-hint' }, x)),
          detail ? h('div', { class: 'mail-err-detail', 'data-no-i18n': '' }, detail) : null,
        );
      }

      adv.append(
        h('summary', {}, 'Impostazioni avanzate'),
        h('div', { class: 'mail-adv-grid' },
          h('div', { class: 'mail-adv-title' }, 'Posta in arrivo (IMAP)'),
          h('div', { class: 'field grow' }, h('label', {}, 'Server'), f.imapHost),
          h('div', { class: 'field port' }, h('label', {}, 'Porta'), f.imapPort),
          h('div', { class: 'field' }, h('label', {}, 'Sicurezza'), f.imapSec),
          h('div', { class: 'mail-adv-title' }, 'Posta in uscita (SMTP)'),
          h('div', { class: 'field grow' }, h('label', {}, 'Server'), f.smtpHost),
          h('div', { class: 'field port' }, h('label', {}, 'Porta'), f.smtpPort),
          h('div', { class: 'field' }, h('label', {}, 'Sicurezza'), f.smtpSec)),
        h('div', { class: 'field' }, h('label', {}, 'Nome utente (se diverso dall\'email)'), f.user),
        h('label', { class: 'mail-check' }, f.insecure, h('span', {}, 'Accetta certificati non validi (solo server aziendali che conosci)')),
      );

      // "Accedi con Google / Microsoft" (account collegati dal browser, senza password)
      const oauthBox = h('div', { class: 'mail-oauth' });
      const oauthBusy = (v) => {
        oauthBox.querySelectorAll('button').forEach((b) => { b.disabled = v; });
        oauthBox.classList.toggle('busy', v);
      };
      async function startOauth(provider, accountId) {
        errBox.hidden = true;
        const res = await oauthSetup(provider, { accountId, name: f.name.value.trim(), onBusy: oauthBusy });
        if (!res || S.destroyed) return;
        if (!res.ok) { showErr(res.error || 'Verifica non riuscita.', res.detail, [], res.where); return; }
        toast('Account collegato');
        S.info = null;
        boot();
      }
      if (!existing && accountsApi()) {
        const can = ['google', 'microsoft'].filter((p) => clients[p]?.configured);
        if (can.length) {
          fill(oauthBox,
            h('div', { class: 'mail-oauth-btns' }, can.map((p) => h('button', { class: 'btn mail-oauth-btn', type: 'button', onclick: () => startOauth(p) },
              h('span', { class: 'mail-oauth-logo', html: OAUTH_LOGO[p] }), p === 'google' ? 'Accedi con Google' : 'Accedi con Microsoft'))),
            mailAccounts.length ? h('div', { class: 'mail-oauth-known' }, h('span', { class: 'mail-oauth-known-label' }, 'Già collegati:'),
              mailAccounts.map((a) => h('button', { class: 'chip', type: 'button', onclick: () => startOauth(a.provider, a.id) },
                h('span', { class: 'mail-oauth-logo sm', html: OAUTH_LOGO[a.provider] }), h('span', { 'data-no-i18n': '' }, a.email)))) : null,
            h('div', { class: 'mail-oauth-busy' }, h('span', { class: 'mail-spin' }), h('span', {}, 'Verifica della connessione…')),
            h('div', { class: 'mail-oauth-or' }, h('span', {}, 'oppure con indirizzo e password')));
        }
      }

      renderProviders();
      if (!existing) applyPreset(true);
      renderNote();
      fill(root, h('div', { class: 'mail-setup' },
        h('div', { class: 'mail-setup-card' },
          h('div', { class: 'mail-setup-head' }, h('div', { class: 'mail-setup-icon', html: MI.mail }),
            h('div', {}, h('h2', {}, existing ? 'Modifica account' : 'Collega la tua email'),
              h('p', {}, 'Leggi e scrivi la posta direttamente qui. Bastano indirizzo e password: la password resta cifrata su questo PC.'))),
          oauthBox.childNodes.length ? oauthBox : null,
          h('div', { class: 'field' }, h('label', {}, 'Il tuo provider'), provBox),
          h('div', { class: 'field' }, h('label', {}, 'Indirizzo email'), f.email),
          h('div', { class: 'field' }, passLabel, h('div', { class: 'mail-pw' }, f.pass, showPw)),
          note,
          h('div', { class: 'field' }, h('label', {}, 'Il tuo nome'), f.name, h('div', { class: 'hint' }, 'Come ti vedono i destinatari. Facoltativo.')),
          adv,
          errBox,
          h('div', { class: 'mail-setup-actions' },
            existing ? h('button', { class: 'btn', onclick: () => { S.info = null; boot(); } }, 'Annulla') : null,
            submit))));
      setTimeout(() => (existing ? f.pass : f.email).focus(), 50);
    }

    // ---------------------------------------------------------- struttura principale
    function renderMain() {
      dom = {};
      dom.side = h('aside', { class: 'mail-side' });
      dom.search = h('input', { type: 'search', class: 'mail-search', placeholder: 'Cerca nella posta (/)', spellcheck: 'false' });
      dom.search.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') runSearch(dom.search.value);
        if (e.key === 'Escape') { e.stopPropagation(); clearSearch(); dom.search.blur(); }
      });
      dom.search.addEventListener('input', () => { if (!dom.search.value && S.search) clearSearch(); });
      dom.conn = h('div', { class: 'mail-conn', hidden: true });
      dom.listHead = h('div', { class: 'mail-list-head' });
      dom.list = h('div', { class: 'mail-list', tabindex: '-1' });
      dom.list.addEventListener('scroll', onListScroll, { passive: true });
      dom.listCol = h('section', { class: 'mail-listcol' },
        h('div', { class: 'mail-topbar' },
          h('button', { class: 'icon-btn mail-menu-btn', title: 'Cartelle', html: MI.menu, onclick: () => toggleSide() }),
          h('div', { class: 'mail-search-wrap' }, h('span', { html: ICON.search }), dom.search),
          h('button', { class: 'icon-btn', title: 'Aggiorna', html: ICON.refresh, onclick: () => refresh() })),
        dom.conn, dom.listHead, dom.list);
      dom.reader = h('section', { class: 'mail-reader' });
      dom.scrim = h('div', { class: 'mail-scrim', onclick: () => toggleSide(false) });
      fill(root, dom.side, dom.listCol, dom.reader, dom.scrim);
      renderSide();
      renderConn();
      renderListHead();
      renderReader();
    }

    function toggleSide(v) {
      S.sideOpen = v ?? !S.sideOpen;
      root.classList.toggle('side-open', S.sideOpen);
    }

    function renderSide() {
      const draft = lsGet(`mail-draft-${id}`);
      dom.folders = h('nav', { class: 'mail-folders' });
      fill(dom.side, 
        h('div', { class: 'mail-account' },
          avatar({ name: S.info.name, address: S.info.email }),
          h('div', { class: 'mail-account-text', 'data-no-i18n': '' }, h('b', {}, S.info.name || S.info.email), S.info.name ? h('span', {}, S.info.email) : null),
          h('button', { class: 'icon-btn', title: 'Account', html: ICON.gear, onclick: (e) => accountMenu(e.currentTarget) })),
        h('button', { class: 'btn primary mail-new', title: 'Nuovo messaggio (C)', onclick: () => openCompose({ mode: 'new' }) }, h('span', { html: MI.compose }), 'Nuovo messaggio'),
        draft && !S.compose ? h('div', { class: 'mail-draftnote' }, h('span', {}, 'Bozza non inviata'),
          h('button', { class: 'chip', onclick: () => openCompose({ mode: 'restore', draft }) }, 'Riprendi'),
          h('button', { class: 'icon-btn', title: 'Scarta', html: ICON.x, onclick: () => { lsSet(`mail-draft-${id}`, null); renderSide(); } })) : null,
        dom.folders);
      renderFolders();
    }

    /** voce speciale (nome e icona tradotti) solo per la prima cartella di ogni tipo */
    function specialOf(f) {
      const sp = SPECIAL[f.specialUse];
      if (!sp) return null;
      const first = S.folders.find((x) => x.specialUse === f.specialUse);
      return !first || first.path === f.path ? sp : null;
    }
    function folderLabel(f) {
      const sp = specialOf(f);
      return sp ? tr(sp[0]) : f.name;
    }

    function renderFolders() {
      if (!dom.folders) return;
      const list = S.folders.length ? S.folders : [{ path: 'INBOX', specialUse: '\\Inbox', unseen: 0, total: 0, level: 0 }];
      const special = list.filter((f) => specialOf(f));
      const others = list.filter((f) => !specialOf(f));
      const row = (f) => {
        const sp = specialOf(f);
        const count = f.specialUse === '\\Drafts' ? f.total : (['\\Sent', '\\Trash', '\\All'].includes(f.specialUse) ? 0 : f.unseen);
        return h('button', {
          class: `mail-folder${f.path === S.folder ? ' active' : ''}${f.unseen && f.specialUse !== '\\Drafts' ? ' unread' : ''}`,
          style: !sp && f.level ? { paddingLeft: `${10 + f.level * 12}px` } : null,
          title: f.path,
          onclick: () => selectFolder(f.path),
        }, h('span', { class: 'mail-folder-icon', html: sp ? sp[1] : MI.folder }),
        h('span', sp ? { class: 'mail-folder-name' } : { class: 'mail-folder-name', 'data-no-i18n': '' }, sp ? sp[0] : f.name),
        count ? h('span', { class: 'mail-count' }, count > 999 ? '999+' : String(count)) : null);
      };
      fill(dom.folders, ...special.map(row), others.length ? h('div', { class: 'mail-folders-title' }, 'Cartelle') : null, ...others.map(row));
    }

    function accountMenu(anchor) {
      if (S.info?.auth === 'oauth2') {
        popMenu(anchor, [
          { label: 'Modifica nome', icon: ICON.edit, run: () => renameAccount() },
          { label: 'Accedi di nuovo', icon: ICON.refresh, run: () => signInAgain() },
          { label: 'Firme…', icon: MI.compose, run: () => editSignature() },
          { label: 'Aggiorna cartelle', icon: ICON.refresh, run: () => inv('folders', id) },
          '-',
          { label: 'Rimuovi account', icon: ICON.trash, danger: true, run: () => removeAccount() },
        ]);
        return;
      }
      popMenu(anchor, [
        { label: 'Modifica account', icon: ICON.edit, run: () => editAccount() },
        { label: 'Cambia password', icon: ICON.lock, run: () => changePassword() },
        { label: 'Firme…', icon: MI.compose, run: () => editSignature() },
        { label: 'Aggiorna cartelle', icon: ICON.refresh, run: () => inv('folders', id) },
        '-',
        { label: 'Rimuovi account', icon: ICON.trash, danger: true, run: () => removeAccount() },
      ]);
    }

    async function renameAccount() {
      const v = await promptDialog('Modifica nome', 'Il tuo nome', S.info?.name || '');
      if (v == null) return;
      const res = await inv('rename', id, v);
      if (res?.ok && res.account) { S.info = { ...S.info, name: res.account.name }; renderSide(); toast('Account aggiornato'); }
    }

    async function editAccount() {
      const st = await inv('status', id);
      if (st && st.configured) renderSetup(st);
    }

    function changePassword() {
      const pw = h('input', { type: 'password', autocomplete: 'new-password' });
      const err = h('div', { class: 'mail-setup-error', hidden: true });
      const ok = h('button', { class: 'btn primary', onclick: go }, 'Salva');
      let close;
      pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      async function go() {
        if (!pw.value) { pw.focus(); return; }
        ok.disabled = true;
        ok.textContent = tr('Verifica…');
        const st = await inv('status', id);
        const res = await inv('setup', id, st, pw.value).catch((e) => ({ ok: false, error: String(e.message || e) }));
        ok.disabled = false;
        ok.textContent = tr('Salva');
        if (!res || !res.ok) {
          err.hidden = false;
          fill(err, h('div', { class: 'mail-err-title' }, h('span', { html: MI.alert }), h('span', {}, res?.error || 'Verifica non riuscita.')),
            res?.detail ? h('div', { class: 'mail-err-detail', 'data-no-i18n': '' }, res.detail) : null);
          return;
        }
        close();
        toast('Password aggiornata');
        S.info = null;
        boot();
      }
      close = openModal({
        title: 'Cambia password', size: 'sm',
        body: [h('p', { class: 'hint' }, 'La nuova password viene verificata con il server prima di essere salvata. Per Gmail, iCloud e Yahoo usa una password per le app.'),
          h('div', { class: 'field' }, h('label', {}, 'Nuova password'), pw), err],
        footer: [h('button', { class: 'btn', onclick: () => close() }, 'Annulla'), ok],
      });
      setTimeout(() => pw.focus(), 50);
    }

    function editSignature(opts) {
      openSignatures(id, opts);
    }

    async function removeAccount() {
      const ok = await confirmDialog('Rimuovere l\'account da questo servizio?', 'Password e messaggi salvati su questo PC verranno eliminati. La posta sul server non viene toccata.', 'Rimuovi', true);
      if (!ok) return;
      await inv('remove', id);
      ctx.setUnread(0);
      S.info = null;
      renderSetup(null);
    }

    // ---------------------------------------------------------- stato connessione
    function renderConn() {
      if (!dom.conn) return;
      clearInterval(retryTick);
      const c = S.conn || {};
      const box = dom.conn;
      if (c.state === 'online' || c.state === 'idle' || (c.state === 'connecting' && !c.error)) {
        box.hidden = c.state !== 'connecting' || S.items.length > 0;
        box.className = 'mail-conn info';
        fill(box, h('span', { class: 'mail-spin' }), h('span', {}, 'Connessione al server…'));
        return;
      }
      box.hidden = false;
      if (c.state === 'auth') {
        box.className = 'mail-conn err';
        fill(box, h('span', { html: MI.alert }),
          h('div', { class: 'grow' }, h('div', {}, c.error?.message || 'Email o password non accettate dal server.'),
            c.error?.detail ? h('div', { class: 'mail-conn-detail', 'data-no-i18n': '' }, c.error.detail) : null),
          S.info?.auth === 'oauth2'
            ? h('button', { class: 'btn', onclick: signInAgain }, 'Accedi di nuovo')
            : h('button', { class: 'btn', onclick: changePassword }, 'Cambia password'));
        return;
      }
      box.className = 'mail-conn warn';
      const when = h('span', { class: 'mail-conn-when', 'data-no-i18n': '' });
      const tick = () => {
        const s = Math.max(0, Math.round(((c.nextRetry || 0) - Date.now()) / 1000));
        when.textContent = c.state === 'connecting' ? tr('Nuovo tentativo in corso…') : (s ? (CTRL.lang === 'en' ? `Retrying in ${s}s` : `Nuovo tentativo tra ${s} s`) : '');
      };
      tick();
      if (c.nextRetry) retryTick = setInterval(() => { if (!document.body.contains(box)) { clearInterval(retryTick); return; } tick(); }, 1000);
      fill(box, h('span', { html: MI.alert }),
        h('div', { class: 'grow' }, h('div', {}, c.error?.message || 'Non connesso al server di posta.'), when),
        h('button', { class: 'btn', onclick: () => inv('retry', id) }, 'Riprova'));
    }

    // ---------------------------------------------------------- elenco messaggi
    function currentFolder() { return S.folders.find((f) => f.path === S.folder); }

    function renderListHead() {
      if (!dom.listHead) return;
      root.classList.toggle('selecting', S.sel.size > 0);
      if (S.sel.size) { renderBulkBar(); return; }
      const f = currentFolder();
      const title = S.search ? h('span', {}, 'Risultati della ricerca') : h('span', f && !specialOf(f) ? { 'data-no-i18n': '' } : {}, f ? folderLabel(f) : tr('Posta in arrivo'));
      fill(dom.listHead, 
        S.search ? h('button', { class: 'icon-btn', title: 'Chiudi ricerca (Esc)', html: MI.back, onclick: clearSearch }) : null,
        h('div', { class: 'mail-list-title' }, title,
          S.search ? h('span', { class: 'mail-list-sub', 'data-no-i18n': '' }, `“${S.search.q}” · ${S.search.total}`) : null),
      );
    }

    // ---------------------------------------------------------- selezione multipla
    function selectedItems() { return S.items.filter((m) => S.sel.has(m.uid)); }

    function syncSelection() {
      if (!S.sel.size) return;
      const known = new Set(S.items.map((m) => m.uid));
      for (const u of [...S.sel]) if (!known.has(u)) S.sel.delete(u);
      if (S.selAnchor != null && !known.has(S.selAnchor)) S.selAnchor = null;
    }

    function updateSelection() {
      renderListHead();
      renderList();
    }

    function toggleSel(m, range) {
      const items = visibleItems();
      if (range && S.selAnchor != null) {
        const a = items.findIndex((x) => x.uid === S.selAnchor);
        const b = items.findIndex((x) => x.uid === m.uid);
        if (a >= 0 && b >= 0) {
          for (let i = Math.min(a, b); i <= Math.max(a, b); i++) S.sel.add(items[i].uid);
          updateSelection();
          return;
        }
      }
      if (S.sel.has(m.uid)) S.sel.delete(m.uid); else S.sel.add(m.uid);
      S.selAnchor = m.uid;
      updateSelection();
    }

    function selectAll() {
      const items = visibleItems();
      if (!items.length) return;
      const all = items.every((m) => S.sel.has(m.uid));
      if (all) S.sel.clear(); else for (const m of items) S.sel.add(m.uid);
      S.selAnchor = null;
      updateSelection();
    }

    function clearSel(render = true) {
      if (!S.sel.size) return;
      S.sel.clear();
      S.selAnchor = null;
      if (render) updateSelection();
    }

    function renderBulkBar() {
      const list = selectedItems();
      const items = visibleItems();
      const all = items.length > 0 && items.every((m) => S.sel.has(m.uid));
      const anyUnread = list.some((m) => !m.seen);
      const anyUnflagged = list.some((m) => !m.flagged);
      const isDraft = S.folder === S.special.drafts;
      const inTrash = S.folder === S.special.trash;
      const b = (icon, title, fn) => h('button', { class: 'icon-btn', title, html: icon, onclick: fn });
      fill(dom.listHead,
        h('button', { class: 'icon-btn', title: 'Annulla selezione (Esc)', html: ICON.x, onclick: () => clearSel() }),
        h('div', { class: 'mail-list-title' }, h('span', {}, list.length === 1 ? '1 selezionato' : `${list.length} selezionati`)),
        h('span', { class: 'spacer' }),
        h('div', { class: 'mail-bulk' },
          b(ICON.checkAll, all ? 'Deseleziona tutti (Ctrl+A)' : 'Seleziona tutti quelli caricati (Ctrl+A)', selectAll),
          b(anyUnread ? MI.read : MI.unread, anyUnread ? 'Segna come letti (U)' : 'Segna come non letti (U)', () => bulkFlags('\\Seen', anyUnread)),
          b(anyUnflagged ? MI.star : MI.starFill, anyUnflagged ? 'Contrassegna (S)' : 'Togli contrassegno (S)', () => bulkFlags('\\Flagged', anyUnflagged)),
          S.folder !== S.special.archive && S.folder !== S.special.all && !isDraft ? b(MI.archive, 'Archivia (E)', () => bulkMove('archive')) : null,
          b(MI.move, 'Sposta in…', (e) => moveMenu(e.currentTarget, (dest) => bulkMove(dest))),
          b(ICON.trash, inTrash ? 'Elimina definitivamente (Canc)' : 'Elimina (Canc)', () => bulkDelete())));
    }

    /** esegue un'operazione a blocchi di uid (il server accetta elenchi limitati) */
    async function inChunks(uids, fn) {
      for (let i = 0; i < uids.length; i += 500) {
        const res = await fn(uids.slice(i, i + 500)).catch((e) => ({ ok: false, error: String(e?.message || e) }));
        if (!res || !res.ok) return res || { ok: false };
      }
      return { ok: true };
    }

    async function bulkFlags(flag, on) {
      const list = selectedItems();
      if (!list.length) return;
      const key = flag === '\\Seen' ? 'seen' : 'flagged';
      const before = list.map((m) => [m, m[key]]);
      for (const m of list) m[key] = on;
      updateSelection();
      if (S.current && S.sel.has(S.current.uid) && S.message) renderReader();
      const folder = S.folder;
      const res = await inChunks(list.map((m) => m.uid), (part) => inv('flags', id, folder, part, on ? [flag] : [], on ? [] : [flag]));
      if (!res.ok) {
        for (const [m, v] of before) m[key] = v;
        updateSelection();
        toast(res.error || 'Operazione non riuscita', { error: true });
      }
    }

    function dropSelected(list) {
      const gone = new Set(list.map((m) => m.uid));
      const closing = S.current && gone.has(S.current.uid);
      S.items = S.items.filter((m) => !gone.has(m.uid));
      clearSel(false);
      renderListHead();
      renderList();
      if (closing) closeReader();
    }

    async function bulkMove(dest) {
      const list = selectedItems();
      if (!list.length) return;
      const folder = S.folder;
      dropSelected(list);
      const res = await inChunks(list.map((m) => m.uid), (part) => inv('move', id, folder, part, dest));
      if (!res.ok) { toast(res.error || 'Spostamento non riuscito', { error: true }); loadList(false); return; }
      const n = list.length;
      if (dest === 'archive') toast(n === 1 ? 'Messaggio archiviato' : `${n} messaggi archiviati`, { duration: 2000 });
      else toast(n === 1 ? 'Messaggio spostato' : `${n} messaggi spostati`, { duration: 2000 });
    }

    async function bulkDelete() {
      const list = selectedItems();
      if (!list.length) return;
      const folder = S.folder;
      const uids = list.map((m) => m.uid);
      const n = list.length;
      // il primo blocco dice se l'eliminazione è definitiva (Cestino, Spam o account senza Cestino)
      let first = await inv('delete', id, folder, uids.slice(0, 500), false).catch(() => null);
      let confirmed = false;
      if (first && first.needsConfirm) {
        const ok = await confirmDialog(n === 1 ? 'Eliminare definitivamente?' : `Eliminare definitivamente ${n} messaggi?`,
          n === 1 ? 'Il messaggio verrà eliminato per sempre e non potrai recuperarlo.' : 'I messaggi verranno eliminati per sempre e non potrai recuperarli.', 'Elimina', true);
        if (!ok) return;
        confirmed = true;
        first = await inv('delete', id, folder, uids.slice(0, 500), true).catch(() => null);
      }
      if (!first || !first.ok) { toast(first?.error || 'Eliminazione non riuscita', { error: true }); loadList(false); return; }
      dropSelected(list);
      const res = await inChunks(uids.slice(500), (part) => inv('delete', id, folder, part, confirmed));
      if (!res.ok) { toast(res.error || 'Eliminazione non riuscita', { error: true }); loadList(false); return; }
      toast(n === 1 ? 'Messaggio eliminato' : `${n} messaggi eliminati`, { duration: 2000 });
    }

    async function selectFolder(p) {
      toggleSide(false);
      clearSel(false);
      if (S.folder === p && !S.search) { dom.list.scrollTop = 0; return; }
      S.folder = p;
      S.search = null;
      if (dom.search) dom.search.value = '';
      S.items = [];
      S.rendered = 0;
      S.current = null;
      S.message = null;
      renderFolders();
      renderListHead();
      renderReader();
      dom.list.scrollTop = 0;
      await loadList();
    }

    async function loadList(refresh = true) {
      const folder = S.folder;
      let res;
      try { res = await inv('list', id, folder, { refresh }); } catch { return; }
      if (S.destroyed || folder !== S.folder || S.search || !res || !res.ok) { if (res && !res.ok && res.kind === 'config') { S.info = null; renderSetup(null); } return; }
      const firstLoad = !S.items.length;
      S.items = res.items || [];
      S.total = res.total || 0;
      S.hasMore = !!res.hasMore;
      S.synced = res.synced;
      renderList(firstLoad);
    }

    function visibleItems() {
      if (!S.filter) return S.items;
      const q = S.filter.toLowerCase();
      return S.items.filter((m) => `${m.subject}\n${who(m.from)}\n${m.from?.address}\n${m.snippet}`.toLowerCase().includes(q));
    }

    function renderList(reset) {
      if (!dom.list) return;
      const hadSel = S.sel.size;
      syncSelection();
      if (hadSel !== S.sel.size) renderListHead();
      const items = visibleItems();
      if (reset || !S.rendered) S.rendered = Math.min(items.length, 100);
      else S.rendered = Math.min(items.length, Math.max(S.rendered, 100));
      const scroll = dom.list.scrollTop;
      const rows = items.slice(0, S.rendered).map(row);
      if (!items.length) {
        const waiting = !S.synced && !S.search && (S.conn.state === 'connecting' || S.conn.state === 'online');
        rows.push(waiting ? h('div', { class: 'mail-empty' }, h('div', { class: 'spinner' }))
          : h('div', { class: 'mail-empty' }, h('div', { html: S.search ? ICON.search : MI.inbox }), h('p', {}, S.search ? 'Nessun risultato' : 'Nessun messaggio in questa cartella')));
      } else if (S.rendered < items.length || (S.hasMore && !S.search && !S.filter)) {
        rows.push(h('div', { class: 'mail-more' }, S.loadingOlder ? h('span', { class: 'mail-spin' }) : h('button', { class: 'btn', onclick: () => loadMore() }, 'Carica altri')));
      }
      fill(dom.list, ...rows);
      dom.list.scrollTop = scroll;
    }

    function row(m) {
      const inSent = S.folder === S.special.sent || S.folder === S.special.drafts;
      const name = inSent ? (m.to.length ? `${tr('A:')} ${m.to.map(who).join(', ')}` : tr('(nessun destinatario)')) : (who(m.from) || tr('(sconosciuto)'));
      const star = h('button', {
        class: `mail-star${m.flagged ? ' on' : ''}`, title: m.flagged ? 'Togli contrassegno' : 'Contrassegna', html: m.flagged ? MI.starFill : MI.star,
        onclick: (e) => { e.stopPropagation(); toggleFlag(m); },
      });
      const selected = S.sel.has(m.uid);
      const r = h('div', {
        class: `mail-row${m.seen ? '' : ' unread'}${S.current && S.current.uid === m.uid ? ' active' : ''}${selected ? ' selected' : ''}`,
        'data-uid': String(m.uid),
        onclick: (e) => {
          if (e.ctrlKey || e.metaKey || e.shiftKey || S.sel.size) { e.preventDefault(); toggleSel(m, e.shiftKey); return; }
          openMessage(m);
        },
      },
      h('span', { class: 'mail-pick' },
        h('span', { class: 'mail-dot' }),
        h('input', {
          type: 'checkbox', class: 'mail-sel', checked: selected, title: 'Seleziona (X)', tabindex: '-1',
          onclick: (e) => { e.stopPropagation(); toggleSel(m, e.shiftKey); },
        })),
      h('div', { class: 'mail-row-main', 'data-no-i18n': '' },
        h('div', { class: 'mail-row-top' }, h('span', { class: 'mail-from' }, name),
          m.att ? h('span', { class: 'mail-att', html: MI.clip }) : null,
          h('span', { class: 'mail-date', title: longDate(m.date) }, shortDate(m.date))),
        h('div', { class: 'mail-subject' }, m.draft && !inSent ? `[${tr('Bozza')}] ` : '', m.subject || tr('(senza oggetto)')),
        m.snippet ? h('div', { class: 'mail-snippet' }, m.snippet) : null),
      star);
      return r;
    }

    function onListScroll() {
      const l = dom.list;
      if (l.scrollTop + l.clientHeight < l.scrollHeight - 300) return;
      loadMore();
    }

    async function loadMore() {
      const items = visibleItems();
      if (S.rendered < items.length) {
        S.rendered = Math.min(items.length, S.rendered + 50);
        renderList();
        return;
      }
      if (!S.hasMore || S.loadingOlder || S.search || S.filter || !S.items.length) return;
      S.loadingOlder = true;
      renderList();
      const folder = S.folder;
      const oldest = S.items[S.items.length - 1].uid;
      const res = await inv('older', id, folder, oldest).catch(() => null);
      S.loadingOlder = false;
      if (S.destroyed || folder !== S.folder) return;
      if (res && res.ok) {
        const known = new Set(S.items.map((x) => x.uid));
        S.items = S.items.concat(res.items.filter((x) => !known.has(x.uid)));
        S.hasMore = res.hasMore;
        S.rendered = Math.min(S.items.length, S.rendered + 50);
      } else if (res && res.error) {
        toast(res.error, { error: true });
      }
      renderList();
    }

    async function refresh() {
      if (S.conn.state !== 'online') inv('retry', id);
      if (S.search) { runSearch(S.search.q); return; }
      const res = await inv('refresh', id, S.folder).catch(() => null);
      if (res && !res.ok && res.error) toast(res.error, { error: true });
      else loadList(false);
    }

    async function runSearch(q) {
      q = String(q || '').trim();
      if (!q) { clearSearch(); return; }
      clearSel(false);
      S.search = { q, total: 0 };
      S.items = [];
      S.rendered = 0;
      renderListHead();
      fill(dom.list, h('div', { class: 'mail-empty' }, h('div', { class: 'spinner' })));
      const folder = S.folder;
      const res = await inv('search', id, folder, q).catch(() => null);
      if (S.destroyed || !S.search || S.search.q !== q || folder !== S.folder) return;
      if (!res || !res.ok) {
        S.search.total = 0;
        renderListHead();
        fill(dom.list, h('div', { class: 'mail-empty' }, h('div', { html: MI.alert }), h('p', {}, res?.error || 'Ricerca non riuscita.')));
        return;
      }
      S.search.total = res.total;
      S.items = res.items;
      S.hasMore = false;
      renderListHead();
      renderList(true);
    }

    function clearSearch() {
      if (!S.search) { if (dom.search) dom.search.value = ''; return; }
      clearSel(false);
      S.search = null;
      if (dom.search) dom.search.value = '';
      S.items = [];
      renderListHead();
      loadList(false);
    }

    // ---------------------------------------------------------- lettura
    async function openMessage(m, { keepFocus } = {}) {
      S.current = m;
      S.message = null;
      S.showImages = false;
      closeComposeIfClean();
      root.classList.add('reading');
      dom.list.querySelectorAll('.mail-row.active').forEach((x) => x.classList.remove('active'));
      const rowEl = dom.list.querySelector(`.mail-row[data-uid="${m.uid}"]`);
      rowEl?.classList.add('active');
      if (rowEl && !keepFocus) rowEl.scrollIntoView({ block: 'nearest' });
      renderReader(true);
      const folder = S.folder;
      const res = await inv('message', id, folder, m.uid).catch((e) => ({ ok: false, error: String(e.message || e) }));
      if (S.destroyed || S.current !== m) return;
      if (!res || !res.ok) {
        fill(dom.reader, readerToolbar(), h('div', { class: 'mail-empty' }, h('div', { html: MI.alert }), h('p', {}, res?.error || 'Impossibile aprire il messaggio.'),
          h('button', { class: 'btn', onclick: () => openMessage(m) }, 'Riprova')));
        return;
      }
      S.message = res.message;
      if (!m.seen && !(folder === S.special.drafts)) {
        m.seen = true;
        rowEl?.classList.remove('unread');
        inv('flags', id, folder, [m.uid], ['\\Seen'], []).catch(() => {});
      }
      renderReader();
    }

    function openFromOutside(folder, uid) {
      const go = async () => {
        if (folder !== S.folder || S.search) {
          S.folder = folder; S.search = null; if (dom.search) dom.search.value = '';
          renderFolders(); renderListHead();
          await loadList();
        }
        const m = S.items.find((x) => x.uid === uid) || { uid, seen: true, from: null, to: [], cc: [], subject: '' };
        openMessage(m);
      };
      if (!S.info || !dom.list) { pendingOpen.set(id, { folder, uid }); return; }
      go();
    }

    function readerToolbar() {
      const m = S.current;
      const dis = !m;
      const b = (icon, title, fn, extra = {}) => h('button', { class: 'icon-btn', title, html: icon, disabled: dis, onclick: fn, ...extra });
      const inTrash = S.folder === S.special.trash;
      const isDraft = S.folder === S.special.drafts;
      return h('div', { class: 'mail-toolbar' },
        h('button', { class: 'icon-btn mail-back', title: 'Indietro (Esc)', html: MI.back, onclick: closeReader }),
        isDraft && m ? h('button', { class: 'btn primary', onclick: () => editDraft() }, h('span', { html: ICON.edit }), 'Modifica bozza') : null,
        !isDraft ? b(MI.reply, 'Rispondi (R)', () => reply('reply')) : null,
        !isDraft ? b(MI.replyAll, 'Rispondi a tutti (A)', () => reply('all')) : null,
        !isDraft ? b(MI.forward, 'Inoltra (F)', () => reply('forward')) : null,
        !isDraft ? b(MI.spark, 'Assistente AI', (e) => aiMenu(e.currentTarget), { disabled: dis || !S.message }) : null,
        h('span', { class: 'mail-tb-sep' }),
        S.folder !== S.special.archive && S.folder !== S.special.all && !isDraft ? b(MI.archive, 'Archivia (E)', () => archive()) : null,
        b(ICON.trash, inTrash ? 'Elimina definitivamente (Canc)' : 'Elimina (Canc)', () => remove()),
        b(m && !m.seen ? MI.read : MI.unread, m && !m.seen ? 'Segna come letto (U)' : 'Segna come non letto (U)', () => toggleSeen()),
        b(m && m.flagged ? MI.starFill : MI.star, m && m.flagged ? 'Togli contrassegno (S)' : 'Contrassegna (S)', () => toggleFlag(S.current), { class: `icon-btn${m && m.flagged ? ' mail-on' : ''}` }),
        b(MI.move, 'Sposta in…', (e) => moveMenu(e.currentTarget)),
        h('span', { class: 'spacer' }),
        S.folder === S.special.junk ? b(MI.inbox, 'Non è spam', () => moveTo('inbox')) : (S.special.junk && !isDraft ? b(MI.spam, 'Segnala come spam', () => moveTo('junk')) : null),
      );
    }

    /** azioni AI sul messaggio aperto (le gestisce la funzione "ai") */
    function aiMenu(anchor) {
      const m = S.message;
      if (!m) return;
      const source = {
        kind: 'mail', service: S.info?.name || S.info?.email || '',
        from: (m.from || []).map(fullAddr).join(', '), subject: m.subject || '', date: longDate(m.date),
        text: m.text || htmlToPlain(m.html || ''),
      };
      popMenu(anchor, [
        { label: 'Crea attività con l\'AI', icon: ICON.todo || MI.check, run: () => CTRL.emit('ai:act', { action: 'tasks', source }) },
        { label: 'Proponi una risposta', icon: MI.reply, run: () => CTRL.emit('ai:act', { action: 'reply', source: { ...source, onReply: (text) => { if (S.message === m) reply('reply', text); } } }) },
      ]);
    }

    function renderReader(loading) {
      if (!dom.reader) return;
      if (S.compose) { fill(dom.reader, S.compose.el); return; }
      if (!S.current) {
        root.classList.remove('reading');
        fill(dom.reader, h('div', { class: 'mail-empty mail-reader-empty' }, h('div', { html: MI.mail }),
          h('p', {}, 'Seleziona un messaggio da leggere'),
          h('div', { class: 'mail-keys' }, 'C nuovo · R rispondi · A rispondi a tutti · F inoltra · E archivia · Canc elimina · J/K successivo/precedente · / cerca')));
        return;
      }
      if (loading || !S.message) {
        fill(dom.reader, readerToolbar(), h('div', { class: 'mail-empty' }, h('div', { class: 'spinner' })));
        return;
      }
      fill(dom.reader, readerToolbar(), readMessage(S.message, {
        showImages: S.showImages, isAllowedSender: (sender) => allowedSenders().has(sender),
        allowImages: () => { S.showImages = true; renderReader(); },
        allowSender: (sender) => { setPref('allowImages', [...allowedSenders(), sender].slice(-500)); renderReader(); },
        openLink, onKey, attachment,
      }));
    }

    function openLink(href) {
      let url;
      try { url = new URL(href); } catch { return; }
      if (url.protocol === 'mailto:') {
        const to = splitAddresses(decodeURIComponent(url.pathname));
        const subject = url.searchParams.get('subject') || '';
        openCompose({ mode: 'new', to, subject, text: url.searchParams.get('body') || '' });
        return;
      }
      if (url.protocol === 'http:' || url.protocol === 'https:') CTRL.app.openExternal(url.href);
    }

    function attachment(a, mode) {
      return mailAttachment(id, S.message.folder, S.message.uid, a, mode);
    }

    function closeReader() {
      if (S.compose) { closeCompose(); return; }
      S.current = null;
      S.message = null;
      root.classList.remove('reading');
      dom.list?.querySelectorAll('.mail-row.active').forEach((x) => x.classList.remove('active'));
      renderReader();
    }

    // ---------------------------------------------------------- azioni sui messaggi
    function neighbour(m) {
      const items = visibleItems();
      const i = items.findIndex((x) => x.uid === m.uid);
      return i < 0 ? null : (items[i + 1] || items[i - 1] || null);
    }

    function dropFromList(m) {
      const next = neighbour(m);
      S.items = S.items.filter((x) => x.uid !== m.uid);
      renderList();
      if (next) openMessage(next, { keepFocus: true }); else closeReader();
    }

    async function archive() {
      const m = S.current;
      if (!m) return;
      const folder = S.folder;
      dropFromList(m);
      const res = await inv('move', id, folder, [m.uid], 'archive').catch(() => null);
      if (!res || !res.ok) { toast(res?.error || 'Archiviazione non riuscita', { error: true }); loadList(false); return; }
      toast('Messaggio archiviato', { duration: 2000 });
    }

    async function remove() {
      const m = S.current;
      if (!m) return;
      const folder = S.folder;
      let res = await inv('delete', id, folder, [m.uid], false).catch(() => null);
      if (res && res.needsConfirm) {
        const ok = await confirmDialog('Eliminare definitivamente?', 'Il messaggio verrà eliminato per sempre e non potrai recuperarlo.', 'Elimina', true);
        if (!ok) return;
        res = await inv('delete', id, folder, [m.uid], true).catch(() => null);
      }
      if (!res || !res.ok) { toast(res?.error || 'Eliminazione non riuscita', { error: true }); return; }
      if (S.current === m || !S.current) dropFromList(m); else { S.items = S.items.filter((x) => x.uid !== m.uid); renderList(); }
    }

    async function moveTo(dest) {
      const m = S.current;
      if (!m) return;
      const folder = S.folder;
      dropFromList(m);
      const res = await inv('move', id, folder, [m.uid], dest).catch(() => null);
      if (!res || !res.ok) { toast(res?.error || 'Spostamento non riuscito', { error: true }); loadList(false); }
    }

    function moveMenu(anchor, onPick = moveTo) {
      const items = S.folders.filter((f) => f.path !== S.folder).map((f) => ({
        label: folderLabel(f), raw: !specialOf(f), icon: specialOf(f)?.[1] || MI.folder, level: specialOf(f) ? 0 : f.level, run: () => onPick(f.path),
      }));
      if (items.length) popMenu(anchor, items);
    }

    async function toggleSeen() {
      const m = S.current;
      if (!m) return;
      m.seen = !m.seen;
      renderList();
      if (S.message) renderReader();
      const res = await inv('flags', id, S.folder, [m.uid], m.seen ? ['\\Seen'] : [], m.seen ? [] : ['\\Seen']).catch(() => null);
      if (!res || !res.ok) { m.seen = !m.seen; renderList(); toast(res?.error || 'Operazione non riuscita', { error: true }); }
    }

    async function toggleFlag(m) {
      if (!m) return;
      m.flagged = !m.flagged;
      renderList();
      if (S.current === m && S.message) renderReader();
      const res = await inv('flags', id, S.folder, [m.uid], m.flagged ? ['\\Flagged'] : [], m.flagged ? [] : ['\\Flagged']).catch(() => null);
      if (!res || !res.ok) { m.flagged = !m.flagged; renderList(); toast(res?.error || 'Operazione non riuscita', { error: true }); }
    }

    function step(dir) {
      const items = visibleItems();
      if (!items.length) return;
      const i = S.current ? items.findIndex((x) => x.uid === S.current.uid) : -1;
      const next = items[Math.max(0, Math.min(items.length - 1, i + dir))];
      if (i >= S.rendered - 2) { S.rendered = Math.min(items.length, S.rendered + 50); renderList(); }
      if (next && next !== S.current) openMessage(next);
    }

    // ---------------------------------------------------------- scrittura
    const subj = (prefix, s) => (new RegExp(`^\\s*${prefix}:`, 'i').test(s || '') ? s : `${prefix}: ${s || ''}`.trim());
    const self = () => (S.info?.email || '').toLowerCase();

    function reply(kind, text) {
      const m = S.message;
      if (!m) return;
      const from = m.replyTo.length ? m.replyTo : m.from;
      const me = self();
      const strip = (list) => list.filter((a) => (a.address || '').toLowerCase() !== me);
      const dedupe = (list) => { const seen = new Set(); return list.filter((a) => { const k = (a.address || '').toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }); };
      const original = m.text || htmlToPlain(m.html || '');
      const en = CTRL.lang === 'en';
      if (kind === 'forward') {
        const head = [en ? '---------- Forwarded message ----------' : '---------- Messaggio inoltrato ----------',
          `${en ? 'From' : 'Da'}: ${m.from.map(fullAddr).join(', ')}`, `${en ? 'Date' : 'Data'}: ${longDate(m.date)}`,
          `${en ? 'Subject' : 'Oggetto'}: ${m.subject}`, `${en ? 'To' : 'A'}: ${m.to.map(fullAddr).join(', ')}`].join('\n');
        openCompose({
          mode: 'forward', subject: subj('Fwd', m.subject), forwardHead: head, quote: original,
          attachments: m.attachments.map((a) => ({ name: a.filename, size: a.size, from: { folder: m.folder, uid: m.uid, idx: a.idx } })),
        });
        return;
      }
      let to = strip(from);
      if (!to.length) to = from;
      let cc = [];
      if (kind === 'all') {
        to = dedupe([...to, ...strip(m.to)]);
        const toSet = new Set(to.map((a) => a.address.toLowerCase()));
        cc = dedupe(strip(m.cc)).filter((a) => !toSet.has(a.address.toLowerCase()));
      }
      const name = who(m.from[0]);
      const head = en ? `On ${longDate(m.date)}, ${name} wrote:` : `Il giorno ${longDate(m.date)} ${name} ha scritto:`;
      openCompose({
        mode: 'reply', to, cc, subject: subj('Re', m.subject), quoteHead: head, quote: original, text: text || undefined,
        inReplyTo: m.messageId, references: [...(m.references || []), m.messageId].filter(Boolean),
        replyTo: { folder: m.folder, uid: m.uid },
      });
    }

    function editDraft() {
      const m = S.message;
      if (!m) return;
      openCompose({
        mode: 'draft', to: m.to, cc: m.cc, bcc: m.bcc, subject: m.subject, text: m.text || htmlToPlain(m.html || ''),
        draftUid: m.uid,
        attachments: m.attachments.map((a) => ({ name: a.filename, size: a.size, from: { folder: m.folder, uid: m.uid, idx: a.idx } })),
      });
    }

    /** aprendo un altro messaggio la bozza in corso resta salvata su questo PC (pulsante "Riprendi") */
    function closeComposeIfClean() {
      if (!S.compose) return;
      const wasDirty = S.compose.dirty();
      S.compose.destroy();
      S.compose = null;
      if (wasDirty) renderSide();
    }

    function openCompose(opts) {
      if (S.compose) {
        if (S.compose.dirty()) { toast('Chiudi prima il messaggio che stai scrivendo', { error: true }); S.compose.focus(); return; }
        S.compose.destroy();
      }
      S.compose = composer(opts);
      root.classList.add('reading');
      renderReader();
      renderSide();
      S.compose.focus();
    }

    function closeCompose() {
      if (!S.compose) return;
      S.compose.destroy();
      S.compose = null;
      renderSide();
      if (S.current) renderReader(); else closeReader();
    }

    function recipientField(label, initial) {
      let list = (initial || []).filter((a) => a && a.address).map((a) => ({ name: a.name || '', address: a.address }));
      const chips = h('div', { class: 'mail-chips' });
      const input = h('input', { type: 'text', class: 'mail-rcpt-input', spellcheck: 'false', autocomplete: 'off' });
      const sugg = h('div', { class: 'mail-sugg', hidden: true });
      let suggItems = [];
      let active = 0;
      let timer = null;
      const wrap = h('div', { class: 'mail-rcpt', onclick: (e) => { if (e.target === wrap || e.target === chips) input.focus(); } }, chips, input, sugg);
      const render = () => {
        fill(chips, ...list.map((a, i) => h('span', { class: `mail-chip${EMAIL_RE.test(a.address) ? '' : ' bad'}`, title: a.address, 'data-no-i18n': '' },
          a.name || a.address, h('button', { type: 'button', html: ICON.x, onclick: (e) => { e.stopPropagation(); list.splice(i, 1); render(); onChange(); } }))));
      };
      const commit = () => {
        const v = input.value.trim();
        if (!v) return;
        list.push(...splitAddresses(v));
        input.value = '';
        hideSugg();
        render();
        onChange();
      };
      const hideSugg = () => { sugg.hidden = true; suggItems = []; };
      const showSugg = () => {
        if (!suggItems.length) { hideSugg(); return; }
        sugg.hidden = false;
        fill(sugg, ...suggItems.map((c, i) => h('button', {
          type: 'button', class: `mail-sugg-item${i === active ? ' on' : ''}`, 'data-no-i18n': '',
          onmousedown: (e) => { e.preventDefault(); pick(c); },
        }, h('b', {}, c.name || c.address), c.name ? h('span', {}, c.address) : null)));
      };
      const pick = (c) => { list.push({ name: c.name || '', address: c.address }); input.value = ''; hideSugg(); render(); onChange(); input.focus(); };
      input.addEventListener('input', () => {
        clearTimeout(timer);
        if (/[,;]/.test(input.value)) { commit(); return; }
        const q = input.value.trim();
        if (q.length < 1) { hideSugg(); return; }
        timer = setTimeout(async () => {
          const res = await inv('contacts', id, q).catch(() => []);
          if (input.value.trim() !== q) return;
          const have = new Set(list.map((a) => a.address.toLowerCase()));
          suggItems = (res || []).filter((c) => !have.has(c.address.toLowerCase()));
          active = 0;
          showSugg();
        }, 120);
      });
      input.addEventListener('keydown', (e) => {
        if (!sugg.hidden && suggItems.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + suggItems.length) % suggItems.length; showSugg(); return;
        }
        if ((e.key === 'Enter' || e.key === 'Tab') && !sugg.hidden && suggItems[active]) { e.preventDefault(); pick(suggItems[active]); return; }
        if (e.key === 'Enter' || (e.key === 'Tab' && input.value.trim())) { if (input.value.trim()) { e.preventDefault(); commit(); } return; }
        if (e.key === 'Backspace' && !input.value && list.length) { list.pop(); render(); onChange(); }
        if (e.key === 'Escape' && !sugg.hidden) { e.stopPropagation(); hideSugg(); }
      });
      input.addEventListener('blur', () => setTimeout(() => { commit(); hideSugg(); }, 120));
      input.addEventListener('paste', (e) => {
        const t = e.clipboardData.getData('text/plain');
        if (/[,;\n]/.test(t)) { e.preventDefault(); input.value = t; commit(); }
      });
      let onChange = () => {};
      render();
      return {
        el: h('div', { class: 'mail-field' }, h('label', {}, label), wrap),
        get: () => { commit(); return list.slice(); },
        set onChange(fn) { onChange = fn; },
        focus: () => input.focus(),
        count: () => list.length + (input.value.trim() ? 1 : 0),
      };
    }

    function composer(opts) {
      const prev = opts.mode === 'restore' ? opts.draft : null;
      const o = prev ? prev.opts : opts;
      let sigs = sigState(id);
      const initialSig = prev || o.mode === 'draft' ? '' : (['reply', 'forward'].includes(o.mode) ? sigs.defReply : sigs.defNew);
      let plain = prev ? !!prev.plain : !!prefs().plainText;
      let dirty = !!prev;
      let sending = false;
      let draftUid = o.draftUid || 0;
      let attachments = (prev ? prev.attachments : o.attachments) || [];
      const to = recipientField('A', prev ? prev.to : o.to);
      const cc = recipientField('Cc', prev ? prev.cc : o.cc);
      const bcc = recipientField('Ccn', prev ? prev.bcc : o.bcc);
      const ccRow = cc.el;
      const bccRow = bcc.el;
      ccRow.hidden = !(cc.count());
      bccRow.hidden = !(bcc.count());
      const subject = h('input', { type: 'text', class: 'mail-subject-input', placeholder: 'Oggetto', value: prev ? prev.subject : (o.subject || '') });
      const editor = h('div', { class: 'mail-editor', contenteditable: 'true', 'data-no-i18n': '', spellcheck: 'true' });
      const area = h('textarea', { class: 'mail-editor-plain', spellcheck: 'true' });
      const err = h('div', { class: 'mail-setup-error', hidden: true });
      const attBox = h('div', { class: 'mail-atts' });

      // contenuto iniziale
      const lines = (t) => String(t || '').replace(/\r\n/g, '\n').split('\n');
      let quoteStart = null; // riga vuota prima della citazione: la firma va sopra
      function fillEditor() {
        fill(editor, );
        const para = (t) => h('div', {}, t ? t : h('br'));
        if (prev) {
          for (const l of lines(prev.text)) editor.append(para(l));
          return;
        }
        if (o.text) for (const l of lines(o.text)) editor.append(para(l));
        else editor.append(...(o.quote ? [para('')] : [para(''), para('')]));
        if (o.mode !== 'draft') editor.append(sigBlock(sigs, initialSig));
        if (o.quoteHead || o.forwardHead) {
          quoteStart = para('');
          editor.append(quoteStart);
          if (o.forwardHead) for (const l of lines(o.forwardHead)) editor.append(para(l));
          else editor.append(para(o.quoteHead));
          const q = h('blockquote', { style: 'margin:0 0 0 .8ex;border-left:2px solid #c9ccd6;padding-left:1ex' });
          for (const l of lines(o.quote).slice(0, 3000)) q.append(para(l));
          editor.append(o.forwardHead ? h('div', {}, ...q.childNodes) : q);
        }
      }
      const plainFromEditor = () => {
        const clone = editor.cloneNode(true);
        clone.querySelectorAll('blockquote').forEach((b) => {
          const t = b.innerText.replace(/\n$/, '');
          b.replaceWith(document.createTextNode(t.split('\n').map((l) => `> ${l}`).join('\n')));
        });
        document.body.append(clone);
        clone.style.position = 'fixed'; clone.style.left = '-9999px'; clone.style.whiteSpace = 'pre-wrap';
        const t = clone.innerText;
        clone.remove();
        return t;
      };
      fillEditor();
      if (prev && prev.plain) area.value = prev.text;
      else if (plain) area.value = plainFromEditor();

      const markDirty = () => { dirty = true; scheduleLocal(); };
      [to, cc, bcc].forEach((f) => { f.onChange = markDirty; });
      subject.addEventListener('input', markDirty);
      editor.addEventListener('input', markDirty);
      area.addEventListener('input', markDirty);
      editor.addEventListener('paste', (e) => {
        // solo testo: niente HTML esterno nell'editor
        e.preventDefault();
        const t = e.clipboardData.getData('text/plain');
        document.execCommand('insertText', false, t);
      });
      editor.addEventListener('drop', (e) => e.preventDefault());

      let saved = null;
      const saveSel = () => { const s = getSelection(); saved = s.rangeCount && editor.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null; };
      const restoreSel = () => { editor.focus(); if (saved) { const s = getSelection(); s.removeAllRanges(); s.addRange(saved); } };
      const cmd = (c) => () => { editor.focus(); document.execCommand(c, false, null); markDirty(); };
      const fmt = h('div', { class: 'mail-fmt' },
        h('button', { class: 'icon-btn', type: 'button', title: 'Grassetto (Ctrl+B)', html: MI.bold, onmousedown: (e) => e.preventDefault(), onclick: cmd('bold') }),
        h('button', { class: 'icon-btn', type: 'button', title: 'Corsivo (Ctrl+I)', html: MI.italic, onmousedown: (e) => e.preventDefault(), onclick: cmd('italic') }),
        h('button', {
          class: 'icon-btn', type: 'button', title: 'Link', html: MI.link, onmousedown: (e) => { e.preventDefault(); saveSel(); },
          onclick: async () => {
            const url = await promptDialog('Inserisci link', 'Indirizzo (https://…)', 'https://');
            if (!url) return;
            let u;
            try { u = new URL(url.trim()); } catch { toast('Indirizzo non valido', { error: true }); return; }
            if (!/^(https?|mailto):$/.test(u.protocol)) return;
            restoreSel();
            if (getSelection().isCollapsed) document.execCommand('insertText', false, u.href);
            else document.execCommand('createLink', false, u.href);
            markDirty();
          },
        }),
        h('button', { class: 'icon-btn', type: 'button', title: 'Elenco puntato', html: MI.list, onmousedown: (e) => e.preventDefault(), onclick: cmd('insertUnorderedList') }));
      const plainToggle = h('label', { class: 'mail-check' }, h('input', {
        type: 'checkbox', checked: plain,
        onchange: (e) => {
          plain = e.target.checked;
          if (plain) area.value = plainFromEditor();
          else { fill(editor, ...lines(area.value).map((l) => h('div', {}, l || h('br')))); }
          setPref('plainText', plain);
          applyMode();
        },
      }), h('span', {}, 'Testo semplice'));
      // firma: si cambia o si toglie anche mentre si scrive
      const currentSig = () => { const b = editor.querySelector('.ctrl-sig'); return b ? b.dataset.sig || '' : ''; };
      function setSignature(sid) {
        if (plain) { toast('Per cambiare la firma disattiva «Testo semplice»', { error: true }); return; }
        const blk = sigBlock(sigs, sid);
        const old = editor.querySelector('.ctrl-sig');
        if (old) old.replaceWith(blk);
        else if (quoteStart && editor.contains(quoteStart)) quoteStart.before(blk);
        else editor.append(blk);
        markDirty();
      }
      const sigBtn = h('button', { class: 'btn', title: 'Firma', onclick: (e) => {
        const cur = currentSig();
        popMenu(e.currentTarget, [
          ...sigs.list.map((s) => ({ label: s.name, raw: true, icon: s.id === cur ? MI.check : P(''), run: () => setSignature(s.id) })),
          { label: 'Nessuna firma', icon: cur ? P('') : MI.check, run: () => setSignature('') },
          '-',
          { label: 'Gestisci firme…', icon: ICON.edit, run: () => openSignatures(id, { select: cur, onSaved: (st) => { sigs = st; if (currentSig()) setSignature(currentSig()); } }) },
        ]);
      } }, h('span', { html: MI.compose }), 'Firma');
      const bodyWrap = h('div', { class: 'mail-editor-wrap' }, editor, area);
      function applyMode() {
        editor.hidden = plain;
        area.hidden = !plain;
        fmt.classList.toggle('off', plain);
      }
      applyMode();

      function renderAtts() {
        fill(attBox, ...attachments.map((a, i) => h('div', { class: 'mail-attch' },
          h('span', { class: 'mail-attch-open' }, h('span', { html: MI.file }), h('span', { class: 'mail-attch-name', 'data-no-i18n': '' }, a.name), h('span', { class: 'mail-attch-size' }, fmtSize(a.size || 0))),
          h('button', { class: 'icon-btn', title: 'Rimuovi', html: ICON.x, onclick: () => { attachments.splice(i, 1); renderAtts(); markDirty(); } }))));
        attBox.hidden = !attachments.length;
      }
      renderAtts();

      async function pickFiles() {
        const res = await inv('pick').catch(() => null);
        if (!res || !res.ok || !res.files.length) return;
        attachments = attachments.concat(res.files.map((f) => ({ name: f.name, size: f.size, token: f.token })));
        const total = attachments.reduce((s, a) => s + (a.size || 0), 0);
        if (total > 25 * 1024 * 1024) toast('Attenzione: oltre 25 MB molti server rifiutano il messaggio', { error: true, duration: 5000 });
        renderAtts();
        markDirty();
      }

      function collect() {
        const text = plain ? area.value : plainFromEditor();
        const html = plain ? undefined : `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:14px">${editor.innerHTML}</div>`;
        return {
          to: to.get(), cc: cc.get(), bcc: bcc.get(), subject: subject.value, text, html,
          inReplyTo: o.inReplyTo || '', references: o.references || [],
          attachments: attachments.map((a) => (a.token ? { token: a.token } : { from: a.from })),
        };
      }

      // salvataggio locale automatico (solo su questo PC)
      let localTimer = null;
      function scheduleLocal() {
        clearTimeout(localTimer);
        localTimer = setTimeout(saveLocal, 2000);
      }
      function saveLocal() {
        if (sending) return;
        lsSet(`mail-draft-${id}`, {
          ts: Date.now(), plain, text: plain ? area.value : plainFromEditor(),
          to: to.get(), cc: cc.get(), bcc: bcc.get(), subject: subject.value,
          attachments: attachments.filter((a) => a.from), // i file scelti dal PC non sopravvivono al riavvio
          opts: { ...o, text: undefined, quote: undefined, quoteHead: undefined, forwardHead: undefined, mode: o.mode === 'restore' ? 'new' : o.mode, draftUid },
        });
      }

      function flushDraft() {
        clearTimeout(localTimer);
        if (dirty && !sending) saveLocal();
      }

      function showErr(msg, detail) {
        err.hidden = false;
        fill(err, h('div', { class: 'mail-err-title' }, h('span', { html: MI.alert }), h('span', {}, msg)),
          detail ? h('div', { class: 'mail-err-detail', 'data-no-i18n': '' }, detail) : null);
      }

      async function send() {
        if (sending) return;
        err.hidden = true;
        const msg = collect();
        const all = [...msg.to, ...msg.cc, ...msg.bcc];
        if (!all.length) { showErr('Aggiungi almeno un destinatario.'); to.focus(); return; }
        const bad = all.find((a) => !EMAIL_RE.test(a.address));
        if (bad) { showErr(CTRL.lang === 'en' ? `Invalid address: ${bad.address}` : `Indirizzo non valido: ${bad.address}`); return; }
        if (!msg.subject.trim() && !(await confirmDialog('Inviare senza oggetto?', 'Il messaggio non ha un oggetto.', 'Invia'))) return;
        sending = true;
        sendBtn.disabled = true;
        fill(sendBtn, h('span', { class: 'mail-spin' }), tr('Invio…'));
        const res = await inv('send', id, msg, { replyTo: o.replyTo || null, draftUid: draftUid || 0 }).catch((e) => ({ ok: false, error: String(e.message || e) }));
        sending = false;
        sendBtn.disabled = false;
        fill(sendBtn, h('span', { html: MI.send }), tr('Invia'));
        if (!res || !res.ok) { showErr(res?.error || 'Invio non riuscito.', res?.detail); return; }
        lsSet(`mail-draft-${id}`, null);
        dirty = false;
        toast(res.warning || 'Messaggio inviato', { error: !!res.warning });
        if (o.replyTo && S.current && S.current.uid === o.replyTo.uid) S.current.answered = true;
        closeCompose();
      }

      async function saveDraft(quiet) {
        const msg = collect();
        const res = await inv('draft', id, msg, draftUid || 0).catch((e) => ({ ok: false, error: String(e.message || e) }));
        if (res && res.ok) {
          draftUid = res.uid || 0;
          dirty = false;
          lsSet(`mail-draft-${id}`, null);
          if (!quiet) toast('Bozza salvata');
          return true;
        }
        toast(res?.error || 'Bozza non salvata sul server: resta salvata su questo PC', { error: true, duration: 5000 });
        saveLocal();
        return false;
      }

      async function close() {
        if (dirty) {
          const ok = await saveDraft(true);
          if (ok) toast('Bozza salvata in Bozze');
        }
        closeCompose();
      }

      async function discard() {
        if (dirty && !(await confirmDialog('Scartare il messaggio?', 'Il testo scritto andrà perso.', 'Scarta', true))) return;
        lsSet(`mail-draft-${id}`, null);
        dirty = false;
        closeCompose();
      }

      const sendBtn = h('button', { class: 'btn primary', title: 'Invia (Ctrl+Invio)', onclick: send }, h('span', { html: MI.send }), 'Invia');
      const title = { new: 'Nuovo messaggio', reply: 'Rispondi', forward: 'Inoltra', draft: 'Bozza', restore: 'Bozza ripristinata' }[opts.mode] || 'Nuovo messaggio';
      const el = h('div', { class: 'mail-compose' },
        h('div', { class: 'mail-toolbar' },
          h('button', { class: 'icon-btn mail-back', title: 'Chiudi (salva in Bozze)', html: MI.back, onclick: close }),
          h('b', { class: 'mail-compose-title' }, title),
          h('span', { class: 'spacer' }),
          h('button', { class: 'icon-btn', title: 'Scarta', html: ICON.trash, onclick: discard }),
          h('button', { class: 'icon-btn', title: 'Chiudi (salva in Bozze)', html: ICON.x, onclick: close })),
        h('div', { class: 'mail-compose-body' },
          h('div', { class: 'mail-field mail-from-row' }, h('label', {}, 'Da'), h('span', { 'data-no-i18n': '' }, fullAddr({ name: S.info.name, address: S.info.email }))),
          h('div', { class: 'mail-to-row' }, to.el, h('div', { class: 'mail-cc-links' },
            h('button', { type: 'button', class: 'mail-link', onclick: (e) => { ccRow.hidden = false; e.currentTarget.hidden = true; cc.focus(); }, hidden: !ccRow.hidden }, 'Cc'),
            h('button', { type: 'button', class: 'mail-link', onclick: (e) => { bccRow.hidden = false; e.currentTarget.hidden = true; bcc.focus(); }, hidden: !bccRow.hidden }, 'Ccn'))),
          ccRow, bccRow,
          h('div', { class: 'mail-field' }, subject),
          bodyWrap, attBox, err),
        h('div', { class: 'mail-compose-foot' }, sendBtn,
          h('button', { class: 'btn', onclick: pickFiles }, h('span', { html: MI.clip }), 'Allega'),
          sigBtn, fmt, h('span', { class: 'spacer' }), plainToggle,
          h('button', { class: 'btn', onclick: () => saveDraft(false) }, 'Salva bozza')));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
      });
      return {
        el,
        dirty: () => dirty,
        focus: () => setTimeout(() => {
          if (!to.count() && o.mode !== 'draft') to.focus();
          else if (!subject.value) subject.focus();
          else if (plain) { area.focus(); area.setSelectionRange(0, 0); } else { editor.focus(); const r = document.createRange(); r.setStart(editor, 0); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        }, 30),
        flushDraft, destroy: flushDraft,
        close,
      };
    }

    // ---------------------------------------------------------- tastiera
    function onKey(e) {
      if (S.destroyed || !dom.list || !ctx.isActive() || CTRL.app.isLocked()) return;
      if (document.querySelector('.modal-overlay, .mail-pop')) return;
      const t = e.target;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'a' && !isEditable(t) && !S.compose && root.offsetParent && (t === document.body || t?.closest?.('.mail') === root)) {
        e.preventDefault();
        selectAll();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'Escape') {
        if (isEditable(t) && !(S.compose && S.compose.el.contains(t))) return;
        if (S.compose) { S.compose.close(); e.preventDefault(); return; }
        if (S.sel.size) { clearSel(); e.preventDefault(); return; }
        if (S.sideOpen) { toggleSide(false); return; }
        if (S.current) { closeReader(); e.preventDefault(); return; }
        if (S.search) { clearSearch(); e.preventDefault(); }
        return;
      }
      if (isEditable(t) || S.compose) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const many = S.sel.size > 0;
      const sel = selectedItems();
      const map = many ? {
        e: () => { if (S.folder !== S.special.archive && S.folder !== S.special.all && S.folder !== S.special.drafts) bulkMove('archive'); },
        Delete: () => bulkDelete(),
        '#': () => bulkDelete(),
        u: () => bulkFlags('\\Seen', sel.some((m) => !m.seen)),
        s: () => bulkFlags('\\Flagged', sel.some((m) => !m.flagged)),
        x: () => { if (S.current) toggleSel(S.current); },
        '/': () => { dom.search.focus(); dom.search.select(); },
      } : {
        x: () => { if (S.current) toggleSel(S.current); },
        c: () => openCompose({ mode: 'new' }),
        n: () => openCompose({ mode: 'new' }),
        r: () => reply('reply'),
        a: () => reply('all'),
        f: () => reply('forward'),
        e: () => archive(),
        Delete: () => remove(),
        '#': () => remove(),
        j: () => step(1),
        ArrowDown: () => step(1),
        k: () => step(-1),
        ArrowUp: () => step(-1),
        u: () => toggleSeen(),
        s: () => toggleFlag(S.current),
        '/': () => { dom.search.focus(); dom.search.select(); },
      };
      const fn = map[k];
      if (!fn) return;
      if ((k === 'ArrowDown' || k === 'ArrowUp') && t && t.closest && !t.closest('.mail')) return;
      e.preventDefault();
      fn();
    }
    document.addEventListener('keydown', onKey);

    boot();

    return {
      destroy() {
        S.destroyed = true;
        clearInterval(retryTick);
        if (S.compose) { S.compose.destroy(); S.compose = null; }
        document.removeEventListener('keydown', onKey);
        instances.delete(id);
        inv('close', id).catch(() => {});
        host.remove();
      },
      reload() { if (!S.info) { boot(); return; } refresh(); },
      home() { if (S.info) selectFolder(S.special.inbox || 'INBOX'); },
      getURL() { return ctx.service()?.url || 'https://mail.controllo.local/'; },
      find(text) { S.filter = String(text || ''); if (dom.list) renderList(true); },
      stopFind() { S.filter = ''; if (dom.list) renderList(true); },
      canGoBack() { return !!(S.current || S.compose || S.search); },
      goBack() { if (S.compose) S.compose.close(); else if (S.current) closeReader(); else if (S.search) clearSearch(); },
      canGoForward() { return false; },
      goForward() {},
      setMuted() {},
    };
  }

  CTRL.on('update:prepare', () => { for (const instance of instances.values()) instance.flushDraft(); });

  CTRL.registerServiceType({ type: 'mail', create: (el, ctx) => createClient(el, ctx) });
  // eventi dal processo principale (stato connessione, cartelle, nuovi messaggi…)
  CTRL.onMain('feat:mail:event', (ev) => { if (ev && ev.id) instances.get(ev.id)?.onEvent(ev); });

  function openInboxMessage({ id, folder, uid }) {
    if (CTRL.app.isLocked() || !CTRL.app.service(id)?.enabled) return;
    const instance = instances.get(id);
    if (!instance) pendingOpen.set(id, { folder, uid });
    CTRL.app.activate(id);
    instance?.openMessage(folder, uid);
  }

  let reloadUnified, clearUnifiedReader;
  CTRL.registerView({
    id: 'unified-mail', title: 'Posta unificata', sidebar: true, order: 20, icon: MI.mail,
    render(container) {
      const search = h('input', { type: 'search', class: 'mail-search', placeholder: 'Cerca per oggetto o mittente', 'aria-label': 'Cerca per oggetto o mittente' });
      const account = h('select', { class: 'unified-mail-account-select', 'aria-label': 'Account di posta' });
      const accounts = h('nav', { class: 'mail-folders', 'aria-label': 'Account di posta' });
      const unread = h('input', { type: 'checkbox' });
      const status = h('p', { class: 'mail-list-sub unified-mail-status', role: 'status' });
      const list = h('div', { class: 'mail-list' });
      const reader = h('section', { class: 'mail-reader' });
      const root = h('div', { class: 'mail unified-mail' });
      const refresh = h('button', { class: 'icon-btn', title: 'Aggiorna', 'aria-label': 'Aggiorna', html: ICON.refresh, onclick: () => load(true) });
      const setup = h('button', { class: 'btn', hidden: true, onclick: () => CTRL.app.addService('mail') }, 'Configura account di posta');
      let members = [], items = [], limit = 50, request = 0, refreshing = false, reloadTimer;
      let selected, message, showImages, returningTo;
      const fold = (text) => String(text || '').toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
      const same = (a, b) => a && b && a.id === b.id && a.folder === b.folder && a.uid === b.uid;

      function renderList() {
        const query = fold(search.value.trim());
        const names = new Map(members.map((member) => [member.id, member.email || member.name]));
        const rows = items.filter((m) =>
          (!account.value || account.value === m.id) && (!unread.checked || !m.seen)
          && (!query || [m.subject, m.from?.name, m.from?.address].some((value) => fold(value).includes(query))));
        const scroll = list.scrollTop;
        list.replaceChildren(...rows.slice(0, limit).map((row) =>
          h('button', { class: `mail-row unified-mail-row${row.seen ? '' : ' unread'}${same(selected, row) ? ' active' : ''}`,
            'aria-pressed': String(!!same(selected, row)), onclick: (event) => {
              returningTo = event.currentTarget;
              void openMessage(row);
            } },
          h('span', { class: 'mail-dot' }),
          h('span', { class: 'mail-row-main', 'data-no-i18n': '' },
            h('span', { class: 'mail-row-top' }, h('span', { class: 'mail-from' }, who(row.from) || tr('(sconosciuto)')),
              row.att ? h('span', { class: 'mail-att', html: MI.clip }) : null,
              h('span', { class: 'mail-date' }, shortDate(row.date))),
            h('span', { class: 'mail-subject' }, row.subject || tr('(senza oggetto)')),
            !account.value ? h('span', { class: 'mail-snippet' }, names.get(row.id)) : null))));
        if (members.length && !rows.length) list.append(h('div', { class: 'mail-empty' }, h('div', { html: MI.inbox }), h('p', {}, 'Nessun messaggio corrisponde ai filtri.')));
        if (rows.length > limit) list.append(h('div', { class: 'mail-more' }, h('button', { class: 'btn', onclick: () => {
          const firstNew = limit;
          limit += 50;
          renderList();
          list.children[firstNew]?.focus();
        } }, 'Carica altri')));
        list.scrollTop = scroll;
      }

      function renderReader(error) {
        root.classList.toggle('reading', !!selected);
        if (!selected) {
          fill(reader, h('div', { class: 'mail-empty mail-reader-empty' }, h('div', { html: MI.mail }), h('p', {}, 'Seleziona un messaggio da leggere')));
          return;
        }
        const row = selected;
        const hadFocus = reader.contains(document.activeElement);
        const member = members.find((m) => m.id === row.id);
        const toolbar = h('div', { class: 'mail-toolbar' },
          h('button', { class: 'icon-btn mail-back', title: 'Indietro', 'aria-label': 'Indietro', html: MI.back, onclick: () => closeReader(true) }),
          h('span', { class: 'mail-list-sub unified-mail-reader-account', 'data-no-i18n': '' }, member?.email || member?.name),
          h('button', { class: 'btn', onclick: () => openInboxMessage(row) }, 'Apri nell’account'));
        fill(reader, toolbar, error ? h('div', { class: 'mail-empty' }, h('p', {}, error),
          h('button', { class: 'btn', onclick: () => openMessage(row) }, 'Riprova')) : message ? readMessage(message, {
          showImages, allowImages: () => { showImages = true; renderReader(); },
          onKey: (event) => { if (event.key === 'Escape') closeReader(true); },
          openLink: (href) => { if (/^(https?:|mailto:)/i.test(href)) CTRL.app.openExternal(href); },
          attachment: (a, mode) => mailAttachment(row.id, row.folder, row.uid, a, mode),
        }) : h('div', { class: 'mail-empty', role: 'status' }, h('div', { class: 'spinner' }), h('p', {}, 'Caricamento…')));
        if (hadFocus) (toolbar.querySelector('.mail-back')?.getClientRects().length ? toolbar.firstElementChild : toolbar.lastElementChild)?.focus();
      }

      function closeReader(restoreFocus = false) {
        selected = null;
        message = null;
        renderReader();
        list.querySelector('.mail-row.active')?.classList.remove('active');
        list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        if (restoreFocus) (returningTo?.isConnected ? returningTo : search).focus();
        returningTo = null;
      }

      async function openMessage(row) {
        const selection = { ...row };
        selected = selection;
        message = null;
        showImages = false;
        list.querySelector('.mail-row.active')?.classList.remove('active');
        list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        returningTo?.classList.add('active');
        returningTo?.setAttribute('aria-pressed', 'true');
        renderReader();
        if (reader.querySelector('.mail-back')?.getClientRects().length) reader.querySelector('.mail-back').focus();
        const result = await inv('message', row.id, row.folder, row.uid).catch(() => null);
        if (selected !== selection || CTRL.app.currentView() !== 'unified-mail' || CTRL.app.isLocked()) return;
        if (!result?.ok || !result.message) { renderReader(result?.error || 'Impossibile aprire il messaggio.'); return; }
        message = result.message;
        renderReader();
        if (!row.seen) {
          const flags = await inv('flags', row.id, row.folder, [row.uid], ['\\Seen'], []).catch(() => null);
          if (!flags?.ok || CTRL.app.isLocked() || CTRL.app.currentView() !== 'unified-mail') return;
          items = items.map((item) => same(item, row) ? { ...item, seen: true } : item);
          renderList();
        }
      }

      function renderAccounts() {
        const choices = [{ id: '', name: 'Tutti gli account', icon: MI.inbox }, ...members];
        accounts.replaceChildren(...choices.map((member) =>
          h('button', { class: `mail-folder${account.value === member.id ? ' active' : ''}`, 'aria-pressed': String(account.value === member.id),
            onclick: () => { account.value = member.id; filterAccount(); } },
            h('span', { class: 'mail-folder-icon', html: member.icon || MI.mail }),
            h('span', { class: 'mail-folder-name', 'data-no-i18n': member.id ? '' : null, title: member.email || member.name }, member.email || member.name))));
      }

      async function load(force = false) {
        if (refreshing || CTRL.app.currentView() !== 'unified-mail' || CTRL.app.isLocked()) return;
        const id = ++request;
        refreshing = force;
        refresh.disabled = force;
        if (!members.length || force) status.textContent = tr('Caricamento…');
        const result = await inv('unified-inbox', force).catch(() => null);
        if (id !== request) return;
        refreshing = false;
        refresh.disabled = false;
        if (CTRL.app.isLocked() || CTRL.app.currentView() !== 'unified-mail') return;
        if (!result?.ok) { status.textContent = tr('Impossibile caricare la posta.'); return; }
        members = result.accounts;
        items = result.items;
        setup.hidden = members.length > 0;
        if (selected && !members.some((m) => m.id === selected.id)) closeReader();
        const accountSelection = account.value;
        account.replaceChildren(h('option', { value: '' }, 'Tutti gli account'), ...members.map((m) =>
          h('option', { value: m.id, 'data-no-i18n': '' }, m.email || m.name)));
        account.value = members.some((m) => m.id === accountSelection) ? accountSelection : '';
        renderAccounts();
        status.textContent = !members.length ? tr('Configura un account nel servizio Posta per vedere i messaggi qui.')
          : members.some((m) => !m.online) ? tr('Alcuni account sono in connessione o offline. I messaggi salvati restano disponibili.') : '';
        renderList();
      }

      const filter = () => { limit = 50; renderList(); };
      search.addEventListener('input', filter);
      function filterAccount() {
        closeReader();
        renderAccounts();
        filter();
        list.scrollTop = 0;
      }
      account.addEventListener('change', filterAccount);
      root.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && selected) { event.stopPropagation(); closeReader(true); }
      });
      unread.addEventListener('change', filter);
      CTRL.onMain('feat:mail:event', (event) => {
        if (CTRL.app.currentView() !== 'unified-mail' || !['folder', 'state', 'folders'].includes(event?.type)) return;
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => load(), 150);
      });
      CTRL.on('lock', (locked) => {
        if (!locked) { void load(); return; }
        request++;
        refreshing = false;
        members = []; items = [];
        list.replaceChildren();
        account.replaceChildren();
        accounts.replaceChildren();
        closeReader();
        search.value = '';
      });
      reloadUnified = load;
      clearUnifiedReader = closeReader;
      root.append(
        h('aside', { class: 'mail-side unified-mail-side' },
          h('div', { class: 'mail-list-title' }, 'Posta unificata'), accounts),
        h('section', { class: 'mail-listcol' },
          h('div', { class: 'mail-topbar' }, h('div', { class: 'mail-search-wrap' }, h('span', { html: ICON.search }), search), refresh),
          h('div', { class: 'mail-list-head unified-mail-filters' }, account, h('label', {}, unread, 'Solo non letti')),
          status, setup, list),
        reader);
      container.append(h('div', { class: 'mail-host' }, root));
      renderReader();
    },
    onShow() { void reloadUnified?.(); },
    onHide() { clearUnifiedReader?.(); },
  });
  CTRL.registerCommand({ id: 'unified-mail', label: 'Posta unificata', icon: MI.mail, run: () => CTRL.app.showView('unified-mail') });

  // ---------------------------------------------------------------- ricerca universale
  CTRL.registerSearchProvider({
    id: 'mail', label: 'Posta', limit: 6,
    search: async (raw) => {
      const q = String(raw || '').trim();
      if (q.length < 2) return [];
      const list = await inv('search-cache', q).catch(() => []);
      const out = [];
      for (const r of list || []) {
        const svc = CTRL.app.service(r.id);
        if (!svc || !svc.enabled) continue;
        out.push({
          title: r.subject || tr('(senza oggetto)'),
          subtitle: who(r.from),
          meta: shortDate(r.date),
          icon: MI.mail,
          service: svc,
          run: () => openInboxMessage(r),
        });
      }
      return out;
    },
  });

  // ---------------------------------------------------------------- traduzioni
  CTRL.i18n.extend({
    'Posta': 'Mail', 'Posta in arrivo': 'Inbox', 'Bozze': 'Drafts', 'Bozza': 'Draft', 'Inviata': 'Sent', 'Archivio': 'Archive', 'Speciali': 'Starred',
    'Tutti i messaggi': 'All mail', 'Spam': 'Spam', 'Cestino': 'Trash', 'Cartelle': 'Folders',
    'Nuovo messaggio': 'New message', 'Nuovo messaggio (C)': 'New message (C)', 'Rispondi': 'Reply', 'Inoltra': 'Forward', 'Bozza ripristinata': 'Restored draft',
    'Rispondi (R)': 'Reply (R)', 'Rispondi a tutti (A)': 'Reply all (A)', 'Inoltra (F)': 'Forward (F)', 'Archivia (E)': 'Archive (E)',
    'Elimina (Canc)': 'Delete (Del)', 'Elimina definitivamente (Canc)': 'Delete forever (Del)', 'Segna come letto (U)': 'Mark as read (U)',
    'Segna come non letto (U)': 'Mark as unread (U)', 'Contrassegna (S)': 'Star (S)', 'Togli contrassegno (S)': 'Unstar (S)', 'Contrassegna': 'Star',
    'Togli contrassegno': 'Unstar', 'Sposta in…': 'Move to…', 'Non è spam': 'Not spam', 'Segnala come spam': 'Report spam', 'Indietro (Esc)': 'Back (Esc)',
    'Modifica bozza': 'Edit draft', 'Cerca nella posta (/)': 'Search mail (/)', 'Aggiorna': 'Refresh', 'Risultati della ricerca': 'Search results',
    'Chiudi ricerca (Esc)': 'Close search (Esc)', 'Nessun messaggio in questa cartella': 'No messages in this folder', 'Carica altri': 'Load more',
    'Seleziona un messaggio da leggere': 'Select a message to read',
    'C nuovo · R rispondi · A rispondi a tutti · F inoltra · E archivia · Canc elimina · J/K successivo/precedente · / cerca': 'C new · R reply · A reply all · F forward · E archive · Del delete · J/K next/previous · / search',
    '(senza oggetto)': '(no subject)', '(sconosciuto)': '(unknown)', '(nessun destinatario)': '(no recipients)', 'A:': 'To:', 'Cc:': 'Cc:', 'Ccn:': 'Bcc:',
    'Immagini esterne bloccate': 'External images blocked', 'Mostra': 'Show', 'Sempre per questo mittente': 'Always for this sender',
    'Apri': 'Open', 'Salva…': 'Save…', 'Allegato salvato': 'Attachment saved', 'Operazione non riuscita': 'Operation failed', 'Messaggio': 'Message',
    'Impossibile aprire il messaggio.': 'Could not open the message.', 'Messaggio archiviato': 'Message archived', 'Archiviazione non riuscita': 'Archiving failed',
    'Eliminare definitivamente?': 'Delete forever?', 'Il messaggio verrà eliminato per sempre e non potrai recuperarlo.': 'The message will be deleted forever and cannot be recovered.',
    'Eliminazione non riuscita': 'Delete failed', 'Spostamento non riuscito': 'Move failed', 'Ricerca non riuscita.': 'Search failed.',
    'Account': 'Account', 'Modifica account': 'Edit account', 'Cambia password': 'Change password', 'Firma…': 'Signature…', 'Firma': 'Signature',
    'Aggiorna cartelle': 'Refresh folders', 'Rimuovi account': 'Remove account', 'Rimuovere l\'account da questo servizio?': 'Remove the account from this service?',
    'Password e messaggi salvati su questo PC verranno eliminati. La posta sul server non viene toccata.': 'The password and messages saved on this PC will be deleted. Mail on the server is not touched.',
    'Nuova password': 'New password', 'Verifica…': 'Checking…', 'Password aggiornata': 'Password updated',
    'La nuova password viene verificata con il server prima di essere salvata. Per Gmail, iCloud e Yahoo usa una password per le app.': 'The new password is checked with the server before being saved. For Gmail, iCloud and Yahoo use an app password.',
    'Aggiunta in fondo ai nuovi messaggi di questo account. Lascia vuoto per non usare la firma.': 'Added at the end of new messages from this account. Leave empty for no signature.',
    'Firma salvata': 'Signature saved', 'Firme…': 'Signatures…', 'Firme': 'Signatures', 'Firme salvate': 'Signatures saved',
    'Nome della firma (es. Lavoro)': 'Signature name (e.g. Work)', 'Senza nome': 'Untitled', 'Nuova firma': 'New signature',
    'Nessuna firma': 'No signature', 'Nuovi messaggi': 'New messages', 'Risposte e inoltri': 'Replies and forwards',
    'Separatore «-- » prima della firma': 'Add “-- ” separator before the signature', 'Colore del testo': 'Text color',
    'Dimensione': 'Size', 'Molto piccolo': 'Very small', 'Piccolo': 'Small', 'Normale': 'Normal', 'Grande': 'Large', 'Molto grande': 'Very large',
    'Indirizzo (https://…, mailto:…, tel:…)': 'Address (https://…, mailto:…, tel:…)', 'Logo o immagine dal PC': 'Logo or image from this PC',
    'Immagine da un indirizzo web': 'Image from a web address', 'Immagine da internet': 'Image from the web',
    'Indirizzo dell\'immagine (https://…)': 'Image address (https://…)', 'Serve un indirizzo https://': 'An https:// address is required',
    'Rimuovi formattazione': 'Clear formatting', 'Sottolineato': 'Underline', 'Eliminare questa firma?': 'Delete this signature?',
    'Formatta il testo, aggiungi link e il logo, oppure incolla una firma già pronta da Outlook, Gmail o Word.': 'Format the text, add links and your logo, or paste a ready-made signature from Outlook, Gmail or Word.',
    'Firma predefinita': 'Default signature', 'Gestisci firme…': 'Manage signatures…',
    'Per cambiare la firma disattiva «Testo semplice»': 'To change the signature, turn off “Plain text”',
    'Formato non supportato': 'Unsupported format', 'Lettura non riuscita': 'Could not read the file', 'Immagine non valida': 'Invalid image',
    'Immagine troppo grande anche dopo il ridimensionamento': 'Image too large even after resizing',
    'Bozza non inviata': 'Unsent draft', 'Riprendi': 'Resume', 'Scarta': 'Discard',
    'Connessione al server…': 'Connecting to the server…', 'Nuovo tentativo in corso…': 'Retrying…', 'Non connesso al server di posta.': 'Not connected to the mail server.',
    // configurazione
    'Collega la tua email': 'Connect your email', 'nome@esempio.it': 'name@example.com', 'Il tuo provider': 'Your provider', 'Indirizzo email': 'Email address', 'Password per le app': 'App password',
    'Mostra password': 'Show password', 'Il tuo nome': 'Your name', 'Come ti vedono i destinatari. Facoltativo.': 'How recipients see you. Optional.',
    'Leggi e scrivi la posta direttamente qui. Bastano indirizzo e password: la password resta cifrata su questo PC.': 'Read and write mail right here. All you need is your address and password: the password stays encrypted on this PC.',
    'Collega account': 'Connect account', 'Salva e verifica': 'Save and verify', 'Verifica della connessione…': 'Checking the connection…', 'Altro': 'Other',
    'Lascia vuoto per mantenere quella attuale': 'Leave empty to keep the current one', 'Uguale all\'indirizzo email': 'Same as the email address',
    'Impostazioni avanzate': 'Advanced settings', 'Posta in arrivo (IMAP)': 'Incoming mail (IMAP)', 'Posta in uscita (SMTP)': 'Outgoing mail (SMTP)',
    'Server': 'Server', 'Porta': 'Port', 'Sicurezza': 'Security', 'Nessuna (sconsigliato)': 'None (not recommended)',
    'Nome utente (se diverso dall\'email)': 'Username (if different from the email)', 'Accetta certificati non validi (solo server aziendali che conosci)': 'Accept invalid certificates (only company servers you know)',
    'Gmail non accetta la password normale nelle app di posta: serve una «password per le app» (16 lettere). Per crearla deve essere attiva la verifica in due passaggi del tuo account Google.': 'Gmail does not accept your normal password in mail apps: you need an "app password" (16 letters). To create one, 2-Step Verification must be on for your Google account.',
    'Crea una password per le app Google': 'Create a Google app password',
    'iCloud richiede una «password specifica per le app». Accedi al tuo account Apple, apri «Accesso e sicurezza» e scegli «Password specifiche per le app».': 'iCloud requires an "app-specific password". Sign in to your Apple Account, open "Sign-In and Security" and choose "App-Specific Passwords".',
    'Apri l\'account Apple': 'Open Apple Account',
    'Yahoo richiede una «password per le app»: apri la sicurezza dell\'account Yahoo e scegli «Genera password per le app».': 'Yahoo requires an "app password": open your Yahoo account security and choose "Generate app password".',
    'Apri la sicurezza di Yahoo': 'Open Yahoo security',
    'Microsoft non permette più l\'accesso con password agli account personali Outlook.com, Hotmail e Live.': 'Microsoft no longer allows password sign-in for personal Outlook.com, Hotmail and Live accounts.',
    'Usa «Accedi con Microsoft» qui sopra: funziona con Outlook.com, Hotmail, Live e Microsoft 365, senza password.': 'Use "Sign in with Microsoft" above: it works with Outlook.com, Hotmail, Live and Microsoft 365, with no password.',
    'Ti consigliamo di aggiungere invece il servizio «Outlook» dal catalogo (Aggiungi servizio → Email): funziona come il sito web. Se hai un account aziendale con IMAP abilitato puoi comunque provare qui.': 'We suggest adding the "Outlook" service from the catalog instead (Add service → Email): it works like the website. If you have a work account with IMAP enabled you can still try here.',
    'Più semplice: usa «Accedi con Google» qui sopra, senza password.': 'Easier: use "Sign in with Google" above, with no password.',
    'Gli account personali Microsoft non accettano più la password: usa «Accedi con Microsoft».': 'Personal Microsoft accounts no longer accept passwords: use "Sign in with Microsoft".',
    'Accedi con Google': 'Sign in with Google', 'Accedi con Microsoft': 'Sign in with Microsoft', 'Già collegati:': 'Already connected:',
    'oppure con indirizzo e password': 'or with address and password',
    'Modifica nome': 'Edit name', 'Accedi di nuovo': 'Sign in again',
    'La funzione Account e accessi non è disponibile.': 'The Accounts and sign-in feature is not available.',
    'Accedi di nuovo all\'account.': 'Sign in to the account again.',
    'Questo account non è stato collegato per la posta: accedi di nuovo scegliendo «Posta».': 'This account was not connected for mail: sign in again choosing "Mail".',
    'Il server di posta non accetta l\'accesso dell\'account collegato.': 'The mail server does not accept the connected account\'s sign-in.',
    'Il server di posta in uscita non accetta l\'accesso dell\'account collegato.': 'The outgoing mail server does not accept the connected account\'s sign-in.',
    'Il server di posta non accetta l\'accesso dell\'account collegato: accedi di nuovo.': 'The mail server does not accept the connected account\'s sign-in: sign in again.',
    'Inserisci i dati del server forniti dal tuo provider (di solito nella sua guida «configurare un programma di posta»). Abbiamo provato a indovinarli dal tuo indirizzo.': 'Enter the server details from your provider (usually in its "set up a mail program" guide). We tried to guess them from your address.',
    'Usa la stessa password con cui accedi alla tua casella dal sito.': 'Use the same password you use to sign in to your mailbox on the website.',
    'Scrivi un indirizzo email valido, per esempio nome@esempio.it.': 'Enter a valid email address, for example name@example.com.',
    'Inserisci la password.': 'Enter the password.', 'Inserisci i server di posta in arrivo e in uscita (Impostazioni avanzate).': 'Enter the incoming and outgoing mail servers (Advanced settings).',
    'Ricorda: serve la password per le app, non la password normale dell\'account.': 'Remember: you need the app password, not your normal account password.',
    'Gli account personali Microsoft non accettano più la password: usa il servizio Outlook (web) dal catalogo.': 'Personal Microsoft accounts no longer accept passwords: use the Outlook (web) service from the catalog.',
    'Controlla server, porta e sicurezza in Impostazioni avanzate.': 'Check server, port and security in Advanced settings.',
    'Verifica non riuscita.': 'Verification failed.', 'Account aggiornato': 'Account updated', 'Account collegato': 'Account connected',
    // scrittura
    'Da': 'From', 'A': 'To', 'Cc': 'Cc', 'Ccn': 'Bcc', 'Oggetto': 'Subject', 'Invia': 'Send', 'Invia (Ctrl+Invio)': 'Send (Ctrl+Enter)', 'Invio…': 'Sending…',
    'Allega': 'Attach', 'Salva bozza': 'Save draft', 'Testo semplice': 'Plain text', 'Grassetto (Ctrl+B)': 'Bold (Ctrl+B)', 'Corsivo (Ctrl+I)': 'Italic (Ctrl+I)',
    'Link': 'Link', 'Elenco puntato': 'Bulleted list', 'Inserisci link': 'Insert link', 'Indirizzo (https://…)': 'Address (https://…)', 'Indirizzo non valido': 'Invalid address',
    'Chiudi (salva in Bozze)': 'Close (save to Drafts)', 'Aggiungi almeno un destinatario.': 'Add at least one recipient.',
    'Inviare senza oggetto?': 'Send without a subject?', 'Il messaggio non ha un oggetto.': 'The message has no subject.', 'Invio non riuscito.': 'Sending failed.',
    'Messaggio inviato': 'Message sent', 'Bozza salvata': 'Draft saved', 'Bozza salvata in Bozze': 'Draft saved to Drafts',
    'Bozza non salvata sul server: resta salvata su questo PC': 'Draft not saved on the server: it stays saved on this PC',
    'Scartare il messaggio?': 'Discard the message?', 'Il testo scritto andrà perso.': 'What you wrote will be lost.',
    'Chiudi prima il messaggio che stai scrivendo': 'Close the message you are writing first',
    'Attenzione: oltre 25 MB molti server rifiutano il messaggio': 'Warning: many servers reject messages over 25 MB',
    // dal processo principale
    'Email o password non accettate dal server.': 'Email or password not accepted by the server.',
    'Il server di posta in uscita non accetta email o password.': 'The outgoing mail server does not accept the email or password.',
    'Questo account non consente l\'accesso con password (serve l\'accesso OAuth).': 'This account does not allow password sign-in (OAuth is required).',
    'Nessuna connessione a Internet.': 'No Internet connection.', 'Server non trovato: controlla l\'indirizzo del server.': 'Server not found: check the server address.',
    'Il server ha rifiutato la connessione: controlla server e porta.': 'The server refused the connection: check server and port.',
    'Il server non risponde: controlla la connessione, il server e la porta.': 'The server is not responding: check your connection, the server and the port.',
    'La connessione al server si è interrotta.': 'The connection to the server was interrupted.',
    'Connessione sicura non riuscita: controlla porta e tipo di sicurezza (SSL/TLS o STARTTLS).': 'Secure connection failed: check the port and security type (SSL/TLS or STARTTLS).',
    'Il server chiede di riprovare più tardi (troppe richieste).': 'The server asks to try again later (too many requests).',
    'Il server ha restituito un errore.': 'The server returned an error.', 'Dati non validi.': 'Invalid data.', 'Indirizzo email non valido.': 'Invalid email address.',
    'Server di posta in arrivo (IMAP) non valido.': 'Invalid incoming mail server (IMAP).', 'Server di posta in uscita (SMTP) non valido.': 'Invalid outgoing mail server (SMTP).',
    'Porta non valida.': 'Invalid port.', 'Account non configurato.': 'Account not configured.', 'Cartella non valida.': 'Invalid folder.',
    'La cifratura di Windows non è disponibile: impossibile salvare la password in modo sicuro.': 'Windows encryption is not available: the password cannot be saved securely.',
    'Password non leggibile su questo PC: inseriscila di nuovo.': 'The password cannot be read on this PC: enter it again.',
    'Messaggio non trovato: forse è stato spostato o eliminato.': 'Message not found: it may have been moved or deleted.', 'Allegato non trovato.': 'Attachment not found.',
    'Per sicurezza questo tipo di file non si apre direttamente: salvalo e controllalo prima.': 'For safety this file type is not opened directly: save it and check it first.',
    'Nessun programma disponibile per aprire questo file.': 'No program is available to open this file.',
    'Cartella Spam non trovata sul server.': 'Spam folder not found on the server.', 'Cartella non trovata sul server.': 'Folder not found on the server.',
    'Cartella Bozze non trovata sul server.': 'Drafts folder not found on the server.', 'Allegati troppo grandi (massimo 25 MB in totale).': 'Attachments too large (25 MB total maximum).',
    'Messaggio inviato, ma non è stato possibile salvarne una copia in "Inviata".': 'Message sent, but a copy could not be saved to "Sent".',
    'Non connesso al server di posta': 'Not connected to the mail server',
    'Assistente AI': 'AI assistant', 'Crea attività con l\'AI': 'Create tasks with AI', 'Proponi una risposta': 'Suggest a reply',
    'Annulla selezione (Esc)': 'Clear selection (Esc)', '1 selezionato': '1 selected', 'Seleziona (X)': 'Select (X)',
    'Deseleziona tutti (Ctrl+A)': 'Deselect all (Ctrl+A)', 'Seleziona tutti quelli caricati (Ctrl+A)': 'Select all loaded messages (Ctrl+A)',
    'Segna come letti (U)': 'Mark as read (U)', 'Segna come non letti (U)': 'Mark as unread (U)', 'Messaggio spostato': 'Message moved',
    'Messaggio eliminato': 'Message deleted',
    'I messaggi verranno eliminati per sempre e non potrai recuperarli.': 'The messages will be deleted forever and cannot be recovered.',
  }, [
    [/^(\d+) selezionati$/, '$1 selected'], [/^(\d+) messaggi archiviati$/, '$1 messages archived'],
    [/^(\d+) messaggi spostati$/, '$1 messages moved'], [/^(\d+) messaggi eliminati$/, '$1 messages deleted'],
    [/^Eliminare definitivamente (\d+) messaggi\?$/, 'Delete $1 messages forever?'],
    [/^(\d+) nuovi messaggi$/, '$1 new messages'],
    [/^Indirizzo non valido: (.+)$/, 'Invalid address: $1'],
    [/^Nuovo tentativo tra (\d+) s$/, 'Retrying in $1s'],
  ]);
})();
