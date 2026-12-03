'use strict';
const {
  app, BrowserWindow, ipcMain, Menu, Tray, Notification, nativeImage, nativeTheme,
  shell, session, dialog, powerMonitor, desktopCapturer, screen, safeStorage, net,
} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Store = require('./store');
const { logoPNG } = require('./icon');
const { createSync } = require('./sync');
const { startUpdateChecks } = require('./updates');
const I18N_EN = require('../renderer/i18n-en.js');

// Nome mostrato all'utente. Il nome tecnico resta "CONTROLLO": Windows elimina i punti finali
// dai nomi di file/cartelle (eseguibile, collegamenti, cartella dati).
const APP_NAME = 'CONTROLLO.';
// ID della finestra: coincide con quello dei collegamenti creati dall'installer (icona sulla barra)
const APP_ID = 'com.controllo.app';
// ID delle notifiche: diverso da quello dei collegamenti (che non possono chiamarsi "CONTROLLO."),
// così Windows intesta le notifiche con la descrizione dell'eseguibile, impostata a "CONTROLLO."
// da scripts/after-sign.js
// (in sviluppo un ID diverso: Windows memorizza il nome associato all'ID la prima volta che lo vede)
const NOTIFY_ID = app.isPackaged ? 'com.controllo.app.avvisi' : 'com.controllo.app.sviluppo';
app.setName('CONTROLLO');
// Profilo dati alternativo (utile per test o per più profili): CONTROLLO_USER_DATA=C:\percorso
if (process.env.CONTROLLO_USER_DATA) app.setPath('userData', process.env.CONTROLLO_USER_DATA);
if (process.platform === 'win32') app.setAppUserModelId(NOTIFY_ID);

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Stato persistente
// ---------------------------------------------------------------------------
const DEFAULT_SETTINGS = {
  language: 'auto',
  launchAtStartup: false,
  startMinimized: false,
  closeToTray: true,
  minimizeToTray: false,
  showTray: true,
  notifications: true,
  notificationPreview: true,
  notificationsSilent: false,
  taskbarBadge: true,
  indirectInBadge: false,
  dnd: false,
  theme: 'system',
  accent: '#6d5dfc',
  accent2: '',
  palette: 'default',
  sidebarColor: '',
  sidebarPosition: 'left',
  portraitSidebar: 'top',
  iconShape: 'squircle',
  font: 'system',
  uiScale: 1,
  reduceMotion: false,
  iconSize: 'normal',
  showLabels: false,
  autoShrinkIcons: true,
  spellcheck: true,
  spellcheckLanguages: ['it-IT'],
  autoLockMinutes: 0,
  lockOnStartup: false,
  todosOpen: false,
  inboxOpen: false,
  notifHistory: true,
  notifHistoryDays: 30,
  hardwareAcceleration: true,
  keepWorkspacesLoaded: true,
};

const DEFAULTS = {
  settings: DEFAULT_SETTINGS,
  services: [],
  workspaces: [],
  activeWorkspace: null,
  activeService: null,
  todos: [],
  notifHistory: [],
  window: { width: 1320, height: 840 },
  security: null,
  sync: null,
  feat: {},
};

// "feat" = dati delle funzioni aggiuntive gestiti dall'interfaccia (una chiave per funzione)
const RENDERER_KEYS = ['settings', 'services', 'workspaces', 'activeWorkspace', 'activeService', 'todos', 'notifHistory', 'feat'];

const store = new Store(path.join(app.getPath('userData'), 'controllo.json'), DEFAULTS);
const settings = () => store.data.settings;

const sync = createSync({
  store,
  safeStorage,
  defaultSettings: DEFAULT_SETTINGS,
  onRemoteChange: (info) => send('sync-remote', info),
});

if (!settings().hardwareAcceleration) app.disableHardwareAcceleration();

// User agent "pulito": niente token Electron/CONTROLLO (WhatsApp & co. altrimenti rifiutano il browser)
const CHROME_UA = app.userAgentFallback
  .replace(/\s?Electron\/\S+/gi, '')
  .replace(/\s?controllo\/\S+/gi, '');
app.userAgentFallback = CHROME_UA;
// Firefox "attuale" per accounts.google.com: Google rifiuta le versioni vecchie, quindi la versione si
// calcola dalla data (Firefox 134 è uscito il 7/1/2025, poi una versione ogni 4 settimane; -1 per prudenza)
function firefoxUA() {
  const v = 134 + Math.max(0, Math.floor((Date.now() - Date.UTC(2025, 0, 7)) / (28 * 864e5)) - 1);
  const os = process.platform === 'darwin' ? 'Macintosh; Intel Mac OS X 10.15'
    : process.platform === 'linux' ? 'X11; Linux x86_64' : 'Windows NT 10.0; Win64; x64';
  return `Mozilla/5.0 (${os}; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`;
}
const FIREFOX_UA = firefoxUA();
const GOOGLE_SIGNIN_PRELOAD = path.join(__dirname, 'google-signin-preload.js');
// il preload di accounts.google.com chiede lo stesso user agent dell'header, così pagina e richieste coincidono
ipcMain.on('google-signin:ua', (e) => {
  const mac = process.platform === 'darwin';
  const linux = process.platform === 'linux';
  e.returnValue = {
    ua: FIREFOX_UA,
    platform: mac ? 'MacIntel' : linux ? 'Linux x86_64' : 'Win32',
    appVersion: `5.0 (${mac ? 'Macintosh' : linux ? 'X11' : 'Windows'})`,
  };
});

const SERVICE_PRELOAD = path.join(__dirname, 'service-preload.js');
const startHidden = process.argv.includes('--hidden');

let win = null;
let tray = null;
const appIcon = nativeImage.createFromBuffer(logoPNG(256));
const trayIcons = {
  normal: nativeImage.createFromBuffer(logoPNG(32), { scaleFactor: 2 }),
  unread: nativeImage.createFromBuffer(logoPNG(32, { dot: true }), { scaleFactor: 2 }),
};

// ---- lingua: 'auto' segue Windows (italiano se è italiano, altrimenti inglese)
function uiLang() {
  const s = settings().language;
  if (s === 'it' || s === 'en') return s;
  let loc = '';
  try { loc = app.getLocale() || ''; } catch { /* prima di ready */ }
  return /^it\b/i.test(loc) ? 'it' : 'en';
}
const T = (s) => (uiLang() === 'en' ? I18N_EN.tr(s) : s);
/** traduce le etichette di un modello di menu (anche i sottomenu) */
function localize(template) {
  return template.map((i) => ({
    ...i,
    ...(i.label ? { label: T(i.label) } : {}),
    ...(Array.isArray(i.submenu) ? { submenu: localize(i.submenu) } : {}),
  }));
}

function send(channel, ...args) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, ...args);
}

// ---------------------------------------------------------------------------
// Sessioni dei servizi (una partizione persistente per servizio = multi-account)
// ---------------------------------------------------------------------------
const ALLOWED_PERMS = new Set([
  'notifications', 'media', 'mediaKeySystem', 'clipboard-read', 'clipboard-sanitized-write',
  'fullscreen', 'display-capture', 'pointerLock', 'speaker-selection', 'fileSystem',
]);
const configuredSessions = new WeakSet();
const serviceSessions = new Set();

// Richieste Google che richiedono l'header Origin (fix ripreso dalla recipe Gmail di Franz)
const GOOGLE_ORIGIN_URLS = [
  '*://people-pa.clients6.google.com/*', '*://clients6.google.com/drive/*', '*://clients6.google.com/gmail/*',
  '*://signaler-pa.clients6.google.com/*', '*://addons-pa.clients6.google.com/*', '*://chat-pa.clients6.google.com/*',
  '*://clients6.google.com/voice/*', '*://hangouts.google.com/*', '*://peoplestack-pa.clients6.google.com/*',
  '*://calendar-pa.clients6.google.com/*', '*://play.google.com/*',
];

function partitionFor(id) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/i.test(id)) throw new Error('ID servizio non valido');
  return `persist:svc-${id}`;
}

function applySpellcheck(ses) {
  const s = settings();
  try {
    ses.setSpellCheckerEnabled(!!s.spellcheck);
    if (process.platform !== 'darwin' && s.spellcheck) {
      const available = ses.availableSpellCheckerLanguages || [];
      const langs = (s.spellcheckLanguages || []).filter((l) => available.includes(l));
      if (langs.length) ses.setSpellCheckerLanguages(langs);
    }
  } catch (err) {
    console.warn('[spellcheck]', err.message);
  }
}

function configureSession(ses) {
  if (configuredSessions.has(ses)) return;
  configuredSessions.add(ses);
  ses.setUserAgent(CHROME_UA);
  // su accounts.google.com la pagina deve presentarsi come Firefox quanto l'header (vedi sotto)
  try {
    ses.registerPreloadScript({ type: 'frame', id: 'controllo-google-signin', filePath: GOOGLE_SIGNIN_PRELOAD });
  } catch (err) { console.warn('[google-signin]', err.message); }
  applySpellcheck(ses);
  ses.setPermissionRequestHandler((_wc, perm, cb) => cb(ALLOWED_PERMS.has(perm)));
  ses.setPermissionCheckHandler((_wc, perm) => ALLOWED_PERMS.has(perm));
  ses.webRequest.onBeforeSendHeaders(
    { urls: ['https://accounts.google.com/*', ...GOOGLE_ORIGIN_URLS] },
    (details, cb) => {
      const headers = details.requestHeaders;
      try {
        const u = new URL(details.url);
        if (u.hostname === 'accounts.google.com') {
          // Google blocca il login dai browser "incorporati": ci presentiamo come Firefox, in modo coerente.
          // Firefox non manda i Client Hints: se restano (con i marchi Chromium) Google scopre l'incongruenza.
          headers['User-Agent'] = FIREFOX_UA;
          for (const k of Object.keys(headers)) if (/^sec-ch-ua/i.test(k)) delete headers[k];
        } else if (headers.Referer || headers.referer) {
          headers.Origin = new URL(headers.Referer || headers.referer).origin;
        }
      } catch { /* ignore */ }
      cb({ requestHeaders: headers });
    },
  );
  ses.setDisplayMediaRequestHandler((_req, cb) => {
    desktopCapturer.getSources({ types: ['screen', 'window'] })
      .then((sources) => cb(sources[0] ? { video: sources[0], audio: process.platform === 'win32' ? 'loopback' : undefined } : {}))
      .catch(() => cb({}));
  });
}

app.on('session-created', configureSession);

// ---------------------------------------------------------------------------
// Popup, link esterni, menu contestuale dei servizi
// ---------------------------------------------------------------------------
const AUTH_HOSTS = [
  /(^|\.)accounts\.google\.com$/, /(^|\.)login\.microsoftonline\.com$/, /(^|\.)login\.live\.com$/,
  /(^|\.)login\.microsoft\.com$/, /(^|\.)appleid\.apple\.com$/, /\.okta\.com$/, /(^|\.)auth0\.com$/,
  /(^|\.)slack\.com$/, /(^|\.)facebook\.com$/, /(^|\.)github\.com$/, /(^|\.)zoom\.us$/,
  /(^|\.)teams\.microsoft\.com$/, /(^|\.)teams\.live\.com$/, /(^|\.)meet\.google\.com$/,
];

function hostOf(url) {
  try { return new URL(url).hostname; } catch { return ''; }
}
function isAuthUrl(url) {
  const h = hostOf(url);
  return !!h && AUTH_HOSTS.some((re) => re.test(h));
}
function sameHost(a, b) {
  const ha = hostOf(a);
  return !!ha && ha === hostOf(b);
}
function openExternalSafe(url) {
  try {
    const { protocol } = new URL(url);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(protocol)) shell.openExternal(url);
  } catch { /* ignore */ }
}

function buildContextMenu(contents, p, extra = []) {
  const t = [];
  if (extra.length) { t.push(...extra); t.push({ type: 'separator' }); }
  if (p.misspelledWord) {
    for (const sug of (p.dictionarySuggestions || []).slice(0, 6)) {
      t.push({ label: sug, click: () => contents.replaceMisspelling(sug) });
    }
    if (!p.dictionarySuggestions?.length) t.push({ label: 'Nessun suggerimento', enabled: false });
    t.push({
      label: `Aggiungi "${p.misspelledWord}" al dizionario`,
      click: () => contents.session.addWordToSpellCheckerDictionary(p.misspelledWord),
    });
    t.push({ type: 'separator' });
  }
  if (p.linkURL) {
    t.push({ label: 'Apri link nel browser', click: () => openExternalSafe(p.linkURL) });
    t.push({ label: 'Copia indirizzo link', click: () => require('electron').clipboard.writeText(p.linkURL) });
    t.push({ type: 'separator' });
  }
  if (p.mediaType === 'image' && p.srcURL) {
    t.push({ label: 'Copia immagine', click: () => contents.copyImageAt(p.x, p.y) });
    t.push({ label: 'Salva immagine con nome…', click: () => contents.downloadURL(p.srcURL) });
    t.push({ type: 'separator' });
  }
  const f = p.editFlags || {};
  if (p.isEditable) {
    t.push({ label: 'Annulla', role: 'undo', enabled: f.canUndo });
    t.push({ label: 'Ripeti', role: 'redo', enabled: f.canRedo });
    t.push({ type: 'separator' });
    t.push({ label: 'Taglia', role: 'cut', enabled: f.canCut });
  }
  if (p.isEditable || p.selectionText) t.push({ label: 'Copia', role: 'copy', enabled: f.canCopy });
  if (p.isEditable) {
    t.push({ label: 'Incolla', role: 'paste', enabled: f.canPaste });
    t.push({ label: 'Incolla senza formattazione', role: 'pasteAndMatchStyle', enabled: f.canPaste });
    t.push({ label: 'Seleziona tutto', role: 'selectAll' });
  }
  if (p.selectionText && !p.isEditable) {
    const q = p.selectionText.trim().slice(0, 200);
    t.push({ label: `Cerca "${q.length > 24 ? `${q.slice(0, 24)}…` : q}" sul web`, click: () => openExternalSafe(`https://www.google.com/search?q=${encodeURIComponent(q)}`) });
  }
  if (t.length && t[t.length - 1].type !== 'separator') t.push({ type: 'separator' });
  t.push({ label: 'Indietro', enabled: contents.navigationHistory?.canGoBack?.() ?? contents.canGoBack(), click: () => contents.navigationHistory?.goBack ? contents.navigationHistory.goBack() : contents.goBack() });
  t.push({ label: 'Avanti', enabled: contents.navigationHistory?.canGoForward?.() ?? contents.canGoForward(), click: () => contents.navigationHistory?.goForward ? contents.navigationHistory.goForward() : contents.goForward() });
  t.push({ label: 'Ricarica', click: () => contents.reload() });
  t.push({ type: 'separator' });
  t.push({ label: 'Ispeziona elemento', click: () => contents.inspectElement(p.x, p.y) });
  return Menu.buildFromTemplate(localize(t));
}

// Le funzioni aggiuntive (es. il browser) possono gestire le proprie sessioni: apertura di
// nuove finestre e voci extra del menu contestuale.
const sessionHandlers = new Map();
// voci del menu contestuale aggiunte dalle funzioni per tutte le pagine dei servizi: fn(params, contents) → [voci]
const contextMenuProviders = [];
// voci del menu "Strumenti" aggiunte dalle funzioni: { label, accelerator, command }
const featureMenuItems = [];

function setupGuestContents(contents) {
  const handler = sessionHandlers.get(contents.session);
  if (handler && typeof handler.setupContents === 'function') {
    try { handler.setupContents(contents); } catch (err) { console.warn('[guest]', err.message); }
  }
  contents.setWindowOpenHandler((details) => {
    const { url } = details;
    if (handler && typeof handler.windowOpen === 'function') {
      const res = handler.windowOpen(details, contents);
      if (res) return res;
    }
    if (url === 'about:blank' || isAuthUrl(url) || sameHost(url, contents.getURL())) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1000, height: 760, autoHideMenuBar: true, icon: appIcon, backgroundColor: '#ffffff',
        },
      };
    }
    openExternalSafe(url);
    return { action: 'deny' };
  });

  contents.on('did-create-window', (child, { url }) => {
    setupGuestContents(child.webContents);
    // le sessioni gestite da una funzione (es. il browser integrato) tengono i popup nell'app
    if (url === 'about:blank' && !sessionHandlers.has(contents.session)) {
      // Alcuni servizi aprono un about:blank e poi lo reindirizzano: i link esterni vanno nel browser
      const onNav = (e, legacyUrl) => {
        const navUrl = (e && e.url) || legacyUrl;
        if (!navUrl || navUrl.startsWith('about:')) return;
        if (isAuthUrl(navUrl) || sameHost(navUrl, contents.getURL())) return;
        openExternalSafe(navUrl);
        if (!child.isDestroyed()) child.destroy();
      };
      child.webContents.on('did-start-navigation', onNav);
    }
  });

  contents.on('context-menu', (_e, params) => {
    let extra = [];
    const h = sessionHandlers.get(contents.session);
    if (h && typeof h.contextMenu === 'function') {
      try { extra = h.contextMenu(params, contents) || []; } catch { extra = []; }
    }
    for (const fn of contextMenuProviders) {
      try { const items = fn(params, contents); if (Array.isArray(items) && items.length) extra = [...items, ...extra]; } catch { /* ignore */ }
    }
    const detachedId = detachedByContents.get(contents.id);
    const dw = detachedId && detachedWindows.get(detachedId);
    if (dw && !dw.isDestroyed()) {
      extra = [
        ...extra,
        { label: 'Sempre in primo piano', type: 'checkbox', checked: dw.isAlwaysOnTop(), click: () => dw.setAlwaysOnTop(!dw.isAlwaysOnTop()) },
        { label: 'Riporta in CONTROLLO.', click: () => { dw.close(); showWindow(); } },
      ];
    }
    buildContextMenu(contents, params, extra).popup({ window: BrowserWindow.fromWebContents(contents) || win });
  });
}

app.on('web-contents-created', (_e, contents) => {
  if (contents.getType() === 'webview') setupGuestContents(contents);
});

// ---------------------------------------------------------------------------
// Finestra principale
// ---------------------------------------------------------------------------
function boundsVisible(b) {
  if (b.x == null || b.y == null) return false;
  return screen.getAllDisplays().some(({ workArea: w }) => (
    b.x < w.x + w.width - 50 && b.x + b.width > w.x + 50 && b.y >= w.y - 10 && b.y < w.y + w.height - 50
  ));
}

function clampSize(v, def, min, max) {
  const n = Number(v) || def;
  return Math.max(Math.min(min, max), Math.min(n, max));
}

function createWindow() {
  const saved = store.get('window') || {};
  // mai più grande dell'area utile dello schermo (protegge da dimensioni salvate anomale)
  const work = screen.getPrimaryDisplay().workAreaSize;
  const opts = {
    width: clampSize(saved.width, 1320, 760, work.width),
    height: clampSize(saved.height, 840, 480, work.height),
    minWidth: 760,
    minHeight: 480,
    title: 'CONTROLLO.',
    icon: appIcon,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#14151b' : '#f4f5f9',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      spellcheck: true,
    },
  };
  if (boundsVisible(saved)) { opts.x = saved.x; opts.y = saved.y; }
  win = new BrowserWindow(opts);
  win.setMenuBarVisibility(false);
  if (process.platform === 'win32') {
    // la finestra resta raggruppata con i collegamenti dell'installer (icona corretta sulla barra)
    win.setAppDetails({ appId: APP_ID, appIconPath: process.execPath, appIconIndex: 0, relaunchDisplayName: APP_NAME });
  }
  if (saved.maximized) win.maximize();

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.webContents.on('did-finish-load', () => {
    const scale = Math.min(2, Math.max(0.75, Number(settings().uiScale) || 1));
    if (win && !win.isDestroyed()) win.webContents.setZoomFactor(scale);
  });

  win.once('ready-to-show', () => {
    if (startHidden || settings().startMinimized) {
      if (!tray) win.minimize();
    } else {
      win.show();
    }
  });

  // la finestra principale non deve mai uscire dalla UI locale (ammessa solo la ricarica di se stessa)
  win.webContents.on('will-navigate', (e) => {
    const target = (e && e.url) || '';
    if (target.split('#')[0] !== win.webContents.getURL().split('#')[0]) e.preventDefault();
  });
  win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });

  win.webContents.on('will-attach-webview', (e, wp, params) => {
    delete wp.preloadURL;
    wp.preload = SERVICE_PRELOAD;
    wp.nodeIntegration = false;
    wp.nodeIntegrationInSubFrames = false;
    wp.contextIsolation = true;
    wp.sandbox = true;
    wp.webSecurity = true;
    wp.spellcheck = !!settings().spellcheck;
    // solo pagine web, in una sessione di servizio (persistente "persist:svc-…" o temporanea "svc-…")
    if (!/^(https?:\/\/|about:blank$)/i.test(params.src || '') || !/^(persist:)?svc-[a-z0-9-]+$/i.test(String(params.partition || ''))) {
      e.preventDefault();
    }
  });

  let boundsTimer = null;
  const saveBounds = () => {
    clearTimeout(boundsTimer);
    boundsTimer = setTimeout(() => {
      if (!win || win.isDestroyed()) return;
      const maximized = win.isMaximized();
      const b = maximized || win.isMinimized() ? (store.get('window') || {}) : win.getBounds();
      store.set('window', { ...b, maximized });
    }, 400);
  };
  ['resize', 'move', 'maximize', 'unmaximize'].forEach((ev) => win.on(ev, saveBounds));

  win.on('minimize', (e) => {
    if (settings().minimizeToTray && tray) {
      e.preventDefault();
      win.hide();
    }
  });

  win.on('close', (e) => {
    if (!app.isQuitting && settings().closeToTray && tray) {
      e.preventDefault();
      win.hide();
    }
  });

  win.on('focus', () => send('window-focus'));
  win.on('closed', () => { win = null; });
}

function showWindow() {
  if (!win) { createWindow(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function toggleWindow() {
  if (!win) return showWindow();
  if (win.isVisible() && win.isFocused()) win.hide();
  else showWindow();
}

// ---------------------------------------------------------------------------
// Tray e menu
// ---------------------------------------------------------------------------
let lastBadge = { count: 0, indirect: 0 };

function updateTrayMenu() {
  if (!tray) return;
  const s = settings();
  tray.setContextMenu(Menu.buildFromTemplate(localize([
    { label: 'Mostra CONTROLLO.', click: showWindow },
    { type: 'separator' },
    { label: 'Non disturbare', type: 'checkbox', checked: !!s.dnd, click: () => send('menu', 'toggle-dnd') },
    { label: 'Blocca', enabled: !!store.get('security'), click: () => { send('menu', 'lock'); } },
    { type: 'separator' },
    { label: 'Esci', click: () => { app.isQuitting = true; app.quit(); } },
  ])));
}

function createTray() {
  if (tray || !settings().showTray) return;
  tray = new Tray(trayIcons.normal);
  tray.setToolTip('CONTROLLO.');
  tray.on('click', toggleWindow);
  updateTrayMenu();
  applyBadge(lastBadge);
}

function destroyTray() {
  if (tray) { tray.destroy(); tray = null; }
}

function buildMenu() {
  const s = settings();
  const a = (action, arg) => () => send('menu', action, arg);
  const sep = { type: 'separator' };
  const serviceItems = Array.from({ length: 9 }, (_, i) => ({
    label: `Servizio ${i + 1}`, accelerator: `CmdOrCtrl+${i + 1}`, click: a('service-index', i),
  }));
  const workspaceItems = [
    { label: 'Tutti i servizi', accelerator: 'CmdOrCtrl+Alt+0', click: a('workspace-index', 0) },
    ...(store.get('workspaces') || []).slice(0, 9).map((w, i) => ({
      label: String(w.name || `Area ${i + 1}`), accelerator: `CmdOrCtrl+Alt+${i + 1}`, click: a('workspace-index', i + 1),
    })),
    sep,
    { label: 'Gestisci aree di lavoro…', click: a('settings', 'workspaces') },
  ];
  const template = [
    {
      label: 'CONTROLLO.',
      submenu: [
        { label: 'Aggiungi servizio…', accelerator: 'CmdOrCtrl+N', click: a('add-service') },
        { label: 'Ricerca rapida…', accelerator: 'CmdOrCtrl+K', click: a('quick-switch') },
        { label: 'Impostazioni…', accelerator: 'CmdOrCtrl+,', click: a('settings') },
        sep,
        { label: 'Blocca CONTROLLO.', accelerator: 'CmdOrCtrl+Shift+L', click: a('lock') },
        { label: 'Non disturbare', type: 'checkbox', checked: !!s.dnd, accelerator: 'CmdOrCtrl+Shift+M', click: a('toggle-dnd') },
        sep,
        { label: 'Esci', accelerator: 'CmdOrCtrl+Q', click: () => { app.isQuitting = true; app.quit(); } },
      ],
    },
    {
      label: 'Modifica',
      submenu: [
        { role: 'undo', label: 'Annulla' }, { role: 'redo', label: 'Ripeti' }, sep,
        { role: 'cut', label: 'Taglia' }, { role: 'copy', label: 'Copia' }, { role: 'paste', label: 'Incolla' },
        { role: 'pasteAndMatchStyle', label: 'Incolla senza formattazione' }, { role: 'selectAll', label: 'Seleziona tutto' },
        sep,
        { label: 'Trova nella pagina…', accelerator: 'CmdOrCtrl+F', click: a('find') },
      ],
    },
    {
      label: 'Servizi',
      submenu: [
        { label: 'Servizio successivo', accelerator: 'Ctrl+Tab', click: a('next') },
        { label: 'Servizio precedente', accelerator: 'Ctrl+Shift+Tab', click: a('prev') },
        sep,
        ...serviceItems,
        sep,
        { label: 'Ricarica servizio', accelerator: 'CmdOrCtrl+R', click: a('reload') },
        { label: 'Home del servizio', accelerator: 'CmdOrCtrl+Shift+H', click: a('home') },
        { label: 'Indietro', accelerator: 'Alt+Left', click: a('back') },
        { label: 'Avanti', accelerator: 'Alt+Right', click: a('forward') },
      ],
    },
    { label: 'Aree di lavoro', submenu: workspaceItems },
    {
      label: 'Visualizza',
      submenu: [
        { label: 'Aumenta zoom', accelerator: 'CmdOrCtrl+Plus', click: a('zoom-in') },
        { label: 'Aumenta zoom (=)', accelerator: 'CmdOrCtrl+=', visible: false, click: a('zoom-in') },
        { label: 'Riduci zoom', accelerator: 'CmdOrCtrl+-', click: a('zoom-out') },
        { label: 'Zoom predefinito', accelerator: 'CmdOrCtrl+0', click: a('zoom-reset') },
        sep,
        { label: 'Centro notifiche', accelerator: 'CmdOrCtrl+Shift+N', click: a('inbox') },
        { label: 'Mostra/nascondi attività', accelerator: 'CmdOrCtrl+T', click: a('todos') },
        { role: 'togglefullscreen', label: 'Schermo intero' },
        sep,
        { label: 'Strumenti sviluppatore del servizio', accelerator: 'CmdOrCtrl+Shift+I', click: a('service-devtools') },
        { label: 'Strumenti sviluppatore di CONTROLLO.', accelerator: 'CmdOrCtrl+Alt+Shift+I', click: () => win?.webContents.openDevTools({ mode: 'detach' }) },
        { label: 'Ricarica CONTROLLO.', accelerator: 'CmdOrCtrl+Shift+R', click: () => win?.webContents.reload() },
      ],
    },
    ...(featureMenuItems.length ? [{
      label: 'Strumenti',
      submenu: featureMenuItems.map((m) => ({ label: m.label, accelerator: m.accelerator, click: a('command', m.command) })),
    }] : []),
    { label: 'Aiuto', submenu: [{ label: 'Informazioni su CONTROLLO.', click: a('settings', 'info') }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(localize(template)));
}

function applyBadge({ count = 0, indirect = 0, overlay = null }) {
  lastBadge = { count, indirect, overlay };
  if (win && !win.isDestroyed()) {
    if (process.platform === 'win32') {
      if (overlay && settings().taskbarBadge) {
        win.setOverlayIcon(nativeImage.createFromDataURL(overlay), T(`${count} messaggi non letti`));
      } else {
        win.setOverlayIcon(null, '');
      }
    } else {
      app.setBadgeCount(settings().taskbarBadge ? count : 0);
    }
  }
  if (tray) {
    tray.setImage(count > 0 || indirect > 0 ? trayIcons.unread : trayIcons.normal);
    tray.setToolTip(count > 0 ? T(`CONTROLLO. – ${count} non letti`) : 'CONTROLLO.');
  }
}

let appliedSettings = '';
function applySettings() {
  const s = settings();
  const snapshot = JSON.stringify(s);
  if (snapshot === appliedSettings) return;
  const prev = appliedSettings ? JSON.parse(appliedSettings) : {};
  appliedSettings = snapshot;

  nativeTheme.themeSource = ['light', 'dark'].includes(s.theme) ? s.theme : 'system';
  // dimensione dell'interfaccia: zoom della sola finestra principale (le pagine dei servizi hanno il loro)
  const scale = Math.min(2, Math.max(0.75, Number(s.uiScale) || 1));
  if (win && !win.isDestroyed() && Math.abs(win.webContents.getZoomFactor() - scale) > 0.001) win.webContents.setZoomFactor(scale);

  if (prev.launchAtStartup !== s.launchAtStartup) {
    try {
      const login = { openAtLogin: !!s.launchAtStartup, args: ['--hidden'] };
      if (!app.isPackaged) { login.path = process.execPath; login.args = [app.getAppPath(), '--hidden']; }
      app.setLoginItemSettings(login);
    } catch (err) { console.warn('[login-item]', err.message); }
  }

  if (s.showTray) createTray(); else destroyTray();

  if (prev.spellcheck !== s.spellcheck || JSON.stringify(prev.spellcheckLanguages) !== JSON.stringify(s.spellcheckLanguages)) {
    for (const ses of serviceSessions) applySpellcheck(ses);
  }
  buildMenu();
  updateTrayMenu();
  applyBadge(lastBadge);
}

// ---------------------------------------------------------------------------
// IPC
// ---------------------------------------------------------------------------
ipcMain.handle('state:get', () => ({
  ...Object.fromEntries(RENDERER_KEYS.map((k) => [k, store.get(k)])),
  hasLock: !!store.get('security'),
  info: {
    version: app.getVersion(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: `${process.platform} ${process.arch}`,
    userData: app.getPath('userData'),
    spellcheckLanguages: session.defaultSession.availableSpellCheckerLanguages || [],
  },
}));

ipcMain.on('state:save', (_e, data) => {
  if (!data || typeof data !== 'object') return;
  const wsBefore = JSON.stringify(store.get('workspaces'));
  for (const k of RENDERER_KEYS) if (k in data) store.data[k] = data[k];
  store.data.settings = { ...DEFAULT_SETTINGS, ...store.data.settings };
  store.save();
  applySettings();
  if (wsBefore !== JSON.stringify(store.get('workspaces'))) buildMenu();
  sync.schedulePush();
});

// ---- sincronizzazione tra PC
ipcMain.handle('sync:status', () => sync.status());
ipcMain.handle('sync:choose-folder', async () => {
  const st = sync.status();
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: T('Scegli la cartella di sincronizzazione (es. OneDrive)'),
    defaultPath: st.folder || st.suggestedFolder || app.getPath('documents'),
    properties: ['openDirectory', 'createDirectory'],
  });
  return canceled ? null : filePaths[0] || null;
});
ipcMain.handle('sync:enable', (_e, folder, pass, mode) => {
  const res = sync.enable(folder, pass, ['auto', 'pull', 'push'].includes(mode) ? mode : 'auto');
  if (res.ok && res.action === 'pulled') applySettings();
  return res;
});
ipcMain.handle('sync:disable', () => sync.disable());
ipcMain.handle('sync:now', () => {
  const res = sync.syncNow();
  if (res.ok && res.action === 'pulled') applySettings();
  return res;
});
ipcMain.handle('sync:pull', () => {
  const res = sync.pull();
  if (res.ok) applySettings();
  return res;
});
ipcMain.handle('sync:push', () => sync.push(true));

ipcMain.handle('service:prepare', async (_e, id, opts = {}) => {
  const ses = session.fromPartition(partitionFor(id));
  configureSession(ses);
  serviceSessions.add(ses);
  const proxy = String(opts.proxy || '').trim();
  await ses.setProxy(proxy ? { proxyRules: proxy, proxyBypassRules: '<local>' } : { mode: 'system' });
  return true;
});

ipcMain.handle('service:clear', async (_e, id) => {
  const ses = session.fromPartition(partitionFor(id));
  await ses.clearStorageData();
  await ses.clearCache();
  return true;
});

// Icone dei servizi per le notifiche (logo del servizio come immagine principale; l'intestazione
// della notifica di Windows mostra già nome e logo di CONTROLLO)
const notifIconCache = new Map();
async function serviceNotifIcon(url) {
  url = String(url || '');
  if (!/^(data:image\/|https:\/\/)/.test(url) || url.length > 2_000_000) return null;
  if (notifIconCache.has(url)) return notifIconCache.get(url);
  let img = null;
  try {
    if (url.startsWith('data:')) {
      img = nativeImage.createFromDataURL(url);
    } else {
      const res = await Promise.race([
        net.fetch(url),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000)),
      ]);
      if (res.ok) img = nativeImage.createFromBuffer(Buffer.from(await res.arrayBuffer()));
    }
    if (img && img.isEmpty()) img = null;
    if (img) {
      const { width } = img.getSize();
      if (width > 256) img = img.resize({ width: 256, quality: 'best' });
    }
  } catch { img = null; }
  if (notifIconCache.size > 200) notifIconCache.clear();
  if (img) notifIconCache.set(url, img); // in caso di errore si riprova alla notifica successiva
  return img;
}

const liveNotifications = new Set();
/** mostra una notifica di Windows; p.onClick (solo dal processo principale) sostituisce l'apertura del servizio */
async function showNotification(p = {}) {
  if (!Notification.isSupported()) return;
  const icon = (await serviceNotifIcon(p.iconUrl)) || appIcon;
  const n = new Notification({
    title: String(p.title || 'CONTROLLO.').slice(0, 200),
    body: String(p.body || '').slice(0, 600),
    icon,
    silent: !!p.silent,
  });
  liveNotifications.add(n);
  const done = () => liveNotifications.delete(n);
  n.on('click', () => {
    showWindow();
    if (typeof p.onClick === 'function') p.onClick();
    else send('activate-service', String(p.serviceId || ''), Number(p.notifId) || 0);
    done();
  });
  n.on('close', done);
  n.on('failed', done);
  n.show();
  if (win && !win.isFocused() && !settings().dnd) win.flashFrame(true);
}
ipcMain.on('notify', (_e, p = {}) => { showNotification({ ...p, onClick: undefined }); });

// ---------------------------------------------------------------------------
// Servizi aperti in una finestra separata (stessa sessione: si resta collegati)
// ---------------------------------------------------------------------------
const detachedWindows = new Map(); // serviceId → BrowserWindow
const detachedByContents = new Map(); // webContents.id → serviceId

ipcMain.handle('service:detach', (_e, id, opts = {}) => {
  const part = partitionFor(id);
  const existing = detachedWindows.get(id);
  if (existing && !existing.isDestroyed()) { existing.show(); existing.focus(); return true; }
  const url = String(opts.url || '');
  if (!/^https?:\/\//i.test(url)) return false;
  const name = String(opts.name || 'CONTROLLO.').slice(0, 80);
  const ses = session.fromPartition(part);
  configureSession(ses);
  serviceSessions.add(ses);
  const b = win && !win.isDestroyed() ? win.getBounds() : { x: 120, y: 120 };
  const w = new BrowserWindow({
    width: 1000, height: 760, x: b.x + 60, y: b.y + 50, minWidth: 360, minHeight: 300,
    title: name, icon: appIcon, autoHideMenuBar: true, backgroundColor: '#ffffff', alwaysOnTop: !!opts.alwaysOnTop,
    webPreferences: {
      partition: part, preload: SERVICE_PRELOAD, contextIsolation: true, sandbox: true, nodeIntegration: false,
      spellcheck: !!settings().spellcheck, backgroundThrottling: false, additionalArguments: ['--controllo-detached'],
    },
  });
  w.setMenuBarVisibility(false);
  if (process.platform === 'win32') w.setAppDetails({ appId: APP_ID, appIconPath: process.execPath, appIconIndex: 0, relaunchDisplayName: APP_NAME });
  const wcId = w.webContents.id;
  detachedWindows.set(id, w);
  detachedByContents.set(wcId, id);
  setupGuestContents(w.webContents);
  w.webContents.on('page-title-updated', (e, title) => { e.preventDefault(); w.setTitle(title && title !== name ? `${title} – ${name}` : name); });
  w.webContents.on('did-finish-load', () => {
    try {
      w.webContents.setZoomFactor(Number(opts.zoom) || 1);
      w.webContents.setAudioMuted(!!opts.muteAudio);
      w.webContents.send('config', { darkMode: !!opts.darkMode, customCss: String(opts.customCss || '') });
    } catch { /* ignore */ }
  });
  w.on('closed', () => {
    detachedWindows.delete(id);
    detachedByContents.delete(wcId);
    send('detached-closed', id);
  });
  w.loadURL(url);
  return true;
});

// Indietro/Avanti dei servizi: in Electron 45 canGoBack()/goBack() del tag <webview> non funzionano,
// quindi si usa navigationHistory del webContents della webview (solo webview di servizio).
ipcMain.handle('service:nav', (_e, wcId, action) => {
  const { webContents } = require('electron');
  const wc = webContents.fromId(Number(wcId));
  if (!wc || wc.isDestroyed() || wc.getType() !== 'webview') return { back: false, forward: false };
  const nh = wc.navigationHistory;
  if (action === 'back' && nh.canGoBack()) nh.goBack();
  else if (action === 'forward' && nh.canGoForward()) nh.goForward();
  return { back: nh.canGoBack(), forward: nh.canGoForward() };
});

ipcMain.on('service:attach', (_e, id) => { const w = detachedWindows.get(String(id)); if (w && !w.isDestroyed()) w.close(); });
ipcMain.on('service:detached-focus', (_e, id, notifId) => {
  const w = detachedWindows.get(String(id));
  if (!w || w.isDestroyed()) return;
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
  if (notifId) w.webContents.send('notification-click', Number(notifId) || 0);
});
ipcMain.on('detached:host', (e, channel, payload) => {
  const id = detachedByContents.get(e.sender.id);
  if (!id || !['notification', 'unread'].includes(channel)) return;
  send('detached-msg', id, channel, payload);
});

ipcMain.on('badge', (_e, b = {}) => {
  const overlay = typeof b.overlay === 'string' && b.overlay.startsWith('data:image/png;base64,') ? b.overlay : null;
  applyBadge({ count: Math.max(0, Number(b.count) || 0), indirect: Math.max(0, Number(b.indirect) || 0), overlay });
});

function hashPassword(pw, salt) {
  return crypto.pbkdf2Sync(String(pw), salt, 150000, 32, 'sha256').toString('hex');
}
function verifyPassword(pw) {
  const sec = store.get('security');
  if (!sec) return true;
  const a = Buffer.from(hashPassword(pw || '', sec.salt), 'hex');
  const b = Buffer.from(sec.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

ipcMain.handle('lock:set', (_e, pw, current) => {
  if (typeof pw !== 'string' || pw.length < 4) return { ok: false, error: 'La password deve avere almeno 4 caratteri.' };
  if (store.get('security') && !verifyPassword(current)) return { ok: false, error: 'Password attuale errata.' };
  const salt = crypto.randomBytes(16).toString('hex');
  store.set('security', { salt, hash: hashPassword(pw, salt) });
  updateTrayMenu();
  return { ok: true };
});
ipcMain.handle('lock:verify', async (_e, pw) => {
  const ok = verifyPassword(pw);
  if (!ok) await new Promise((r) => setTimeout(r, 600)); // rallenta i tentativi a forza bruta
  return ok;
});
ipcMain.handle('lock:clear', (_e, current) => {
  if (!verifyPassword(current)) return { ok: false, error: 'Password attuale errata.' };
  store.set('security', null);
  updateTrayMenu();
  return { ok: true };
});

ipcMain.handle('config:export', async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: T('Esporta configurazione'),
    defaultPath: `controllo-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  const data = Object.fromEntries(['settings', 'services', 'workspaces', 'todos'].map((k) => [k, store.get(k)]));
  fs.writeFileSync(filePath, JSON.stringify({ app: 'CONTROLLO', version: app.getVersion(), exportedAt: new Date().toISOString(), data }, null, 2));
  return true;
});

ipcMain.handle('config:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: T('Importa configurazione'), properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePaths[0]) return { ok: false };
  try {
    const parsed = JSON.parse(fs.readFileSync(filePaths[0], 'utf8'));
    const data = parsed.data || parsed;
    if (!Array.isArray(data.services)) throw new Error('File non valido: servizi mancanti.');
    const services = data.services.filter((s) => s && /^[a-z0-9-]{1,64}$/i.test(s.id) && /^https?:\/\//i.test(s.url || ''));
    store.data.services = services;
    store.data.workspaces = Array.isArray(data.workspaces) ? data.workspaces : [];
    store.data.todos = Array.isArray(data.todos) ? data.todos : store.data.todos;
    if (data.settings && typeof data.settings === 'object') store.data.settings = { ...DEFAULT_SETTINGS, ...data.settings };
    store.data.activeWorkspace = null;
    store.data.activeService = services[0]?.id || null;
    store.flush();
    applySettings();
    return { ok: true, count: services.length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.on('open-external', (_e, url) => openExternalSafe(String(url || '')));

// ---------------------------------------------------------------------------
// Funzioni aggiuntive: ogni file in src/main/features/*.js esporta register(ctx).
// I canali IPC devono chiamarsi "feat:<nome>:<azione>"; i dati vanno in store "featMain_<nome>".
// ---------------------------------------------------------------------------
const featureApis = new Map();
const shutdownHooks = [];

function featureContext(name) {
  const key = `featMain_${name}`;
  return {
    name,
    electron: require('electron'),
    app, ipcMain, store, safeStorage, net, shell, dialog, session, BrowserWindow, Notification, nativeImage, screen, powerMonitor,
    I18N_EN, T, uiLang, settings, appIcon, logoPNG,
    userData: app.getPath('userData'),
    srcDir: path.join(__dirname, '..'),
    getWindow: () => win,
    showWindow,
    /** invia un evento all'interfaccia (solo canali "feat:…") */
    send: (channel, ...args) => { if (/^feat:/.test(String(channel))) send(channel, ...args); },
    notify: (p) => showNotification(p),
    openExternal: openExternalSafe,
    configureSession,
    partitionFor,
    /** handler: { windowOpen(details, contents) → {action}|null, contextMenu(params, contents) → [voci], setupContents(contents) } */
    registerSessionHandler: (ses, handler) => sessionHandlers.set(ses, handler),
    /** voci extra del menu contestuale di tutte le pagine dei servizi: fn(params, contents) → [voci] */
    addContextMenuProvider: (fn) => { if (typeof fn === 'function') contextMenuProviders.push(fn); },
    provide: (apiName, api) => featureApis.set(apiName, api),
    use: (apiName) => featureApis.get(apiName),
    getData: () => store.get(key),
    setData: (v) => store.set(key, v),
    onShutdown: (fn) => shutdownHooks.push(fn),
    /** aggiunge una voce al menu "Strumenti": il clic esegue il comando registrato con CTRL.registerCommand({ id }) */
    addMenuItem: (item) => { if (item?.label && item?.command) { featureMenuItems.push(item); if (app.isReady()) buildMenu(); } },
    isLocked: () => !!store.get('security') && rendererLocked,
  };
}

let rendererLocked = false;
ipcMain.on('app:locked', (_e, v) => { rendererLocked = !!v; });

function loadFeatures() {
  const dir = path.join(__dirname, 'features');
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
    try {
      const mod = require(path.join(dir, f));
      if (typeof mod.register === 'function') mod.register(featureContext(path.basename(f, '.js')));
    } catch (err) {
      console.error(`[feature ${f}]`, err);
    }
  }
}

ipcMain.handle('app:features', () => {
  const dir = path.join(__dirname, '..', 'renderer', 'features');
  if (!fs.existsSync(dir)) return { scripts: [], styles: [] };
  const files = fs.readdirSync(dir).sort();
  return {
    scripts: files.filter((x) => x.endsWith('.js')).map((x) => `features/${x}`),
    styles: files.filter((x) => x.endsWith('.css')).map((x) => `features/${x}`),
  };
});
ipcMain.on('app:relaunch', () => { app.isQuitting = true; store.flush(); app.relaunch(); app.exit(0); });
ipcMain.on('app:devtools', () => win?.webContents.openDevTools({ mode: 'detach' }));

// ---------------------------------------------------------------------------
// Avvio
// ---------------------------------------------------------------------------
app.on('second-instance', showWindow);

app.whenReady().then(() => {
  // prima di mostrare l'interfaccia: applica eventuali modifiche fatte su un altro PC
  try { sync.startup(); } catch (err) { console.warn('[sync]', err.message); }
  loadFeatures();
  createWindow();
  applySettings();
  const fromMainFrame = (event) => {
    const contents = win?.webContents;
    return !!contents && event.sender === contents && event.senderFrame === contents.mainFrame;
  };
  const prepareRestart = () => new Promise((resolve) => {
    const finish = (ready) => {
      clearTimeout(timer);
      ipcMain.removeListener('updates:prepared', prepared);
      resolve(ready);
    };
    const prepared = (event) => { if (fromMainFrame(event)) finish(true); };
    const timer = setTimeout(() => finish(false), 3500);
    ipcMain.on('updates:prepared', prepared);
    send('updates:prepare');
  });
  const updates = startUpdateChecks({
    app, net, dialog, shell, getWindow: () => win, translate: T, prepareRestart,
    onStatus: (status) => send('updates:status', status),
    isLocked: () => rendererLocked,
  });
  ipcMain.handle('updates:status', (event) => fromMainFrame(event) ? updates.status() : null);
  ipcMain.handle('updates:check', (event) => fromMainFrame(event) ? updates.check() : null);
  ipcMain.handle('updates:install', (event, version) => fromMainFrame(event) ? updates.install(version) : null);

  setInterval(() => sync.poll(), 60 * 1000);
  let lastFocusPoll = 0;
  app.on('browser-window-focus', () => {
    if (Date.now() - lastFocusPoll > 20000) { lastFocusPoll = Date.now(); sync.poll(); }
  });

  // Blocco automatico per inattività
  setInterval(() => {
    const mins = Number(settings().autoLockMinutes) || 0;
    if (mins > 0 && store.get('security') && powerMonitor.getSystemIdleTime() >= mins * 60) send('lock');
  }, 15000);
});

app.on('before-quit', () => {
  app.isQuitting = true;
  for (const fn of shutdownHooks) { try { fn(); } catch { /* ignore */ } }
  try { sync.flush(); } catch { /* ignore */ }
  store.flush();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', showWindow);
