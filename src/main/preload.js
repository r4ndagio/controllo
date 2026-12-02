'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const EVENTS = new Set(['menu', 'activate-service', 'lock', 'window-focus', 'sync-remote', 'detached-msg', 'detached-closed', 'updates:status', 'updates:prepare']);
const isFeat = (ch) => typeof ch === 'string' && /^feat:[a-z0-9-]+:[a-z0-9:-]+$/i.test(ch);

contextBridge.exposeInMainWorld('controllo', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveState: (state) => ipcRenderer.send('state:save', state),
  prepareService: (id, opts) => ipcRenderer.invoke('service:prepare', id, opts),
  clearServiceData: (id) => ipcRenderer.invoke('service:clear', id),
  detachService: (id, opts) => ipcRenderer.invoke('service:detach', id, opts),
  attachService: (id) => ipcRenderer.send('service:attach', id),
  navService: (wcId, action) => ipcRenderer.invoke('service:nav', wcId, action),
  focusDetached: (id, notifId) => ipcRenderer.send('service:detached-focus', id, notifId),
  notify: (n) => ipcRenderer.send('notify', n),
  setBadge: (b) => ipcRenderer.send('badge', b),
  lock: {
    set: (pw, current) => ipcRenderer.invoke('lock:set', pw, current),
    verify: (pw) => ipcRenderer.invoke('lock:verify', pw),
    clear: (current) => ipcRenderer.invoke('lock:clear', current),
  },
  updateStatus: () => ipcRenderer.invoke('updates:status'),
  checkUpdates: () => ipcRenderer.invoke('updates:check'),
  installUpdate: (version) => ipcRenderer.invoke('updates:install', version),
  updatePrepared: () => ipcRenderer.send('updates:prepared'),
  exportConfig: () => ipcRenderer.invoke('config:export'),
  importConfig: () => ipcRenderer.invoke('config:import'),
  sync: {
    status: () => ipcRenderer.invoke('sync:status'),
    chooseFolder: () => ipcRenderer.invoke('sync:choose-folder'),
    enable: (folder, pass, mode) => ipcRenderer.invoke('sync:enable', folder, pass, mode),
    disable: () => ipcRenderer.invoke('sync:disable'),
    now: () => ipcRenderer.invoke('sync:now'),
    pull: () => ipcRenderer.invoke('sync:pull'),
    push: () => ipcRenderer.invoke('sync:push'),
  },
  openExternal: (url) => ipcRenderer.send('open-external', url),
  openDevTools: () => ipcRenderer.send('app:devtools'),
  relaunch: () => ipcRenderer.send('app:relaunch'),
  on: (channel, cb) => {
    if (!EVENTS.has(channel)) return;
    ipcRenderer.on(channel, (_e, ...args) => cb(...args));
  },
  // ---- funzioni aggiuntive: solo canali "feat:<nome>:…"
  features: () => ipcRenderer.invoke('app:features'),
  setLocked: (v) => ipcRenderer.send('app:locked', !!v),
  invoke: (channel, ...args) => (isFeat(channel) ? ipcRenderer.invoke(channel, ...args) : Promise.reject(new Error('Canale non consentito'))),
  send: (channel, ...args) => { if (isFeat(channel)) ipcRenderer.send(channel, ...args); },
  onMain: (channel, cb) => {
    if (!isFeat(channel)) return () => {};
    const fn = (_e, ...args) => cb(...args);
    ipcRenderer.on(channel, fn);
    return () => ipcRenderer.removeListener(channel, fn);
  },
  platform: process.platform,
});
