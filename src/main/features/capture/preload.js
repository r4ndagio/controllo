'use strict';
/** Preload della finestra "Appunto rapido": espone solo invio, chiusura e gli eventi di apertura/chiusura. */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('capture', {
  submit: (type, text) => ipcRenderer.send('feat:capture:submit', { type: type === 'note' ? 'note' : 'task', text: String(text || '') }),
  close: () => ipcRenderer.send('feat:capture:close'),
  onShow: (cb) => ipcRenderer.on('feat:capture:show', (_e, info) => cb(info)),
  onHidden: (cb) => ipcRenderer.on('feat:capture:hidden', (_e, info) => cb(info)),
});
