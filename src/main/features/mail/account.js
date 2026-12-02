'use strict';
/**
 * Un account di posta: una connessione IMAP (con IDLE per i nuovi messaggi), riconnessione
 * automatica con attese crescenti, cache delle intestazioni e invio via SMTP.
 */
const { EventEmitter } = require('events');
const U = require('./util');
const { PROVIDERS } = require('./presets');

const BACKOFF = [2000, 5000, 15000, 30000, 60000, 120000, 300000];
const PAGE = 50;
const POLL_MS = 5 * 60 * 1000;
const BACK_TO_INBOX_MS = 30 * 1000;
const PARSED_LRU = 8;

const isOAuth = (cfg) => cfg && cfg.auth === 'oauth2';

/** pass: la password, oppure il token di accesso per gli account collegati con OAuth (XOAUTH2) */
function imapOptions(cfg, pass, extra = {}) {
  const sec = cfg.imap.security;
  const user = extra.user || cfg.user || cfg.email;
  return {
    host: cfg.imap.host,
    port: cfg.imap.port,
    secure: sec === 'tls',
    doSTARTTLS: sec === 'starttls' ? true : (sec === 'none' ? false : undefined),
    auth: isOAuth(cfg) ? { user, accessToken: pass } : { user, pass },
    // Exchange Online chiude la sessione IMAP quando scade il token: imapflow la chiude prima, in un momento libero
    sessionExpires: isOAuth(cfg) && extra.expires ? extra.expires : undefined,
    logger: false,
    clientInfo: { name: 'CONTROLLO' },
    tls: cfg.allowInvalidCert ? { rejectUnauthorized: false } : undefined,
    connectionTimeout: 30000,
    greetingTimeout: 16000,
    maxIdleTime: 4 * 60 * 1000,
    ...extra.options,
  };
}

function smtpOptions(cfg, pass, extra = {}) {
  const sec = cfg.smtp.security;
  return {
    host: cfg.smtp.host,
    port: cfg.smtp.port,
    secure: sec === 'tls',
    requireTLS: sec === 'starttls',
    ignoreTLS: sec === 'none',
    auth: isOAuth(cfg) ? { type: 'OAuth2', user: extra.user || cfg.user || cfg.email, accessToken: pass } : { user: extra.user || cfg.user || cfg.email, pass },
    tls: cfg.allowInvalidCert ? { rejectUnauthorized: false } : undefined,
    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 90000,
    logger: false,
  };
}

/** compone il messaggio MIME (Buffer) e la busta SMTP */
/**
 * Immagini incorporate come data URL (es. il logo della firma) → allegati in linea con cid:, che tutti i
 * programmi di posta mostrano (molti invece scartano i data URL).
 */
function inlineDataImages(html) {
  const inline = [];
  if (!html) return { html, inline };
  const crypto = require('crypto');
  const seen = new Map();
  const out = html.replace(/(<img\b[^>]*?\bsrc\s*=\s*)(["'])(data:image\/(png|jpe?g|gif|webp);base64,([a-z0-9+/=\s]+))\2/gi, (m, pre, q, _url, ext, b64) => {
    if (inline.length >= 20) return m;
    const data = b64.replace(/\s+/g, '');
    let cid = seen.get(data);
    if (!cid) {
      cid = `${crypto.randomBytes(8).toString('hex')}@controllo`;
      seen.set(data, cid);
      const type = `image/${ext.toLowerCase() === 'jpg' ? 'jpeg' : ext.toLowerCase()}`;
      inline.push({ cid, filename: `image${inline.length + 1}.${ext.toLowerCase() === 'jpeg' ? 'jpg' : ext.toLowerCase()}`, content: Buffer.from(data, 'base64'), contentType: type, contentDisposition: 'inline' });
    }
    return `${pre}${q}cid:${cid}${q}`;
  });
  return { html: out, inline };
}

function compose(cfg, msg) {
  const MailComposer = require('nodemailer/lib/mail-composer');
  const { html, inline } = inlineDataImages(msg.html || '');
  const node = new MailComposer({
    from: { name: cfg.name || '', address: cfg.email },
    to: msg.to, cc: msg.cc, bcc: msg.bcc,
    subject: msg.subject,
    text: msg.text,
    html: html || undefined,
    inReplyTo: msg.inReplyTo || undefined,
    references: msg.references || undefined,
    attachments: [...(msg.attachments || []), ...inline],
  }).compile();
  // la busta comprende anche i Ccn, che non finiscono nelle intestazioni
  node.keepBcc = !!msg.keepBcc;
  const envelope = node.getEnvelope();
  return new Promise((resolve, reject) => node.build((err, raw) => (err ? reject(err) : resolve({ raw, envelope }))));
}

class Account extends EventEmitter {
  /** getToken (solo account OAuth): async (force) → { token, expires }; gli errori hanno .friendly */
  constructor({ id, cfg, pass, cache, getToken }) {
    super();
    this.id = id;
    this.cfg = cfg;
    this.pass = pass;
    this.getToken = typeof getToken === 'function' ? getToken : null;
    this.tokenExpires = 0;
    this.cache = cache;
    this.client = null;
    this.state = 'idle';
    this.error = null;
    this.stopped = true;
    this.attempt = 0;
    this.connecting = null;
    this.retryTimer = null;
    this.pollTimer = null;
    this.inboxTimer = null;
    this.unreadTimer = null;
    this.refreshTimers = new Map();
    this.refreshing = new Map();
    this.special = {};
    this.parsed = [];
    this.nextRetry = 0;
    this.lastError = null;
  }

  get inbox() { return this.special.inbox || 'INBOX'; }
  get isGmail() {
    return !!(this.client?.capabilities?.has?.('X-GM-EXT-1')) || /(^|\.)gmail\.com$|googlemail\.com$/.test(this.cfg.imap.host);
  }
  get saveSent() {
    if (this.isGmail) return false;
    const p = PROVIDERS[this.cfg.provider];
    return p ? p.saveSent !== false : true;
  }

  info() {
    return { state: this.state, error: this.error, nextRetry: this.nextRetry, special: this.special };
  }

  setState(state, error = null) {
    this.state = state;
    this.error = error;
    this.emit('state', this.info());
  }

  // ------------------------------------------------------------ connessione
  start() {
    if (!this.stopped) return;
    this.stopped = false;
    // cartelle dalla cache: l'interfaccia le mostra subito
    this.applyFolderList(this.cache.folderList());
    this.connect();
  }

  connect() {
    if (this.stopped) return Promise.resolve();
    if (this.connecting) return this.connecting;
    clearTimeout(this.retryTimer);
    this.nextRetry = 0;
    this.connecting = this.doConnect().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  /** credenziale per IMAP/SMTP: la password, o un token di accesso aggiornato (OAuth) */
  async credential(force = false) {
    if (!this.getToken) return this.pass;
    const t = await this.getToken(force);
    this.tokenExpires = t.expires || 0;
    return t.token;
  }

  async doConnect(retried = false) {
    this.setState('connecting', this.error);
    let secret;
    try {
      secret = await this.credential(retried);
    } catch (err) {
      if (this.stopped) return;
      const fe = err.friendly || U.friendlyError(err, 'imap');
      if (fe.kind === 'auth') { this.setState('auth', fe); return; }
      this.setState('offline', fe);
      this.scheduleReconnect();
      return;
    }
    if (this.stopped) return;
    const { ImapFlow } = require('imapflow');
    const client = new ImapFlow(imapOptions(this.cfg, secret, { expires: this.tokenExpires }));
    client.on('error', (err) => { this.lastError = err; });
    client.on('close', () => this.onClose(client));
    client.on('exists', (ev) => { if (client === this.client) this.scheduleRefresh(ev.path, 300, true); });
    client.on('expunge', (ev) => { if (client === this.client) this.scheduleRefresh(ev.path, 800); });
    client.on('flags', (ev) => { if (client === this.client) this.onFlags(ev); });
    try {
      await client.connect();
      if (this.stopped) { client.logout().catch(() => client.close()); return; }
      this.client = client;
      this.attempt = 0;
      this.lastError = null;
      this.setState('online');
      await this.loadFolders();
      await this.refreshFolder(this.inbox, { notify: true });
      this.startPoll();
    } catch (err) {
      if (client === this.client) this.client = null;
      try { client.close(); } catch { /* ignore */ }
      if (this.stopped) return;
      const fe = U.friendlyError(err, 'imap');
      // OAuth: il token potrebbe essere appena scaduto o revocato lato server: un solo nuovo tentativo con un token nuovo
      if (fe.kind === 'auth' && this.getToken && !retried) { await this.doConnect(true); return; }
      if (fe.kind === 'auth' && this.getToken) { this.setState('auth', { ...fe, message: 'Il server di posta non accetta l\'accesso dell\'account collegato: accedi di nuovo.' }); return; }
      if (fe.kind === 'auth') { this.setState('auth', fe); return; } // senza password giusta è inutile riprovare
      this.setState('offline', fe);
      this.scheduleReconnect();
    }
  }

  onClose(client) {
    if (client !== this.client) return;
    this.client = null;
    this.stopPoll();
    if (this.stopped) return;
    // OAuth: sessione chiusa perché il token sta per scadere → nuova connessione subito, senza avvisi
    if (this.getToken && (client._sessionExpiring || (this.tokenExpires && Date.now() > this.tokenExpires - 6 * 60 * 1000))) {
      this.attempt = 0;
      this.connect();
      return;
    }
    this.setState('offline', U.friendlyError(this.lastError || { code: 'NoConnection' }));
    this.scheduleReconnect();
  }

  scheduleReconnect() {
    if (this.stopped) return;
    clearTimeout(this.retryTimer);
    const delay = BACKOFF[Math.min(this.attempt, BACKOFF.length - 1)];
    this.attempt++;
    this.nextRetry = Date.now() + delay;
    this.emit('state', this.info());
    this.retryTimer = setTimeout(() => this.connect(), delay);
  }

  /** riconnette subito (pulsante "Riprova", ritorno dalla sospensione) */
  reconnect() {
    if (this.stopped) return;
    this.attempt = 0;
    const old = this.client;
    this.client = null;
    if (old) { try { old.close(); } catch { /* ignore */ } }
    this.connect();
  }

  async stop() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.inboxTimer);
    clearTimeout(this.unreadTimer);
    for (const t of this.refreshTimers.values()) clearTimeout(t);
    this.refreshTimers.clear();
    this.stopPoll();
    const c = this.client;
    this.client = null;
    this.parsed = [];
    this.cache.flush();
    if (c) {
      await Promise.race([c.logout().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
      try { c.close(); } catch { /* ignore */ }
    }
    this.state = 'idle';
  }

  startPoll() {
    this.stopPoll();
    this.pollTimer = setInterval(() => {
      if (!this.client) return;
      this.loadFolders().catch(() => {});
      this.refreshFolder(this.inbox, { notify: true }).catch(() => {});
    }, POLL_MS);
  }

  stopPoll() { clearInterval(this.pollTimer); this.pollTimer = null; }

  /** attende la connessione (al massimo qualche secondo) */
  async ready() {
    if (this.client && this.client.usable !== false) return this.client;
    if (this.state === 'auth') throw Object.assign(new Error('auth'), { friendly: this.error });
    if (!this.stopped && this.state !== 'connecting') this.connect();
    if (this.connecting) await Promise.race([this.connecting, new Promise((r) => setTimeout(r, 20000))]);
    if (this.client) return this.client;
    throw Object.assign(new Error('offline'), { friendly: this.error || { kind: 'network', message: 'Non connesso al server di posta.' } });
  }

  async withBox(p, fn) {
    const client = await this.ready();
    const lock = await client.getMailboxLock(p, { acquireTimeout: 60000 });
    try {
      return await fn(client, client.mailbox);
    } finally {
      lock.release();
      if (p !== this.inbox) this.scheduleBackToInbox();
    }
  }

  /** dopo aver lavorato in un'altra cartella torna su Posta in arrivo, così IDLE segnala i nuovi messaggi */
  scheduleBackToInbox() {
    clearTimeout(this.inboxTimer);
    this.inboxTimer = setTimeout(() => {
      if (this.client) this.refreshFolder(this.inbox, { notify: true }).catch(() => {});
    }, BACK_TO_INBOX_MS);
  }

  scheduleRefresh(p, delay = 500, notify = false) {
    if (!p) return;
    clearTimeout(this.refreshTimers.get(p));
    this.refreshTimers.set(p, setTimeout(() => {
      this.refreshTimers.delete(p);
      this.refreshFolder(p, { notify }).catch(() => {});
    }, delay));
  }

  onFlags(ev) {
    if (!ev.uid || !this.cache.hasFolder(ev.path)) return;
    const h = this.cache.folder(ev.path).items.find((x) => x.uid === ev.uid);
    if (!h) return;
    h.seen = ev.flags.has('\\Seen');
    h.flagged = ev.flags.has('\\Flagged');
    h.answered = ev.flags.has('\\Answered');
    this.cache.save();
    this.emit('folder', ev.path);
    if (ev.path === this.inbox) this.scheduleUnread();
  }

  // ------------------------------------------------------------ cartelle
  applyFolderList(list) {
    this.folders = list || [];
    const sp = { inbox: 'INBOX' };
    for (const f of this.folders) {
      const k = { '\\Inbox': 'inbox', '\\Sent': 'sent', '\\Drafts': 'drafts', '\\Trash': 'trash', '\\Junk': 'junk', '\\Archive': 'archive', '\\All': 'all', '\\Flagged': 'flagged' }[f.specialUse];
      if (k && !(k in sp && k !== 'inbox')) sp[k] = f.path;
    }
    this.special = sp;
  }

  async loadFolders() {
    const client = await this.ready();
    const raw = await client.list({ statusQuery: { messages: true, unseen: true } });
    const list = U.sortFolders(raw
      .filter((f) => !f.flags?.has('\\Noselect') && !f.flags?.has('\\NonExistent'))
      .map((f) => ({
        path: f.path,
        name: f.path.toUpperCase() === 'INBOX' ? 'INBOX' : f.name,
        specialUse: f.specialUse || (f.path.toUpperCase() === 'INBOX' ? '\\Inbox' : ''),
        level: Math.max(0, (f.parent || []).length - (/^\[(gmail|google mail)\]$/i.test(f.parent?.[0] || '') ? 1 : 0)),
        unseen: f.status?.unseen || 0,
        total: f.status?.messages || 0,
      })));
    this.cache.pruneFolders(list.map((f) => f.path));
    this.cache.setFolderList(list);
    this.applyFolderList(list);
    const inbox = list.find((f) => f.path === this.inbox);
    if (inbox) this.emit('unread', inbox.unseen);
    this.emit('folders', list);
    return list;
  }

  async ensureFolder(kind) {
    if (this.special[kind]) return this.special[kind];
    if (kind === 'archive' && this.special.all) return this.special.all; // Gmail: "Tutti i messaggi"
    if (kind === 'archive') {
      const client = await this.ready();
      const res = await client.mailboxCreate('Archive');
      await this.loadFolders();
      return this.special.archive || res.path;
    }
    return null;
  }

  scheduleUnread() {
    clearTimeout(this.unreadTimer);
    this.unreadTimer = setTimeout(async () => {
      try {
        const client = await this.ready();
        const st = await client.status(this.inbox, { unseen: true });
        if (st && typeof st.unseen === 'number') {
          this.emit('unread', st.unseen);
          const f = (this.folders || []).find((x) => x.path === this.inbox);
          if (f && f.unseen !== st.unseen) { f.unseen = st.unseen; this.cache.setFolderList(this.folders); this.emit('folders', this.folders); }
        }
      } catch { /* offline */ }
    }, 700);
  }

  // ------------------------------------------------------------ intestazioni
  async fetchHeaders(client, range, byUid) {
    const list = [];
    for await (const m of client.fetch(range, { uid: true, flags: true, envelope: true, bodyStructure: true, internalDate: true, size: true }, { uid: byUid })) {
      list.push({ h: U.headerFromFetch(m), tp: m.bodyStructure ? U.analyzeStructure(m.bodyStructure).textPart : null });
    }
    // anteprima: i primi ~2 KB della parte di testo, raggruppando i messaggi per numero di parte
    const groups = new Map();
    for (const e of list) {
      if (!e.tp) continue;
      if (!groups.has(e.tp.part)) groups.set(e.tp.part, []);
      groups.get(e.tp.part).push(e);
    }
    for (const [part, entries] of groups) {
      const byU = new Map(entries.map((e) => [e.h.uid, e]));
      try {
        for await (const m of client.fetch(entries.map((e) => e.h.uid).join(','), { uid: true, bodyParts: [{ key: part, maxLength: 2048 }] }, { uid: true })) {
          const e = byU.get(m.uid);
          if (!e || !m.bodyParts || !m.bodyParts.size) continue;
          const buf = m.bodyParts.values().next().value;
          const binary = m.binaryParts && m.binaryParts.size > 0;
          e.h.snippet = U.snippetFrom(buf, { encoding: binary ? '' : e.tp.encoding, charset: e.tp.charset, html: e.tp.html });
        }
      } catch { /* l'anteprima non è essenziale */ }
    }
    return list.map((e) => e.h).sort((a, b) => b.uid - a.uid);
  }

  /** aggiorna una cartella: nuovi messaggi, flag cambiati, messaggi eliminati */
  refreshFolder(p, { notify = false } = {}) {
    if (this.refreshing.has(p)) return this.refreshing.get(p);
    const run = this.withBox(p, async (client, mb) => {
      const f = this.cache.folder(p);
      const uv = String(mb.uidValidity || '');
      if (f.uidValidity !== uv) { f.uidValidity = uv; f.items = []; f.synced = 0; }
      const hadSync = !!f.synced;
      const prevMax = f.items.length ? f.items[0].uid : 0;
      let fresh = [];
      if (!mb.exists) {
        f.items = [];
      } else if (!f.items.length) {
        fresh = await this.fetchHeaders(client, `${Math.max(1, mb.exists - PAGE + 1)}:*`, false);
      } else {
        const found = await client.search({ uid: `${prevMax + 1}:*` }, { uid: true });
        const newUids = (found || []).filter((u) => u > prevMax);
        if (newUids.length > 150) {
          // troppi messaggi nuovi: si riparte dagli ultimi
          f.items = [];
          fresh = await this.fetchHeaders(client, `${Math.max(1, mb.exists - PAGE + 1)}:*`, false);
        } else {
          if (newUids.length) fresh = await this.fetchHeaders(client, newUids.join(','), true);
          if (f.items.length) {
            const minUid = f.items[f.items.length - 1].uid;
            const alive = new Map();
            for await (const m of client.fetch(`${minUid}:${prevMax}`, { uid: true, flags: true }, { uid: true })) alive.set(m.uid, m.flags);
            f.items = f.items.filter((h) => alive.has(h.uid));
            for (const h of f.items) {
              const fl = alive.get(h.uid);
              h.seen = fl.has('\\Seen'); h.flagged = fl.has('\\Flagged'); h.answered = fl.has('\\Answered'); h.draft = fl.has('\\Draft');
            }
          }
        }
      }
      this.cache.merge(p, fresh);
      f.total = mb.exists;
      f.synced = Date.now();
      // indirizzi per l'autocompletamento
      if (p === this.special.sent) this.cache.addContacts(fresh.flatMap((h) => [...h.to, ...h.cc]), 2);
      else if (p === this.inbox) this.cache.addContacts(fresh.map((h) => h.from).filter(Boolean), 1);
      this.cache.save();
      this.emit('folder', p);
      if (p === this.inbox) {
        this.scheduleUnread();
        if (notify && hadSync && fresh.length) {
          const recent = Date.now() - 3 * 24 * 3600 * 1000;
          const news = fresh.filter((h) => !h.seen && h.uid > prevMax && h.date > recent).slice(0, 5);
          if (news.length) this.emit('new', news.map((h) => ({ folder: p, uid: h.uid, from: h.from, subject: h.subject, snippet: h.snippet })));
        }
      }
    }).finally(() => this.refreshing.delete(p));
    this.refreshing.set(p, run);
    return run;
  }

  listCached(p) {
    const f = this.cache.folder(p);
    return { items: f.items, total: f.total, synced: f.synced, hasMore: f.total > f.items.length };
  }

  async loadOlder(p, beforeUid) {
    return this.withBox(p, async (client) => {
      if (beforeUid <= 1) return { items: [], hasMore: false };
      const found = (await client.search({ uid: `1:${beforeUid - 1}` }, { uid: true })) || [];
      const uids = found.filter((u) => u < beforeUid).sort((a, b) => a - b);
      const page = uids.slice(-PAGE);
      const items = page.length ? await this.fetchHeaders(client, page.join(','), true) : [];
      this.cache.appendOlder(p, items);
      this.cache.save();
      return { items, hasMore: uids.length > PAGE };
    });
  }

  async search(p, q) {
    return this.withBox(p, async (client) => {
      const query = this.isGmail ? { gmraw: q } : { or: [{ subject: q }, { from: q }, { body: q }] };
      const found = (await client.search(query, { uid: true })) || [];
      const uids = found.sort((a, b) => b - a);
      const page = uids.slice(0, PAGE);
      const items = page.length ? await this.fetchHeaders(client, page.join(','), true) : [];
      return { items, total: uids.length };
    });
  }

  // ------------------------------------------------------------ messaggi
  async getParsed(p, uid) {
    const key = `${p}\n${uid}`;
    const hit = this.parsed.find((x) => x.key === key);
    if (hit) return hit.parsed;
    const { simpleParser } = require('mailparser');
    const source = await this.withBox(p, async (client) => {
      const m = await client.fetchOne(String(uid), { uid: true, source: true }, { uid: true });
      if (!m || !m.source) throw Object.assign(new Error('notfound'), { friendly: { kind: 'server', message: 'Messaggio non trovato: forse è stato spostato o eliminato.' } });
      return m.source;
    });
    const parsed = await simpleParser(source, { skipImageLinks: true, skipTextToHtml: true, skipTextLinks: true });
    this.parsed.unshift({ key, parsed });
    this.parsed.length = Math.min(this.parsed.length, PARSED_LRU);
    return parsed;
  }

  async getMessage(p, uid) {
    const m = await this.getParsed(p, uid);
    const list = (v) => (v && v.value ? U.addrs(v.value, 200) : (Array.isArray(v) ? v.flatMap((x) => U.addrs(x.value, 200)) : []));
    const inline = {};
    const attachments = [];
    (m.attachments || []).forEach((a, idx) => {
      const cid = String(a.contentId || '').replace(/^<|>$/g, '');
      const isImg = /^image\//i.test(a.contentType || '');
      if (cid && isImg && a.size <= 3 * 1024 * 1024 && /^image\/(png|jpe?g|gif|webp|bmp)$/i.test(a.contentType)) {
        inline[cid] = `data:${a.contentType.toLowerCase()};base64,${a.content.toString('base64')}`;
        if (a.related) return;
      }
      if (a.related && cid) return;
      attachments.push({ idx, filename: a.filename || (isImg ? 'immagine' : 'allegato'), contentType: a.contentType || '', size: a.size || 0 });
    });
    const refs = Array.isArray(m.references) ? m.references : (m.references ? [m.references] : []);
    return {
      folder: p,
      uid,
      subject: m.subject || '',
      from: list(m.from),
      to: list(m.to),
      cc: list(m.cc),
      bcc: list(m.bcc),
      replyTo: list(m.replyTo),
      date: m.date ? m.date.getTime() : 0,
      messageId: m.messageId || '',
      references: refs.slice(-30),
      html: typeof m.html === 'string' ? m.html.slice(0, 8 * 1024 * 1024) : null,
      text: String(m.text || '').slice(0, 2 * 1024 * 1024),
      inline,
      attachments,
      listUnsubscribe: typeof m.headers?.get?.('list-unsubscribe') === 'object' ? (m.headers.get('list-unsubscribe').url || '') : '',
    };
  }

  async attachmentContent(p, uid, idx) {
    const m = await this.getParsed(p, uid);
    const a = (m.attachments || [])[idx];
    if (!a) throw Object.assign(new Error('notfound'), { friendly: { kind: 'server', message: 'Allegato non trovato.' } });
    return a;
  }

  // ------------------------------------------------------------ azioni
  async setFlags(p, uids, add, remove) {
    await this.withBox(p, async (client) => {
      const range = uids.join(',');
      if (add.length) await client.messageFlagsAdd(range, add, { uid: true });
      if (remove.length) await client.messageFlagsRemove(range, remove, { uid: true });
    });
    this.cache.setFlags(p, uids, add, remove);
    this.cache.save();
    this.emit('folder', p);
    if (p === this.inbox) this.scheduleUnread();
    this.scheduleFolderCounts();
  }

  scheduleFolderCounts() {
    clearTimeout(this.countsTimer);
    this.countsTimer = setTimeout(() => this.loadFolders().catch(() => {}), 2500);
  }

  async move(p, uids, dest) {
    if (dest === p) return { ok: true };
    await this.withBox(p, (client) => client.messageMove(uids.join(','), dest, { uid: true }));
    this.cache.removeUids(p, uids);
    this.cache.save();
    this.parsed = this.parsed.filter((x) => !x.key.startsWith(`${p}\n`));
    this.emit('folder', p);
    if (p === this.inbox || dest === this.inbox) this.scheduleUnread();
    this.scheduleFolderCounts();
    return { ok: true };
  }

  async deleteForever(p, uids) {
    await this.withBox(p, (client) => client.messageDelete(uids.join(','), { uid: true }));
    this.cache.removeUids(p, uids);
    this.cache.save();
    this.emit('folder', p);
    if (p === this.inbox) this.scheduleUnread();
    this.scheduleFolderCounts();
    return { ok: true };
  }

  async send(msg, { pass } = {}) {
    const nodemailer = require('nodemailer');
    const { raw, envelope } = await compose(this.cfg, msg);
    const trySend = async (secret) => {
      const transport = nodemailer.createTransport(smtpOptions(this.cfg, secret));
      try {
        await transport.sendMail({ envelope, raw });
      } catch (err) {
        throw Object.assign(err, { friendly: U.friendlyError(err, 'smtp') });
      } finally {
        try { transport.close(); } catch { /* ignore */ }
      }
    };
    if (this.getToken) {
      // OAuth: token aggiornato; se il server lo rifiuta, un nuovo tentativo con un token nuovo
      try {
        await trySend(await this.credential(false));
      } catch (err) {
        if (!err.friendly || err.friendly.kind !== 'auth' || err.code === 'reauth') throw err;
        await trySend(await this.credential(true));
      }
    } else {
      await trySend(pass || this.pass);
    }
    let warning = null;
    if (this.saveSent && this.special.sent) {
      try {
        const client = await this.ready();
        await client.append(this.special.sent, raw, ['\\Seen']);
        this.scheduleRefresh(this.special.sent, 1500);
      } catch { warning = 'Messaggio inviato, ma non è stato possibile salvarne una copia in "Inviata".'; }
    }
    this.cache.addContacts([...(msg.to || []), ...(msg.cc || []), ...(msg.bcc || [])], 3);
    this.cache.save();
    return { ok: true, warning };
  }

  async saveDraft(msg, replaceUid) {
    const drafts = this.special.drafts;
    if (!drafts) throw Object.assign(new Error('nodrafts'), { friendly: { kind: 'server', message: 'Cartella Bozze non trovata sul server.' } });
    const { raw } = await compose(this.cfg, { ...msg, keepBcc: true });
    const client = await this.ready();
    const res = await client.append(drafts, raw, ['\\Draft', '\\Seen']);
    if (replaceUid) {
      try { await this.withBox(drafts, (c) => c.messageDelete(String(replaceUid), { uid: true })); } catch { /* ignore */ }
    }
    this.scheduleRefresh(drafts, 1000);
    return { ok: true, uid: res && res.uid ? res.uid : 0 };
  }
}

module.exports = { Account, imapOptions, smtpOptions, compose };
