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

webFrame.executeJavaScript(`(${mainWorldPatch.toString()})();`).catch(() => {});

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
