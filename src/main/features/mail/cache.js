'use strict';
/**
 * Cache locale (solo intestazioni) di un account: le ultime CAP intestazioni per cartella,
 * l'elenco delle cartelle e gli indirizzi recenti per l'autocompletamento.
 * I corpi dei messaggi non vengono mai salvati su disco.
 */
const fs = require('fs');
const path = require('path');

const CAP = 500;
const CONTACTS_CAP = 1000;

class MailCache {
  constructor(file) {
    this.file = file;
    this.data = null;
    this.timer = null;
  }

  load() {
    if (this.data) return this.data;
    let d = null;
    try { d = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { d = null; }
    if (!d || d.v !== 1 || typeof d.folders !== 'object') d = { v: 1, folders: {}, folderList: [], contacts: [] };
    if (!Array.isArray(d.contacts)) d.contacts = [];
    if (!Array.isArray(d.folderList)) d.folderList = [];
    this.data = d;
    return d;
  }

  folder(p) {
    const d = this.load();
    if (!d.folders[p]) d.folders[p] = { uidValidity: '', items: [], total: 0, synced: 0 };
    return d.folders[p];
  }

  hasFolder(p) { return !!this.load().folders[p]; }

  /** inserisce/aggiorna intestazioni mantenendo l'ordine per UID decrescente e il limite */
  merge(p, headers) {
    const f = this.folder(p);
    if (!headers.length) return f;
    const map = new Map(f.items.map((h) => [h.uid, h]));
    for (const h of headers) {
      const old = map.get(h.uid);
      map.set(h.uid, old && !h.snippet && old.snippet ? { ...h, snippet: old.snippet } : h);
    }
    f.items = [...map.values()].sort((a, b) => b.uid - a.uid).slice(0, CAP);
    return f;
  }

  /** aggiunge intestazioni più vecchie solo se c'è ancora posto (la cache resta limitata) */
  appendOlder(p, headers) {
    const f = this.folder(p);
    if (f.items.length >= CAP) return;
    this.merge(p, headers);
  }

  removeUids(p, uids) {
    if (!this.load().folders[p]) return;
    const set = new Set(uids);
    const f = this.folder(p);
    f.items = f.items.filter((h) => !set.has(h.uid));
  }

  setFlags(p, uids, add = [], remove = []) {
    if (!this.load().folders[p]) return;
    const set = new Set(uids);
    const key = { '\\Seen': 'seen', '\\Flagged': 'flagged', '\\Answered': 'answered', '\\Draft': 'draft' };
    for (const h of this.folder(p).items) {
      if (!set.has(h.uid)) continue;
      for (const f of add) if (key[f]) h[key[f]] = true;
      for (const f of remove) if (key[f]) h[key[f]] = false;
    }
  }

  setFolderList(list) { this.load().folderList = list; this.save(); }
  folderList() { return this.load().folderList; }

  dropFolder(p) { delete this.load().folders[p]; }

  /** rimuove dalla cache le cartelle che non esistono più */
  pruneFolders(paths) {
    const keep = new Set(paths);
    const d = this.load();
    for (const p of Object.keys(d.folders)) if (!keep.has(p)) delete d.folders[p];
  }

  // ---- indirizzi recenti
  addContacts(list, weight = 1) {
    const d = this.load();
    const map = new Map(d.contacts.map((c) => [c.address.toLowerCase(), c]));
    const now = Date.now();
    for (const a of list || []) {
      if (!a || !a.address || !/@/.test(a.address) || /no-?reply|mailer-daemon|notifications?@|bounce/i.test(a.address)) continue;
      const k = a.address.toLowerCase();
      const c = map.get(k) || { address: a.address, name: '', n: 0, ts: 0 };
      if (a.name && !c.name) c.name = a.name;
      c.n += weight;
      c.ts = Math.max(c.ts, now);
      map.set(k, c);
    }
    d.contacts = [...map.values()].sort((a, b) => b.n - a.n || b.ts - a.ts).slice(0, CONTACTS_CAP);
  }

  findContacts(q, limit = 8) {
    const s = String(q || '').toLowerCase().trim();
    if (!s) return [];
    return this.load().contacts
      .filter((c) => c.address.toLowerCase().includes(s) || (c.name || '').toLowerCase().includes(s))
      .slice(0, limit)
      .map((c) => ({ name: c.name, address: c.address }));
  }

  // ---- disco
  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 2000);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    if (!this.data) return;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.warn('[mail] cache non salvata', err.message);
    }
  }

  destroy() {
    clearTimeout(this.timer);
    this.timer = null;
    this.data = null;
    try { fs.rmSync(this.file, { force: true }); } catch { /* ignore */ }
  }
}

module.exports = { MailCache, CAP };
