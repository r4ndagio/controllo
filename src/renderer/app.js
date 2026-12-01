'use strict';
/* global RECIPES */
(() => {
  const api = window.controllo;

  // ================================================================ helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    let value;
    for (const [k, v] of Object.entries(props || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'value') value = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (typeof v === 'boolean') { el[k] = v; if (v) el.setAttribute(k, ''); }
      else el.setAttribute(k, v);
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    if (value !== undefined) el.value = value;
    return el;
  }

  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICON = {
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    gear: P('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>'),
    lock: P('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    unlock: P('<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.9-1"/>'),
    bell: P('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
    bellOff: P('<path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5"/><path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/><path d="m2 2 20 20"/>'),
    moon: P('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>'),
    todo: P('<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
    layers: P('<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>'),
    refresh: P('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    edit: P('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    trash: P('<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
    volumeX: P('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    volume: P('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
    power: P('<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.77.04"/>'),
    code: P('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'),
    x: P('<path d="M18 6 6 18M6 6l12 12"/>'),
    search: P('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    up: P('<path d="m18 15-6-6-6 6"/>'),
    down: P('<path d="m6 9 6 6 6-6"/>'),
    eraser: P('<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21z"/><path d="M22 21H7M5 11l9 9"/>'),
    upload: P('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>'),
    download: P('<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>'),
    zzz: P('<path d="M4 4h6l-6 7h6M14 12h6l-6 8h6"/>'),
    sun: P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    shield: P('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>'),
    info: P('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'),
    palette: P('<circle cx="13.5" cy="6.5" r="1.5"/><circle cx="17.5" cy="10.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="6.5" cy="12.5" r="1.5"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16a6 6 0 0 0 6-6c0-4.9-4.5-8.6-10-8.6"/>'),
    sliders: P('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>'),
    keyboard: P('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>'),
    home: P('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>'),
    external: P('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    archive: P('<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4"/>'),
    bolt: P('<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>'),
    inbox: P('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'),
    checkAll: P('<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>'),
    cloud: P('<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"/>'),
  };

  const LOGO_SVG = `<svg class="logo" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#635bff"/><stop offset="1" stop-color="#a855f7"/></linearGradient></defs>
    <rect x="4" y="4" width="92" height="92" rx="22" fill="url(#lg)"/>
    <path d="M69.7 34.6 A24.5 24.5 0 1 0 69.7 65.4" fill="none" stroke="#fff" stroke-width="11"/>
    <circle cx="50" cy="50" r="7.5" fill="#fff"/></svg>`;

  function toast(msg, opts = {}) {
    const el = h('div', { class: `toast${opts.error ? ' err' : ''}` }, msg,
      opts.action ? h('button', { onclick: () => { opts.action.fn(); el.remove(); } }, opts.action.label) : null);
    $('#toasts').append(el);
    setTimeout(() => el.remove(), opts.duration || 3200);
  }

  // ================================================================ state
  let S = null; // stato persistente
  const RT = new Map(); // runtime per servizio
  let locked = false;
  let saveTimer = null;

  const rt = (id) => {
    if (!RT.has(id)) RT.set(id, { wv: null, unread: { direct: 0, indirect: 0 }, status: 'idle', error: null, ready: false, lastActive: 0 });
    return RT.get(id);
  };
  const svcById = (id) => S.services.find((s) => s.id === id);

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      api.saveState({
        settings: S.settings, services: S.services, workspaces: S.workspaces,
        activeWorkspace: S.activeWorkspace, activeService: S.activeService, todos: S.todos,
        notifHistory: S.notifHistory,
      });
    }, 150);
  }

  function newService(recipe, overrides = {}) {
    return {
      id: uid(),
      recipe: recipe?.id || 'custom',
      name: recipe?.name || 'Servizio',
      url: recipe?.url || '',
      color: recipe?.color || '#64748B',
      icon: null,
      favicon: null,
      enabled: true,
      notifications: true,
      muteAudio: false,
      showBadge: true,
      countInTotal: true,
      hibernate: false,
      zoom: 1,
      darkMode: false,
      customCss: '',
      proxy: '',
      ...overrides,
    };
  }

  function activeWs() { return S.workspaces.find((w) => w.id === S.activeWorkspace) || null; }
  function visibleServices() {
    const ws = activeWs();
    return ws ? S.services.filter((s) => ws.services.includes(s.id)) : S.services;
  }

  // ================================================================ icons
  function recipeOf(svc) { return RECIPES.find((r) => r.id === svc.recipe); }

  // Stili delle icone: tutti riempiono l'intero squircle e sono vettoriali (nitidi a ogni dimensione)
  const ICON_STYLES = [
    { id: 'color', label: 'Colore' },
    { id: 'gradient', label: 'Sfumato' },
    { id: 'light', label: 'Chiaro' },
    { id: 'dark', label: 'Scuro' },
    { id: 'soft', label: 'Tenue' },
    { id: 'mono', label: 'Bianco e nero' },
  ];

  const brandFor = (svc) => (window.BRAND_ICONS || {})[svc.recipe || svc.id] || null;
  const brandColor = (svc) => {
    const b = brandFor(svc);
    return b ? `#${b.hex}` : (recipeOf(svc)?.color || svc.color || '#64748B');
  };
  const svcColor = (svc) => (/^#[0-9a-f]{6}$/i.test(svc.color || '') ? svc.color : brandColor(svc));

  function rgbOf(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function hexOf(rgb) { return `#${rgb.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('')}`; }
  function mixColor(a, b, t) { const x = rgbOf(a); const y = rgbOf(b); return hexOf(x.map((v, i) => v + (y[i] - v) * t)); }
  function luminance(hex) {
    const [r, g, b] = rgbOf(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const xmlEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function effectiveStyle(svc) {
    if (svc.iconStyle === 'custom') return svc.icon ? 'custom' : 'color';
    if (svc.iconStyle) return svc.iconStyle;
    if (svc.icon) return 'custom';
    return brandFor(svc) ? 'color' : 'favicon';
  }

  function glyphMarkup(svc, fill) {
    const b = brandFor(svc);
    if (b) return `<path transform="translate(23 23) scale(2.25)" fill="${fill}" d="${b.path}"/>`;
    const letter = xmlEsc((svc.name || '?').trim().charAt(0).toUpperCase() || '?');
    return `<text x="50" y="52" text-anchor="middle" dominant-baseline="middle" font-family="Segoe UI, system-ui, sans-serif" font-weight="700" font-size="50" fill="${fill}">${letter}</text>`;
  }

  /** SVG 100×100 a pieno squircle per lo stile richiesto */
  function iconSvg(svc, style) {
    const c = svcColor(svc);
    const lum = luminance(c);
    let bg = c;
    let fg = lum > 0.6 ? '#1c1d26' : '#ffffff';
    let defs = '';
    switch (style) {
      case 'gradient':
        defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mixColor(c, '#ffffff', 0.28)}"/><stop offset="1" stop-color="${mixColor(c, '#000000', 0.3)}"/></linearGradient></defs>`;
        bg = 'url(#g)';
        break;
      case 'light':
        bg = '#ffffff';
        fg = lum > 0.6 ? mixColor(c, '#000000', 0.45) : c;
        break;
      case 'dark':
        bg = '#1c1d26';
        fg = lum < 0.04 ? '#ffffff' : c;
        break;
      case 'soft':
        bg = mixColor(c, '#ffffff', 0.84);
        fg = lum > 0.6 ? mixColor(c, '#000000', 0.45) : c;
        break;
      case 'mono':
        bg = '#111216';
        fg = '#ffffff';
        break;
      default: break;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs}<rect width="100" height="100" fill="${bg}"/>${glyphMarkup(svc, fg)}</svg>`;
  }
  const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

  /** sorgente immagine per uno stile (null = nessuna immagine disponibile) */
  function iconSrc(svc, style = effectiveStyle(svc)) {
    if (style === 'custom') return svc.icon || null;
    if (style === 'favicon') return svc.favicon && /\.svg(\?|$)|^data:image\/svg/i.test(svc.favicon) ? svc.favicon : (faviconFor(svc.url) || svc.favicon || null);
    return svgUrl(iconSvg(svc, style));
  }

  function serviceIcon(svc, extraClass = '') {
    const el = h('div', { class: `svc-icon full ${extraClass}` });
    const style = effectiveStyle(svc);
    const src = iconSrc(svc, style);
    const fallback = () => { el.replaceChildren(h('img', { src: svgUrl(iconSvg(svc, 'color')), alt: '', draggable: 'false' })); };
    if (!src) { fallback(); return el; }
    const img = h('img', { src, alt: '', draggable: 'false' });
    if (style === 'favicon') el.classList.add('favicon');
    img.addEventListener('error', fallback, { once: true });
    el.append(img);
    return el;
  }

  /** PNG 256×256 (angoli arrotondati) per le notifiche di Windows: sempre nitido */
  const pngCache = new Map();
  async function iconPng(svc, size = 256) {
    const style = effectiveStyle(svc);
    if (style === 'favicon') return null; // immagine remota: la scarica il processo principale
    const src = iconSrc(svc, style);
    if (!src) return null;
    const key = `${style}|${svcColor(svc)}|${svc.name}|${style === 'custom' ? src.length + src.slice(-40) : ''}`;
    if (pngCache.has(key)) return pngCache.get(key);
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const x = c.getContext('2d');
    x.beginPath();
    x.roundRect(0, 0, size, size, size * 0.22);
    x.clip();
    const s = Math.max(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
    const w = (img.naturalWidth || size) * s;
    const hgt = (img.naturalHeight || size) * s;
    x.drawImage(img, (size - w) / 2, (size - hgt) / 2, w, hgt);
    const url = c.toDataURL('image/png');
    if (pngCache.size > 100) pngCache.clear();
    pngCache.set(key, url);
    return url;
  }

  function faviconFor(url) {
    try {
      const u = new URL(url);
      const host = u.hostname.replace(/^web\./, '');
      if (!host) return null;
      return `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=256&url=${encodeURIComponent(`${u.protocol}//${host}`)}`;
    } catch { return null; }
  }

  // ================================================================ appearance
  function applyAppearance() {
    const s = S.settings;
    const root = document.documentElement;
    if (s.theme === 'light' || s.theme === 'dark') root.dataset.theme = s.theme;
    else delete root.dataset.theme;
    root.style.setProperty('--accent', s.accent || '#6d5dfc');
    document.body.classList.toggle('icons-small', s.iconSize === 'small');
    document.body.classList.toggle('icons-large', s.iconSize === 'large');
    document.body.classList.toggle('show-labels', !!s.showLabels);
    $('#todos').hidden = !s.todosOpen;
    $('#inbox').hidden = !s.inboxOpen;
    renderTools();
  }

  function renderTools() {
    const s = S.settings;
    const dnd = $('#dnd-btn');
    dnd.innerHTML = s.dnd ? ICON.bellOff : ICON.bell;
    dnd.classList.toggle('on', !!s.dnd);
    dnd.title = s.dnd ? 'Non disturbare attivo – clic per disattivare (Ctrl+Shift+M)' : 'Attiva Non disturbare (Ctrl+Shift+M)';
    $('#todo-btn').innerHTML = ICON.todo;
    $('#todo-btn').classList.toggle('accent', !!s.todosOpen);
    renderInboxButton();
    $('#lock-btn').innerHTML = S.hasLock ? ICON.lock : ICON.unlock;
    $('#settings-btn').innerHTML = ICON.gear;
  }

  // ================================================================ sidebar
  let dragId = null;

  function renderSidebar() {
    const ws = activeWs();
    const wsBtn = $('#ws-btn');
    wsBtn.replaceChildren(h('span', { html: ICON.layers }), ...(ws ? [h('span', { class: 'ws-label' }, ws.name.charAt(0).toUpperCase())] : []));
    wsBtn.classList.toggle('on', !!ws);
    wsBtn.title = `Area di lavoro: ${ws ? ws.name : 'Tutti i servizi'}`;

    const list = $('#service-list');
    list.replaceChildren();
    visibleServices().forEach((svc, i) => {
      const r = rt(svc.id);
      const item = h('button', {
        class: 'service-item',
        'data-id': svc.id,
        draggable: 'true',
        title: `${svc.name}${i < 9 ? `  (Ctrl+${i + 1})` : ''}`,
        onclick: () => activate(svc.id),
        oncontextmenu: (e) => { e.preventDefault(); serviceContextMenu(svc, e.clientX, e.clientY); },
        onauxclick: (e) => { if (e.button === 1) reloadService(svc.id); },
      }, serviceIcon(svc), h('span', { class: 'svc-label' }, svc.name));
      item.classList.toggle('active', svc.id === S.activeService);
      item.classList.toggle('disabled', !svc.enabled);
      item.classList.toggle('hibernated', svc.enabled && !r.wv);
      const badge = badgeEl(svc, r.unread);
      if (badge) item.append(badge);
      if (!svc.notifications || svc.muteAudio) item.append(h('span', { class: 'mute-flag', title: !svc.notifications ? 'Notifiche disattivate' : 'Audio disattivato', html: !svc.notifications ? ICON.bellOff : ICON.volumeX }));

      item.addEventListener('dragstart', (e) => { dragId = svc.id; item.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      item.addEventListener('dragend', () => { dragId = null; item.classList.remove('dragging'); list.querySelectorAll('.drop-before').forEach((n) => n.classList.remove('drop-before')); });
      item.addEventListener('dragover', (e) => { if (!dragId || dragId === svc.id) return; e.preventDefault(); list.querySelectorAll('.drop-before').forEach((n) => n.classList.remove('drop-before')); item.classList.add('drop-before'); });
      item.addEventListener('drop', (e) => { e.preventDefault(); if (dragId && dragId !== svc.id) moveService(dragId, svc.id); });
      list.append(item);
    });

    const add = h('button', { class: 'service-item add-item', title: 'Aggiungi servizio (Ctrl+N)', onclick: openAddService },
      h('div', { class: 'svc-icon', html: ICON.plus }), h('span', { class: 'svc-label' }, 'Aggiungi'));
    add.addEventListener('dragover', (e) => { if (dragId) e.preventDefault(); });
    add.addEventListener('drop', (e) => { e.preventDefault(); if (dragId) moveService(dragId, null); });
    list.append(add);
  }

  function badgeEl(svc, u) {
    if (!svc.showBadge || !svc.enabled) return null;
    if (u.direct > 0) return h('span', { class: `badge${svc.notifications ? '' : ' muted'}` }, u.direct > 99 ? '99+' : u.direct);
    if (u.indirect > 0) return h('span', { class: 'badge dot', title: 'Nuova attività' });
    return null;
  }

  function updateServiceBadge(id) {
    const item = $(`.service-item[data-id="${CSS.escape(id)}"]`);
    if (!item) return;
    item.querySelector('.badge')?.remove();
    const b = badgeEl(svcById(id), rt(id).unread);
    if (b) item.append(b);
  }

  function moveService(fromId, beforeId) {
    const from = S.services.findIndex((s) => s.id === fromId);
    if (from < 0) return;
    const [svc] = S.services.splice(from, 1);
    const to = beforeId ? S.services.findIndex((s) => s.id === beforeId) : S.services.length;
    S.services.splice(to < 0 ? S.services.length : to, 0, svc);
    // mantiene coerente anche l'ordine nelle aree di lavoro
    S.workspaces.forEach((w) => { w.services = S.services.filter((s) => w.services.includes(s.id)).map((s) => s.id); });
    save();
    renderSidebar();
  }

  // ================================================================ webviews
  async function createWebview(svc) {
    const r = rt(svc.id);
    if (r.wv || !svc.enabled) return r.wv;
    try {
      await api.prepareService(svc.id, { proxy: svc.proxy });
    } catch (err) {
      toast(`Proxy non valido per ${svc.name}`, { error: true });
    }
    if (r.wv) return r.wv;
    const wv = document.createElement('webview');
    wv.className = 'service-view';
    wv.dataset.id = svc.id;
    wv.setAttribute('partition', `persist:svc-${svc.id}`);
    wv.setAttribute('allowpopups', '');
    wv.setAttribute('webpreferences', 'spellcheck=yes, backgroundThrottling=no');
    wv.setAttribute('src', svc.url);
    r.wv = wv;
    r.status = 'loading';
    r.ready = false;
    $(`.service-item[data-id="${CSS.escape(svc.id)}"]`)?.classList.remove('hibernated');

    wv.addEventListener('dom-ready', () => {
      const s = svcById(svc.id);
      if (!s) return;
      r.ready = true;
      if (svc.id === S.activeService) updateStatus();
      try {
        wv.setZoomFactor(Number(s.zoom) || 1);
        wv.setAudioMuted(!!s.muteAudio);
        wv.send('config', { darkMode: !!s.darkMode, customCss: s.customCss || '' });
      } catch { /* webview non pronta */ }
    });
    wv.addEventListener('did-start-loading', () => { r.loading = true; if (svc.id === S.activeService) updateLoadbar(); });
    wv.addEventListener('did-stop-loading', () => {
      r.loading = false;
      if (r.status === 'loading') r.status = 'ready';
      if (svc.id === S.activeService) { updateLoadbar(); updateStatus(); }
    });
    wv.addEventListener('did-fail-load', (e) => {
      if (!e.isMainFrame || e.errorCode === -3) return; // -3 = navigazione annullata
      r.status = 'error';
      r.error = `${e.errorDescription || 'Errore di rete'} (${e.errorCode})`;
      if (svc.id === S.activeService) updateStatus();
    });
    wv.addEventListener('render-process-gone', () => {
      r.status = 'error';
      r.error = 'Il servizio si è chiuso inaspettatamente.';
      if (svc.id === S.activeService) updateStatus();
    });
    wv.addEventListener('page-favicon-updated', (e) => {
      const s = svcById(svc.id);
      const fav = (e.favicons || []).find((f) => /^(https?:|data:image\/)/.test(f));
      if (s && fav && !s.favicon && fav.length < 200000) {
        s.favicon = fav;
        save();
        renderSidebar();
      }
    });
    wv.addEventListener('ipc-message', (e) => {
      const s = svcById(svc.id);
      if (!s) return;
      if (e.channel === 'unread') {
        const u = e.args[0] || {};
        r.unread = { direct: clamp(Number(u.direct) || 0, 0, 99999), indirect: clamp(Number(u.indirect) || 0, 0, 99999) };
        updateServiceBadge(svc.id);
        updateTotals();
      } else if (e.channel === 'notification') {
        onServiceNotification(s, e.args[0] || {});
      }
    });
    wv.addEventListener('found-in-page', (e) => {
      const res = e.result || {};
      if (res.finalUpdate) $('#find-count').textContent = res.matches ? `${res.activeMatchOrdinal}/${res.matches}` : 'Nessun risultato';
    });

    $('#webviews').append(wv);
    return wv;
  }

  function destroyWebview(id) {
    const r = rt(id);
    if (r.wv) { r.wv.remove(); r.wv = null; }
    $(`.service-item[data-id="${CSS.escape(id)}"]`)?.classList.add('hibernated');
    r.ready = false;
    r.status = 'idle';
    r.unread = { direct: 0, indirect: 0 };
    updateTotals();
  }

  function reloadService(id) {
    const r = rt(id);
    const svc = svcById(id);
    if (!svc) return;
    if (!r.wv) { createWebview(svc).then(() => activate(id)); return; }
    r.status = 'loading';
    r.error = null;
    try { r.wv.reload(); } catch { r.wv.src = svc.url; }
    updateStatus();
  }

  function recreateWebview(svc) {
    const wasActive = svc.id === S.activeService;
    destroyWebview(svc.id);
    if (svc.enabled) createWebview(svc).then(() => { if (wasActive) activate(svc.id); });
  }

  function applyLiveConfig(svc) {
    const r = rt(svc.id);
    if (!r.wv || !r.ready) return;
    try {
      r.wv.setZoomFactor(Number(svc.zoom) || 1);
      r.wv.setAudioMuted(!!svc.muteAudio);
      r.wv.send('config', { darkMode: !!svc.darkMode, customCss: svc.customCss || '' });
    } catch { /* ignore */ }
  }

  // ================================================================ activation
  async function activate(id) {
    const svc = svcById(id);
    if (!svc) return;
    S.activeService = id;
    const r = rt(id);
    r.lastActive = Date.now();
    markInboxRead((n) => n.serviceId === id);
    if (svc.enabled && !r.wv) await createWebview(svc);
    for (const [sid, other] of RT) if (other.wv) other.wv.classList.toggle('active', sid === id);
    document.querySelectorAll('.service-item').forEach((el) => el.classList.toggle('active', el.dataset.id === id));
    renderSidebar();
    closeFind();
    updateStatus();
    updateLoadbar();
    updateWelcome();
    if (r.wv && !locked) setTimeout(() => { try { r.wv.focus(); } catch { /* ignore */ } }, 30);
    save();
  }

  function activeWebview() {
    const r = S.activeService && RT.get(S.activeService);
    return r && r.wv && r.ready ? r.wv : null;
  }

  function cycle(dir) {
    const list = visibleServices().filter((s) => s.enabled);
    if (!list.length) return;
    const i = list.findIndex((s) => s.id === S.activeService);
    activate(list[(i + dir + list.length) % list.length].id);
  }

  function activateIndex(i) {
    const svc = visibleServices()[i];
    if (svc) activate(svc.id);
  }

  function updateLoadbar() {
    const r = S.activeService && RT.get(S.activeService);
    $('#loadbar').hidden = !(r && r.loading && r.wv);
  }

  function updateStatus() {
    const box = $('#service-status');
    const svc = S.activeService && svcById(S.activeService);
    if (!svc) { box.hidden = true; return; }
    const r = rt(svc.id);
    let card = null;
    if (!svc.enabled) {
      card = h('div', { class: 'status-card' }, serviceIcon(svc), h('h2', {}, `${svc.name} è disattivato`),
        h('p', {}, 'Il servizio non viene caricato e non riceve notifiche.'),
        h('button', { class: 'btn primary', onclick: () => toggleEnabled(svc) }, 'Attiva servizio'));
    } else if (r.status === 'error') {
      card = h('div', { class: 'status-card' }, serviceIcon(svc), h('h2', {}, 'Impossibile caricare il servizio'),
        h('p', {}, r.error || 'Controlla la connessione.'),
        h('div', { class: 'row', style: { justifyContent: 'center' } },
          h('button', { class: 'btn primary', onclick: () => reloadService(svc.id) }, h('span', { html: ICON.refresh }), 'Riprova'),
          h('button', { class: 'btn', onclick: () => openServiceEditor(svc) }, 'Modifica')));
    } else if (r.status === 'loading' && !r.ready) {
      card = h('div', { class: 'status-card' }, serviceIcon(svc), h('h2', {}, `Caricamento di ${svc.name}…`), h('div', { class: 'spinner' }));
    }
    box.hidden = !card;
    box.replaceChildren(...(card ? [card] : []));
  }

  function updateWelcome() {
    const el = $('#welcome');
    const show = !visibleServices().length || !S.activeService || !svcById(S.activeService) || !visibleServices().some((s) => s.id === S.activeService);
    el.hidden = !show;
    if (!show) return;
    const ws = activeWs();
    const popular = ['whatsapp', 'telegram', 'gmail', 'slack', 'teams', 'discord', 'messenger', 'outlook'];
    el.replaceChildren(
      h('div', { html: LOGO_SVG }),
      h('h1', {}, 'Benvenuto in ', h('span', {}, 'CONTROLLO.')),
      h('p', {}, ws && S.services.length
        ? `L'area di lavoro "${ws.name}" non contiene ancora servizi. Aggiungine uno o assegna quelli esistenti dalle impostazioni.`
        : 'Tutte le tue chat, email e strumenti di lavoro in un\'unica finestra. Ogni servizio ha la sua sessione isolata: puoi aggiungere anche più account dello stesso servizio.'),
      h('div', { class: 'quick-grid' }, popular.map((id) => {
        const rec = RECIPES.find((r) => r.id === id);
        return h('button', { class: 'recipe-card', onclick: () => openServiceEditor(null, rec) }, serviceIcon(rec), rec.name);
      })),
      h('button', { class: 'btn primary big', onclick: openAddService }, h('span', { html: ICON.plus }), 'Sfoglia tutti i servizi'),
    );
  }

  // ================================================================ unread & notifications
  function updateTotals() {
    let count = 0;
    let indirect = 0;
    for (const svc of S.services) {
      if (!svc.enabled || !svc.countInTotal || !svc.showBadge) continue;
      const u = rt(svc.id).unread;
      count += u.direct;
      indirect += u.indirect;
    }
    const showIndirect = S.settings.indirectInBadge && indirect > 0;
    const overlay = S.settings.taskbarBadge && (count > 0 || showIndirect) ? badgeOverlay(count) : null;
    api.setBadge({ count, indirect: showIndirect ? indirect : 0, overlay });
    document.title = count > 0 ? `(${count}) CONTROLLO.` : 'CONTROLLO.';
  }

  function badgeOverlay(count) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = '#ef4444';
    x.beginPath(); x.arc(16, 16, 15.5, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff';
    if (count > 0) {
      const t = count > 99 ? '99+' : String(count);
      x.font = `700 ${t.length > 2 ? 13 : t.length > 1 ? 17 : 20}px "Segoe UI", sans-serif`;
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(t, 16, 17);
    } else {
      x.beginPath(); x.arc(16, 16, 6, 0, Math.PI * 2); x.fill();
    }
    return c.toDataURL('image/png');
  }

  function onServiceNotification(svc, n) {
    const s = S.settings;
    if (!svc.enabled) return;
    const suppressed = !!(s.dnd || !s.notifications || !svc.notifications);
    recordNotification(svc, n, suppressed);
    if (suppressed) return;
    const hide = locked || !s.notificationPreview;
    iconPng(svc).catch(() => null).then((png) => api.notify({
      serviceId: svc.id,
      notifId: n.id,
      // la stessa icona della barra laterale, disegnata a 256 px (per "Icona del sito" la scarica il processo principale)
      iconUrl: png || faviconFor(svc.url) || svc.favicon || '',
      title: hide ? svc.name : `${n.title || svc.name}`,
      body: hide ? I18N.tr('Hai un nuovo messaggio') : (n.body ? `${n.body}` : I18N.tr(`Nuovo messaggio su ${svc.name}`)),
      silent: !!(s.notificationsSilent || svc.muteAudio || n.silent),
    }));
  }

  // ================================================================ actions
  function toggleDnd() {
    S.settings.dnd = !S.settings.dnd;
    save();
    renderTools();
    toast(S.settings.dnd ? 'Non disturbare attivato: notifiche silenziate' : 'Non disturbare disattivato');
  }

  function toggleTodos() {
    S.settings.todosOpen = !S.settings.todosOpen;
    if (S.settings.todosOpen) S.settings.inboxOpen = false;
    save();
    applyAppearance();
    if (S.settings.todosOpen) setTimeout(() => $('#todo-input')?.focus(), 30);
  }

  function toggleEnabled(svc) {
    svc.enabled = !svc.enabled;
    if (!svc.enabled) destroyWebview(svc.id);
    else createWebview(svc).then(() => { if (svc.id === S.activeService) activate(svc.id); });
    save();
    renderSidebar();
    updateStatus();
  }

  function hibernate(svc) {
    if (!rt(svc.id).wv) return;
    destroyWebview(svc.id);
    if (svc.id === S.activeService) {
      const next = visibleServices().find((s) => s.id !== svc.id && s.enabled && rt(s.id).wv);
      if (next) activate(next.id); else updateStatus();
    }
    renderSidebar();
    toast(`${svc.name} ibernato: libera memoria finché non lo riapri`);
  }

  async function removeService(svc) {
    const ok = await confirmDialog(`Rimuovere ${svc.name}?`, 'Il servizio verrà eliminato insieme a cookie e dati di accesso salvati.', 'Rimuovi', true);
    if (!ok) return;
    destroyWebview(svc.id);
    RT.delete(svc.id);
    S.services = S.services.filter((s) => s.id !== svc.id);
    S.workspaces.forEach((w) => { w.services = w.services.filter((id) => id !== svc.id); });
    api.clearServiceData(svc.id).catch(() => {});
    if (S.activeService === svc.id) S.activeService = visibleServices()[0]?.id || null;
    save();
    renderSidebar();
    if (S.activeService) activate(S.activeService); else { updateStatus(); updateWelcome(); }
    updateTotals();
    toast(`${svc.name} rimosso`);
  }

  async function clearServiceData(svc) {
    const ok = await confirmDialog(`Cancellare i dati di ${svc.name}?`, 'Verrai disconnesso: cookie, cache e archiviazione locale del servizio saranno eliminati.', 'Cancella dati', true);
    if (!ok) return;
    await api.clearServiceData(svc.id);
    recreateWebview(svc);
    toast('Dati del servizio cancellati');
  }

  function setZoom(delta) {
    const svc = svcById(S.activeService);
    if (!svc) return;
    svc.zoom = delta === 0 ? 1 : clamp(Math.round(((Number(svc.zoom) || 1) + delta) * 10) / 10, 0.3, 3);
    applyLiveConfig(svc);
    save();
    toast(`Zoom ${Math.round(svc.zoom * 100)}%`, { duration: 1200 });
  }

  function setWorkspace(id) {
    S.activeWorkspace = id && S.workspaces.some((w) => w.id === id) ? id : null;
    const vis = visibleServices();
    if (!vis.some((s) => s.id === S.activeService)) S.activeService = vis[0]?.id || null;
    if (!S.settings.keepWorkspacesLoaded) {
      for (const svc of S.services) if (!vis.includes(svc) && rt(svc.id).wv) destroyWebview(svc.id);
    }
    save();
    renderSidebar();
    if (S.activeService) activate(S.activeService);
    else {
      for (const other of RT.values()) other.wv?.classList.remove('active');
      updateStatus(); updateWelcome();
    }
  }

  // ================================================================ context menu
  function closeCtx() { $('#ctx-root').replaceChildren(); }

  function showMenu(x, y, items, head) {
    closeCtx();
    const menu = h('div', { class: 'ctx-menu', role: 'menu' }, head ? h('div', { class: 'ctx-head' }, head) : null,
      items.map((it) => (it === '-' ? h('hr') : h('button', {
        class: `${it.danger ? 'danger' : ''} ${it.checked ? 'checked' : ''}`,
        onclick: () => { closeCtx(); it.fn(); },
      }, h('span', { html: it.icon || '' }), it.label, it.shortcut ? h('span', { class: 'shortcut' }, it.shortcut) : null))));
    $('#ctx-root').append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = `${clamp(x, 4, window.innerWidth - r.width - 4)}px`;
    menu.style.top = `${clamp(y, 4, window.innerHeight - r.height - 4)}px`;
  }

  function serviceContextMenu(svc, x, y) {
    const r = rt(svc.id);
    showMenu(x, y, [
      { label: 'Ricarica', icon: ICON.refresh, fn: () => reloadService(svc.id), shortcut: 'Ctrl+R' },
      { label: 'Torna alla home', icon: ICON.home, fn: () => { activate(svc.id); r.wv?.loadURL(svc.url); } },
      { label: 'Modifica…', icon: ICON.edit, fn: () => openServiceEditor(svc) },
      '-',
      { label: svc.notifications ? 'Disattiva notifiche' : 'Attiva notifiche', icon: svc.notifications ? ICON.bellOff : ICON.bell, fn: () => { svc.notifications = !svc.notifications; save(); renderSidebar(); } },
      { label: svc.muteAudio ? 'Riattiva audio' : 'Disattiva audio', icon: svc.muteAudio ? ICON.volume : ICON.volumeX, fn: () => { svc.muteAudio = !svc.muteAudio; applyLiveConfig(svc); save(); renderSidebar(); } },
      { label: 'Tema scuro forzato', icon: ICON.moon, checked: svc.darkMode, fn: () => { svc.darkMode = !svc.darkMode; applyLiveConfig(svc); save(); } },
      '-',
      r.wv
        ? { label: 'Iberna (libera memoria)', icon: ICON.zzz, fn: () => hibernate(svc) }
        : { label: 'Risveglia', icon: ICON.bolt, fn: () => activate(svc.id) },
      { label: svc.enabled ? 'Disattiva servizio' : 'Attiva servizio', icon: ICON.power, fn: () => toggleEnabled(svc) },
      { label: 'Apri nel browser', icon: ICON.external, fn: () => api.openExternal(r.wv && r.ready ? r.wv.getURL() : svc.url) },
      { label: 'Strumenti sviluppatore', icon: ICON.code, fn: () => r.wv?.openDevTools() },
      '-',
      { label: 'Cancella dati e disconnetti', icon: ICON.eraser, fn: () => clearServiceData(svc) },
      { label: 'Rimuovi servizio', icon: ICON.trash, danger: true, fn: () => removeService(svc) },
    ], svc.name);
  }

  function workspaceMenu() {
    const btn = $('#ws-btn').getBoundingClientRect();
    showMenu(btn.right + 8, btn.top, [
      { label: 'Tutti i servizi', icon: ICON.layers, checked: !S.activeWorkspace, fn: () => setWorkspace(null), shortcut: 'Ctrl+Alt+0' },
      ...S.workspaces.map((w, i) => ({ label: w.name, icon: ICON.archive, checked: S.activeWorkspace === w.id, fn: () => setWorkspace(w.id), shortcut: i < 9 ? `Ctrl+Alt+${i + 1}` : '' })),
      '-',
      { label: 'Nuova area di lavoro…', icon: ICON.plus, fn: () => newWorkspaceDialog() },
      { label: 'Gestisci aree di lavoro', icon: ICON.gear, fn: () => openSettings('workspaces') },
    ], 'Aree di lavoro');
  }

  // ================================================================ modals
  function openModal({ title, body, footer, size = 'md', onClose, className = '' }) {
    const overlay = h('div', { class: `modal-overlay ${className}` });
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      overlay.remove();
      document.removeEventListener('keydown', onKey, true);
      if (onClose) onClose();
    };
    const onKey = (e) => { if (e.key === 'Escape' && $('#modal-root').lastElementChild === overlay) { e.stopPropagation(); close(); } };
    const box = h('div', { class: `modal size-${size}`, role: 'dialog', 'aria-modal': 'true' },
      title ? h('header', { class: 'modal-head' }, h('h2', {}, title), h('button', { class: 'icon-btn', title: 'Chiudi', html: ICON.x, onclick: close })) : null,
      h('div', { class: 'modal-body' }, body),
      footer ? h('footer', { class: 'modal-foot' }, typeof footer === 'function' ? footer(close) : footer) : null);
    overlay.append(box);
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey, true);
    $('#modal-root').append(overlay);
    setTimeout(() => box.querySelector('[autofocus]')?.focus() || box.querySelector('input, select, textarea, button.primary')?.focus(), 30);
    return close;
  }

  function confirmDialog(title, text, okLabel = 'Conferma', danger = false) {
    return new Promise((resolve) => {
      let result = false;
      openModal({
        title, size: 'sm', body: h('p', { style: { margin: '4px 0 6px', color: 'var(--muted)' } }, text),
        onClose: () => resolve(result),
        footer: (close) => [
          h('button', { class: 'btn', onclick: close }, 'Annulla'),
          h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, autofocus: true, onclick: () => { result = true; close(); } }, okLabel),
        ],
      });
    });
  }

  function promptDialog(title, label, initial = '') {
    return new Promise((resolve) => {
      let result = null;
      const input = h('input', { type: 'text', value: initial, autofocus: true });
      let closeFn;
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) { result = input.value.trim(); closeFn(); } });
      closeFn = openModal({
        title, size: 'sm', body: h('div', { class: 'field' }, h('label', {}, label), input),
        onClose: () => resolve(result),
        footer: (close) => [
          h('button', { class: 'btn', onclick: close }, 'Annulla'),
          h('button', { class: 'btn primary', onclick: () => { if (input.value.trim()) { result = input.value.trim(); close(); } } }, 'OK'),
        ],
      });
    });
  }

  // ---------------------------------------------------------------- catalog
  function openAddService() {
    if (locked) return;
    const results = h('div');
    const search = h('input', { type: 'search', placeholder: 'Cerca tra i servizi…', autofocus: true });
    let close;
    const pick = (rec) => { close(); openServiceEditor(null, rec); };
    const render = () => {
      const q = search.value.trim().toLowerCase();
      const recs = RECIPES.filter((r) => !q || r.name.toLowerCase().includes(q) || r.category.toLowerCase().includes(q));
      const cats = [...new Set(recs.map((r) => r.category))];
      results.replaceChildren(
        ...(recs.length ? cats.map((c) => [
          h('div', { class: 'catalog-cat' }, c),
          h('div', { class: 'catalog-grid' }, recs.filter((r) => r.category === c).map((rec) => h('button', { class: 'recipe-card', onclick: () => pick(rec) }, serviceIcon(rec), rec.name))),
        ]).flat() : [h('div', { class: 'empty-hint' }, 'Nessun servizio trovato. ',
          h('button', { class: 'btn', onclick: () => pick({ ...RECIPES.find((r) => r.id === 'custom'), name: search.value.trim() || 'Sito personalizzato' }) }, 'Aggiungi come sito personalizzato'))]),
      );
    };
    search.addEventListener('input', render);
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const q = search.value.trim().toLowerCase();
        const first = RECIPES.find((r) => r.name.toLowerCase().includes(q));
        if (first) pick(first);
      }
    });
    render();
    close = openModal({ title: 'Aggiungi un servizio', size: 'lg', body: [h('div', { class: 'catalog-search' }, search), results] });
  }

  // ---------------------------------------------------------------- service editor
  function openServiceEditor(svc, recipe) {
    if (locked) return;
    const isNew = !svc;
    const draft = isNew ? newService(recipe) : { ...svc };
    const rec = recipe || recipeOf(draft);
    if (isNew && rec?.needsUrl) draft.url = '';
    const wsSel = new Set(isNew ? (S.activeWorkspace ? [S.activeWorkspace] : []) : S.workspaces.filter((w) => w.services.includes(draft.id)).map((w) => w.id));

    const preview = h('div');
    const picker = h('div', { class: 'icon-grid' });
    const refreshPreview = () => { preview.replaceChildren(serviceIcon(draft)); renderPicker(); };

    const name = h('input', { type: 'text', value: draft.name, autofocus: true, oninput: (e) => { draft.name = e.target.value; refreshPreview(); } });
    const url = h('input', { type: 'url', value: draft.url, placeholder: rec?.placeholder || 'https://', oninput: (e) => { draft.url = e.target.value.trim(); } });
    const color = h('input', { type: 'color', value: svcColor(draft), title: 'Scegli un colore', oninput: (e) => { draft.color = e.target.value; refreshPreview(); } });
    const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif', hidden: true, onchange: (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (f.size > 1024 * 1024) { toast('Immagine troppo grande (max 1 MB)', { error: true }); return; }
      const reader = new FileReader();
      reader.onload = () => { draft.icon = reader.result; draft.iconStyle = 'custom'; refreshPreview(); };
      reader.readAsDataURL(f);
    } });

    const SWATCHES = ['#6d5dfc', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#111216', '#64748b'];
    const swatchRow = h('div', { class: 'swatches' });
    const setColor = (c) => { draft.color = c; color.value = c; refreshPreview(); };
    function renderPicker() {
      const current = effectiveStyle(draft);
      const tile = (id, label, src, onclick, extra) => h('button', {
        class: `icon-opt${current === id ? ' on' : ''}`, type: 'button', title: label, onclick,
      }, h('span', { class: `svc-icon full${id === 'favicon' ? ' favicon' : ''}` }, src ? h('img', { src, alt: '', draggable: 'false' }) : extra), h('span', { class: 'lbl' }, label));
      picker.replaceChildren(...[
        ...ICON_STYLES.map((st) => tile(st.id, st.label, svgUrl(iconSvg(draft, st.id)), () => { draft.iconStyle = st.id; refreshPreview(); })),
        tile('favicon', 'Icona del sito', iconSrc(draft, 'favicon'), () => { draft.iconStyle = 'favicon'; refreshPreview(); }),
        draft.icon ? tile('custom', 'La tua immagine', draft.icon, () => { draft.iconStyle = 'custom'; refreshPreview(); }) : null,
        tile('upload', draft.icon ? 'Cambia…' : 'Carica…', null, () => fileIn.click(), h('span', { class: 'upload-ph', html: ICON.upload })),
      ].filter(Boolean));
      const brand = brandColor(draft);
      swatchRow.replaceChildren(
        h('button', { class: `swatch brand${svcColor(draft).toLowerCase() === brand.toLowerCase() ? ' on' : ''}`, type: 'button', title: 'Colore originale del servizio', style: { background: brand }, onclick: () => setColor(brand) }),
        ...SWATCHES.map((c) => h('button', { class: `swatch${svcColor(draft).toLowerCase() === c ? ' on' : ''}`, type: 'button', title: c, style: { background: c }, onclick: () => setColor(c) })),
        color,
      );
    }
    refreshPreview();

    const toggle = (label, desc, key) => h('label', { class: 'toggle-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
      h('span', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!draft[key], onchange: (e) => { draft[key] = e.target.checked; } }), h('span')));

    const zoom = h('select', { onchange: (e) => { draft.zoom = Number(e.target.value); } },
      [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2].map((z) => h('option', { value: String(z), selected: Math.abs((draft.zoom || 1) - z) < 0.01 }, `${Math.round(z * 100)}%`)));

    const body = h('div', { class: 'form-grid' },
      h('div', { class: 'icon-picker' }, preview,
        h('div', { class: 'grow', style: { flex: 1 } },
          h('div', { class: 'field' }, h('label', {}, 'Nome'), name))),
      h('div', { class: 'field' }, h('label', {}, 'Indirizzo (URL)'), url,
        h('div', { class: 'hint' }, rec?.needsUrl ? 'Inserisci l\'indirizzo del tuo team o server.' : 'Puoi cambiarlo per usare un indirizzo diverso (es. workspace specifico).')),
      h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Icona'),
        picker,
        h('div', { class: 'row', style: { marginTop: '10px', alignItems: 'center' } },
          h('span', { class: 'hint', style: { margin: 0 } }, 'Colore'), swatchRow, fileIn),
        h('div', { class: 'hint' }, 'Le icone riempiono tutto lo squircle. Puoi caricare PNG, JPG, WEBP o SVG (max 1 MB); un\'immagine quadrata di almeno 256 px è l\'ideale.')),
      S.workspaces.length ? h('div', { class: 'field' }, h('span', { class: 'label' }, 'Aree di lavoro'),
        h('div', { class: 'chips' }, S.workspaces.map((w) => {
          const chip = h('label', { class: `chip${wsSel.has(w.id) ? ' on' : ''}` },
            h('input', { type: 'checkbox', checked: wsSel.has(w.id), onchange: (e) => { if (e.target.checked) wsSel.add(w.id); else wsSel.delete(w.id); chip.classList.toggle('on', e.target.checked); } }), w.name);
          return chip;
        }))) : null,
      h('div', { class: 'section-title' }, 'Comportamento'),
      h('div', { class: 'card' },
        toggle('Servizio attivo', 'Se disattivato non viene caricato.', 'enabled'),
        toggle('Notifiche', 'Mostra le notifiche desktop di questo servizio.', 'notifications'),
        toggle('Disattiva audio', 'Silenzia suoni e chiamate del servizio.', 'muteAudio'),
        toggle('Mostra badge non letti', null, 'showBadge'),
        toggle('Includi nel totale', 'Conta i non letti nell\'icona della barra delle applicazioni.', 'countInTotal'),
        toggle('Carica solo quando aperto', 'Risparmia memoria: il servizio parte ibernato.', 'hibernate')),
      h('div', { class: 'section-title' }, 'Aspetto e avanzate'),
      h('div', { class: 'card' },
        toggle('Tema scuro forzato', 'Inverte i colori del sito (sperimentale).', 'darkMode'),
        h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Zoom')), zoom)),
      h('div', { class: 'field' }, h('label', {}, 'Proxy'),
        h('input', { type: 'text', value: draft.proxy || '', placeholder: 'es. http://proxy:8080 oppure socks5://127.0.0.1:1080', oninput: (e) => { draft.proxy = e.target.value.trim(); } }),
        h('div', { class: 'hint' }, 'Vuoto = proxy di sistema.')),
      h('div', { class: 'field' }, h('label', {}, 'CSS personalizzato'),
        h('textarea', { spellcheck: 'false', placeholder: '/* es. nascondi banner */\n.banner { display: none !important; }', value: draft.customCss || '', oninput: (e) => { draft.customCss = e.target.value; } })),
    );

    const doSave = (close) => {
      draft.name = draft.name.trim() || rec?.name || 'Servizio';
      let u = draft.url.trim();
      if (u && !/^https?:\/\//i.test(u)) u = `https://${u}`;
      try { const parsed = new URL(u); if (!/^https?:$/.test(parsed.protocol)) throw new Error(); } catch { toast('Inserisci un indirizzo valido (https://…)', { error: true }); url.focus(); return; }
      draft.url = u;
      if (isNew) {
        S.services.push(draft);
      } else {
        const idx = S.services.findIndex((s) => s.id === draft.id);
        const prev = S.services[idx];
        S.services[idx] = draft;
        const needsReload = prev.url !== draft.url || (prev.proxy || '') !== (draft.proxy || '');
        if (prev.url !== draft.url) draft.favicon = null;
        if (prev.enabled !== draft.enabled || needsReload) {
          if (!draft.enabled) destroyWebview(draft.id);
          else recreateWebview(draft);
        } else {
          applyLiveConfig(draft);
        }
      }
      S.workspaces.forEach((w) => {
        const has = w.services.includes(draft.id);
        if (wsSel.has(w.id) && !has) w.services.push(draft.id);
        if (!wsSel.has(w.id) && has) w.services = w.services.filter((id) => id !== draft.id);
      });
      save();
      close();
      renderSidebar();
      updateTotals();
      if (isNew) {
        if (draft.enabled) createWebview(draft).then(() => activate(draft.id));
        toast(`${draft.name} aggiunto`);
      } else {
        updateStatus();
      }
    };

    openModal({
      title: isNew ? `Aggiungi ${rec?.name || 'servizio'}` : `Impostazioni di ${svc.name}`,
      body,
      footer: (close) => [
        !isNew ? h('button', { class: 'btn danger', onclick: () => { close(); removeService(svc); } }, h('span', { html: ICON.trash }), 'Rimuovi') : null,
        !isNew ? h('button', { class: 'btn', onclick: () => { close(); clearServiceData(svc); } }, 'Cancella dati') : null,
        h('span', { class: 'spacer' }),
        h('button', { class: 'btn', onclick: close }, 'Annulla'),
        h('button', { class: 'btn primary', onclick: () => doSave(close) }, isNew ? 'Aggiungi servizio' : 'Salva'),
      ],
    });
    if (isNew && rec?.needsUrl) setTimeout(() => url.focus(), 60);
  }

  // ---------------------------------------------------------------- workspaces
  async function newWorkspaceDialog() {
    const name = await promptDialog('Nuova area di lavoro', 'Nome (es. Lavoro, Personale)');
    if (!name) return;
    const ws = { id: uid(), name, services: S.activeService ? [S.activeService] : [] };
    S.workspaces.push(ws);
    save();
    setWorkspace(ws.id);
    toast(`Area "${name}" creata. Aggiungi servizi dalle impostazioni o dalla scheda del servizio.`, { duration: 4500 });
  }

  // ---------------------------------------------------------------- settings
  const SETTINGS_TABS = [
    { id: 'general', label: 'Generale', icon: ICON.sliders },
    { id: 'notifications', label: 'Notifiche', icon: ICON.bell },
    { id: 'appearance', label: 'Aspetto', icon: ICON.palette },
    { id: 'services', label: 'Servizi', icon: ICON.layers },
    { id: 'workspaces', label: 'Aree di lavoro', icon: ICON.archive },
    { id: 'security', label: 'Sicurezza', icon: ICON.shield },
    { id: 'shortcuts', label: 'Scorciatoie', icon: ICON.keyboard },
    { id: 'sync', label: 'Sincronizzazione', icon: ICON.cloud },
    { id: 'backup', label: 'Backup', icon: ICON.download },
    { id: 'info', label: 'Informazioni', icon: ICON.info },
  ];

  const LANGS = [
    ['it-IT', 'Italiano'], ['en-US', 'Inglese (USA)'], ['en-GB', 'Inglese (UK)'], ['de-DE', 'Tedesco'], ['fr-FR', 'Francese'],
    ['es-ES', 'Spagnolo'], ['pt-BR', 'Portoghese (BR)'], ['pt-PT', 'Portoghese'], ['nl-NL', 'Olandese'], ['pl-PL', 'Polacco'],
  ];

  function openSettings(tab = 'general') {
    if (locked) return;
    const nav = h('nav', { class: 'settings-nav' });
    const pane = h('div', { class: 'settings-pane' });
    const show = (id) => {
      nav.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === id));
      pane.replaceChildren(...[].concat(renderSettingsTab(id, () => show(id))).flat(Infinity).filter((n) => n != null && n !== false));
      pane.scrollTop = 0;
    };
    SETTINGS_TABS.forEach((t) => nav.append(h('button', { 'data-tab': t.id, onclick: () => show(t.id) }, h('span', { html: t.icon }), t.label)));
    show(SETTINGS_TABS.some((t) => t.id === tab) ? tab : 'general');
    openModal({ title: 'Impostazioni', size: 'lg', body: h('div', { class: 'settings' }, nav, pane) });
  }

  function setSetting(key, value) {
    S.settings[key] = value;
    save();
    applyAppearance();
    updateTotals();
  }

  function sToggle(label, desc, key, after) {
    return h('label', { class: 'toggle-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
      h('span', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!S.settings[key], onchange: (e) => { setSetting(key, e.target.checked); if (after) after(e.target.checked); } }), h('span')));
  }

  function sSelect(label, desc, key, options, parse = (v) => v) {
    return h('div', { class: 'toggle-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
      h('select', { onchange: (e) => setSetting(key, parse(e.target.value)) },
        options.map(([v, l]) => h('option', { value: String(v), selected: String(S.settings[key]) === String(v) }, l))));
  }

  function renderSettingsTab(id, rerender) {
    const s = S.settings;
    switch (id) {
      case 'general': {
        const langSel = h('select', { onchange: (e) => setSetting('spellcheckLanguages', [e.target.value]) },
          LANGS.map(([v, l]) => h('option', { value: v, selected: (s.spellcheckLanguages || [])[0] === v }, l)));
        return [
          h('div', { class: 'section-title' }, 'Lingua'),
          h('div', { class: 'card' },
            sSelect('Lingua dell\'interfaccia', null, 'language', [['auto', 'Automatica (come Windows)'], ['it', 'Italiano'], ['en', 'English']],
              (v) => { setTimeout(() => location.reload(), 500); return v; })),
          h('div', { class: 'section-title' }, 'Avvio'),
          h('div', { class: 'card' },
            sToggle('Avvia all\'accesso a Windows', 'CONTROLLO. parte in background all\'avvio del PC.', 'launchAtStartup'),
            sToggle('Avvia ridotto a icona', null, 'startMinimized')),
          h('div', { class: 'section-title' }, 'Finestra e area di notifica'),
          h('div', { class: 'card' },
            sToggle('Mostra icona nell\'area di notifica', null, 'showTray'),
            sToggle('Chiudi nell\'area di notifica', 'La X nasconde la finestra invece di chiudere l\'app.', 'closeToTray'),
            sToggle('Riduci nell\'area di notifica', null, 'minimizeToTray')),
          h('div', { class: 'section-title' }, 'Controllo ortografico'),
          h('div', { class: 'card' },
            sToggle('Controllo ortografico', null, 'spellcheck'),
            h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Lingua')), langSel)),
          h('div', { class: 'section-title' }, 'Prestazioni'),
          h('div', { class: 'card' },
            sToggle('Mantieni attivi i servizi delle altre aree di lavoro', 'Se disattivato, cambiando area i servizi nascosti vengono ibernati.', 'keepWorkspacesLoaded'),
            sToggle('Accelerazione hardware', 'Richiede il riavvio.', 'hardwareAcceleration', () => toast('Riavvia CONTROLLO. per applicare la modifica', { action: { label: 'Riavvia', fn: () => api.relaunch() }, duration: 6000 }))),
        ];
      }
      case 'notifications':
        return [
          h('div', { class: 'section-title' }, 'Notifiche'),
          h('div', { class: 'card' },
            sToggle('Abilita notifiche', null, 'notifications'),
            sToggle('Non disturbare', 'Silenzia temporaneamente tutte le notifiche.', 'dnd'),
            sToggle('Mostra anteprima del messaggio', 'Se disattivato le notifiche non mostrano mittente e testo.', 'notificationPreview'),
            sToggle('Notifiche silenziose', 'Nessun suono di sistema.', 'notificationsSilent')),
          h('div', { class: 'section-title' }, 'Centro notifiche'),
          h('div', { class: 'card' },
            sToggle('Salva la cronologia delle notifiche', 'Le ritrovi nel Centro notifiche (Ctrl+Shift+N), anche quelle arrivate in Non disturbare. Restano solo su questo PC.', 'notifHistory', () => renderInbox()),
            sSelect('Conserva per', null, 'notifHistoryDays', [[1, '1 giorno'], [7, '7 giorni'], [30, '30 giorni'], [90, '90 giorni']], (v) => { const n = Number(v); setTimeout(() => { pruneHistory(); save(); renderInbox(); }); return n; }),
            h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Svuota cronologia'), h('div', { class: 'tr-desc' }, `${S.notifHistory.length} notifiche salvate`)),
              h('button', { class: 'btn', onclick: async () => { await clearInbox(); rerender(); } }, 'Svuota'))),
          h('div', { class: 'section-title' }, 'Badge'),
          h('div', { class: 'card' },
            sToggle('Badge sulla barra delle applicazioni', 'Mostra il numero di messaggi non letti sull\'icona.', 'taskbarBadge'),
            sToggle('Includi attività indirette', 'Es. canali con nuovi messaggi senza menzioni.', 'indirectInBadge')),
          h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => {
            const svc = svcById(S.activeService);
            const png = svc ? await iconPng(svc).catch(() => null) : null;
            api.notify({ serviceId: svc?.id || '', iconUrl: png || '', title: 'CONTROLLO.', body: I18N.tr(svc ? `Notifica di prova da ${svc.name} ✓` : 'Le notifiche funzionano correttamente ✓') });
          } }, h('span', { html: ICON.bell }), 'Invia notifica di prova')),
        ];
      case 'appearance': {
        const accent = h('input', { type: 'color', value: s.accent || '#6d5dfc', oninput: (e) => setSetting('accent', e.target.value) });
        return [
          h('div', { class: 'section-title' }, 'Tema'),
          h('div', { class: 'card' },
            sSelect('Tema', null, 'theme', [['system', 'Come il sistema'], ['light', 'Chiaro'], ['dark', 'Scuro']]),
            h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Colore principale')),
              h('div', { class: 'row' }, ['#6d5dfc', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#ec4899'].map((c) => h('button', {
                class: 'icon-btn', title: c, style: { background: c, borderRadius: '50%', width: '22px', height: '22px' }, onclick: () => { setSetting('accent', c); accent.value = c; },
              })), accent))),
          h('div', { class: 'section-title' }, 'Barra laterale'),
          h('div', { class: 'card' },
            sSelect('Dimensione icone', null, 'iconSize', [['small', 'Piccole'], ['normal', 'Normali'], ['large', 'Grandi']]),
            sToggle('Mostra i nomi dei servizi', null, 'showLabels', () => renderSidebar())),
        ];
      }
      case 'services':
        return [
          h('div', { class: 'section-title' }, `Servizi (${S.services.length})`),
          S.services.length ? h('div', { class: 'card' }, S.services.map((svc, i) => h('div', { class: 'toggle-row' },
            serviceIcon(svc),
            h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, svc.name), h('div', { class: 'tr-desc' }, svc.url)),
            h('button', { class: 'icon-btn', title: 'Sposta su', html: ICON.up, disabled: i === 0, onclick: () => { moveService(svc.id, S.services[i - 1].id); rerender(); } }),
            h('button', { class: 'icon-btn', title: 'Sposta giù', html: ICON.down, disabled: i === S.services.length - 1, onclick: () => { moveService(svc.id, S.services[i + 2]?.id || null); rerender(); } }),
            h('span', { class: 'switch', title: 'Attivo' }, h('input', { type: 'checkbox', checked: svc.enabled, onchange: () => { toggleEnabled(svc); } }), h('span')),
            h('button', { class: 'icon-btn', title: 'Modifica', html: ICON.edit, onclick: () => openServiceEditor(svc) }),
          ))) : h('div', { class: 'empty-hint' }, 'Nessun servizio ancora.'),
          h('button', { class: 'btn primary', onclick: openAddService }, h('span', { html: ICON.plus }), 'Aggiungi servizio'),
        ];
      case 'workspaces':
        return [
          h('div', { class: 'section-title' }, 'Aree di lavoro'),
          h('p', { style: { color: 'var(--muted)', marginTop: 0 } }, 'Raggruppa i servizi (es. Lavoro / Personale) e passa da un gruppo all\'altro con Ctrl+Alt+1…9.'),
          S.workspaces.map((w) => h('div', { class: 'ws-card' },
            h('div', { class: 'row' },
              h('input', { type: 'text', value: w.name, class: 'grow', onchange: (e) => { w.name = e.target.value.trim() || w.name; save(); renderSidebar(); } }),
              h('button', { class: 'btn', onclick: () => setWorkspace(w.id) }, S.activeWorkspace === w.id ? 'Attiva ✓' : 'Attiva'),
              h('button', { class: 'icon-btn', title: 'Elimina', html: ICON.trash, onclick: async () => {
                if (!(await confirmDialog(`Eliminare "${w.name}"?`, 'I servizi non verranno rimossi.', 'Elimina', true))) return;
                S.workspaces = S.workspaces.filter((x) => x.id !== w.id);
                if (S.activeWorkspace === w.id) setWorkspace(null);
                save(); renderSidebar(); rerender();
              } })),
            h('div', { class: 'chips' }, S.services.map((svc) => {
              const on = w.services.includes(svc.id);
              const chip = h('label', { class: `chip${on ? ' on' : ''}` }, h('input', { type: 'checkbox', checked: on, onchange: (e) => {
                if (e.target.checked) w.services = S.services.filter((x) => x.id === svc.id || w.services.includes(x.id)).map((x) => x.id);
                else w.services = w.services.filter((x) => x !== svc.id);
                chip.classList.toggle('on', e.target.checked);
                save();
                if (S.activeWorkspace === w.id) setWorkspace(w.id);
              } }), svc.name);
              return chip;
            })))),
          h('button', { class: 'btn primary', onclick: async () => {
            const name = await promptDialog('Nuova area di lavoro', 'Nome');
            if (!name) return;
            S.workspaces.push({ id: uid(), name, services: [] });
            save(); renderSidebar(); rerender();
          } }, h('span', { html: ICON.plus }), 'Nuova area di lavoro'),
        ];
      case 'security':
        return renderSecurity(rerender);
      case 'shortcuts': {
        const rows = [
          ['Ctrl+1 … 9', 'Apri il servizio n.'], ['Ctrl+Tab / Ctrl+Shift+Tab', 'Servizio successivo / precedente'],
          ['Ctrl+K', 'Ricerca rapida (servizi e comandi)'], ['Ctrl+N', 'Aggiungi servizio'], ['Ctrl+R', 'Ricarica servizio'],
          ['Ctrl+F', 'Trova nella pagina'], ['Ctrl+Shift+H', 'Home del servizio'], ['Alt+← / Alt+→', 'Indietro / Avanti'],
          ['Ctrl++ / Ctrl+- / Ctrl+0', 'Zoom'], ['Ctrl+Shift+N', 'Centro notifiche'], ['Ctrl+T', 'Mostra/nascondi attività'], ['Ctrl+Alt+0 … 9', 'Cambia area di lavoro'],
          ['Ctrl+Shift+M', 'Non disturbare'], ['Ctrl+Shift+L', 'Blocca'], ['Ctrl+,', 'Impostazioni'], ['Ctrl+Shift+I', 'DevTools del servizio'],
          ['Clic centrale su icona', 'Ricarica servizio'], ['F11', 'Schermo intero'],
        ];
        return [h('div', { class: 'section-title' }, 'Scorciatoie da tastiera'),
          h('table', { class: 'kbd-table' }, rows.map(([k, d]) => h('tr', {}, h('td', {}, /[+]|^F\d+$/.test(k) ? k.split(' ').map((p) => (/^[/…]$/.test(p) ? ` ${p} ` : h('kbd', {}, p))) : h('kbd', {}, k)), h('td', {}, d))))];
      }
      case 'sync':
        return renderSync(rerender);
      case 'backup':
        return [
          h('div', { class: 'section-title' }, 'Backup della configurazione'),
          h('p', { style: { color: 'var(--muted)', marginTop: 0 } }, 'Esporta servizi, aree di lavoro, attività e impostazioni in un file JSON. Le sessioni di accesso (cookie) e la password di blocco non vengono esportate.'),
          h('div', { class: 'row' },
            h('button', { class: 'btn primary', onclick: async () => { if (await api.exportConfig()) toast('Configurazione esportata'); } }, h('span', { html: ICON.download }), 'Esporta…'),
            h('button', { class: 'btn', onclick: async () => {
              if (!(await confirmDialog('Importare una configurazione?', 'Servizi e aree di lavoro attuali verranno sostituiti.', 'Importa', true))) return;
              const res = await api.importConfig();
              if (res.ok) { toast(`Importati ${res.count} servizi`); setTimeout(() => location.reload(), 600); } else if (res.error) toast(res.error, { error: true });
            } }, h('span', { html: ICON.upload }), 'Importa…')),
        ];
      case 'info': {
        const i = S.info || {};
        return [h('div', { class: 'about' }, h('div', { html: LOGO_SVG }), h('h2', {}, 'CONTROLLO.'),
          h('div', { style: { color: 'var(--muted)' } }, 'Tutti i tuoi servizi, un solo posto.'),
          h('table', {}, [['Versione', i.version], ['Electron', i.electron], ['Chromium', i.chrome], ['Node.js', i.node], ['Sistema', i.platform], ['Dati', i.userData]]
            .map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v || '–')))),
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '18px' } },
            h('button', { class: 'btn', onclick: () => api.openDevTools() }, h('span', { html: ICON.code }), 'Strumenti sviluppatore'),
            h('button', { class: 'btn', onclick: () => api.relaunch() }, h('span', { html: ICON.refresh }), 'Riavvia')))];
      }
      default:
        return [];
    }
  }

  function renderSecurity(rerender) {
    const err = h('div', { style: { color: 'var(--danger)', minHeight: '18px', fontSize: '13px' } });
    const pw1 = h('input', { type: 'password', placeholder: 'Nuova password (min. 4 caratteri)' });
    const pw2 = h('input', { type: 'password', placeholder: 'Ripeti la nuova password' });
    const cur = h('input', { type: 'password', placeholder: 'Password attuale' });
    const setPw = async () => {
      err.textContent = '';
      if (pw1.value !== pw2.value) { err.textContent = 'Le password non coincidono.'; return; }
      const res = await api.lock.set(pw1.value, cur.value);
      if (!res.ok) { err.textContent = res.error; return; }
      S.hasLock = true;
      renderTools();
      toast('Password di blocco salvata');
      rerender();
    };
    const removePw = async () => {
      err.textContent = '';
      const res = await api.lock.clear(cur.value);
      if (!res.ok) { err.textContent = res.error; return; }
      S.hasLock = false;
      renderTools();
      toast('Blocco rimosso');
      rerender();
    };
    return [
      h('div', { class: 'section-title' }, 'Blocco con password'),
      h('p', { style: { color: 'var(--muted)', marginTop: 0 } }, 'Blocca CONTROLLO. per nascondere chat e email quando ti allontani. I servizi restano connessi e le notifiche arrivano senza anteprima.'),
      h('div', { class: 'card pad form-grid' },
        S.hasLock ? cur : null, pw1, pw2, err,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', onclick: setPw }, S.hasLock ? 'Cambia password' : 'Imposta password'),
          S.hasLock ? h('button', { class: 'btn danger', onclick: removePw }, 'Rimuovi blocco') : null,
          S.hasLock ? h('button', { class: 'btn', onclick: lockNow }, h('span', { html: ICON.lock }), 'Blocca ora') : null)),
      h('div', { class: 'card' },
        sSelect('Blocco automatico', 'Dopo un periodo di inattività del PC.', 'autoLockMinutes',
          [[0, 'Mai'], [1, '1 minuto'], [5, '5 minuti'], [10, '10 minuti'], [15, '15 minuti'], [30, '30 minuti'], [60, '1 ora']], Number),
        sToggle('Blocca all\'avvio', null, 'lockOnStartup')),
    ];
  }

  // ================================================================ quick switcher (Ctrl+K)
  function openPalette() {
    if (locked) return;
    if ($('.palette-overlay')) return;
    const commands = [
      { label: 'Aggiungi servizio', icon: ICON.plus, fn: openAddService, meta: 'Ctrl+N' },
      { label: S.settings.dnd ? 'Disattiva Non disturbare' : 'Attiva Non disturbare', icon: ICON.bellOff, fn: toggleDnd, meta: 'Ctrl+Shift+M' },
      { label: 'Centro notifiche', icon: ICON.inbox, fn: toggleInbox, meta: 'Ctrl+Shift+N' },
      { label: 'Attività', icon: ICON.todo, fn: toggleTodos, meta: 'Ctrl+T' },
      { label: 'Sincronizza ora', icon: ICON.cloud, fn: () => openSettings('sync'), meta: 'Sync' },
      { label: 'Blocca CONTROLLO.', icon: ICON.lock, fn: lockNow, meta: 'Ctrl+Shift+L' },
      { label: 'Impostazioni', icon: ICON.gear, fn: () => openSettings(), meta: 'Ctrl+,' },
      { label: 'Ricarica servizio attivo', icon: ICON.refresh, fn: () => S.activeService && reloadService(S.activeService), meta: 'Ctrl+R' },
      { label: 'Tutti i servizi', icon: ICON.layers, fn: () => setWorkspace(null), meta: 'Area' },
      ...S.workspaces.map((w) => ({ label: `Area: ${w.name}`, icon: ICON.archive, fn: () => setWorkspace(w.id), meta: 'Area' })),
    ];
    const input = h('input', { type: 'text', placeholder: 'Vai a un servizio o esegui un comando…', autofocus: true });
    const list = h('ul');
    let items = [];
    let sel = 0;
    let close;
    const run = (it) => { close(); setTimeout(it.fn, 10); };
    const render = () => {
      const q = input.value.trim().toLowerCase();
      const svcs = S.services.filter((s) => !q || s.name.toLowerCase().includes(q) || s.url.toLowerCase().includes(q))
        .map((s) => ({ svc: s, label: s.name, fn: () => { if (!visibleServices().includes(s)) S.activeWorkspace = null; activate(s.id); }, meta: rt(s.id).unread.direct ? `${rt(s.id).unread.direct} non letti` : 'Servizio' }));
      const cmds = commands.filter((c) => !q || c.label.toLowerCase().includes(q));
      items = [...svcs, ...cmds];
      sel = clamp(sel, 0, Math.max(0, items.length - 1));
      list.replaceChildren(...items.map((it, i) => h('li', { class: i === sel ? 'sel' : '', onclick: () => run(it), onmousemove: () => { if (sel !== i) { sel = i; render(); } } },
        it.svc ? serviceIcon(it.svc) : h('span', { class: 'pi', html: it.icon }), it.label, h('span', { class: 'meta' }, it.meta || ''))));
      if (!items.length) list.append(h('li', { style: { color: 'var(--muted)' } }, 'Nessun risultato'));
      list.children[sel]?.scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', () => { sel = 0; render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); render(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
      else if (e.key === 'Enter' && items[sel]) run(items[sel]);
    });
    render();
    close = openModal({
      className: 'palette-overlay',
      body: h('div', { class: 'palette' }, input, list,
        h('div', { class: 'pal-foot' }, h('span', {}, '↑↓ per navigare'), h('span', {}, 'Invio per aprire'), h('span', {}, 'Esc per chiudere'))),
    });
    // la palette usa un contenitore proprio: rimuove lo stile della modale standard
    const modal = $('.palette-overlay .modal');
    if (modal) { modal.style.background = 'transparent'; modal.style.border = '0'; modal.style.boxShadow = 'none'; modal.style.width = 'min(600px, 100%)'; modal.querySelector('.modal-body').style.padding = '0'; }
  }

  // ================================================================ find in page
  function openFind() {
    const wv = activeWebview();
    if (!wv) return;
    $('#findbar').hidden = false;
    document.body.classList.add('has-findbar');
    const input = $('#find-input');
    input.focus();
    input.select();
  }
  function closeFind() {
    if ($('#findbar').hidden) return;
    $('#findbar').hidden = true;
    document.body.classList.remove('has-findbar');
    $('#find-count').textContent = '';
    for (const r of RT.values()) { try { r.wv?.stopFindInPage('clearSelection'); } catch { /* ignore */ } }
    activeWebview()?.focus();
  }
  function findNext(forward = true) {
    const wv = activeWebview();
    const text = $('#find-input').value;
    if (!wv) return;
    if (!text) { wv.stopFindInPage('clearSelection'); $('#find-count').textContent = ''; return; }
    wv.findInPage(text, { forward, findNext: true });
  }

  // ================================================================ todos
  function renderTodos() {
    const panel = $('#todos');
    const input = h('input', { id: 'todo-input', type: 'text', placeholder: 'Nuova attività… (Invio)' });
    const add = () => {
      const text = input.value.trim();
      if (!text) return;
      S.todos.unshift({ id: uid(), text, done: false, created: Date.now() });
      save();
      renderTodos();
      $('#todo-input').focus();
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    const open = S.todos.filter((t) => !t.done).length;
    const sorted = [...S.todos.filter((t) => !t.done), ...S.todos.filter((t) => t.done)];
    panel.replaceChildren(
      h('header', {}, h('h3', {}, 'Attività'), h('button', { class: 'icon-btn', title: 'Chiudi', html: ICON.x, onclick: toggleTodos })),
      h('div', { class: 'todo-add' }, input, h('button', { class: 'btn primary', onclick: add, title: 'Aggiungi', html: ICON.plus })),
      sorted.length ? h('ul', { class: 'todo-list' }, sorted.map((t) => h('li', { class: `todo-item${t.done ? ' done' : ''}` },
        h('input', { type: 'checkbox', checked: t.done, onchange: () => { t.done = !t.done; save(); renderTodos(); } }),
        h('span', { class: 'txt', ondblclick: async () => {
          const v = await promptDialog('Modifica attività', 'Testo', t.text);
          if (v) { t.text = v; save(); renderTodos(); }
        } }, t.text),
        h('button', { class: 'icon-btn', title: 'Elimina', html: ICON.trash, onclick: () => { S.todos = S.todos.filter((x) => x.id !== t.id); save(); renderTodos(); } }))))
        : h('div', { class: 'empty-hint' }, 'Nessuna attività. Annota qui le cose da fare mentre chatti.'),
      h('footer', {}, h('span', {}, `${open} da fare`),
        S.todos.some((t) => t.done) ? h('button', { class: 'btn', onclick: () => { S.todos = S.todos.filter((t) => !t.done); save(); renderTodos(); } }, 'Rimuovi completate') : null),
    );
  }

  // ================================================================ centro notifiche
  const INBOX_MAX = 500;
  const inboxUI = { query: '', filter: 'all', unreadOnly: false, built: false };

  function pruneHistory() {
    const days = Number(S.settings.notifHistoryDays) || 30;
    const min = Date.now() - days * 86400000;
    S.notifHistory = S.notifHistory.filter((n) => n.ts >= min && svcById(n.serviceId)).slice(0, INBOX_MAX);
  }

  function recordNotification(svc, n, suppressed) {
    if (!S.settings.notifHistory) return;
    const title = String(n.title || svc.name).slice(0, 200);
    const body = String(n.body || '').slice(0, 600);
    // alcuni servizi ripetono la stessa notifica: ignora i duplicati entro 10 secondi
    const dup = S.notifHistory.find((x) => x.serviceId === svc.id && x.title === title && x.body === body && Date.now() - x.ts < 10000);
    if (dup) return;
    const seen = svc.id === S.activeService && document.hasFocus() && !locked;
    S.notifHistory.unshift({ id: uid(), serviceId: svc.id, notifId: Number(n.id) || 0, title, body, ts: Date.now(), read: seen, suppressed });
    if (S.notifHistory.length > INBOX_MAX) S.notifHistory.length = INBOX_MAX;
    save();
    renderInbox();
  }

  function markInboxRead(pred) {
    let changed = false;
    for (const n of S.notifHistory || []) if (!n.read && pred(n)) { n.read = true; changed = true; }
    if (changed) { save(); renderInbox(); }
  }

  function renderInboxButton() {
    const btn = $('#inbox-btn');
    const unread = (S.notifHistory || []).filter((n) => !n.read).length;
    btn.replaceChildren(h('span', { html: ICON.inbox, style: { display: 'grid' } }), ...(unread ? [h('span', { class: 'side-count' }, unread > 99 ? '99+' : unread)] : []));
    btn.classList.toggle('accent', !!S.settings.inboxOpen);
    btn.title = `Centro notifiche${unread ? ` – ${unread} da leggere` : ''} (Ctrl+Shift+N)`;
  }

  function toggleInbox() {
    S.settings.inboxOpen = !S.settings.inboxOpen;
    if (S.settings.inboxOpen) S.settings.todosOpen = false;
    save();
    applyAppearance();
    if (S.settings.inboxOpen) { renderInbox(); setTimeout(() => $('#inbox-search')?.focus(), 30); }
  }

  function openFromInbox(n) {
    n.read = true;
    save();
    if (!svcById(n.serviceId)) return;
    if (!visibleServices().some((s) => s.id === n.serviceId)) S.activeWorkspace = null;
    activate(n.serviceId).then(() => {
      const r = rt(n.serviceId);
      if (n.notifId && r.wv && r.ready) { try { r.wv.send('notification-click', n.notifId); } catch { /* ignore */ } }
    });
    renderInbox();
  }

  function dayLabel(ts) {
    const d = new Date(ts);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const diff = Math.round((today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000);
    if (diff === 0) return 'Oggi';
    if (diff === 1) return 'Ieri';
    return d.toLocaleDateString(I18N.locale, { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function highlight(text, q) {
    if (!q) return [text];
    const out = [];
    const low = text.toLowerCase();
    let i = 0;
    let j;
    while ((j = low.indexOf(q, i)) !== -1) {
      out.push(text.slice(i, j), h('mark', { class: 'hl' }, text.slice(j, j + q.length)));
      i = j + q.length;
    }
    out.push(text.slice(i));
    return out;
  }

  function buildInbox() {
    const panel = $('#inbox');
    const search = h('input', { id: 'inbox-search', type: 'search', placeholder: 'Cerca nelle notifiche…', spellcheck: 'false' });
    search.addEventListener('input', () => { inboxUI.query = search.value.trim().toLowerCase(); renderInbox(); });
    search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (search.value) { search.value = ''; inboxUI.query = ''; renderInbox(); } else toggleInbox(); } });
    panel.replaceChildren(
      h('header', {}, h('h3', {}, 'Notifiche'),
        h('div', { class: 'hd-actions' },
          h('button', { class: 'icon-btn', title: 'Segna tutte come lette', html: ICON.checkAll, onclick: () => markInboxRead(() => true) }),
          h('button', { class: 'icon-btn', title: 'Svuota cronologia', html: ICON.trash, onclick: clearInbox }),
          h('button', { class: 'icon-btn', title: 'Chiudi', html: ICON.x, onclick: toggleInbox }))),
      h('div', { class: 'inbox-search' }, search),
      h('div', { class: 'inbox-filters', id: 'inbox-filters' }),
      h('ul', { class: 'inbox-list', id: 'inbox-list' }),
      h('footer', { id: 'inbox-foot' }),
    );
    inboxUI.built = true;
  }

  async function clearInbox() {
    if (!S.notifHistory.length) return;
    if (!(await confirmDialog('Svuotare la cronologia?', 'Tutte le notifiche salvate verranno eliminate.', 'Svuota', true))) return;
    S.notifHistory = [];
    save();
    renderInbox();
  }

  function renderInbox() {
    renderInboxButton();
    if (!S.settings.inboxOpen) return;
    if (!inboxUI.built) buildInbox();
    const all = S.notifHistory;
    const q = inboxUI.query;
    if (inboxUI.filter !== 'all' && inboxUI.filter !== 'unread' && !svcById(inboxUI.filter)) inboxUI.filter = 'all';

    // filtri: Tutte, Da leggere, poi i servizi che hanno notifiche
    const counts = new Map();
    for (const n of all) counts.set(n.serviceId, (counts.get(n.serviceId) || 0) + 1);
    const unreadCount = all.filter((n) => !n.read).length;
    const chip = (id, label, extra, n) => h('button', {
      class: `chip${inboxUI.filter === id ? ' on' : ''}`,
      onclick: () => { inboxUI.filter = id; renderInbox(); },
    }, extra, label, n != null ? h('span', { class: 'n' }, n) : null);
    $('#inbox-filters').replaceChildren(
      chip('all', 'Tutte', null, all.length),
      chip('unread', 'Da leggere', null, unreadCount),
      ...S.services.filter((s) => counts.has(s.id)).map((s) => chip(s.id, s.name, serviceIcon(s), counts.get(s.id))),
    );

    const list = all.filter((n) => {
      if (inboxUI.filter === 'unread' && n.read) return false;
      if (inboxUI.filter !== 'all' && inboxUI.filter !== 'unread' && n.serviceId !== inboxUI.filter) return false;
      if (q) {
        const svc = svcById(n.serviceId);
        if (!`${n.title}\n${n.body}\n${svc?.name || ''}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });

    const ul = $('#inbox-list');
    if (!list.length) {
      ul.replaceChildren(h('div', { class: 'empty-hint' }, all.length
        ? 'Nessuna notifica corrisponde ai filtri.'
        : (S.settings.notifHistory ? 'Qui trovi tutte le notifiche dei tuoi servizi, anche quelle arrivate in "Non disturbare".' : 'La cronologia delle notifiche è disattivata (Impostazioni › Notifiche).')));
    } else {
      const nodes = [];
      let lastDay = '';
      for (const n of list.slice(0, 300)) {
        const day = dayLabel(n.ts);
        if (day !== lastDay) { nodes.push(h('li', { class: 'inbox-day' }, day)); lastDay = day; }
        const svc = svcById(n.serviceId);
        const time = new Date(n.ts).toLocaleTimeString(I18N.locale, { hour: '2-digit', minute: '2-digit' });
        nodes.push(h('li', { class: `inbox-item${n.read ? '' : ' unread'}`, title: 'Apri nel servizio', onclick: () => openFromInbox(n) },
          svc ? serviceIcon(svc) : null,
          h('div', { class: 'ib-main' },
            h('div', { class: 'ib-top' }, h('span', { class: 'ib-title' }, ...highlight(n.title, q)), h('span', { class: 'ib-time' }, time)),
            h('div', { class: 'ib-svc' }, svc?.name || '', n.suppressed ? h('span', { class: 'ib-flag', title: 'Arrivata mentre le notifiche erano silenziate' }, '• silenziata') : null),
            n.body ? h('div', { class: 'ib-body' }, ...highlight(n.body, q)) : null),
          h('button', { class: 'icon-btn', title: 'Elimina', html: ICON.x, onclick: (e) => {
            e.stopPropagation();
            S.notifHistory = S.notifHistory.filter((x) => x.id !== n.id);
            save();
            renderInbox();
          } })));
      }
      ul.replaceChildren(...nodes);
    }
    $('#inbox-foot').replaceChildren(
      h('span', {}, unreadCount ? `${unreadCount} da leggere` : 'Tutto letto'),
      h('span', {}, `Conservate ${Number(S.settings.notifHistoryDays) || 30} giorni`),
    );
  }

  // ================================================================ sincronizzazione
  let lastRemoteSeen = '';
  let applyingRemote = false;

  async function applyRemoteConfig() {
    if (applyingRemote) return;
    applyingRemote = true;
    clearTimeout(saveTimer); // evita di sovrascrivere i dati appena scaricati
    const res = await api.sync.pull();
    if (res.ok) { toast('Configurazione aggiornata, ricarico…'); setTimeout(() => location.reload(), 500); }
    else { applyingRemote = false; toast(res.error || 'Sincronizzazione non riuscita', { error: true }); }
  }

  function onSyncRemote(info = {}) {
    const key = `${info.updatedAt}|${info.conflict}`;
    if (!info.updatedAt || key === lastRemoteSeen || applyingRemote) return;
    lastRemoteSeen = key;
    const when = new Date(info.updatedAt).toLocaleString(I18N.locale, { dateStyle: 'short', timeStyle: 'short' });
    if (!info.conflict) {
      toast(`Configurazione modificata su ${info.device || 'un altro PC'} (${when})`, { action: { label: 'Applica', fn: applyRemoteConfig }, duration: 20000 });
      return;
    }
    syncConflictDialog(info, when);
  }

  function syncConflictDialog(info, when) {
    if (locked) return;
    let close;
    const choose = async (fn) => { close(); await fn(); };
    close = openModal({
      title: 'Configurazione modificata su due PC',
      size: 'sm',
      body: [
        h('p', { style: { margin: '0 0 12px', color: 'var(--muted)' } },
          `Hai fatto modifiche qui, ma anche ${info.device || 'un altro PC'} ha aggiornato la configurazione (${when}). Quale vuoi tenere?`),
        h('div', { class: 'choice-grid' },
          h('button', { class: 'choice', onclick: () => choose(applyRemoteConfig) },
            h('b', {}, `Usa quella di ${info.device || 'altro PC'}`), h('span', {}, 'Le modifiche fatte su questo PC dall\'ultima sincronizzazione andranno perse.')),
          h('button', { class: 'choice', onclick: () => choose(async () => {
            const r = await api.sync.push();
            toast(r.ok ? 'Configurazione di questo PC inviata' : (r.error || 'Invio non riuscito'), { error: !r.ok });
          }) }, h('b', {}, 'Mantieni quella di questo PC'), h('span', {}, 'Sovrascrive la configurazione condivisa.'))),
      ],
    });
  }

  function renderSync(rerender) {
    const box = h('div', {}, h('div', { class: 'spinner' }));
    api.sync.status().then((st) => box.replaceChildren(...(st.enabled ? syncEnabledView(st, rerender) : syncSetupView(st, rerender))));
    return [
      h('div', { class: 'section-title' }, 'Sincronizzazione tra PC'),
      h('p', { style: { color: 'var(--muted)', marginTop: 0 } },
        'Tieni servizi, aree di lavoro, attività e impostazioni uguali su più computer. CONTROLLO. salva un file cifrato in una cartella sincronizzata (OneDrive, Google Drive, Dropbox o una cartella di rete) e lo legge dagli altri PC.'),
      box,
    ];
  }

  function syncSetupView(st, rerender) {
    let folder = st.suggestedFolder || '';
    const folderLabel = h('div', { class: 'sync-path' }, folder || 'Nessuna cartella scelta');
    const pw1 = h('input', { type: 'password', placeholder: 'Password di sincronizzazione (min. 8 caratteri)', autocomplete: 'new-password' });
    const pw2 = h('input', { type: 'password', placeholder: 'Ripeti la password', autocomplete: 'new-password' });
    const err = h('div', { style: { color: 'var(--danger)', minHeight: '18px', fontSize: '13px' } });
    const btn = h('button', { class: 'btn primary' }, h('span', { html: ICON.cloud }), 'Attiva sincronizzazione');

    const finish = (res) => {
      if (res.action === 'pulled') { toast('Configurazione importata dall\'altro PC, ricarico…'); setTimeout(() => location.reload(), 600); return; }
      toast('Sincronizzazione attiva');
      rerender();
    };
    const run = async (mode) => {
      err.textContent = '';
      if (!folder) { err.textContent = 'Scegli una cartella.'; return; }
      if (mode === 'auto' && pw1.value !== pw2.value) { err.textContent = 'Le password non coincidono.'; return; }
      btn.disabled = true;
      clearTimeout(saveTimer);
      const res = await api.sync.enable(folder, pw1.value, mode);
      btn.disabled = false;
      if (res.ok) { finish(res); return; }
      if (!res.needsChoice) { err.textContent = res.error || 'Errore'; return; }
      const r = res.remote || {};
      const when = r.updatedAt ? new Date(r.updatedAt).toLocaleString(I18N.locale, { dateStyle: 'short', timeStyle: 'short' }) : '';
      let close;
      close = openModal({
        title: 'Trovata una configurazione esistente',
        size: 'sm',
        body: [
          h('p', { style: { margin: '0 0 12px', color: 'var(--muted)' } },
            `In questa cartella c'è già la configurazione di ${r.device || 'un altro PC'}${when ? ` (${when})` : ''} con ${r.services ?? '?'} servizi.`),
          h('div', { class: 'choice-grid' },
            h('button', { class: 'choice', onclick: async () => { close(); const x = await api.sync.enable(folder, pw1.value, 'pull'); if (x.ok) finish(x); else err.textContent = x.error; } },
              h('b', {}, 'Usa quella (consigliato su un nuovo PC)'), h('span', {}, 'I servizi di questo PC vengono sostituiti. Dovrai solo rifare l\'accesso ai servizi.')),
            h('button', { class: 'choice', onclick: async () => { close(); const x = await api.sync.enable(folder, pw1.value, 'push'); if (x.ok) finish(x); else err.textContent = x.error; } },
              h('b', {}, 'Sostituiscila con quella di questo PC'), h('span', {}, 'La configurazione condivisa viene sovrascritta.'))),
        ],
      });
    };
    btn.addEventListener('click', () => run('auto'));

    return [
      h('div', { class: 'card pad form-grid' },
        h('div', { class: 'field' }, h('span', { class: 'label' }, 'Cartella condivisa'), folderLabel,
          h('div', { class: 'row', style: { marginTop: '8px' } },
            h('button', { class: 'btn', onclick: async () => { const f = await api.sync.chooseFolder(); if (f) { folder = f; folderLabel.textContent = f; } } }, 'Scegli cartella…')),
          h('div', { class: 'hint' }, 'Sugli altri PC scegli la stessa cartella (sincronizzata) e la stessa password.')),
        pw1, pw2, err,
        h('div', { class: 'row' }, btn)),
      h('div', { class: 'card pad' },
        h('div', { class: 'tr-desc', style: { lineHeight: 1.6 } },
          '✓ Sincronizzati: servizi, icone, aree di lavoro, attività, impostazioni.', h('br'),
          '✗ Non sincronizzati: accessi ai servizi (vanno rifatti su ogni PC), password di blocco, cronologia notifiche, avvio con Windows e Non disturbare.', h('br'),
          'Il file è cifrato (AES-256): senza la password nessuno può leggerlo, nemmeno dal cloud.')),
    ];
  }

  function syncEnabledView(st, rerender) {
    const when = st.lastSync ? new Date(st.lastSync).toLocaleString(I18N.locale, { dateStyle: 'short', timeStyle: 'short' }) : 'mai';
    const nowBtn = h('button', { class: 'btn primary', onclick: async () => {
      nowBtn.disabled = true;
      clearTimeout(saveTimer);
      const res = await api.sync.now();
      nowBtn.disabled = false;
      if (res.action === 'pulled') { toast('Configurazione aggiornata dall\'altro PC, ricarico…'); setTimeout(() => location.reload(), 600); return; }
      if (res.action === 'conflict') { syncConflictDialog(res.remote || {}, res.remote?.updatedAt ? new Date(res.remote.updatedAt).toLocaleString(I18N.locale) : ''); return; }
      if (!res.ok) toast(res.error || 'Sincronizzazione non riuscita', { error: true });
      else toast(res.action === 'pushed' ? 'Modifiche inviate' : 'Già tutto sincronizzato');
      rerender();
    } }, h('span', { html: ICON.refresh }), 'Sincronizza ora');
    return [
      h('div', { class: 'card' },
        h('div', { class: 'sync-status' },
          h('span', { class: `dot${st.error ? ' err' : ''}` }),
          h('div', { class: 'grow', style: { flex: 1 } },
            h('div', { class: 'tr-title' }, st.error ? 'Problema di sincronizzazione' : 'Sincronizzazione attiva'),
            h('div', { class: 'tr-desc' }, st.error || `Ultima sincronizzazione: ${when}${st.lastDevice && st.lastDevice !== st.device ? ` · ultimo aggiornamento da ${st.lastDevice}` : ''}`))),
        h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Cartella'), h('div', { class: 'sync-path' }, st.folder))),
        h('div', { class: 'toggle-row' }, h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Questo PC'), h('div', { class: 'tr-desc' }, st.device)))),
      h('p', { style: { color: 'var(--muted)', fontSize: '12.5px' } },
        'Le modifiche vengono inviate automaticamente dopo pochi secondi; quelle fatte su altri PC vengono applicate all\'avvio oppure ti viene chiesto se applicarle subito.'),
      h('div', { class: 'row' },
        nowBtn,
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog('Disattivare la sincronizzazione?', 'Questo PC smetterà di inviare e ricevere modifiche. Il file nella cartella condivisa non viene eliminato.', 'Disattiva', true))) return;
          await api.sync.disable();
          toast('Sincronizzazione disattivata');
          rerender();
        } }, 'Disattiva')),
    ];
  }

  // ================================================================ lock
  function lockNow() {
    if (!S.hasLock) {
      toast('Imposta prima una password di blocco', { action: { label: 'Imposta', fn: () => openSettings('security') }, duration: 5000 });
      return;
    }
    if (locked) return;
    locked = true;
    closeCtx();
    $('#modal-root').replaceChildren();
    closeFind();
    $('#app').classList.add('is-locked');
    $('#app').inert = true;
    for (const r of RT.values()) if (r.wv) r.wv.style.visibility = 'hidden';
    const err = h('div', { class: 'err' });
    const input = h('input', { type: 'password', placeholder: 'Password', autofocus: true });
    const card = h('div', { class: 'lock-card' }, h('div', { html: LOGO_SVG }), h('h2', {}, 'CONTROLLO. è bloccato'),
      h('p', {}, 'Inserisci la password per sbloccare'), input,
      h('button', { class: 'btn primary', onclick: () => tryUnlock() }, h('span', { html: ICON.unlock }), 'Sblocca'), err);
    const tryUnlock = async () => {
      if (!input.value) return;
      const ok = await api.lock.verify(input.value);
      if (ok) unlock();
      else {
        err.textContent = 'Password errata';
        input.value = '';
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });
    const ls = $('#lockscreen');
    ls.replaceChildren(card);
    ls.hidden = false;
    setTimeout(() => input.focus(), 50);
  }

  function unlock() {
    locked = false;
    $('#lockscreen').hidden = true;
    $('#lockscreen').replaceChildren();
    $('#app').classList.remove('is-locked');
    $('#app').inert = false;
    for (const r of RT.values()) if (r.wv) r.wv.style.visibility = '';
    if (S.activeService) activate(S.activeService);
  }

  // ================================================================ events
  function handleMenu(action, arg) {
    if (locked) return;
    const wv = activeWebview();
    const svc = svcById(S.activeService);
    switch (action) {
      case 'add-service': openAddService(); break;
      case 'quick-switch': openPalette(); break;
      case 'settings': openSettings(arg); break;
      case 'lock': lockNow(); break;
      case 'toggle-dnd': toggleDnd(); break;
      case 'next': cycle(1); break;
      case 'prev': cycle(-1); break;
      case 'service-index': activateIndex(Number(arg)); break;
      case 'workspace-index': setWorkspace(Number(arg) === 0 ? null : S.workspaces[Number(arg) - 1]?.id); break;
      case 'reload': if (svc) reloadService(svc.id); break;
      case 'home': if (wv && svc) wv.loadURL(svc.url); break;
      case 'back': if (wv?.canGoBack()) wv.goBack(); break;
      case 'forward': if (wv?.canGoForward()) wv.goForward(); break;
      case 'zoom-in': setZoom(0.1); break;
      case 'zoom-out': setZoom(-0.1); break;
      case 'zoom-reset': setZoom(0); break;
      case 'find': openFind(); break;
      case 'todos': toggleTodos(); break;
      case 'inbox': toggleInbox(); break;
      case 'service-devtools': wv?.openDevTools(); break;
      default: break;
    }
  }

  function bindEvents() {
    $('#ws-btn').addEventListener('click', workspaceMenu);
    $('#todo-btn').addEventListener('click', toggleTodos);
    $('#inbox-btn').addEventListener('click', toggleInbox);
    $('#dnd-btn').addEventListener('click', toggleDnd);
    $('#lock-btn').addEventListener('click', lockNow);
    $('#settings-btn').addEventListener('click', () => openSettings());
    $('#find-prev').innerHTML = ICON.up;
    $('#find-next').innerHTML = ICON.down;
    $('#find-close').innerHTML = ICON.x;
    $('#find-prev').addEventListener('click', () => findNext(false));
    $('#find-next').addEventListener('click', () => findNext(true));
    $('#find-close').addEventListener('click', closeFind);
    $('#find-input').addEventListener('input', () => {
      const wv = activeWebview();
      const t = $('#find-input').value;
      if (!wv) return;
      if (t) wv.findInPage(t); else { wv.stopFindInPage('clearSelection'); $('#find-count').textContent = ''; }
    });
    $('#find-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') findNext(!e.shiftKey);
      if (e.key === 'Escape') closeFind();
    });

    document.addEventListener('mousedown', (e) => { if (!e.target.closest('.ctx-menu')) closeCtx(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCtx(); });
    window.addEventListener('blur', closeCtx);
    window.addEventListener('resize', closeCtx);

    api.on('menu', handleMenu);
    api.on('lock', () => { if (S.hasLock) lockNow(); });
    api.on('activate-service', (id, notifId) => {
      if (locked || !svcById(id)) return;
      if (!visibleServices().some((s) => s.id === id)) S.activeWorkspace = null;
      activate(id).then(() => { const r = rt(id); if (notifId && r.wv && r.ready) r.wv.send('notification-click', notifId); });
    });
    api.on('sync-remote', onSyncRemote);
    // quando torni sulla finestra, le notifiche del servizio che stai guardando sono "lette"
    window.addEventListener('focus', () => { if (S.activeService && !locked) markInboxRead((n) => n.serviceId === S.activeService); });
    // aggiorna "Oggi/Ieri" e la pulizia delle vecchie notifiche
    setInterval(() => { const before = S.notifHistory.length; pruneHistory(); if (before !== S.notifHistory.length) save(); renderInbox(); }, 10 * 60 * 1000);
    api.on('window-focus', () => { if (!locked && !$('#modal-root').children.length && $('#findbar').hidden) activeWebview()?.focus(); });

    // Ibernazione automatica: i servizi "carica solo quando aperto" vengono ibernati dopo 30 min in background
    setInterval(() => {
      const now = Date.now();
      for (const svc of S.services) {
        const r = rt(svc.id);
        if (svc.hibernate && r.wv && svc.id !== S.activeService && r.lastActive && now - r.lastActive > 30 * 60 * 1000) {
          destroyWebview(svc.id);
          renderSidebar();
        }
      }
    }, 60 * 1000);
  }

  // ================================================================ boot
  async function init() {
    S = await api.getState();
    S.services = (S.services || []).filter((s) => s && s.id && s.url);
    S.workspaces = S.workspaces || [];
    S.todos = S.todos || [];
    S.notifHistory = Array.isArray(S.notifHistory) ? S.notifHistory.filter((n) => n && n.id && n.serviceId) : [];
    pruneHistory();
    if (S.activeWorkspace && !S.workspaces.some((w) => w.id === S.activeWorkspace)) S.activeWorkspace = null;

    I18N.init(S.settings.language || 'auto');
    applyAppearance();
    bindEvents();
    renderTodos();
    renderInbox();
    renderSidebar();

    if (S.hasLock && S.settings.lockOnStartup) lockNow();

    // carica i servizi attivi (quelli "su richiesta" restano ibernati)
    const vis = visibleServices();
    if (!S.activeService || !vis.some((s) => s.id === S.activeService)) S.activeService = vis[0]?.id || null;
    for (const svc of S.services) {
      if (!svc.enabled) continue;
      const loadNow = svc.id === S.activeService || (!svc.hibernate && (S.settings.keepWorkspacesLoaded || vis.includes(svc)));
      if (loadNow) createWebview(svc);
    }
    if (S.activeService) await activate(S.activeService);
    updateWelcome();
    updateTotals();
  }

  init().catch((err) => {
    console.error(err);
    document.body.append(h('pre', { style: { padding: '20px', color: 'red' } }, `Errore di avvio: ${err.stack || err}`));
  });
})();
