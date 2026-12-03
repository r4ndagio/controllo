# Writing a CONTROLLO. feature

CONTROLLO. is an Electron 45 app with a vanilla HTML/CSS/JS interface (no build step, no framework).
Extra features are self-contained modules that the app loads automatically:

| Where | What | Loaded |
|---|---|---|
| `src/main/features/<name>.js` | main-process part: exports `register(ctx)` | at startup, alphabetically, before the window opens |
| `src/renderer/features/<name>.js` | interface part: a classic script (IIFE) that uses `window.CTRL` | after the state is loaded, before the UI is drawn |
| `src/renderer/features/<name>.css` | styles for the feature | automatically, with the script |

A feature owns **only its own files**. Never edit `app.js`, `main.js`, `preload.js`, `styles.css`, `index.html`,
`recipes.js`, `sync.js` or another feature's files: if you need a change there, describe it in your report.

## Interface API (`window.CTRL`)

```js
(() => {
  const { ui: { h, ICON, toast, openModal, confirmDialog, promptDialog }, app, store, tr } = CTRL;

  CTRL.registerFeature({ id: 'notes', init: async () => { /* runs once the UI is ready */ } });

  // full-screen view, with a button at the top of the sidebar when sidebar: true
  CTRL.registerView({ id: 'today', title: 'Oggi', icon: '<svg…>', sidebar: true, shortcut: 'Ctrl+Shift+O',
    render(container) {}, onShow(container) {}, onHide() {}, badge: () => 0 });

  // side panel (like Tasks / Notification Center), button in the bottom sidebar tools
  CTRL.registerPanel({ id: 'clipboard', title: 'Appunti', icon: '<svg…>', render(container) {}, onShow() {}, onHide() {}, badge: () => 0 });

  CTRL.registerCommand({ id: 'notes-new', label: 'Nuova nota', icon, keywords: 'note memo', shortcut: 'Ctrl+Shift+E', run() {} });
  CTRL.registerSearchProvider({ id: 'notes', label: 'Note', limit: 6,
    search: async (raw, q /* lower-case, no accents */) => [{ title, subtitle, meta, icon /* svg html */, service /* svc */, run() {} }] });
  CTRL.registerSettingsTab({ id: 'ai', label: 'Intelligenza artificiale', icon, render: (rerender) => [/* nodes */] });
  CTRL.registerWidget({ id: 'clocks', title: 'Orologi', size: 's' | 'm' | 'l', render(container) {}, dispose() {} });

  // a service that is not a web page (mail client, browser). Recipe/service has kind: '<type>'.
  CTRL.registerServiceType({ type: 'mail', create(el, ctx) {
    // ctx: service(), isActive(), activate(), setUnread(direct, indirect), notify({title, body}),
    //      setError(msg|null), saveService(patch)
    return { destroy() {}, reload() {}, home() {}, getURL() {}, find(text, opts) {}, stopFind() {},
             canGoBack() {}, goBack() {}, canGoForward() {}, goForward() {}, setMuted(m) {} };
  } });

  CTRL.on('notification', ({ service, notification, suppressed }) => {});   // also: service, view, dnd, lock, ready, todos
  store.get('notes', []); store.set('notes', value); store.update('notes', (old) => next, []);  // persisted in S.feat.<name>
  await CTRL.invoke('feat:notes:something', arg);  CTRL.onMain('feat:notes:event', (payload) => {});
  app.services(); app.activate(id); app.notifications(); app.addTodo(text, { due }); app.updateTodos(fn);
  app.isDnd(); app.setDnd(true); app.isLocked(); app.showView(id); app.togglePanel(id); app.openSettings(tab);
  ui.toggleRow(label, desc, value, onChange); ui.selectRow(label, desc, value, [[v, label]], onChange); ui.section(title);
})();
```

`h(tag, props, ...children)` builds DOM: `h('button', { class: 'btn primary', onclick }, 'Salva')`. `html:` sets innerHTML
(only for trusted SVG icons — never for user or web content). `ICON` has ready-made SVG icons (plus, gear, x, search,
trash, edit, refresh, bell, todo, inbox, cloud, layers, home, external, download, upload, bolt…).

**Persisted data:** `CTRL.store` writes into `S.feat.<name>` (saved to `%APPDATA%\CONTROLLO\controllo.json`).
Keys synced between PCs: `notes, calendar, today, widgets, ai, browser, adblock, focus, mail` (see `src/main/sync.js`).
Never put secrets (passwords, API keys, cookies) in `CTRL.store`: keep them in the main process (below).

## Main-process API (`register(ctx)`)

```js
exports.register = (ctx) => {
  ctx.ipcMain.handle('feat:notes:save', async (_e, arg) => {});   // channels MUST be "feat:<name>:<action>"
  ctx.send('feat:notes:changed', payload);                           // to the interface
  ctx.getData() / ctx.setData(v);                                    // main-only storage (store key featMain_<name>)
  ctx.safeStorage.encryptString(secret).toString('base64');          // secrets: always encrypted with DPAPI
  ctx.notify({ title, body, iconUrl /* data:image/png or https */, onClick() {} });
  ctx.addMenuItem({ label: 'Appunto rapido', accelerator: 'CmdOrCtrl+Shift+Space', command: '<CTRL command id>' });
  ctx.configureSession(ses); ctx.registerSessionHandler(ses, { windowOpen(details, contents) {}, contextMenu(params, contents) {}, setupContents(contents) {} });
  ctx.addContextMenuProvider((params, contents) => [/* voci extra nel menu contestuale di tutte le pagine dei servizi */]);
  ctx.provide('adblock', api); ctx.use('adblock');                   // share an API with other main features
  ctx.onShutdown(fn); ctx.isLocked(); ctx.uiLang(); ctx.T(italianText); ctx.I18N_EN.extend({...});
  // also: app, BrowserWindow, session, net, shell, dialog, screen, powerMonitor, nativeImage, Notification,
  //       electron (full module), appIcon, logoPNG(size), userData, srcDir, getWindow(), showWindow(), openExternal(url)
};
```

## Rules

**Language.** Write every visible string in Italian (the source language) and register the English translation:
`CTRL.i18n.extend({ 'Nuova nota': 'New note' }, [[/^(\d+) note$/, '$1 notes']])` in the interface file,
`ctx.I18N_EN.extend(...)` in the main file. The interface is translated automatically while it is drawn. User content
(note text, mail, page titles) must not be translated: put it in elements with the attribute `data-no-i18n`.
Dates and numbers: `toLocaleString(CTRL.locale)`.

**Security.**
- The interface has a strict CSP (`connect-src 'none'`): every network request goes through the main process (`ctx.net.fetch`).
- Never inject web, mail or user content as HTML. Mail HTML must be shown in a sandboxed `<iframe sandbox srcdoc>` (no scripts, remote images blocked by default) or as plain text.
- Secrets (passwords, API keys, tokens) only in the main process, encrypted with `ctx.safeStorage`. Never send them back to the interface; show only "configured / not configured".
- Validate every IPC argument in the main process.
- No `eval`, no `new Function`, no remote scripts.

**Design.** Modern, clean, fast and simple, for users from "never used a PC" to power users: sensible defaults that just
work, advanced options tucked away. Reuse the existing look: CSS variables `--bg --surface --surface-2 --border --text --muted
--accent --accent-2 --danger --shadow`, classes `btn` (`primary`, `danger`), `icon-btn`, `card`, `card pad`, `toggle-row`,
`tr-text/tr-title/tr-desc`, `section-title`, `chip`/`chip on`, `field`, `hint`, `empty-hint`, `row`, `grow`, `spacer`.
Side panels reuse the `.todos` layout (`header`, list, `footer`). Light and dark themes must both work
(`[data-theme=dark]` and `prefers-color-scheme`). Prefix your CSS classes with the feature name.

**Performance.** No work at startup that can wait. No timers faster than needed; stop them when the view is hidden. Render
lists incrementally or cap them. Keep memory bounded (cap histories). Lazy-load heavy modules in the main process
(`require` inside the handler).

**Dependencies.** Already installed: `imapflow`, `nodemailer`, `mailparser`, `node-ical`, `@ghostery/adblocker-electron`,
`sql.js`. Do not install other packages; ask in your report if you really need one.

## Testing

- `npm run check` must pass (add nothing to it: the lead adds new files).
- Run the app with **your own profile and port**: `$env:CONTROLLO_USER_DATA="$env:TEMP\controllo-<name>"; Start-Process node_modules\electron\dist\electron.exe -ArgumentList ".","--remote-debugging-port=<port>"`.
- Drive it with CDP. A helper is available: `node <scratchpad>\cdp.mjs <port> <png|-> "<js expression>" [webview-url-substring]`.
- Stop only **your** test instance. The user's own CONTROLLO is running on this PC: never touch processes named `CONTROLLO`
  and never move or resize windows that aren't yours. Stop yours with
  `Get-CimInstance Win32_Process -Filter "Name='electron.exe'" | Where-Object { $_.CommandLine -like '*--remote-debugging-port=<port>*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }`.
- Delete your test profile when done. Do not commit or push.
