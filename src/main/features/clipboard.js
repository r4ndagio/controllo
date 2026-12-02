'use strict';
/**
 * Cronologia appunti: il processo principale controlla gli appunti di Windows ogni ~800 ms.
 * I dati restano solo su questo PC (store "featMain_clipboard", mai sincronizzati) oppure solo in memoria.
 * Electron 45 offre gli appunti asincroni (stile W3C: read/readText/has/write); se presente si usa anche l'API classica.
 */
const crypto = require('crypto');

const POLL_MS = 800;
const IMAGE_EVERY = 4; // un'immagine rimasta negli appunti si ricontrolla ogni ~3 s (leggerla costa di più)
const MAX_ITEMS = 50;
const MAX_IMAGES = 8;
const MAX_TEXT = 20000;
const MAX_IMAGE_BYTES = 200 * 1024;
const MAX_SOURCE_IMAGE = 25 * 1024 * 1024;
const DEFAULTS = { enabled: true, memoryOnly: false, images: true };
const RAW = (f) => `electron application/osclipboard;format="${f}"`;

/** adattatore: stessa interfaccia asincrona sia per l'API nuova sia per quella classica */
function makeClip(electron) {
  const cb = electron.clipboard;
  const legacy = typeof cb.availableFormats === 'function';
  return {
    async text() { return String((await cb.readText()) || ''); },
    async writeText(t) { await cb.writeText(t); },
    async hasText() {
      if (legacy) return cb.availableFormats().some((f) => f === 'text/plain');
      return !!(await cb.has('text/plain'));
    },
    async hasImage() {
      if (legacy) return cb.availableFormats().some((f) => f.startsWith('image/'));
      return !!(await cb.has('image/png'));
    },
    /** PNG dell'immagine negli appunti (Buffer) o null */
    async imagePNG() {
      if (legacy) { const img = cb.readImage(); return img.isEmpty() ? null : img.toPNG(); }
      const items = await cb.read();
      for (const it of items) {
        if (!it.types.includes('image/png')) continue;
        const blob = await it.getType('image/png');
        if (!blob || blob.size > MAX_SOURCE_IMAGE) return null;
        return Buffer.from(await blob.arrayBuffer());
      }
      return null;
    },
    async writeImage(png) {
      if (legacy) { cb.writeImage(electron.nativeImage.createFromBuffer(png)); return; }
      await cb.write([new electron.ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })]);
    },
    /** i gestori di password segnano i propri appunti come "da non registrare" */
    async excluded() {
      try {
        if (legacy) {
          if (cb.has('ExcludeClipboardContentFromMonitorProcessing')) return true;
          const b = cb.readBuffer('CanIncludeInClipboardHistory');
          return !!(b && b.length >= 4 && b.readUInt32LE(0) === 0);
        }
        if (await cb.has(RAW('ExcludeClipboardContentFromMonitorProcessing'))) return true;
        if (await cb.has(RAW('CanIncludeInClipboardHistory'))) {
          for (const it of await cb.read()) {
            const t = RAW('CanIncludeInClipboardHistory');
            if (!it.types.includes(t)) continue;
            const b = Buffer.from(await (await it.getType(t)).arrayBuffer());
            if (b.length >= 4 && b.readUInt32LE(0) === 0) return true;
          }
        }
      } catch { /* formato non disponibile */ }
      return false;
    },
  };
}

exports.register = (ctx) => {
  const { nativeImage } = ctx.electron;
  const clip = ctx.clipboardForTest || makeClip(ctx.electron);
  ctx.I18N_EN.extend({ Appunti: 'Clipboard' });
  ctx.addMenuItem({ label: 'Appunti', accelerator: 'CmdOrCtrl+Shift+V', command: 'clipboard-open' });

  const saved = ctx.getData() || {};
  const conf = { ...DEFAULTS, ...(saved.settings || {}) };
  let items = conf.memoryOnly ? [] : (Array.isArray(saved.items) ? saved.items.filter(validItem) : []);
  let lastText = null;
  let lastImageSig = null;
  let tick = 0;
  let pausedForLock = false;
  let polling = false;
  let timer = null;
  let notifyTimer = null;

  function validItem(it) {
    return it && typeof it.id === 'string' && (it.type === 'text' ? typeof it.text === 'string' : it.type === 'image' && /^data:image\/(png|jpeg);base64,/.test(it.data || ''));
  }

  function persist() {
    ctx.setData({ settings: { ...conf }, items: conf.memoryOnly ? [] : items });
  }

  function changed() {
    persist();
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => ctx.send('feat:clipboard:changed'), 60);
  }

  function prune() {
    // le voci fissate restano sempre; le altre: massimo MAX_ITEMS in totale e MAX_IMAGES immagini
    let images = 0;
    let count = 0;
    items = items.filter((it) => {
      if (it.pinned) return true;
      if (it.type === 'image' && ++images > MAX_IMAGES) return false;
      return ++count <= MAX_ITEMS;
    });
  }

  function add(entry) {
    const i = items.findIndex((x) => x.type === entry.type && (entry.type === 'text' ? x.text === entry.text : x.sig === entry.sig));
    if (i >= 0) {
      const [old] = items.splice(i, 1);
      old.ts = Date.now();
      items.unshift(old);
    } else {
      items.unshift({ id: `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`, ts: Date.now(), pinned: false, ...entry });
    }
    prune();
    changed();
  }

  const sigOf = (png) => `${png.length}:${crypto.createHash('sha1').update(png).digest('hex')}`;

  /** voce "immagine": quella originale se ≤ 200 KB, altrimenti una versione ridotta */
  function imageEntry(png, sig) {
    const img = nativeImage.createFromBuffer(png);
    if (img.isEmpty()) return null;
    const size = img.getSize();
    let data = png;
    let out = img;
    let mime = 'image/png';
    if (png.length > MAX_IMAGE_BYTES) {
      data = null;
      for (const w of [1024, 800, 600, 400, 280]) {
        out = size.width > w ? img.resize({ width: w, quality: 'good' }) : img;
        const p = out.toPNG();
        if (p.length <= MAX_IMAGE_BYTES) { data = p; mime = 'image/png'; break; }
        const j = out.toJPEG(80);
        if (j.length <= MAX_IMAGE_BYTES) { data = j; mime = 'image/jpeg'; break; }
      }
      if (!data) return null;
    }
    return { type: 'image', sig, data: `data:${mime};base64,${data.toString('base64')}`, w: size.width, h: size.height, reduced: data !== png };
  }

  async function poll() {
    if (!conf.enabled || polling) return;
    if (ctx.isLocked()) { pausedForLock = true; return; }
    polling = true;
    try {
      if (pausedForLock) {
        // ciò che è stato copiato mentre l'app era bloccata non viene registrato
        pausedForLock = false;
        tick = 0;
        lastText = await clip.text();
      }
      tick++;
      // il primo controllo dopo l'avvio registra solo lo stato attuale (ciò che era già negli appunti non entra)
      const priming = tick === 1;
      const text = (await clip.hasText()) ? await clip.text() : '';
      if (text) {
        if (text === lastText) return;
        lastText = text;
        lastImageSig = null;
        if (priming || !text.trim() || text.length > MAX_TEXT || ctx.isLocked() || (await clip.excluded())) return;
        add({ type: 'text', text });
        return;
      }
      const textJustCleared = lastText !== '';
      lastText = '';
      if (!conf.images || !(await clip.hasImage())) { lastImageSig = null; return; }
      // un'immagine nuova si legge subito; una già vista si ricontrolla solo ogni tanto
      if (!priming && !textJustCleared && lastImageSig && tick % IMAGE_EVERY) return;
      const png = await clip.imagePNG();
      if (!png) return;
      const sig = sigOf(png);
      if (sig === lastImageSig) return;
      lastImageSig = sig;
      if (priming || ctx.isLocked() || (await clip.excluded())) return;
      const entry = imageEntry(png, sig);
      if (entry) add(entry);
    } catch (err) {
      console.warn('[clipboard]', err.message);
    } finally {
      polling = false;
    }
  }

  function start() {
    stop();
    if (!conf.enabled) return;
    tick = 0;
    lastText = null;
    lastImageSig = null;
    timer = setInterval(poll, POLL_MS);
    poll();
  }
  function stop() { clearInterval(timer); timer = null; }

  // ---- IPC (dati mai inviati mentre l'app è bloccata)
  ctx.ipcMain.handle('feat:clipboard:list', (_e, q) => {
    if (ctx.isLocked()) return { items: [], settings: { ...conf }, locked: true };
    let list = items;
    if (typeof q === 'string' && q.trim()) {
      const n = norm(q.trim().slice(0, 200));
      list = items.filter((it) => it.type === 'text' && norm(it.text).includes(n));
    }
    return { items: list, settings: { ...conf } };
  });

  ctx.ipcMain.handle('feat:clipboard:copy', async (_e, id) => {
    if (ctx.isLocked()) return false;
    const it = items.find((x) => x.id === String(id));
    if (!it) return false;
    try {
      if (it.type === 'text') {
        lastText = it.text;
        await clip.writeText(it.text);
      } else {
        const img = nativeImage.createFromDataURL(it.data);
        if (img.isEmpty()) return false;
        const png = img.toPNG();
        lastText = '';
        await clip.writeImage(png);
        // l'immagine riscritta può essere codificata in modo diverso: la si rilegge per non duplicarla
        const back = await clip.imagePNG().catch(() => null);
        lastImageSig = back ? sigOf(back) : it.sig;
        if (back) it.sig = lastImageSig;
      }
    } catch (err) {
      console.warn('[clipboard] copia', err.message);
      return false;
    }
    // torna in cima alla lista
    items = [it, ...items.filter((x) => x !== it)];
    it.ts = Date.now();
    changed();
    return true;
  });

  ctx.ipcMain.handle('feat:clipboard:pin', (_e, id, pinned) => {
    const it = items.find((x) => x.id === String(id));
    if (!it) return false;
    it.pinned = !!pinned;
    prune();
    changed();
    return true;
  });

  ctx.ipcMain.handle('feat:clipboard:delete', (_e, id) => {
    const n = items.length;
    items = items.filter((x) => x.id !== String(id));
    if (items.length !== n) changed();
    return true;
  });

  ctx.ipcMain.handle('feat:clipboard:clear', (_e, keepPinned) => {
    items = keepPinned === false ? [] : items.filter((x) => x.pinned);
    changed();
    return true;
  });

  ctx.ipcMain.handle('feat:clipboard:settings', (_e, patch) => {
    if (patch && typeof patch === 'object') {
      for (const k of Object.keys(DEFAULTS)) if (typeof patch[k] === 'boolean') conf[k] = patch[k];
      if (!conf.images) items = items.filter((x) => x.type !== 'image' || x.pinned);
      if (conf.enabled) { if (!timer) start(); } else stop();
      changed();
    }
    return { ...conf };
  });

  ctx.onShutdown(() => { stop(); persist(); });
  ctx.app.whenReady().then(() => setTimeout(start, 1500));
};

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
