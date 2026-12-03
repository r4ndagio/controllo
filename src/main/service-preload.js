'use strict';
/**
 * Preload iniettato in ogni servizio (webview).
 *  - intercetta le notifiche web (Notification / ServiceWorker) e le inoltra a CONTROLLO
 *  - conta i messaggi non letti (titolo della pagina + regole specifiche per servizio)
 *  - applica tema scuro forzato e CSS personalizzato
 */
const { contextBridge, ipcRenderer, webFrame } = require('electron');

// In una finestra staccata non c'è una webview "ospite": i messaggi passano dal processo principale
const DETACHED = process.argv.includes('--controllo-detached');
const toHost = (channel, payload) => {
  if (DETACHED) ipcRenderer.send('detached:host', channel, payload);
  else ipcRenderer.sendToHost(channel, payload);
};

// ---------------------------------------------------------------- notifiche
contextBridge.exposeInMainWorld('__controllo', {
  notify: (id, title, body, silent) => {
    toHost('notification', {
      id: Number(id) || 0,
      title: String(title || '').slice(0, 200),
      body: String(body || '').slice(0, 600),
      silent: !!silent,
    });
  },
});

function mainWorldPatch() {
  const bridge = window.__controllo;
  if (!bridge || window.__controlloPatched) return;
  window.__controlloPatched = true;
  let counter = 0;
  const registry = new Map();
  window.__controlloNotifs = registry;

  class ControlloNotification extends EventTarget {
    constructor(title, options = {}) {
      super();
      const opts = options || {};
      this.title = String(title);
      this.body = String(opts.body || '');
      this.tag = String(opts.tag || '');
      this.icon = opts.icon || '';
      this.data = opts.data;
      this.silent = !!opts.silent;
      this.onclick = null; this.onclose = null; this.onshow = null; this.onerror = null;
      const id = ++counter;
      registry.set(id, this);
      if (registry.size > 50) registry.delete(registry.keys().next().value);
      bridge.notify(id, this.title, this.body, this.silent);
      setTimeout(() => {
        try { if (typeof this.onshow === 'function') this.onshow(new Event('show')); this.dispatchEvent(new Event('show')); } catch (e) { /* ignore */ }
      }, 0);
    }

    close() {
      try { if (typeof this.onclose === 'function') this.onclose(new Event('close')); this.dispatchEvent(new Event('close')); } catch (e) { /* ignore */ }
    }

    static get permission() { return 'granted'; }
    static get maxActions() { return 2; }
    static requestPermission(cb) {
      if (typeof cb === 'function') cb('granted');
      return Promise.resolve('granted');
    }
  }

  Object.defineProperty(window, 'Notification', { value: ControlloNotification, writable: true, configurable: true });

  if (window.ServiceWorkerRegistration) {
    window.ServiceWorkerRegistration.prototype.showNotification = function showNotification(title, options = {}) {
      const opts = options || {};
      bridge.notify(++counter, String(title), String(opts.body || ''), !!opts.silent);
      return Promise.resolve();
    };
  }

  if (navigator.permissions && navigator.permissions.query) {
    const query = navigator.permissions.query.bind(navigator.permissions);
    navigator.permissions.query = (p) => (p && p.name === 'notifications'
      ? Promise.resolve({ state: 'granted', status: 'granted', onchange: null, addEventListener() {}, removeEventListener() {} })
      : query(p));
  }
}

// Sulle pagine di accesso (Google, Microsoft, Apple) la pagina deve restare intatta: le Notification e
// navigator.permissions sostituite sono tra i segnali che Google usa per riconoscere i browser
// automatizzati, e bloccano l'accesso con "Questo browser o questa app potrebbero non essere sicuri".
const AUTH_PAGE = /(^|\.)(accounts\.google\.com|accounts\.youtube\.com|login\.microsoftonline\.com|login\.live\.com|login\.microsoft\.com|appleid\.apple\.com)$/i;
if (!AUTH_PAGE.test(location.hostname)) webFrame.executeJavaScript(`(${mainWorldPatch.toString()})();`).catch(() => {});

ipcRenderer.on('notification-click', (_e, id) => {
  const safeId = Number(id) || 0;
  webFrame.executeJavaScript(`(() => {
    const n = window.__controlloNotifs && window.__controlloNotifs.get(${safeId});
    if (!n) return;
    try { window.focus(); if (typeof n.onclick === 'function') n.onclick(new Event('click')); n.dispatchEvent(new Event('click')); } catch (e) {}
  })();`).catch(() => {});
});

// ---------------------------------------------------------------- non letti
const intOf = (s) => {
  const m = String(s || '').replace(/\s/g, '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
};
const sumText = (selector) => Array.from(document.querySelectorAll(selector)).reduce((a, el) => a + (intOf(el.textContent) || 1), 0);

// Regole ispirate alle recipe ufficiali di Franz/Ferdium
const RULES = [
  {
    host: /(^|\.)web\.whatsapp\.com$/,
    count() {
      const els = document.querySelectorAll('[data-testid="icon-unread-count"], .CxUIE, .unread, ._ak7n, ._0LqQ, .VOr2j, ._2H6nH, span[aria-label*="unread" i], span[aria-label*="non lett" i]');
      let direct = 0;
      const seen = new Set();
      els.forEach((el) => {
        const row = el.closest('[role="listitem"], [role="row"]') || el.parentElement?.parentElement;
        if (!row || seen.has(row)) return;
        if (row.querySelector('[data-icon="muted"], [data-icon*="mute"]')) return;
        seen.add(row);
        direct += 1;
      });
      return { direct };
    },
  },
  {
    host: /(^|\.)web\.telegram\.org$/,
    count() {
      const direct = sumText('.chatlist .rp:not(.is-muted) .unread, .chatlist .chatlist-chat:not(.is-muted) .badge-unread, .Badge.unread:not(.muted), .ChatBadge.unread:not(.muted)');
      const indirect = document.querySelectorAll('.Badge.unread.muted, .ChatBadge.unread.muted, .is-muted .badge-unread').length;
      return { direct, indirect };
    },
  },
  {
    host: /(^|\.)mail\.google\.com$/,
    count() {
      let direct = 0;
      const inbox = document.querySelector('.J-Ke.n0[aria-label]');
      if (inbox) direct = intOf(inbox.getAttribute('aria-label'));
      if (!direct) direct = sumText('.bsU');
      const chat = document.querySelector('[data-tooltip="Chat"]');
      if (chat) direct += intOf(chat.getAttribute('aria-label'));
      return { direct };
    },
  },
  {
    host: /(^|\.)instagram\.com$/,
    count() {
      const el = document.querySelector('a[href^="/direct/inbox"]');
      return el ? { direct: intOf(el.innerText) } : null;
    },
  },
  {
    host: /(^|\.)discord\.com$/,
    count() {
      const direct = sumText('[class*="numberBadge"]');
      const indirect = document.querySelectorAll('[class*="unread_"][class*="item"], [class*="modeUnread"]').length;
      return { direct, indirect };
    },
  },
  {
    host: /(^|\.)app\.slack\.com$/,
    count() {
      const direct = sumText('.p-channel_sidebar__badge, .c-mention_badge');
      const indirect = document.querySelectorAll('.p-channel_sidebar__channel--unread').length;
      return { direct, indirect };
    },
  },
  {
    host: /(^|\.)(messenger|facebook)\.com$/,
    count() {
      const t = document.title.match(/\((\d+)\)/);
      return { direct: t ? parseInt(t[1], 10) : 0 };
    },
  },
  {
    host: /rocket\.chat$|rocketchat/,
    count() {
      return {
        direct: Math.round(document.querySelectorAll('.unread.unread-mention, .badge--unread, .rcx-badge').length / 2),
        indirect: Math.round(document.querySelectorAll('.unread:not(.unread-mention), .sidebar-item--unread, .rcx-sidebar-v2-item__title--highlighted').length / 2),
      };
    },
  },
];

function countFromTitle() {
  const t = document.title || '';
  const m = t.match(/[([](\d+)[)\]]/);
  if (m) return { direct: parseInt(m[1], 10), indirect: 0 };
  if (/^\s*[*•!]/.test(t)) return { direct: 0, indirect: 1 };
  return { direct: 0, indirect: 0 };
}

let last = '';
function reportUnread() {
  let res = countFromTitle();
  const rule = RULES.find((r) => r.host.test(location.hostname));
  if (rule) {
    try {
      const r = rule.count();
      if (r) {
        // la regola specifica vince; se non trova nulla resta valido il conteggio dal titolo
        res = {
          direct: Number(r.direct) > 0 ? Number(r.direct) : res.direct,
          indirect: Number(r.indirect) > 0 ? Number(r.indirect) : res.indirect,
        };
      }
    } catch (e) { /* selettori cambiati: si usa il titolo */ }
  }
  const key = `${res.direct}|${res.indirect}`;
  if (key !== last) {
    last = key;
    toHost('unread', res);
  }
}
setInterval(reportUnread, 2000);

// WhatsApp a volte mostra "aggiorna Google Chrome" se in cache c'è un vecchio UA: ricarica (fix da recipe Franz)
if (location.hostname === 'web.whatsapp.com') {
  setTimeout(() => {
    const el = document.querySelector('.landing-title.version-title');
    if (el && /google chrome/i.test(el.innerText)) location.reload();
  }, 3000);
}

// ---------------------------------------------------------------- stile
const DARK_CSS = `
html { filter: invert(0.9) hue-rotate(180deg) !important; background: #fff !important; }
img, video, picture, canvas, iframe, svg image, [style*="background-image"] { filter: invert(1) hue-rotate(180deg) !important; }
`;
let pendingStyle = null;
function applyStyle(cfg) {
  const css = `${cfg.darkMode ? DARK_CSS : ''}\n${cfg.customCss || ''}`;
  const target = document.head || document.documentElement;
  if (!target) { pendingStyle = cfg; return; }
  let el = document.getElementById('__controllo-style');
  if (!el) {
    el = document.createElement('style');
    el.id = '__controllo-style';
    target.appendChild(el);
  }
  el.textContent = css;
}
ipcRenderer.on('config', (_e, cfg) => applyStyle(cfg || {}));
document.addEventListener('DOMContentLoaded', () => { if (pendingStyle) applyStyle(pendingStyle); });

// ---------------------------------------------------------------- password manager
// Pulsante a forma di chiave nei campi di accesso: apre in CONTROLLO. la scelta della voce. Gira nel
// mondo isolato del preload: la pagina non vede né il pulsante (shadow root chiusa) né questo codice.
(() => {
  let state = { enabled: false };
  try { state = ipcRenderer.sendSync('feat:passwords:page-state') || state; } catch { /* ignore */ }

  const visible = (el) => {
    if (!el || el.disabled || el.readOnly) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 14) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
  };
  const TEXTY = /^(text|email|tel|)$/i;
  const USER_HINT = /user|login|email|e-mail|mail|account|identifier|username|utente|cpf|phone/i;
  const OTP_HINT = /one-time-code|otp|totp|2fa|mfa|verification|verify|token|codice|code/i;
  const attrs = (el) => `${el.name || ''} ${el.id || ''} ${el.getAttribute('autocomplete') || ''} ${el.getAttribute('aria-label') || ''} ${el.placeholder || ''}`;
  const isPassword = (el) => el instanceof HTMLInputElement && el.type === 'password';
  const isOtp = (el) => el instanceof HTMLInputElement && TEXTY.test(el.type) && (el.getAttribute('autocomplete') === 'one-time-code' || (OTP_HINT.test(attrs(el)) && Number(el.maxLength) > 0 && Number(el.maxLength) <= 10));
  const isUser = (el) => el instanceof HTMLInputElement && TEXTY.test(el.type) && !isOtp(el)
    && (el.type === 'email' || /username|email/i.test(el.getAttribute('autocomplete') || '') || USER_HINT.test(attrs(el)));
  const isLoginField = (el) => isPassword(el) || isUser(el) || isOtp(el);
  const inputs = () => Array.from(document.querySelectorAll('input')).filter(visible);

  /** imposta il valore come farebbe l'utente (funziona anche con React/Vue/Angular) */
  function setValue(el, value) {
    if (!el || value == null) return;
    el.focus();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  ipcRenderer.on('pm:fill', (_e, c) => {
    if (!c || typeof c !== 'object') return;
    const all = inputs();
    const focused = document.activeElement instanceof HTMLInputElement && visible(document.activeElement) ? document.activeElement : null;
    const pw = (focused && isPassword(focused) ? focused : null) || all.find(isPassword);
    let user = null;
    if (pw) {
      const before = all.slice(0, all.indexOf(pw)).reverse();
      user = before.find(isUser) || before.find((el) => el instanceof HTMLInputElement && TEXTY.test(el.type) && !isOtp(el));
    } else {
      user = (focused && isUser(focused) ? focused : null) || all.find(isUser);
    }
    const otp = (focused && isOtp(focused) ? focused : null) || all.find(isOtp);
    if (user && c.username) setValue(user, String(c.username));
    if (pw && c.password) setValue(pw, String(c.password));
    if (!pw && !user && otp && c.totp) setValue(otp, String(c.totp));
    else if (otp && c.totp && !pw) setValue(otp, String(c.totp));
    if (pw) pw.focus(); else if (user) user.focus();
  });

  if (!state.enabled) return;

  let host = null; let btn = null; let target = null;
  function ensureButton() {
    if (host && host.isConnected) return;
    host = document.createElement('controllo-pm');
    host.style.cssText = 'position:fixed;z-index:2147483647;width:0;height:0;left:0;top:0;display:none;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>
      button{all:initial;position:absolute;width:24px;height:24px;border-radius:7px;cursor:pointer;display:grid;place-items:center;
        background:linear-gradient(135deg,#6d5dfc,#a855f7);box-shadow:0 2px 8px rgba(0,0,0,.25);transform:translate(-100%,-50%);}
      button:hover{filter:brightness(1.1)} svg{width:14px;height:14px;display:block}
    </style><button type="button" aria-label="CONTROLLO."><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.8-9.8M17 6l3 3M15 8l2 2"/></svg></button>`;
    btn = root.querySelector('button');
    btn.title = `Compila con ${state.name || 'il password manager'}`;
    btn.addEventListener('mousedown', (e) => e.preventDefault()); // il campo resta selezionato
    btn.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault(); e.stopPropagation();
      const all = inputs();
      ipcRenderer.send('feat:passwords:page-request', { otp: all.some(isOtp) });
    });
    (document.body || document.documentElement).appendChild(host);
  }
  function place() {
    if (!target || !target.isConnected || !visible(target)) { if (host) host.style.display = 'none'; return; }
    ensureButton();
    const r = target.getBoundingClientRect();
    host.style.display = 'block';
    btn.style.left = `${Math.round(r.right - 6)}px`;
    btn.style.top = `${Math.round(r.top + r.height / 2)}px`;
  }
  document.addEventListener('focusin', (e) => {
    const el = e.target;
    if (el instanceof HTMLInputElement && isLoginField(el)) { target = el; place(); }
  }, true);
  document.addEventListener('focusout', () => {
    setTimeout(() => { if (document.activeElement !== target && host) { host.style.display = 'none'; target = null; } }, 200);
  }, true);
  window.addEventListener('scroll', () => { if (target) place(); }, true);
  window.addEventListener('resize', () => { if (target) place(); });
})();
