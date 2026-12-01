'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const EVENTS = new Set(['menu', 'activate-service', 'lock', 'window-focus', 'sync-remote']);

contextBridge.exposeInMainWorld('controllo', {
  getState: () => ipcRenderer.invoke('state:get'),
  saveState: (state) => ipcRenderer.send('state:save', state),
  prepareService: (id, opts) => ipcRenderer.invoke('service:prepare', id, opts),
  clearServiceData: (id) => ipcRenderer.invoke('service:clear', id),
  notify: (n) => ipcRenderer.send('notify', n),
  setBadge: (b) => ipcRenderer.send('badge', b),
  lock: {
    set: (pw, current) => ipcRenderer.invoke('lock:set', pw, current),
    verify: (pw) => ipcRenderer.invoke('lock:verify', pw),
    clear: (current) => ipcRenderer.invoke('lock:clear', current),
  },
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
  platform: process.platform,
});
