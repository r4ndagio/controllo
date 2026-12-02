'use strict';
/**
 * Appunto rapido: una scorciatoia globale (anche con CONTROLLO. nascosto nella barra delle applicazioni)
 * apre una piccola finestra per annotare un'attività o una nota. Il testo passa all'interfaccia
 * con "feat:capture:add" e viene confermato con "feat:capture:ack" (le voci non confermate restano in coda).
 */
const path = require('path');

const DEFAULT_SHORTCUT = 'CommandOrControl+Alt+Space';
const MAX_TEXT = 4000;
const W = 600;
const H = 128;

exports.register = (ctx) => {
  const { globalShortcut } = ctx.electron;
  ctx.I18N_EN.extend({
    'Appunto rapido': 'Quick capture',
    'Scrivi un\'attività o una nota…': 'Write a task or a note…',
    Attività: 'Task',
    Nota: 'Note',
    'Invio: attività': 'Enter: task',
    'Invio: nota': 'Enter: note',
    'Ctrl+Invio: nota': 'Ctrl+Enter: note',
    'Esc: chiudi': 'Esc: close',
    'Tab: cambia': 'Tab: switch',
    'Salvato': 'Saved',
    'Attività aggiunta': 'Task added',
    'Nota salvata': 'Note saved',
    'CONTROLLO. è bloccato: puoi solo aggiungere.': 'CONTROLLO. is locked: you can only add.',
  });

  const saved = ctx.getData() || {};
  const conf = {
    enabled: saved.enabled !== false,
    shortcut: typeof saved.shortcut === 'string' && saved.shortcut ? saved.shortcut : DEFAULT_SHORTCUT,
  };
  let registered = null; // scorciatoia attualmente registrata
  let lastError = null;
  let popup = null;
  let popupReady = null;
  let showWhenReady = false;
  const pending = []; // voci inviate all'interfaccia e non ancora confermate

  // ---------------------------------------------------------------- scorciatoia globale
  function unregister() {
    if (registered) { try { globalShortcut.unregister(registered); } catch { /* ignore */ } }
    registered = null;
  }

  function register() {
    unregister();
    lastError = null;
    if (!conf.enabled) return true;
    try {
      const ok = globalShortcut.register(conf.shortcut, () => openPopup());
      if (ok) { registered = conf.shortcut; return true; }
      lastError = 'busy';
    } catch {
      lastError = 'invalid';
    }
    return false;
  }

  function status() {
    return { enabled: conf.enabled, shortcut: conf.shortcut, defaultShortcut: DEFAULT_SHORTCUT, active: !!registered, error: lastError };
  }

  // ---------------------------------------------------------------- finestra
  function theme() {
    const t = ctx.settings().theme;
    if (t === 'light' || t === 'dark') return t;
    return ctx.electron.nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  }

  function strings() {
    const T = ctx.T;
    return {
      lang: ctx.uiLang(),
      theme: theme(),
      locked: ctx.isLocked(),
      placeholder: T('Scrivi un\'attività o una nota…'),
      task: T('Attività'),
      note: T('Nota'),
      hintTask: [T('Invio: attività'), T('Ctrl+Invio: nota'), T('Esc: chiudi')],
      hintNote: [T('Invio: nota'), T('Tab: cambia'), T('Esc: chiudi')],
      saved: T('Salvato'),
      lockedHint: T('CONTROLLO. è bloccato: puoi solo aggiungere.'),
      title: T('Appunto rapido'),
    };
  }

  function createPopup() {
    popup = new ctx.BrowserWindow({
      width: W, height: H, show: false, frame: false, transparent: true, resizable: false,
      movable: true, minimizable: false, maximizable: false, fullscreenable: false, skipTaskbar: true,
      alwaysOnTop: true, hasShadow: false, title: 'CONTROLLO.', icon: ctx.appIcon,
      backgroundColor: '#00000000',
      webPreferences: {
        preload: path.join(__dirname, 'capture', 'preload.js'),
        contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true,
        webviewTag: false, navigateOnDragDrop: false, devTools: !ctx.app.isPackaged,
      },
    });
    popup.setAlwaysOnTop(true, 'pop-up-menu');
    popup.setMenu(null);
    const wc = popup.webContents;
    wc.on('will-navigate', (e) => e.preventDefault());
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-attach-webview', (e) => e.preventDefault());
    popupReady = new Promise((resolve) => wc.once('did-finish-load', resolve));
    popup.loadFile(path.join(ctx.srcDir, 'renderer', 'features', 'capture', 'capture.html'));
    popup.on('blur', () => hidePopup(false));
    popup.on('closed', () => { popup = null; popupReady = null; });
  }

  async function openPopup() {
    if (!popup || popup.isDestroyed()) createPopup();
    if (popup.isVisible()) { popup.focus(); return; }
    showWhenReady = true;
    await popupReady;
    if (!showWhenReady || !popup) return;
    showWhenReady = false;
    const { screen } = ctx;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const wa = display.workArea;
    popup.setBounds({ x: Math.round(wa.x + (wa.width - W) / 2), y: Math.round(wa.y + wa.height * 0.28), width: W, height: H });
    popup.webContents.send('feat:capture:show', strings());
    popup.show();
    popup.focus();
    popup.webContents.focus();
  }

  function hidePopup(clear) {
    showWhenReady = false;
    if (!popup || popup.isDestroyed() || !popup.isVisible()) return;
    // con l'app bloccata non resta nessuna bozza visibile alla riapertura
    popup.webContents.send('feat:capture:hidden', { clear: !!clear || ctx.isLocked() });
    popup.hide();
  }

  const fromPopup = (e) => popup && !popup.isDestroyed() && e.sender === popup.webContents;

  // ---------------------------------------------------------------- IPC della finestra
  ctx.ipcMain.on('feat:capture:submit', (e, p) => {
    if (!fromPopup(e) || !p || typeof p !== 'object') return;
    const type = p.type === 'note' ? 'note' : 'task';
    const text = String(p.text || '').replace(/\r\n?/g, '\n').trim().slice(0, MAX_TEXT);
    if (!text) return;
    const item = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`, type, text, ts: Date.now() };
    pending.push(item);
    if (pending.length > 50) pending.shift();
    ctx.send('feat:capture:add', item);
    setTimeout(() => hidePopup(true), 350);
  });
  ctx.ipcMain.on('feat:capture:close', (e) => { if (fromPopup(e)) hidePopup(true); });

  // ---------------------------------------------------------------- IPC dell'interfaccia
  ctx.ipcMain.handle('feat:capture:ack', (_e, id) => {
    const i = pending.findIndex((x) => x.id === String(id));
    if (i >= 0) pending.splice(i, 1);
    return true;
  });
  ctx.ipcMain.handle('feat:capture:pending', () => pending.slice());
  ctx.ipcMain.handle('feat:capture:open', () => { openPopup(); return true; });
  ctx.ipcMain.handle('feat:capture:status', () => status());
  ctx.ipcMain.handle('feat:capture:configure', (_e, patch) => {
    if (!patch || typeof patch !== 'object') return status();
    const prev = { ...conf };
    if (typeof patch.enabled === 'boolean') conf.enabled = patch.enabled;
    if (typeof patch.shortcut === 'string') {
      const s = patch.shortcut.trim();
      if (/^[A-Za-z0-9+]{3,60}$/.test(s) && /\+/.test(s)) conf.shortcut = s;
      else return { ...status(), error: 'invalid' };
    }
    if (!register() && prev.enabled && conf.enabled && patch.shortcut) {
      // la nuova combinazione non è disponibile: si torna a quella precedente
      const err = lastError;
      Object.assign(conf, prev);
      register();
      ctx.setData({ ...conf });
      return { ...status(), error: err, rejected: patch.shortcut };
    }
    ctx.setData({ ...conf });
    return status();
  });

  ctx.onShutdown(() => {
    unregister();
    if (popup && !popup.isDestroyed()) popup.destroy();
  });
  ctx.app.whenReady().then(() => {
    register();
    if (lastError) console.warn(`[capture] scorciatoia ${conf.shortcut} non disponibile (${lastError})`);
  });
};
