'use strict';
/**
 * Download del browser: salvataggio nella cartella Download (o con richiesta del percorso),
 * avanzamento verso l'interfaccia, apri / mostra nella cartella / pausa / annulla.
 * I file scaricati ricevono il "Mark of the Web" (Zone.Identifier) come nei browser normali.
 */
const fs = require('fs');
const path = require('path');

const MAX = 100;

function uniquePath(dir, name) {
  const safe = String(name || 'download').replace(/[\\/:*?"<>|\r\n]+/g, '_').replace(/^\.+/, '').slice(0, 180) || 'download';
  const ext = path.extname(safe);
  const base = safe.slice(0, safe.length - ext.length);
  let p = path.join(dir, safe);
  for (let i = 1; fs.existsSync(p) && i < 1000; i += 1) p = path.join(dir, `${base} (${i})${ext}`);
  return p;
}

function markOfTheWeb(file, url) {
  if (process.platform !== 'win32') return;
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return;
    u.username = ''; u.password = '';
    fs.writeFileSync(`${file}:Zone.Identifier`, `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=${u.href}\r\n`);
  } catch { /* file system senza flussi alternativi */ }
}

function createDownloads({ ctx, getConf, saveList, initialList, emit }) {
  const items = new Map(); // id → DownloadItem (solo quelli in corso)
  const list = initialList().filter((d) => d && d.id && d.state !== 'progressing').slice(0, MAX);
  let seq = 0;
  const timers = new Map();

  const dir = () => {
    const c = getConf();
    try { if (c.dir && fs.statSync(c.dir).isDirectory()) return c.dir; } catch { /* cartella non più disponibile */ }
    return ctx.app.getPath('downloads');
  };
  const pub = (d) => ({ id: d.id, sid: d.sid, url: d.url, filename: d.filename, path: d.path, total: d.total, received: d.received, state: d.state, paused: !!d.paused, start: d.start, end: d.end || 0 });
  const persist = () => saveList(list.filter((d) => d.state !== 'progressing').slice(0, MAX).map(pub));

  function send(d, now) {
    if (now) { clearTimeout(timers.get(d.id)); timers.delete(d.id); emit(pub(d)); return; }
    if (timers.has(d.id)) return;
    timers.set(d.id, setTimeout(() => { timers.delete(d.id); emit(pub(d)); }, 300));
  }

  function track(sid, item) {
    const id = `${Date.now().toString(36)}${(seq += 1).toString(36)}`;
    const conf = getConf();
    const folder = dir();
    const name = item.getFilename();
    if (conf.ask) item.setSaveDialogOptions({ defaultPath: path.join(folder, name) });
    else item.setSavePath(uniquePath(folder, name));
    const d = { id, sid, url: item.getURL(), filename: name, path: item.getSavePath() || '', total: item.getTotalBytes(), received: 0, state: 'progressing', paused: false, start: Date.now() };
    list.unshift(d);
    if (list.length > MAX) list.length = MAX;
    items.set(id, item);
    item.on('updated', (_e, state) => {
      d.received = item.getReceivedBytes();
      d.total = item.getTotalBytes();
      d.paused = item.isPaused();
      d.state = state === 'interrupted' ? 'interrupted' : 'progressing';
      const p = item.getSavePath();
      if (p) { d.path = p; d.filename = path.basename(p); }
      send(d);
    });
    item.once('done', (_e, state) => {
      d.state = state; // completed | cancelled | interrupted
      d.received = item.getReceivedBytes();
      const p = item.getSavePath();
      if (p) { d.path = p; d.filename = path.basename(p); }
      d.end = Date.now();
      items.delete(id);
      if (state === 'completed' && d.path) markOfTheWeb(d.path, d.url);
      send(d, true);
      persist();
    });
    send(d, true);
  }

  function action(id, act) {
    const d = list.find((x) => x.id === id);
    if (!d) return false;
    const item = items.get(id);
    switch (act) {
      case 'open':
        if (d.state !== 'completed' || !fs.existsSync(d.path)) return false;
        ctx.shell.openPath(d.path);
        return true;
      case 'show':
        if (d.path && fs.existsSync(d.path)) ctx.shell.showItemInFolder(d.path);
        else ctx.shell.openPath(path.dirname(d.path || dir()));
        return true;
      case 'pause': if (item && !item.isPaused()) item.pause(); d.paused = true; send(d, true); return true;
      case 'resume': if (item && item.canResume()) item.resume(); d.paused = false; send(d, true); return true;
      case 'cancel': if (item) item.cancel(); return true;
      case 'remove': {
        if (item) return false;
        list.splice(list.indexOf(d), 1);
        persist();
        return true;
      }
      default: return false;
    }
  }

  function clearFinished() {
    for (let i = list.length - 1; i >= 0; i -= 1) if (list[i].state !== 'progressing') list.splice(i, 1);
    persist();
    return list.map(pub);
  }

  return { track, action, clearFinished, dir, list: () => list.map(pub) };
}

module.exports = { createDownloads };
