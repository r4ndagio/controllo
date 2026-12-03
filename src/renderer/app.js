'use strict';
/* global RECIPES */
// Rete di sicurezza: append/replaceChildren non devono mai mostrare "null", "undefined" o "false"
// come testo quando un elemento facoltativo manca (errore già capitato più volte).
for (const proto of [Element.prototype, DocumentFragment.prototype]) {
  for (const m of ['append', 'prepend', 'replaceChildren']) {
    const orig = proto[m];
    proto[m] = function (...nodes) { return orig.apply(this, nodes.filter((n) => n !== null && n !== undefined && n !== false)); };
  }
}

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
    spark: P('<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 1.7L21.5 17.5l-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z"/>'),
    inbox: P('<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>'),
    checkAll: P('<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>'),
    cloud: P('<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z"/>'),
    columns: P('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/>'),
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

  function flushState() {
    clearTimeout(saveTimer);
    saveTimer = null;
    api.saveState({
      settings: S.settings, services: S.services, workspaces: S.workspaces,
      activeWorkspace: S.activeWorkspace, activeService: S.activeService, todos: S.todos,
      notifHistory: S.notifHistory, feat: S.feat,
    });
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushState, 150);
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

  // icone dei servizi nativi (Material Icons, Apache 2.0)
  const NATIVE_ICONS = {
    mail: { hex: '6D5DFC', path: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z' },
    browser: { hex: '0EA5E9', path: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2s.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A7.99 7.99 0 0 1 5.08 16zm2.95-8H5.08a7.99 7.99 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2s.07-1.35.16-2h4.68c.09.65.16 1.32.16 2s-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2s-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z' },
  };
  const brandFor = (svc) => (window.BRAND_ICONS || {})[svc.recipe || svc.id] || NATIVE_ICONS[svc.kind || svc.recipe || svc.id] || null;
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
    if (style === 'favicon' || style === 'custom') el.classList.add('intrinsic-icon');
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
    const s = Math.min(size / (img.naturalWidth || size), size / (img.naturalHeight || size));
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
  // Tavolozze: superfici per il tema chiaro e scuro, barra laterale e colori principali suggeriti
  const PALETTES = [
    { id: 'default', name: 'CONTROLLO.', accent: '#6d5dfc', accent2: '#a855f7' },
    { id: 'graphite', name: 'Grafite', accent: '#3b82f6', accent2: '#6366f1', side: ['#18181b', '#0c0c0e'],
      light: ['#f3f4f6', '#ffffff', '#eef0f3', '#e3e5e9', '#111827', '#6b7280'], dark: ['#111214', '#1a1b1e', '#232428', '#2e3035', '#ececef', '#9a9ca5'] },
    { id: 'ocean', name: 'Oceano', accent: '#0ea5e9', accent2: '#2563eb', side: ['#0b2236', '#07131e'],
      light: ['#eef5fb', '#ffffff', '#e6f0f8', '#d5e3f0', '#0f1e2e', '#5b6f84'], dark: ['#0d1620', '#13202d', '#1a2a3a', '#24384b', '#e3eef8', '#8ea4b8'] },
    { id: 'forest', name: 'Foresta', accent: '#10b981', accent2: '#65a30d', side: ['#10261a', '#08130d'],
      light: ['#f1f6f2', '#ffffff', '#e8f0ea', '#d6e4d9', '#132018', '#5c7062'], dark: ['#0f1612', '#16201a', '#1d2a22', '#28392e', '#e4efe7', '#8fa596'] },
    { id: 'sunset', name: 'Tramonto', accent: '#f97316', accent2: '#e11d48', side: ['#2a1611', '#140a08'],
      light: ['#fbf4ef', '#ffffff', '#f5eae2', '#ecdccf', '#2a1a12', '#7c6458'], dark: ['#1a1210', '#231916', '#2d211d', '#3d2c26', '#f5e9e3', '#b39a8f'] },
    { id: 'rose', name: 'Rosa', accent: '#ec4899', accent2: '#a855f7', side: ['#2b1222', '#150810'],
      light: ['#fbf2f6', '#ffffff', '#f5e7ee', '#edd5e1', '#2a1220', '#7d5d6d'], dark: ['#1a1016', '#23161e', '#2d1d27', '#3e2936', '#f6e6ef', '#b596a6'] },
    { id: 'arctic', name: 'Artico', accent: '#5e81ac', accent2: '#88c0d0', side: ['#2e3440', '#242933'],
      light: ['#eceff4', '#ffffff', '#e5e9f0', '#d8dee9', '#2e3440', '#5e6a7f'], dark: ['#2e3440', '#3b4252', '#434c5e', '#4c566a', '#eceff4', '#a3adc2'] },
    { id: 'oled', name: 'Nero assoluto', accent: '#6d5dfc', accent2: '#a855f7', side: ['#15161d', '#000000'],
      dark: ['#000000', '#0b0b0d', '#141417', '#222227', '#ededf0', '#8d8f99'] },
  ];
  const FONTS = [
    ['system', 'Predefinito (Segoe UI)', null],
    ['bahnschrift', 'Bahnschrift – moderno', '"Bahnschrift", "Segoe UI", sans-serif'],
    ['calibri', 'Calibri – compatto', '"Calibri", "Segoe UI", sans-serif'],
    ['verdana', 'Verdana – molto leggibile', '"Verdana", "Segoe UI", sans-serif'],
    ['georgia', 'Georgia – con grazie', '"Georgia", "Times New Roman", serif'],
    ['mono', 'Cascadia – monospazio', '"Cascadia Code", "Consolas", monospace'],
  ];
  const paletteOf = (id) => PALETTES.find((p) => p.id === id) || PALETTES[0];
  const isHex = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);

  function hexToHsl(hex) {
    let [r, g, b] = rgbOf(hex).map((v) => v / 255);
    const max = Math.max(r, g, b); const min = Math.min(r, g, b);
    let hh = 0; let ss = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      ss = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hh *= 60;
    }
    return [hh, ss, l];
  }
  function hslToHex(hh, ss, l) {
    const k = (n) => (n + hh / 30) % 12;
    const a = ss * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return hexOf([f(0) * 255, f(8) * 255, f(4) * 255]);
  }
  /** secondo colore abbinato al principale (per i gradienti), se non scelto a mano */
  function autoAccent2(accent) {
    const p = PALETTES.find((x) => x.accent.toLowerCase() === accent.toLowerCase());
    if (p) return p.accent2;
    const [hh, ss, l] = hexToHsl(accent);
    return hslToHex((hh + 32) % 360, ss, Math.min(0.75, l + 0.04));
  }

  function themeCss(s) {
    const pal = paletteOf(s.palette);
    const vars = (arr) => (arr ? `--bg:${arr[0]};--surface:${arr[1]};--surface-2:${arr[2]};--border:${arr[3]};--text:${arr[4]};--muted:${arr[5]};` : '');
    let css = '';
    if (pal.light) css += `:root:not([data-theme="dark"]){${vars(pal.light)}}`;
    if (pal.dark) {
      const d = `${vars(pal.dark)}`;
      css += `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${d}}}:root[data-theme="dark"]{${d}}`;
    }
    // barra laterale: colore della tavolozza, del tema (chiara) o scelto a mano
    const sideVars = (bg) => {
      const light = luminance(bg) > 0.55;
      return `--side-bg:${bg};--side-text:${light ? '#3c4050' : '#c8cad6'};--side-strong:${light ? '#11131a' : '#ffffff'};`
        + `--side-hover:${light ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.07)'};--side-hover-2:${light ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.13)'};`
        + `--side-line:${light ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.04)'};--side-dash:${light ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.18)'};`;
    };
    if (s.sidebarColor === 'theme') {
      css += ':root{--side-bg:var(--surface);--side-text:var(--muted);--side-strong:var(--text);'
        + '--side-hover:color-mix(in srgb,var(--text) 7%,transparent);--side-hover-2:color-mix(in srgb,var(--text) 11%,transparent);'
        + '--side-line:var(--border);--side-dash:color-mix(in srgb,var(--text) 22%,transparent);}';
    } else if (isHex(s.sidebarColor)) {
      css += `:root{${sideVars(s.sidebarColor)}}`;
    } else if (pal.side) {
      css += `:root{${sideVars(pal.side[0])}}`;
      css += `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${sideVars(pal.side[1])}}}:root[data-theme="dark"]{${sideVars(pal.side[1])}}`;
    }
    const font = FONTS.find((f) => f[0] === s.font);
    if (font && font[2]) css += `:root{--font:${font[2]};}`;
    return css;
  }

  function applyAppearance() {
    const s = S.settings;
    const root = document.documentElement;
    if (s.theme === 'light' || s.theme === 'dark') root.dataset.theme = s.theme;
    else delete root.dataset.theme;
    const accent = isHex(s.accent) ? s.accent : '#6d5dfc';
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-2', isHex(s.accent2) ? s.accent2 : autoAccent2(accent));
    let style = document.getElementById('ctrl-theme');
    if (!style) { style = document.createElement('style'); style.id = 'ctrl-theme'; document.head.append(style); }
    const css = themeCss(s);
    if (style.textContent !== css) style.textContent = css;
    applyLayout();
    document.body.classList.toggle('icons-circle', s.iconShape === 'circle');
    document.body.classList.toggle('icons-rounded', s.iconShape === 'rounded');
    document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
    document.body.classList.toggle('icons-small', s.iconSize === 'small');
    document.body.classList.toggle('icons-large', s.iconSize === 'large');
    document.body.classList.toggle('show-labels', !!s.showLabels);
    $('#todos').hidden = !s.todosOpen;
    $('#inbox').hidden = !s.inboxOpen;
    renderTools();
  }

  // ---- disposizione: barra laterale a sinistra/destra/in alto/in basso; sugli schermi verticali
  // (finestra più alta che larga) può usare una posizione diversa, impostabile a parte
  function isPortrait() { return window.innerHeight > window.innerWidth * 1.05; }
  function effectiveSidePosition() {
    const s = S.settings;
    const base = ['left', 'right', 'top', 'bottom'].includes(s.sidebarPosition) ? s.sidebarPosition : 'left';
    if (!isPortrait()) return base;
    const p = s.portraitSidebar || 'top';
    return p === 'same' ? base : (['left', 'right', 'top', 'bottom'].includes(p) ? p : 'top');
  }
  function applyLayout() {
    const b = document.body;
    const pos = effectiveSidePosition();
    b.classList.toggle('portrait', isPortrait());
    b.classList.toggle('narrow', window.innerWidth < 1100);
    b.classList.toggle('side-right', pos === 'right');
    b.classList.toggle('bar-top', pos === 'top');
    b.classList.toggle('bar-bottom', pos === 'bottom');
    b.classList.toggle('side-horizontal', pos === 'top' || pos === 'bottom');
    $('#service-list')?.setAttribute('aria-orientation', pos === 'top' || pos === 'bottom' ? 'horizontal' : 'vertical');
    fitIcons();
  }
  const sideObserver = new ResizeObserver(() => {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    document.body.style.setProperty('--side-h', `${sb.offsetHeight}px`);
    document.body.style.setProperty('--side-w', `${sb.offsetWidth}px`);
  });
  queueMicrotask(() => { const sb = document.getElementById('sidebar'); if (sb) sideObserver.observe(sb); });
  let layoutTimer = null;
  window.addEventListener('resize', () => { clearTimeout(layoutTimer); layoutTimer = setTimeout(applyLayout, 80); });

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
    $('#update-btn').innerHTML = ICON.download;
    for (const [id, button] of [['inbox', '#inbox-btn'], ['tasks', '#todo-btn'], ['dnd', '#dnd-btn'], ['lock', '#lock-btn'], ['settings', '#settings-btn'], ['workspaces', '#ws-btn']]) $(button).hidden = sidebarHidden(id);
    renderUpdateBadge();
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
      item.classList.toggle('hibernated', svc.enabled && !r.wv && !detachedSet.has(svc.id));
      item.classList.toggle('detached', detachedSet.has(svc.id));
      item.classList.toggle('split-peer', !!split && (svc.id === split.a || svc.id === split.b) && svc.id !== S.activeService);
      const badge = badgeEl(svc, r.unread);
      if (badge) item.append(badge);
      const snooze = snoozedUntil(svc);
      if (!svc.notifications || snooze || svc.muteAudio) {
        item.append(h('span', {
          class: `mute-flag${snooze && svc.notifications ? ' snoozed' : ''}`,
          title: !svc.notifications ? 'Notifiche disattivate' : (snooze ? `Notifiche in pausa ${untilLabel(snooze)}` : 'Audio disattivato'),
          html: !svc.notifications || snooze ? ICON.bellOff : ICON.volumeX,
        }));
      }

      item.addEventListener('dragstart', (e) => { dragId = svc.id; item.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      item.addEventListener('dragend', () => { dragId = null; item.classList.remove('dragging'); list.querySelectorAll('.drop-before').forEach((n) => n.classList.remove('drop-before')); });
      item.addEventListener('dragover', (e) => { if (!dragId || dragId === svc.id) return; e.preventDefault(); list.querySelectorAll('.drop-before').forEach((n) => n.classList.remove('drop-before')); item.classList.add('drop-before'); });
      item.addEventListener('drop', (e) => { e.preventDefault(); if (dragId && dragId !== svc.id) moveService(dragId, svc.id); });
      list.append(item);
    });

    const add = h('button', { class: 'service-item add-item', hidden: sidebarHidden('add-service'), title: 'Aggiungi servizio (Ctrl+N)', onclick: openAddService },
      h('div', { class: 'svc-icon', html: ICON.plus }), h('span', { class: 'svc-label' }, 'Aggiungi'));
    add.addEventListener('dragover', (e) => { if (dragId) e.preventDefault(); });
    add.addEventListener('drop', (e) => { e.preventDefault(); if (dragId) moveService(dragId, null); });
    list.append(add);
    fitIcons();
  }

  // ---- icone che si rimpiccioliscono da sole quando i servizi non stanno nella barra
  let fitRaf = 0;
  function fitIcons() {
    cancelAnimationFrame(fitRaf);
    fitRaf = requestAnimationFrame(() => {
      const sb = $('#sidebar');
      const list = $('#service-list');
      if (!sb || !list) return;
      sb.style.removeProperty('--icon-size');
      if (S.settings.autoShrinkIcons === false) return;
      const base = parseFloat(getComputedStyle(sb).getPropertyValue('--icon-size')) || 40;
      const n = list.children.length;
      if (!n) return;
      const horizontal = document.body.classList.contains('side-horizontal');
      const labels = !!S.settings.showLabels;
      let size;
      if (horizontal) {
        const avail = list.clientWidth - 8;
        size = Math.floor((avail + 4) / n - 4 - (labels ? 26 : 8));
      } else {
        const avail = list.clientHeight - 12;
        size = Math.floor((avail + 6) / n - 6 - 6 - (labels ? 16 : 0));
      }
      if (size < base) sb.style.setProperty('--icon-size', `${Math.max(22, size)}px`);
    });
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
    if (detachedSet.has(svc.id)) return null; // aperto in una finestra separata
    const kind = serviceKind(svc);
    if (kind) return createNativeView(svc, kind);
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

    wv.addEventListener('focus', () => onViewFocus(svc.id));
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
    if (r.native) { try { r.native.destroy?.(); } catch (err) { console.warn(err); } r.native = null; }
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
    hideView();
    if (split && id !== split.a && id !== split.b) clearSplit(true);
    const r = rt(id);
    r.lastActive = Date.now();
    markInboxRead((n) => n.serviceId === id);
    if (svc.enabled && !r.wv) await createWebview(svc);
    for (const [sid, other] of RT) if (other.wv) other.wv.classList.toggle('active', sid === id || (!!split && (sid === split.a || sid === split.b)));
    document.querySelectorAll('.service-item').forEach((el) => el.classList.toggle('active', el.dataset.id === id));
    layoutSplit();
    renderSidebar();
    closeFind();
    updateStatus();
    updateLoadbar();
    updateWelcome();
    if (r.wv && !locked) setTimeout(() => { try { r.wv.focus(); } catch { /* ignore */ } }, 30);
    save();
    emit('service', id);
  }

  // ================================================================ vista affiancata e finestre separate
  let split = null; // { a, b }: due servizi visibili insieme
  const detachedSet = new Set(); // servizi aperti in una finestra separata

  function setSplit(a, b) {
    const sa = svcById(a);
    const sb = svcById(b);
    if (!sa || !sb || a === b) return;
    split = { a, b };
    Promise.all([createWebview(sa), createWebview(sb)]).then(() => activate(S.activeService === b ? b : a));
  }

  function clearSplit(skipActivate) {
    if (!split) return;
    split = null;
    layoutSplit();
    if (skipActivate !== true && S.activeService) activate(S.activeService);
  }

  function layoutSplit() {
    const box = $('#webviews');
    const on = !!split && !currentView;
    box.classList.toggle('split', on);
    box.style.setProperty('--split', `${(Number(S.settings.splitRatio) || 0.5) * 100}%`);
    for (const [sid, r] of RT) {
      if (!r.wv) continue;
      r.wv.classList.toggle('split-a', on && sid === split.a);
      r.wv.classList.toggle('split-b', on && sid === split.b);
      r.wv.classList.toggle('split-focus', on && sid === S.activeService);
    }
    let div = $('#split-divider');
    if (on && !div) { div = createSplitDivider(); box.append(div); }
    if (div) div.hidden = !on;
    document.querySelectorAll('.service-item').forEach((el) => el.classList.toggle('split-peer',
      on && (el.dataset.id === split.a || el.dataset.id === split.b) && el.dataset.id !== S.activeService));
  }

  function createSplitDivider() {
    const div = h('div', { id: 'split-divider', class: 'split-divider', title: 'Trascina per ridimensionare · doppio clic per centrare' },
      h('button', { class: 'split-close', title: 'Chiudi vista affiancata', html: ICON.x, onclick: (e) => { e.stopPropagation(); clearSplit(); } }));
    div.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.split-close')) return;
      e.preventDefault();
      const box = $('#webviews');
      const rect = box.getBoundingClientRect();
      box.classList.add('resizing');
      div.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const ratio = clamp((ev.clientX - rect.left) / rect.width, 0.2, 0.8);
        S.settings.splitRatio = Math.round(ratio * 1000) / 1000;
        box.style.setProperty('--split', `${ratio * 100}%`);
      };
      const up = () => { box.classList.remove('resizing'); div.removeEventListener('pointermove', move); save(); };
      div.addEventListener('pointermove', move);
      div.addEventListener('pointerup', up, { once: true });
      div.addEventListener('pointercancel', up, { once: true });
    });
    div.addEventListener('dblclick', () => { S.settings.splitRatio = 0.5; save(); layoutSplit(); });
    return div;
  }

  /** in vista affiancata, il servizio su cui fai clic diventa quello "attivo" (Ctrl+F, Ctrl+R, zoom…) */
  function onViewFocus(id) {
    if (!split || (id !== split.a && id !== split.b) || S.activeService === id) return;
    S.activeService = id;
    document.querySelectorAll('.service-item').forEach((el) => el.classList.toggle('active', el.dataset.id === id));
    markInboxRead((n) => n.serviceId === id);
    layoutSplit();
    save();
  }

  async function detachService(svc) {
    if (split && (split.a === svc.id || split.b === svc.id)) clearSplit(true);
    const r = rt(svc.id);
    let url = svc.url;
    try { if (r.wv && r.ready) url = r.wv.getURL() || svc.url; } catch { /* ignore */ }
    const ok = await api.detachService(svc.id, {
      url, name: svc.name, zoom: svc.zoom, muteAudio: svc.muteAudio, darkMode: svc.darkMode, customCss: svc.customCss,
    });
    if (!ok) { toast('Impossibile aprire la finestra', { error: true }); return; }
    destroyWebview(svc.id);
    detachedSet.add(svc.id);
    renderSidebar();
    updateStatus();
  }

  function onDetachedClosed(id) {
    if (!detachedSet.delete(id)) return;
    const svc = svcById(id);
    rt(id).unread = { direct: 0, indirect: 0 };
    updateServiceBadge(id);
    updateTotals();
    if (svc && svc.enabled) {
      createWebview(svc).then(() => { if (S.activeService === id && !currentView) activate(id); else renderSidebar(); });
    } else renderSidebar();
    updateStatus();
  }

  function onDetachedMsg(id, channel, payload) {
    const svc = svcById(id);
    if (!svc || !detachedSet.has(id)) return;
    const r = rt(id);
    if (channel === 'unread') {
      const u = payload || {};
      r.unread = { direct: clamp(Number(u.direct) || 0, 0, 99999), indirect: clamp(Number(u.indirect) || 0, 0, 99999) };
      updateServiceBadge(id);
      updateTotals();
    } else if (channel === 'notification') {
      onServiceNotification(svc, payload || {});
    }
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
    if (detachedSet.has(svc.id)) {
      card = h('div', { class: 'status-card' }, serviceIcon(svc), h('h2', {}, `${svc.name} è in una finestra separata`),
        h('p', {}, 'Le notifiche e i messaggi non letti continuano ad arrivare qui.'),
        h('div', { class: 'row', style: { justifyContent: 'center' } },
          h('button', { class: 'btn primary', onclick: () => api.focusDetached(svc.id) }, h('span', { html: ICON.external }), 'Mostra finestra'),
          h('button', { class: 'btn', onclick: () => api.attachService(svc.id) }, 'Riporta qui')));
    } else if (!svc.enabled) {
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
      h('button', { class: 'btn', onclick: () => runCommand('app-tour') }, 'Tutorial interattivo'),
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

  // ---- regole di notifica (VIP, parole chiave, parole da silenziare) e pausa per servizio
  const foldText = (v) => String(v || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  function ruleTerms(key) {
    const list = S.settings.notifRules && Array.isArray(S.settings.notifRules[key]) ? S.settings.notifRules[key] : [];
    return list.map((x) => foldText(x).trim()).filter((x) => x.length >= 2);
  }

  /** 'mute' | 'vip' | 'keyword' | null – le parole da silenziare hanno la precedenza */
  function matchRule(n) {
    const title = foldText(n.title);
    const body = foldText(n.body);
    const text = `${title}\n${body}`;
    if (ruleTerms('mute').some((w) => text.includes(w))) return 'mute';
    // nelle chat di gruppo il mittente è spesso all'inizio del testo ("Mario: ciao")
    const colon = body.indexOf(':');
    const sender = colon > 0 && colon <= 80 ? body.slice(0, colon) : '';
    if (ruleTerms('vip').some((w) => title.includes(w) || sender.includes(w))) return 'vip';
    if (ruleTerms('keywords').some((w) => text.includes(w))) return 'keyword';
    return null;
  }

  const snoozedUntil = (svc) => (Number(svc?.snoozeUntil) > Date.now() ? Number(svc.snoozeUntil) : 0);

  /** "fino alle 14:30" / "fino a domani alle 08:00" */
  function untilLabel(ts) {
    const d = new Date(ts);
    const time = d.toLocaleTimeString(I18N.locale, { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? `fino alle ${time}` : `fino a domani alle ${time}`;
  }

  function nextMorning() {
    const d = new Date();
    d.setHours(8, 0, 0, 0);
    if (d.getTime() <= Date.now() + 60000) d.setDate(d.getDate() + 1);
    return d.getTime();
  }

  function snoozeService(svc, until) {
    if (until) svc.snoozeUntil = until; else delete svc.snoozeUntil;
    save();
    renderSidebar();
    toast(until ? `${svc.name}: notifiche in pausa ${untilLabel(until)}` : `${svc.name}: notifiche riattivate`);
  }

  function expireSnoozes() {
    let changed = false;
    for (const svc of S.services) if (svc.snoozeUntil && !snoozedUntil(svc)) { delete svc.snoozeUntil; changed = true; }
    if (changed) { save(); renderSidebar(); }
  }

  function onServiceNotification(svc, n) {
    const s = S.settings;
    if (!svc.enabled) return;
    const rule = matchRule(n);
    const breakthrough = rule === 'vip' || rule === 'keyword';
    const dndBlocks = s.dnd && svc.priorityNotifications !== true;
    const suppressed = !!(!s.notifications || !svc.notifications || rule === 'mute' || ((dndBlocks || snoozedUntil(svc)) && !breakthrough));
    recordNotification(svc, n, suppressed, rule);
    emit('notification', { service: svc, notification: n, suppressed, rule });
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
  function toggleDnd(quiet) {
    S.settings.dnd = !S.settings.dnd;
    save();
    renderTools();
    if (quiet !== true) toast(S.settings.dnd ? 'Non disturbare attivato' : 'Non disturbare disattivato');
    emit('dnd', !!S.settings.dnd);
  }

  function toggleTodos() {
    S.settings.todosOpen = !S.settings.todosOpen;
    if (S.settings.todosOpen) { S.settings.inboxOpen = false; closePanel(); }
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
      { label: 'Notifiche prioritarie', icon: ICON.bell, checked: svc.priorityNotifications === true, fn: () => { svc.priorityNotifications = svc.priorityNotifications !== true; save(); } },
      ...(snoozedUntil(svc)
        ? [{ label: 'Riprendi le notifiche', icon: ICON.bell, fn: () => snoozeService(svc, 0) }]
        : [{ label: 'Pausa notifiche per 1 ora', icon: ICON.zzz, fn: () => snoozeService(svc, Date.now() + 3600000) },
          { label: 'Pausa notifiche fino alle 8:00', icon: ICON.zzz, fn: () => snoozeService(svc, nextMorning()) }]),
      { label: svc.muteAudio ? 'Riattiva audio' : 'Disattiva audio', icon: svc.muteAudio ? ICON.volume : ICON.volumeX, fn: () => { svc.muteAudio = !svc.muteAudio; applyLiveConfig(svc); save(); renderSidebar(); } },
      { label: 'Tema scuro forzato', icon: ICON.moon, checked: svc.darkMode, fn: () => { svc.darkMode = !svc.darkMode; applyLiveConfig(svc); save(); } },
      '-',
      r.wv
        ? { label: 'Iberna (libera memoria)', icon: ICON.zzz, fn: () => hibernate(svc) }
        : { label: 'Risveglia', icon: ICON.bolt, fn: () => activate(svc.id) },
      { label: svc.enabled ? 'Disattiva servizio' : 'Attiva servizio', icon: ICON.power, fn: () => toggleEnabled(svc) },
      ...(split && (split.a === svc.id || split.b === svc.id)
        ? [{ label: 'Chiudi vista affiancata', icon: ICON.x, fn: () => clearSplit() }]
        : (svc.id !== S.activeService && svc.enabled && S.activeService && !detachedSet.has(svc.id) && !detachedSet.has(S.activeService)
          ? [{ label: 'Affianca al servizio aperto', icon: ICON.columns, fn: () => setSplit(S.activeService, svc.id) }] : [])),
      ...(!serviceKind(svc) && svc.enabled
        ? [detachedSet.has(svc.id)
          ? { label: 'Riporta nella finestra principale', icon: ICON.home, fn: () => api.attachService(svc.id) }
          : { label: 'Apri in finestra separata', icon: ICON.external, fn: () => detachService(svc) }] : []),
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
  let releaseStatus, releaseProgress, releaseProgressText, closeReleaseProgress, paintUpdateControls;
  const updateBusy = (data) => data?.phase === 'downloading' || data?.phase === 'installing';
  const updateExplanation = 'CONTROLLO. scaricherà l’aggiornamento e si riavvierà al termine.';

  function renderUpdateBadge() {
    const button = $('#update-btn');
    const version = releaseStatus?.update?.version;
    button.hidden = !version || sidebarHidden('updates');
    if (version) {
      button.title = `${I18N.tr('Aggiornamento disponibile')}: ${version}`;
      button.setAttribute('aria-label', button.title);
    }
  }

  function applyUpdateStatus(status, reveal = false) {
    if (!status) return;
    const wasBusy = updateBusy(releaseStatus);
    releaseStatus = status;
    renderUpdateBadge();
    paintUpdateControls?.(status);
    if (updateBusy(status)) {
      if ((!wasBusy || reveal) && !closeReleaseProgress && !locked) {
        releaseProgress = h('progress', { max: '100', value: 0, 'aria-label': 'Avanzamento aggiornamento' });
        releaseProgressText = h('p', { role: 'status' });
        closeReleaseProgress = openModal({ title: 'Aggiornamento di CONTROLLO.', size: 'sm',
          body: h('div', { class: 'update-progress' }, releaseProgressText, releaseProgress),
          onClose: () => { closeReleaseProgress = null; } });
      }
      if (releaseProgress) {
        releaseProgress.value = status.progress || 0;
        releaseProgressText.textContent = status.phase === 'installing' ? I18N.tr('Installazione in corso…')
          : `${I18N.tr('Download in corso…')} ${status.progress || 0}%`;
      }
    } else if (wasBusy) {
      closeReleaseProgress?.();
      if (status.phase === 'failed') toast('Aggiornamento non riuscito. Riprova o apri la pagina della release.', { error: true });
    }
  }

  async function startReleaseInstall(update) {
    if (!update || updateBusy(releaseStatus) || locked) return;
    if (!update.installable) { api.openExternal(update.url); return; }
    try {
      applyUpdateStatus(await api.installUpdate(update.version));
    } catch { toast('Aggiornamento non riuscito. Riprova o apri la pagina della release.', { error: true }); }
  }

  function openSidebarUpdate() {
    if (locked) return;
    if (updateBusy(releaseStatus)) { applyUpdateStatus(releaseStatus, true); return; }
    closeSettings?.();
    openSettings('info');
  }

  function renderUpdateControls() {
    const status = h('div', { role: 'status' });
    const checkedAt = h('small', { class: 'hint' });
    const updateButton = h('button', { class: 'btn primary', hidden: true });
    const pageButton = h('button', { class: 'btn', hidden: true }, 'Pagina della release');
    const description = h('p', { class: 'hint update-restart-hint', hidden: true }, updateExplanation);
    const check = h('button', { class: 'btn', disabled: true }, 'Controlla aggiornamenti');
    const messages = {
      idle: 'Controlla se è disponibile una nuova versione.',
      unsupported: 'Il controllo degli aggiornamenti è disponibile su Windows.',
      current: 'Hai già la versione più recente.',
      available: 'Nuova versione',
      error: 'Controllo non riuscito. Riprova tra poco.',
    };
    function render(data) {
      if (!data) return;
      status.textContent = I18N.tr(data.phase === 'failed' ? 'Aggiornamento non riuscito. Riprova o apri la pagina della release.' : messages[data.result]);
      if (data.result === 'available' && data.phase !== 'failed') status.textContent += `: ${data.update.version}`;
      checkedAt.textContent = data.checkedAt
        ? `${I18N.tr('Ultimo controllo')}: ${new Date(data.checkedAt).toLocaleString(I18N.locale)}` : '';
      check.disabled = data.result === 'unsupported' || updateBusy(data);
      updateButton.hidden = !data.update;
      updateButton.disabled = updateBusy(data);
      updateButton.textContent = I18N.tr(data.update?.installable ? 'Aggiorna ora' : 'Scarica aggiornamento');
      updateButton.onclick = data.update ? () => startReleaseInstall(data.update) : null;
      pageButton.hidden = !data.update?.installable;
      description.hidden = !data.update?.installable;
      pageButton.onclick = data.update ? () => api.openExternal(data.update.url) : null;
    }
    const failed = () => render({ result: 'error' });
    paintUpdateControls = render;
    if (releaseStatus) render(releaseStatus);
    else api.updateStatus().then(applyUpdateStatus, failed);
    check.onclick = async () => {
      check.disabled = true;
      status.textContent = I18N.tr('Controllo in corso…');
      try { applyUpdateStatus(await api.checkUpdates()); } catch { failed(); }
    };
    return h('div', { class: 'card update-controls' }, status, checkedAt, description,
      h('div', { class: 'row' }, check, updateButton, pageButton));
  }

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
    setTimeout(() => {
      if (!closed && !document.body.classList.contains('tour-active')) (box.querySelector('[autofocus]') || box.querySelector('input, select, textarea, button.primary'))?.focus();
    }, 30);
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
    const search = h('input', { type: 'search', placeholder: `Cerca tra ${RECIPES.length} servizi…`, autofocus: true });
    const chips = h('div', { class: 'catalog-chips' });
    let close;
    let catFilter = null;
    const pick = (rec) => { close(); openServiceEditor(null, rec); };
    const fold = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const order = window.RECIPE_CATEGORIES || [];
    const allCats = [...new Set(RECIPES.map((r) => r.category))].sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
    const matches = (r, q) => !q || [r.name, r.id, r.kw, r.category, I18N.tr(r.category), I18N.tr(r.name)].some((t) => fold(t).includes(q));
    const visible = () => {
      const q = fold(search.value.trim());
      return RECIPES.filter((r) => matches(r, q) && (q || !catFilter || r.category === catFilter));
    };
    const renderChips = () => {
      const q = search.value.trim();
      chips.hidden = !!q;
      chips.replaceChildren(
        h('button', { class: `chip${catFilter ? '' : ' on'}`, onclick: () => { catFilter = null; render(); } }, 'Tutti'),
        ...allCats.map((c) => h('button', { class: `chip${catFilter === c ? ' on' : ''}`, onclick: () => { catFilter = catFilter === c ? null : c; render(); } }, c)),
      );
    };
    const render = () => {
      renderChips();
      const recs = visible();
      const cats = allCats.filter((c) => recs.some((r) => r.category === c));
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
        const first = visible()[0];
        if (first && search.value.trim()) pick(first);
      }
    });
    render();
    close = openModal({ title: 'Aggiungi un servizio', size: 'lg', body: [h('div', { class: 'catalog-search' }, search, chips), results] });
    return close;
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
      }, h('span', { class: `svc-icon full${id === 'favicon' || id === 'custom' || id === 'upload' ? ' intrinsic-icon' : ''}` }, src ? h('img', { src, alt: '', draggable: 'false' }) : extra), h('span', { class: 'lbl' }, label));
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
      h('div', { class: 'field', hidden: !!rec?.kind }, h('label', {}, 'Indirizzo (URL)'), url,
        h('div', { class: 'hint' }, rec?.needsUrl ? 'Inserisci l\'indirizzo del tuo team o server.' : 'Puoi cambiarlo per usare un indirizzo diverso (es. workspace specifico).')),
      h('div', { class: 'field' },
        h('span', { class: 'label' }, 'Icona'),
        picker,
        h('div', { class: 'row', style: { marginTop: '10px', alignItems: 'center' } },
          h('span', { class: 'hint', style: { margin: 0 } }, 'Colore'), swatchRow, fileIn),
        h('div', { class: 'hint' }, 'Puoi caricare PNG, SVG, WebP, GIF o JPEG (max 1 MB). Le immagini mantengono le proporzioni e la trasparenza originale.')),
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
        toggle('Notifiche prioritarie', 'Ricevi le notifiche di questo servizio anche in Non disturbare.', 'priorityNotifications'),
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
      if (rec?.kind) draft.url = rec.url; // servizi nativi: nessun indirizzo da inserire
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
    { id: 'sidebar', label: 'Barra laterale', icon: ICON.layers },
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

  let closeSettings;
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
    closeSettings = openModal({ title: 'Impostazioni', size: 'lg', body: h('div', { class: 'settings' }, nav, pane) });
    return closeSettings;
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

  function ruleRow(label, desc, key, example) {
    const current = S.settings.notifRules && Array.isArray(S.settings.notifRules[key]) ? S.settings.notifRules[key] : [];
    const area = h('textarea', {
      class: 'rule-input', rows: '3', spellcheck: 'false', 'data-no-i18n': '',
      placeholder: `${I18N.tr('Es.')} ${example}`,
      onchange: (e) => {
        const list = [...new Set(e.target.value.split(/\r?\n/).map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 200);
        S.settings.notifRules = { ...(S.settings.notifRules || {}), [key]: list };
        e.target.value = list.join('\n');
        save();
      },
    });
    area.value = current.join('\n');
    return h('div', { class: 'rule-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), h('div', { class: 'tr-desc' }, desc)),
      area);
  }

  function sSelect(label, desc, key, options, parse = (v) => v) {
    return h('div', { class: 'toggle-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
      h('select', { onchange: (e) => setSetting(key, parse(e.target.value)) },
        options.map(([v, l]) => h('option', { value: String(v), selected: String(S.settings[key]) === String(v) }, l))));
  }

  const APPEARANCE_DEFAULTS = {
    theme: 'system', palette: 'default', accent: '#6d5dfc', accent2: '', sidebarColor: '', sidebarPosition: 'left', portraitSidebar: 'top',
    iconSize: 'normal', iconShape: 'squircle', showLabels: false, autoShrinkIcons: true, font: 'system', uiScale: 1, reduceMotion: false,
  };

  function renderAppearance(rerender) {
    const s = S.settings;
    const row = (label, desc, ...ctrl) => h('div', { class: 'toggle-row' },
      h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null), ...ctrl);
    const swatchRow = (current, colors, onPick) => {
      const picker = h('input', { type: 'color', value: isHex(current) ? current : colors[0], oninput: (e) => onPick(e.target.value, false), onchange: (e) => onPick(e.target.value, true) });
      return h('div', { class: 'swatches' }, colors.map((c) => h('button', {
        class: `swatch${String(current).toLowerCase() === c ? ' on' : ''}`, type: 'button', title: c, style: { background: c }, onclick: () => onPick(c, true),
      })), picker);
    };

    // tavolozze con anteprima
    const palGrid = h('div', { class: 'palette-grid' }, PALETTES.map((p) => {
      const l = p.light || ['#f4f5f9', '#ffffff', '#f0f1f6', '#e2e4ec', '#171923', '#6b7085'];
      const d = p.dark || ['#14151b', '#1c1d26', '#242632', '#2f3140', '#e9eaf2', '#9497aa'];
      const side = p.side || ['#15161d', '#0e0f14'];
      const half = (c, sb) => h('span', { class: 'pal-half', style: { background: c[0] } },
        h('span', { class: 'pal-side', style: { background: sb } }),
        h('span', { class: 'pal-card', style: { background: c[1], borderColor: c[3] } },
          h('span', { class: 'pal-line', style: { background: c[4] } }), h('span', { class: 'pal-line short', style: { background: c[5] } }),
          h('span', { class: 'pal-btn', style: { background: `linear-gradient(135deg, ${p.accent}, ${p.accent2})` } })));
      return h('button', {
        type: 'button', class: `palette-opt${(s.palette || 'default') === p.id ? ' on' : ''}`,
        onclick: () => { Object.assign(S.settings, { palette: p.id, accent: p.accent, accent2: '' }); setSetting('palette', p.id); rerender(); },
      }, h('span', { class: 'pal-preview' }, p.light || !p.dark ? half(l, side[0]) : null, half(d, side[1])), h('span', { class: 'pal-name' }, p.name));
    }));

    const accentColors = ['#6d5dfc', '#3b82f6', '#0ea5e9', '#14b8a6', '#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#64748b'];
    const sideMode = s.sidebarColor === 'theme' ? 'theme' : isHex(s.sidebarColor) ? 'custom' : 'palette';
    const sidePicker = h('input', {
      type: 'color', value: isHex(s.sidebarColor) ? s.sidebarColor : (paletteOf(s.palette).side || ['#15161d'])[0], hidden: sideMode !== 'custom',
      oninput: (e) => setSetting('sidebarColor', e.target.value),
    });
    const scale = Number(s.uiScale) || 1;

    return [
      h('div', { class: 'section-title' }, 'Tema'),
      h('div', { class: 'card' },
        sSelect('Modalità', 'Chiara, scura o automatica come Windows.', 'theme', [['system', 'Come il sistema'], ['light', 'Chiaro'], ['dark', 'Scuro']]),
        h('div', { class: 'appearance-block' }, h('div', { class: 'tr-title' }, 'Tavolozza'), palGrid)),

      h('div', { class: 'section-title' }, 'Colori'),
      h('div', { class: 'card' },
        row('Colore principale', 'Pulsanti, selezioni e indicatori.', swatchRow(s.accent || '#6d5dfc', accentColors, (c, done) => { S.settings.accent2 = S.settings.accent2 || ''; setSetting('accent', c); if (done) rerender(); })),
        row('Colore secondario', isHex(s.accent2) ? 'Usato nei gradienti.' : 'Abbinato automaticamente al colore principale.',
          h('div', { class: 'row' },
            isHex(s.accent2) ? h('button', { class: 'btn', onclick: () => { setSetting('accent2', ''); rerender(); } }, 'Automatico') : null,
            h('input', { type: 'color', value: isHex(s.accent2) ? s.accent2 : autoAccent2(isHex(s.accent) ? s.accent : '#6d5dfc'), oninput: (e) => setSetting('accent2', e.target.value), onchange: () => rerender() })))),

      h('div', { class: 'section-title' }, 'Barra laterale'),
      h('div', { class: 'card' },
        row('Colore', null, h('div', { class: 'row' },
          h('select', { onchange: (e) => {
            const v = e.target.value;
            setSetting('sidebarColor', v === 'palette' ? '' : v === 'theme' ? 'theme' : sidePicker.value);
            rerender();
          } }, [['palette', 'Come la tavolozza'], ['theme', 'Come le finestre (chiara/scura)'], ['custom', 'Personalizzato']].map(([v, l]) => h('option', { value: v, selected: sideMode === v }, l))),
          sidePicker)),
        sSelect('Posizione', null, 'sidebarPosition', [['left', 'A sinistra'], ['right', 'A destra'], ['top', 'In alto'], ['bottom', 'In basso']]),
        sSelect('Posizione su schermo verticale', 'Quando la finestra è più alta che larga (monitor ruotato). In alto o in basso lascia più spazio in larghezza ai servizi.', 'portraitSidebar',
          [['top', 'In alto'], ['bottom', 'In basso'], ['same', 'Come sopra'], ['left', 'A sinistra'], ['right', 'A destra']]),
        sSelect('Dimensione icone', null, 'iconSize', [['small', 'Piccole'], ['normal', 'Normali'], ['large', 'Grandi']]),
        sSelect('Forma icone', null, 'iconShape', [['squircle', 'Squircle'], ['rounded', 'Quadrate arrotondate'], ['circle', 'Rotonde']]),
        sToggle('Mostra i nomi dei servizi', null, 'showLabels', () => renderSidebar()),
        sToggle("Rimpicciolisci le icone se non c'è spazio", 'Con tanti servizi le icone diventano più piccole, così restano tutte visibili senza scorrere.', 'autoShrinkIcons', () => fitIcons())),

      h('div', { class: 'section-title' }, 'Testo e dimensioni'),
      h('div', { class: 'card' },
        sSelect('Carattere', null, 'font', FONTS.map(([v, l]) => [v, l])),
        row('Dimensione dell\'interfaccia', 'Ingrandisce barre, menu e finestre di CONTROLLO. (non le pagine dei servizi: per quelle usa Ctrl + / Ctrl -).',
          h('select', { onchange: (e) => setSetting('uiScale', Number(e.target.value)) },
            [0.9, 1, 1.1, 1.25, 1.4, 1.6].map((z) => h('option', { value: String(z), selected: Math.abs(scale - z) < 0.01 }, `${Math.round(z * 100)}%`)))),
        sToggle('Riduci le animazioni', 'Niente transizioni ed effetti di movimento.', 'reduceMotion')),

      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: async () => {
        if (!(await confirmDialog('Ripristinare l\'aspetto predefinito?', 'Tema, colori, barra laterale e caratteri tornano come all\'inizio.', 'Ripristina'))) return;
        Object.assign(S.settings, APPEARANCE_DEFAULTS);
        setSetting('theme', 'system');
        renderSidebar();
        rerender();
      } }, h('span', { html: ICON.refresh }), 'Ripristina aspetto predefinito')),
    ];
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
      case 'sidebar': {
        const entries = [
          ...FX.views.filter((view) => view.sidebar).sort((a, b) => (a.order ?? 50) - (b.order ?? 50)),
          ...FX.panels,
          { id: 'inbox', title: 'Centro notifiche' }, { id: 'tasks', title: 'Attività' },
          { id: 'dnd', title: 'Non disturbare' }, { id: 'lock', title: 'Blocca' },
          { id: 'workspaces', title: 'Aree di lavoro' }, { id: 'add-service', title: 'Aggiungi servizio' },
          { id: 'settings', title: 'Impostazioni' }, { id: 'updates', title: 'Aggiornamenti' },
        ];
        return [
          h('div', { class: 'section-title' }, 'Funzioni nella barra laterale'),
          h('p', { class: 'hint' }, 'Scegli quali pulsanti mostrare. Le funzioni restano disponibili dai comandi e dalle scorciatoie.'),
          h('div', { class: 'card' }, entries.map((entry) => CTRL.ui.toggleRow(entry.title, null, !sidebarHidden(entry.id), (visible) => {
            const hidden = new Set(hiddenSidebarEntries());
            if (visible) hidden.delete(entry.id); else hidden.add(entry.id);
            setSetting('hiddenSidebarEntries', [...hidden]);
            renderSidebar();
            renderFeatureButtons();
          }))),
          h('button', { class: 'btn', onclick: () => { setSetting('hiddenSidebarEntries', []); renderSidebar(); renderFeatureButtons(); rerender(); } }, 'Ripristina pulsanti'),
        ];
      }
      case 'notifications':
        return [
          h('div', { class: 'section-title' }, 'Notifiche'),
          h('div', { class: 'card' },
            sToggle('Abilita notifiche', null, 'notifications'),
            sToggle('Non disturbare', 'Silenzia le notifiche dei servizi senza priorità.', 'dnd'),
            sToggle('Mostra anteprima del messaggio', 'Se disattivato le notifiche non mostrano mittente e testo.', 'notificationPreview'),
            sToggle('Notifiche silenziose', 'Nessun suono di sistema.', 'notificationsSilent')),
          h('div', { class: 'section-title' }, 'Regole'),
          h('p', { class: 'hint' }, 'Una voce per riga. Maiuscole e accenti non contano. Per mettere in pausa un singolo servizio, fai clic destro sulla sua icona.'),
          h('div', { class: 'card' },
            ruleRow('Contatti VIP', 'Le notifiche di questi mittenti arrivano anche in Non disturbare e con il servizio in pausa. Scrivi il nome come appare nelle notifiche.', 'vip', 'Mario Rossi'),
            ruleRow('Parole chiave importanti', 'Le notifiche che contengono queste parole arrivano anche in Non disturbare e con il servizio in pausa.', 'keywords', 'urgente'),
            ruleRow('Parole da silenziare', 'Le notifiche che contengono queste parole non vengono mostrate, ma restano nel Centro notifiche. Hanno la precedenza sulle altre regole.', 'mute', 'newsletter')),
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
      case 'appearance':
        return renderAppearance(rerender);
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
          ['Ctrl++ / Ctrl+- / Ctrl+0', 'Zoom'], ['Ctrl+Shift+N', 'Centro notifiche'], ['Ctrl+T', 'Mostra/nascondi attività'],
          ['Ctrl+Shift+O', 'Oggi'], ['Ctrl+Shift+E', 'Note'], ['Ctrl+Shift+A', 'Assistente AI'], ['Ctrl+Shift+V', 'Cronologia appunti'], ['Ctrl+Shift+F', 'Focus'],
          ['Ctrl+Alt+Space', 'Appunto rapido (da qualsiasi programma)'], ['Ctrl+Alt+0 … 9', 'Cambia area di lavoro'],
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
          renderUpdateControls(),
          h('table', {}, [['Versione', i.version], ['Electron', i.electron], ['Chromium', i.chrome], ['Node.js', i.node], ['Sistema', i.platform], ['Dati', i.userData]]
            .map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v || '–')))),
          h('div', { class: 'row', style: { justifyContent: 'center', marginTop: '18px' } },
            h('button', { class: 'btn', onclick: () => { closeSettings?.(); runCommand('app-tour'); } }, 'Tutorial interattivo'),
            h('button', { class: 'btn', onclick: () => api.openDevTools() }, h('span', { html: ICON.code }), 'Strumenti sviluppatore'),
            h('button', { class: 'btn', onclick: () => api.relaunch() }, h('span', { html: ICON.refresh }), 'Riavvia')))];
      }
      default: {
        const tab = FX.settingsTabs.find((t) => t.id === id);
        if (!tab) return [];
        try { return tab.render(rerender) || []; } catch (err) { console.error(err); return [h('div', { class: 'empty-hint' }, String(err.message || err))]; }
      }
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
      ...FX.views.filter((v) => v.title).map((v) => ({ label: v.title, icon: v.icon || ICON.home, fn: () => showView(v.id), meta: v.shortcut || '' })),
      ...FX.panels.map((p) => ({ label: p.title, icon: p.icon || ICON.layers, fn: () => togglePanel(p.id), meta: p.shortcut || '' })),
      ...FX.commands.map((c) => ({ label: c.label, icon: c.icon || ICON.bolt, fn: c.run, meta: c.shortcut || '', keywords: c.keywords || '' })),
    ];
    const input = h('input', { type: 'text', placeholder: 'Cerca servizi, notifiche, note, comandi…', autofocus: true, spellcheck: 'false' });
    const list = h('ul');
    let items = [];
    let found = []; // risultati delle ricerche (notifiche, attività, funzioni aggiuntive)
    let sel = 0;
    let close;
    let seq = 0;
    const run = (it) => { close(); setTimeout(it.fn, 10); };
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const render = () => {
      const q = norm(input.value.trim());
      const svcs = S.services.filter((s) => !q || norm(s.name).includes(q) || norm(s.url).includes(q))
        .map((s) => ({ svc: s, label: s.name, fn: () => { if (!visibleServices().includes(s)) S.activeWorkspace = null; activate(s.id); }, meta: rt(s.id).unread.direct ? `${rt(s.id).unread.direct} non letti` : 'Servizio' }));
      const cmds = commands.filter((c) => !q || norm(I18N.tr(c.label)).includes(q) || norm(c.label).includes(q) || norm(c.keywords).includes(q));
      items = [...svcs.slice(0, q ? 8 : 50), ...cmds.slice(0, q ? 8 : 50), ...(q ? found : [])];
      sel = clamp(sel, 0, Math.max(0, items.length - 1));
      let lastGroup = null;
      const rows = [];
      items.forEach((it, i) => {
        if (it.group && it.group !== lastGroup) { rows.push(h('li', { class: 'pal-group' }, it.group)); }
        lastGroup = it.group || null;
        const icon = it.svc ? serviceIcon(it.svc) : (it.iconEl || h('span', { class: 'pi', html: it.icon || ICON.search }));
        rows.push(h('li', { class: i === sel ? 'sel' : '', 'data-i': i, onclick: () => run(it), onmousemove: () => { if (sel !== i) { sel = i; highlightSel(); } } },
          icon, h('span', { class: 'pal-text' }, h('span', { class: 'pal-label' }, it.label), it.sub ? h('span', { class: 'pal-sub', 'data-no-i18n': '' }, it.sub) : null),
          h('span', { class: 'meta' }, it.meta || '')));
      });
      list.replaceChildren(...rows);
      if (!items.length) list.append(h('li', { style: { color: 'var(--muted)' } }, 'Nessun risultato'));
      highlightSel();
    };
    const highlightSel = () => {
      list.querySelectorAll('li[data-i]').forEach((li) => li.classList.toggle('sel', Number(li.dataset.i) === sel));
      list.querySelector('li.sel')?.scrollIntoView({ block: 'nearest' });
    };
    let searchTimer = null;
    const search = () => {
      clearTimeout(searchTimer);
      const raw = input.value.trim();
      const q = norm(raw);
      const my = ++seq;
      if (q.length < 2) { found = []; return; }
      searchTimer = setTimeout(async () => {
        const providers = [...BUILTIN_SEARCH, ...FX.searchProviders];
        const results = await Promise.all(providers.map(async (p) => {
          try {
            const res = (await p.search(raw, q)) || [];
            return res.slice(0, p.limit || 6).map((r) => ({
              group: p.label, label: r.title, sub: r.subtitle, meta: r.meta || '', icon: r.icon, iconEl: r.iconEl,
              svc: r.service, fn: r.run || (() => {}),
            }));
          } catch (err) { console.warn('[search]', p.id, err); return []; }
        }));
        if (my !== seq) return;
        found = results.flat();
        render();
      }, 120);
    };
    input.addEventListener('input', () => { sel = 0; search(); render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, items.length - 1); highlightSel(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); highlightSel(); e.preventDefault(); }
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

  function recordNotification(svc, n, suppressed, rule) {
    if (!S.settings.notifHistory) return;
    const title = String(n.title || svc.name).slice(0, 200);
    const body = String(n.body || '').slice(0, 600);
    // alcuni servizi ripetono la stessa notifica: ignora i duplicati entro 10 secondi
    const dup = S.notifHistory.find((x) => x.serviceId === svc.id && x.title === title && x.body === body && Date.now() - x.ts < 10000);
    if (dup) return;
    const seen = svc.id === S.activeService && document.hasFocus() && !locked;
    S.notifHistory.unshift({ id: uid(), serviceId: svc.id, notifId: Number(n.id) || 0, title, body, ts: Date.now(), read: seen, suppressed, ...(rule ? { rule } : {}) });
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
    if (S.settings.inboxOpen) { S.settings.todosOpen = false; closePanel(); }
    save();
    applyAppearance();
    if (S.settings.inboxOpen) { renderInbox(); setTimeout(() => $('#inbox-search')?.focus(), 30); }
  }

  function openFromInbox(n) {
    n.read = true;
    save();
    if (!svcById(n.serviceId)) return;
    if (detachedSet.has(n.serviceId)) { api.focusDetached(n.serviceId, n.notifId); renderInbox(); return; }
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

  function inboxFlag(n) {
    if (n.rule === 'vip') return h('span', { class: 'ib-flag rule', title: 'Mittente nei contatti VIP' }, '• VIP');
    if (n.rule === 'keyword') return h('span', { class: 'ib-flag rule', title: 'Contiene una parola chiave importante' }, '• parola chiave');
    if (n.rule === 'mute') return h('span', { class: 'ib-flag', title: 'Silenziata da una regola di notifica' }, '• silenziata da una regola');
    return n.suppressed ? h('span', { class: 'ib-flag', title: 'Arrivata mentre le notifiche erano silenziate' }, '• silenziata') : null;
  }

  function notificationAiMenu(n, e) {
    const svc = svcById(n.serviceId);
    const source = {
      kind: 'notification', service: svc?.name || '', from: n.title, date: new Date(n.ts).toLocaleString(I18N.locale),
      text: n.body || n.title, onOpen: () => openFromInbox(n),
    };
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(r.left, r.bottom + 4, [
      { label: 'Crea attività con l\'AI', icon: ICON.todo, fn: () => emit('custom:ai:act', { action: 'tasks', source }) },
      { label: 'Proponi una risposta', icon: ICON.spark, fn: () => emit('custom:ai:act', { action: 'reply', source }) },
    ]);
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
      const hasAi = FX.features.some((f) => f.id === 'ai');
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
            h('div', { class: 'ib-svc' }, svc?.name || '', inboxFlag(n)),
            n.body ? h('div', { class: 'ib-body' }, ...highlight(n.body, q)) : null),
          hasAi ? h('button', { class: 'icon-btn ib-ai', title: 'Assistente AI', html: ICON.spark, onclick: (e) => { e.stopPropagation(); notificationAiMenu(n, e); } }) : null,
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
    closeReleaseProgress?.();
    $('#modal-root').replaceChildren();
    closeFind();
    $('#app').classList.add('is-locked');
    $('#app').inert = true;
    for (const r of RT.values()) if (r.wv) r.wv.style.visibility = 'hidden';
    api.setLocked(true);
    emit('lock', true);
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
    api.setLocked(false);
    emit('lock', false);
    if (currentView) showView(currentView);
    else if (S.activeService) activate(S.activeService);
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
      case 'back':
      case 'forward':
        if (!wv) break;
        if (wv.tagName === 'WEBVIEW') { try { api.navService(wv.getWebContentsId(), action); } catch { /* ignore */ } }
        else if (action === 'back') wv.goBack(); else wv.goForward(); // servizi nativi
        break;
      case 'zoom-in': setZoom(0.1); break;
      case 'zoom-out': setZoom(-0.1); break;
      case 'zoom-reset': setZoom(0); break;
      case 'find': openFind(); break;
      case 'todos': toggleTodos(); break;
      case 'inbox': toggleInbox(); break;
      case 'service-devtools': wv?.openDevTools(); break;
      case 'command': runCommand(arg); break;
      default: break;
    }
  }

  function bindEvents() {
    $('#ws-btn').addEventListener('click', workspaceMenu);
    $('#update-btn').addEventListener('click', openSidebarUpdate);
    $('#sidebar').addEventListener('contextmenu', (event) => {
      if (locked || event.target.closest('.service-item:not(.add-item)')) return;
      event.preventDefault();
      showMenu(event.clientX, event.clientY, [{ label: 'Personalizza la barra laterale', icon: ICON.gear, fn: () => openSettings('sidebar') }]);
    });
    api.on('updates:status', applyUpdateStatus);
    api.on('updates:prepare', () => {
      emit('update:prepare');
      flushState();
      api.updatePrepared();
    });
    api.updateStatus().then(applyUpdateStatus, () => {});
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
    api.on('detached-msg', onDetachedMsg);
    api.on('detached-closed', onDetachedClosed);
    api.on('activate-service', (id, notifId) => {
      if (locked || !svcById(id)) return;
      if (detachedSet.has(id)) { api.focusDetached(id, notifId); return; }
      if (!visibleServices().some((s) => s.id === id)) S.activeWorkspace = null;
      activate(id).then(() => { const r = rt(id); if (notifId && r.wv && r.ready) r.wv.send('notification-click', notifId); });
    });
    api.on('sync-remote', onSyncRemote);
    // quando torni sulla finestra, le notifiche del servizio che stai guardando sono "lette"
    window.addEventListener('focus', () => { if (S.activeService && !locked) markInboxRead((n) => n.serviceId === S.activeService); });
    // aggiorna "Oggi/Ieri" e la pulizia delle vecchie notifiche
    setInterval(expireSnoozes, 30 * 1000);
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

  // ================================================================ funzioni aggiuntive (host)
  // Ogni funzione vive in src/renderer/features/<nome>.js (+ .css facoltativo) e usa window.CTRL.
  const FX = {
    features: [], views: [], panels: [], commands: [], searchProviders: [], settingsTabs: [],
    widgets: [], serviceTypes: new Map(), listeners: {},
  };
  let currentView = null;
  let openPanelId = null;

  function emit(evt, payload) {
    for (const cb of FX.listeners[evt] || []) { try { cb(payload); } catch (err) { console.error(`[evento ${evt}]`, err); } }
  }

  function serviceKind(svc) {
    const kind = svc.kind || recipeOf(svc)?.kind;
    return kind && FX.serviceTypes.has(kind) ? kind : null;
  }

  // ---- servizi nativi (non pagine web): stessa interfaccia minima di una webview
  function createNativeView(svc, kind) {
    const r = rt(svc.id);
    const el = document.createElement('div');
    el.className = 'service-view native-view';
    el.dataset.id = svc.id;
    el.tabIndex = -1;
    el.addEventListener('focusin', () => onViewFocus(svc.id));
    let inst = {};
    Object.assign(el, {
      reload: () => inst.reload?.(),
      loadURL: () => inst.home?.(),
      getURL: () => inst.getURL?.() || svc.url,
      setZoomFactor: (z) => { el.style.zoom = String(z || 1); },
      setAudioMuted: (m) => inst.setMuted?.(m),
      send: () => {},
      openDevTools: () => inst.openDevTools?.() ?? api.openDevTools(),
      findInPage: (t, o) => inst.find?.(t, o),
      stopFindInPage: () => inst.stopFind?.(),
      canGoBack: () => !!inst.canGoBack?.(),
      goBack: () => inst.goBack?.(),
      canGoForward: () => !!inst.canGoForward?.(),
      goForward: () => inst.goForward?.(),
    });
    r.wv = el;
    r.ready = true;
    r.status = 'ready';
    $(`.service-item[data-id="${CSS.escape(svc.id)}"]`)?.classList.remove('hibernated');
    $('#webviews').append(el);
    const ctx = {
      service: () => svcById(svc.id),
      isActive: () => S.activeService === svc.id && !currentView,
      activate: () => activate(svc.id),
      setUnread: (direct = 0, indirect = 0) => {
        r.unread = { direct: clamp(Number(direct) || 0, 0, 99999), indirect: clamp(Number(indirect) || 0, 0, 99999) };
        updateServiceBadge(svc.id);
        updateTotals();
      },
      notify: (n) => { const s = svcById(svc.id); if (s) onServiceNotification(s, { id: 0, ...n }); },
      setError: (msg) => { r.status = msg ? 'error' : 'ready'; r.error = msg || null; if (S.activeService === svc.id) updateStatus(); },
      saveService: (patch) => { const s = svcById(svc.id); if (s) { Object.assign(s, patch); save(); } },
    };
    try {
      inst = FX.serviceTypes.get(kind).create(el, ctx) || {};
    } catch (err) {
      console.error(err);
      ctx.setError(String(err.message || err));
    }
    r.native = inst;
    return el;
  }

  // ---- viste a tutto schermo (es. "Oggi")
  function showView(id) {
    const v = FX.views.find((x) => x.id === id);
    if (!v || locked) return;
    if (currentView && currentView !== id) hideView(true);
    currentView = id;
    if (!v.container) {
      v.container = h('section', { class: 'feat-view', id: `view-${id}` });
      $('#content').append(v.container);
      try { v.render(v.container); } catch (err) { console.error(err); }
    }
    v.container.hidden = false;
    for (const other of RT.values()) other.wv?.classList.remove('active');
    document.querySelectorAll('.service-item').forEach((el) => el.classList.remove('active'));
    $('#service-status').hidden = true;
    $('#welcome').hidden = true;
    closeFind();
    layoutSplit();
    renderFeatureButtons();
    try { v.onShow?.(v.container); } catch (err) { console.error(err); }
    emit('view', id);
  }

  function hideView(switching) {
    if (!currentView) return;
    const v = FX.views.find((x) => x.id === currentView);
    currentView = null;
    if (v?.container) v.container.hidden = true;
    try { v?.onHide?.(); } catch (err) { console.error(err); }
    if (switching !== true) { renderFeatureButtons(); updateWelcome(); }
  }

  // ---- pannelli laterali (come Attività e Centro notifiche)
  function togglePanel(id) {
    if (openPanelId === id) { closePanel(); return; }
    const p = FX.panels.find((x) => x.id === id);
    if (!p) return;
    closePanel();
    if (S.settings.todosOpen || S.settings.inboxOpen) { S.settings.todosOpen = false; S.settings.inboxOpen = false; save(); applyAppearance(); }
    if (!p.container) {
      p.container = h('aside', { class: `todos feat-panel ${p.className || ''}`, id: `panel-${id}` });
      $('#app').insertBefore(p.container, $('#inbox'));
      try { p.render(p.container); } catch (err) { console.error(err); }
    }
    p.container.hidden = false;
    openPanelId = id;
    renderFeatureButtons();
    try { p.onShow?.(p.container); } catch (err) { console.error(err); }
  }

  function closePanel() {
    if (!openPanelId) return;
    const p = FX.panels.find((x) => x.id === openPanelId);
    openPanelId = null;
    if (p?.container) p.container.hidden = true;
    try { p?.onHide?.(); } catch (err) { console.error(err); }
    renderFeatureButtons();
  }

  const hiddenSidebarEntries = () => Array.isArray(S?.settings?.hiddenSidebarEntries) ? S.settings.hiddenSidebarEntries : [];
  const sidebarHidden = (id) => hiddenSidebarEntries().includes(id);

  function renderFeatureButtons() {
    const top = $('#side-top');
    if (top) {
      top.replaceChildren(...FX.views.filter((v) => v.sidebar).sort((x, y) => (x.order ?? 50) - (y.order ?? 50)).map((v) => {
        const b = h('button', { 'data-sidebar-feature': v.id, hidden: sidebarHidden(v.id), class: `side-btn view-btn${currentView === v.id ? ' active' : ''}`, title: I18N.tr(v.title) + (v.shortcut ? ` (${v.shortcut})` : ''), html: v.icon || ICON.home, onclick: () => (currentView === v.id && S.activeService ? activate(S.activeService) : showView(v.id)) });
        const n = v.badge?.();
        if (n) b.append(h('span', { class: 'side-count' }, n > 99 ? '99+' : n));
        return b;
      }));
    }
    const tools = $('#side-tools');
    if (tools) {
      tools.querySelectorAll('.feat-tool').forEach((b) => b.remove());
      const anchor = $('#inbox-btn');
      for (const p of FX.panels) {
        const b = h('button', { 'data-sidebar-feature': p.id, hidden: sidebarHidden(p.id), class: `side-btn feat-tool${openPanelId === p.id ? ' accent' : ''}`, title: I18N.tr(p.title) + (p.shortcut ? ` (${p.shortcut})` : ''), html: p.icon || ICON.layers, onclick: () => togglePanel(p.id) });
        const n = p.badge?.();
        if (n) b.append(h('span', { class: 'side-count' }, n > 99 ? '99+' : n));
        tools.insertBefore(b, anchor);
      }
    }
  }

  function runCommand(id) {
    const c = FX.commands.find((x) => x.id === id);
    if (c && !locked) { try { c.run(); } catch (err) { console.error(err); } }
  }

  function addTodo(text, extra = {}) {
    const t = String(text || '').trim();
    if (!t) return null;
    const todo = { id: uid(), text: t, done: false, created: Date.now(), ...extra };
    S.todos.unshift(todo);
    save();
    renderTodos();
    return todo;
  }

  // ---- ricerca universale: fonti predefinite
  const BUILTIN_SEARCH = [
    {
      id: 'notifications', label: 'Notifiche', limit: 5,
      search: (_raw, q) => S.notifHistory.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(q)).map((n) => {
        const svc = svcById(n.serviceId);
        return { title: n.title, subtitle: n.body, service: svc, meta: new Date(n.ts).toLocaleDateString(I18N.locale, { day: 'numeric', month: 'short' }), run: () => openFromInbox(n) };
      }),
    },
    {
      id: 'todos', label: 'Attività', limit: 5,
      search: (_raw, q) => S.todos.filter((t) => t.text.toLowerCase().includes(q)).map((t) => ({
        title: t.text, icon: ICON.todo, meta: t.done ? '✓' : '', run: () => { if (!S.settings.todosOpen) toggleTodos(); },
      })),
    },
  ];

  // ---- caricamento dei file delle funzioni
  async function loadFeatures() {
    let list = { scripts: [], styles: [] };
    try { list = await api.features(); } catch (err) { console.warn('[features]', err); }
    for (const href of list.styles) document.head.append(h('link', { rel: 'stylesheet', href }));
    for (const src of list.scripts) {
      await new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => { console.error(`[feature] impossibile caricare ${src}`); resolve(); };
        document.body.append(s);
      });
    }
    renderFeatureButtons();
  }

  const reg = (list) => (def) => {
    if (!def || !def.id) throw new Error('id mancante');
    const i = list.findIndex((x) => x.id === def.id);
    if (i >= 0) list.splice(i, 1, def); else list.push(def);
    return def;
  };

  /** API pubblica per le funzioni aggiuntive */
  window.CTRL = Object.freeze({
    version: 1,
    // registrazione
    registerFeature: reg(FX.features),
    registerView: (def) => { reg(FX.views)(def); renderFeatureButtons(); return def; },
    registerPanel: (def) => { reg(FX.panels)(def); renderFeatureButtons(); return def; },
    registerCommand: reg(FX.commands),
    registerSearchProvider: reg(FX.searchProviders),
    registerSettingsTab: (def) => {
      reg(FX.settingsTabs)(def);
      const at = SETTINGS_TABS.findIndex((t) => t.id === 'backup');
      if (!SETTINGS_TABS.some((t) => t.id === def.id)) SETTINGS_TABS.splice(at < 0 ? SETTINGS_TABS.length : at, 0, { id: def.id, label: def.label, icon: def.icon || ICON.sliders });
      return def;
    },
    registerWidget: reg(FX.widgets),
    registerServiceType: (def) => { if (def?.type) FX.serviceTypes.set(def.type, def); return def; },
    widgets: () => FX.widgets.slice(),
    // eventi: notification, service, view, dnd, lock, ready, todos
    on: (evt, cb) => { (FX.listeners[evt] ||= []).push(cb); return () => { FX.listeners[evt] = FX.listeners[evt].filter((x) => x !== cb); }; },
    emit: (evt, payload) => emit(`custom:${evt}`, payload),
    // dati persistenti della funzione (sincronizzati tra PC solo se elencati in sync.js)
    store: {
      get: (name, fallback) => (S.feat[name] === undefined ? fallback : S.feat[name]),
      set: (name, value) => { S.feat[name] = value; save(); },
      update: (name, fn, fallback) => { S.feat[name] = fn(S.feat[name] === undefined ? fallback : S.feat[name]); save(); return S.feat[name]; },
    },
    // processo principale (solo canali "feat:<nome>:…")
    invoke: (channel, ...args) => api.invoke(channel, ...args),
    send: (channel, ...args) => api.send(channel, ...args),
    onMain: (channel, cb) => api.onMain(channel, cb),
    // stato dell'app
    app: {
      settings: () => S.settings,
      services: () => S.services.slice(),
      service: (id) => svcById(id),
      unread: (id) => ({ ...rt(id).unread }),
      activeService: () => S.activeService,
      activate: (id) => activate(id),
      notifications: () => S.notifHistory.slice(),
      openNotification: (n) => openFromInbox(n),
      todos: () => S.todos.slice(),
      addTodo: (text, extra) => { const t = addTodo(text, extra); emit('todos'); return t; },
      updateTodos: (fn) => { S.todos = fn(S.todos.slice()) || S.todos; save(); renderTodos(); emit('todos'); },
      isLocked: () => locked,
      isDnd: () => !!S.settings.dnd,
      setDnd: (v, quiet = true) => { if (!!S.settings.dnd !== !!v) toggleDnd(quiet); },
      showView, hideView, currentView: () => currentView,
      togglePanel, closePanel, openPanel: (id) => { if (openPanelId !== id) togglePanel(id); },
      openSettings: (tab) => openSettings(tab),
      openPalette: (query) => {
        openPalette();
        if (query) { const i = $('.palette input'); if (i) { i.value = String(query).slice(0, 200); i.dispatchEvent(new Event('input')); } }
      },
      openFind: () => openFind(),
      openInbox: () => { if (!S.settings.inboxOpen) toggleInbox(); },
      closeInbox: () => { if (S.settings.inboxOpen) toggleInbox(); },
      openTodos: () => { if (!S.settings.todosOpen) toggleTodos(); },
      markRead: (serviceId) => markInboxRead((n) => !serviceId || n.serviceId === serviceId),
      runCommand: (id) => runCommand(id),
      hasCommand: (id) => FX.commands.some((c) => c.id === id),
      addService: (recipeId) => { const rec = RECIPES.find((r) => r.id === recipeId); return rec ? openServiceEditor(null, rec) : openAddService(); },
      refreshChrome: () => renderFeatureButtons(),
      info: () => ({ ...(S.info || {}) }),
      openExternal: (url) => api.openExternal(url),
    },
    // interfaccia
    ui: {
      h, ICON, toast, openModal, confirmDialog, promptDialog, serviceIcon, svgUrl,
      section: (title) => h('div', { class: 'section-title' }, title),
      toggleRow: (label, desc, value, onChange) => h('label', { class: 'toggle-row' },
        h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
        h('span', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!value, onchange: (e) => onChange(e.target.checked) }), h('span'))),
      selectRow: (label, desc, value, options, onChange) => h('div', { class: 'toggle-row' },
        h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, label), desc ? h('div', { class: 'tr-desc' }, desc) : null),
        h('select', { onchange: (e) => onChange(e.target.value) }, options.map(([v, l]) => h('option', { value: String(v), selected: String(value) === String(v) }, l)))),
    },
    // lingua
    tr: (s) => I18N.tr(s),
    get lang() { return I18N.lang; },
    get locale() { return I18N.locale; },
    i18n: window.I18N_EN,
    uid,
  });

  // ================================================================ boot
  async function init() {
    S = await api.getState();
    S.services = (S.services || []).filter((s) => s && s.id && s.url);
    S.workspaces = S.workspaces || [];
    S.todos = S.todos || [];
    S.notifHistory = Array.isArray(S.notifHistory) ? S.notifHistory.filter((n) => n && n.id && n.serviceId) : [];
    pruneHistory();
    if (S.activeWorkspace && !S.workspaces.some((w) => w.id === S.activeWorkspace)) S.activeWorkspace = null;

    S.feat = S.feat && typeof S.feat === 'object' ? S.feat : {};
    I18N.init(S.settings.language || 'auto');
    await loadFeatures();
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
    // le funzioni aggiuntive partono quando l'interfaccia è pronta
    for (const f of FX.features) {
      try { await f.init?.(); } catch (err) { console.error(`[feature ${f.id}]`, err); }
    }
    emit('ready');
  }

  init().catch((err) => {
    console.error(err);
    document.body.append(h('pre', { style: { padding: '20px', color: 'red' } }, `Errore di avvio: ${err.stack || err}`));
  });
})();
