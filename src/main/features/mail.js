'use strict';
/**
 * Posta: client email integrato (IMAP + SMTP). Un servizio "mail" = un account.
 * Le credenziali restano qui, cifrate con safeStorage; l'interfaccia sa solo se l'account è configurato.
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const U = require('./mail/util');
const { publicProviders, PROVIDERS } = require('./mail/presets');
const { MailCache } = require('./mail/cache');

const FLAGS = new Set(['\\Seen', '\\Flagged', '\\Answered', '\\Draft']);
const MAX_ATTACH = 25 * 1024 * 1024;

exports.register = (ctx) => {
  const { ipcMain, safeStorage, dialog, shell, app } = ctx;
  const cacheDir = path.join(ctx.userData, 'mail-cache');
  const tempDir = path.join(os.tmpdir(), 'controllo-mail');
  const accounts = new Map(); // id → Account (connessioni aperte)
  const caches = new Map();   // id → MailCache
  const picked = new Map();   // token → percorso file scelto per gli allegati

  // allegati aperti in una sessione precedente
  try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch { /* ignore */ }

  // ------------------------------------------------------------ dati e credenziali
  const data = () => {
    const d = ctx.getData();
    return d && typeof d === 'object' && d.accounts && typeof d.accounts === 'object' ? d : { accounts: {} };
  };
  const saveData = (d) => ctx.setData(d);
  const stored = (id) => data().accounts[id] || null;
  const encrypt = (s) => safeStorage.encryptString(String(s)).toString('base64');
  const decrypt = (b64) => { try { return safeStorage.decryptString(Buffer.from(b64, 'base64')); } catch { return null; } };

  const cacheFor = (id) => {
    if (!caches.has(id)) caches.set(id, new MailCache(path.join(cacheDir, `${id}.json`)));
    return caches.get(id);
  };

  const publicInfo = (id) => {
    const a = stored(id);
    if (!a) return { configured: false };
    const { pass, ...cfg } = a;
    return { configured: true, ...cfg, email: cfg.email, name: cfg.name || '' };
  };

  // account di servizi rimossi: credenziali e cache vengono cancellate
  function pruneOrphans() {
    const services = ctx.store.get('services');
    if (!Array.isArray(services)) return;
    const ids = new Set(services.map((s) => s && s.id));
    const d = data();
    let changed = false;
    for (const id of Object.keys(d.accounts)) {
      if (!ids.has(id)) { delete d.accounts[id]; changed = true; try { fs.rmSync(path.join(cacheDir, `${id}.json`), { force: true }); } catch { /* ignore */ } }
    }
    if (changed) saveData(d);
  }
  try { pruneOrphans(); } catch (err) { console.warn('[mail]', err.message); }

  // ------------------------------------------------------------ eventi verso l'interfaccia
  const emit = (id, type, payload = {}) => ctx.send('feat:mail:event', { id, type, ...payload });

  // ------------------------------------------------------------ accesso con account collegato (OAuth / XOAUTH2)
  const ACC_ID_RE = /^acc-[0-9a-f]{10}$/;
  const friendly = (kind, message, code) => Object.assign(new Error(code || kind), { code: code || kind, friendly: { kind, message } });
  /** token di accesso aggiornato dalla funzione "Account e accessi" */
  const oauthToken = (accountId) => async (force = false) => {
    const api = ctx.use('accounts');
    if (!api) throw friendly('config', 'La funzione Account e accessi non è disponibile.');
    try {
      return await api.getAccessToken(accountId, 'mail', { force });
    } catch (e) {
      if (e.code === 'network') throw friendly('network', e.message || 'Nessuna connessione a Internet.');
      if (e.code === 'server') throw friendly('server', e.message || 'Il server ha restituito un errore.');
      throw friendly('auth', e.message || 'Accedi di nuovo all\'account.', 'reauth');
    }
  };

  /** server di posta per gli account collegati (i test possono usare server finti locali) */
  function oauthServers(provider) {
    const test = (v) => {
      const m = /^127\.0\.0\.1:(\d{2,5})$/.exec(String(v || ''));
      return m && process.env.CONTROLLO_OAUTH_TEST_BASE ? { host: '127.0.0.1', port: Number(m[1]), security: 'none' } : null;
    };
    const ti = test(process.env.CONTROLLO_OAUTH_TEST_IMAP);
    const ts = test(process.env.CONTROLLO_OAUTH_TEST_SMTP);
    if (provider === 'google') return { provider: 'gmail', imap: ti || { ...PROVIDERS.gmail.imap }, smtp: ts || { ...PROVIDERS.gmail.smtp } };
    return {
      provider: 'outlook',
      imap: ti || { host: 'outlook.office365.com', port: 993, security: 'tls' },
      smtp: ts || { host: 'smtp.office365.com', port: 587, security: 'starttls' },
    };
  }

  function startAccount(id) {
    if (accounts.has(id)) return accounts.get(id);
    const a = stored(id);
    if (!a) return null;
    const { Account } = require('./mail/account');
    if (a.auth === 'oauth2') {
      const { pass: _x, ...ocfg } = a;
      const acc = new Account({ id, cfg: ocfg, pass: '', cache: cacheFor(id), getToken: oauthToken(a.accountId) });
      wire(id, acc);
      acc.start();
      return acc;
    }
    const pass = decrypt(a.pass);
    const { pass: _p, ...cfg } = a;
    const acc = new Account({ id, cfg, pass: pass || '', cache: cacheFor(id) });
    wire(id, acc);
    if (pass == null) { acc.state = 'auth'; acc.error = { kind: 'auth', message: 'Password non leggibile su questo PC: inseriscila di nuovo.' }; acc.stopped = false; return acc; }
    acc.start();
    return acc;
  }

  function wire(id, acc) {
    acc.on('state', (st) => emit(id, 'state', st));
    acc.on('folders', (folders) => emit(id, 'folders', { folders, special: acc.special }));
    acc.on('folder', (folder) => emit(id, 'folder', { folder }));
    acc.on('unread', (count) => emit(id, 'unread', { count }));
    acc.on('new', (items) => emit(id, 'new', { items }));
    accounts.set(id, acc);
  }

  // account collegato di nuovo (o accesso ripristinato): riconnette le caselle in attesa di accesso
  setImmediate(() => {
    const api = ctx.use('accounts');
    if (!api) return;
    api.onChange((list) => {
      const ok = new Set((list || []).filter((x) => x.status === 'ok').map((x) => x.id));
      for (const acc of accounts.values()) {
        if (acc.cfg.auth === 'oauth2' && acc.state === 'auth' && ok.has(acc.cfg.accountId)) acc.reconnect();
      }
    });
  });

  async function stopAccount(id) {
    const acc = accounts.get(id);
    accounts.delete(id);
    if (acc) await acc.stop();
  }

  ctx.onShutdown(() => {
    for (const acc of accounts.values()) { acc.stop().catch(() => {}); }
    for (const c of caches.values()) c.flush();
  });

  // ritorno dalla sospensione / rete: riconnette subito
  try {
    ctx.powerMonitor.on('resume', () => { for (const acc of accounts.values()) acc.reconnect(); });
    ctx.powerMonitor.on('unlock-screen', () => { for (const acc of accounts.values()) if (acc.state !== 'online') acc.reconnect(); });
  } catch { /* ignore */ }

  // ------------------------------------------------------------ test della configurazione
  async function testImap(cfg, pass, user) {
    const { ImapFlow } = require('imapflow');
    const { imapOptions } = require('./mail/account');
    const client = new ImapFlow(imapOptions(cfg, pass, { user, options: { verifyOnly: true, connectionTimeout: 15000, greetingTimeout: 12000, socketTimeout: 30000 } }));
    client.on('error', () => {});
    try {
      await client.connect();
      return { ok: true };
    } catch (err) {
      return { ok: false, ...U.friendlyError(err, 'imap') };
    } finally {
      try { client.close(); } catch { /* ignore */ }
    }
  }

  async function testSmtp(cfg, pass, user) {
    const nodemailer = require('nodemailer');
    const { smtpOptions } = require('./mail/account');
    const t = nodemailer.createTransport({ ...smtpOptions(cfg, pass, { user }), connectionTimeout: 15000, greetingTimeout: 12000, socketTimeout: 30000 });
    try {
      await t.verify();
      return { ok: true };
    } catch (err) {
      return { ok: false, ...U.friendlyError(err, 'smtp') };
    } finally {
      try { t.close(); } catch { /* ignore */ }
    }
  }

  /** prova IMAP e SMTP; per iCloud riprova con il solo nome utente (parte prima della @) */
  async function testConfig(cfg, pass) {
    let user = cfg.user || cfg.email;
    let imap = await testImap(cfg, pass, user);
    if (!imap.ok && imap.kind === 'auth' && cfg.provider === 'icloud' && user.includes('@')) {
      const alt = user.split('@')[0];
      const r = await testImap(cfg, pass, alt);
      if (r.ok) { imap = r; user = alt; }
    }
    if (!imap.ok) return { ...imap, where: 'imap' };
    const smtp = await testSmtp(cfg, pass, user);
    if (!smtp.ok) return { ...smtp, where: 'smtp' };
    return { ok: true, user };
  }

  // ------------------------------------------------------------ IPC
  const handle = (name, fn) => ipcMain.handle(`feat:mail:${name}`, async (_e, ...args) => {
    try {
      return await fn(...args);
    } catch (err) {
      const f = err && err.friendly ? err.friendly : U.friendlyError(err);
      return { ok: false, error: f.message, kind: f.kind, detail: f.detail || '' };
    }
  });
  const needId = (id) => { if (!U.isId(id)) throw Object.assign(new Error('id'), { friendly: { kind: 'server', message: 'Dati non validi.' } }); };
  const needAcc = (id) => {
    needId(id);
    const acc = accounts.get(id) || startAccount(id);
    if (!acc) throw Object.assign(new Error('noacc'), { friendly: { kind: 'config', message: 'Account non configurato.' } });
    return acc;
  };
  const needFolder = (f) => { if (!U.isFolder(f)) throw Object.assign(new Error('folder'), { friendly: { kind: 'server', message: 'Cartella non valida.' } }); };
  const bad = (message = 'Dati non validi.') => Object.assign(new Error('bad'), { friendly: { kind: 'server', message } });

  handle('providers', () => publicProviders());

  handle('status', (id) => { needId(id); return publicInfo(id); });

  // verifica e salva un account (password vuota = mantiene quella già salvata)
  handle('setup', async (id, raw, pass) => {
    needId(id);
    const { cfg, error } = U.normalizeConfig(raw);
    if (error) return { ok: false, error, kind: 'config' };
    let password = typeof pass === 'string' ? pass.slice(0, 500) : '';
    if (!password) {
      const old = stored(id);
      password = old ? decrypt(old.pass) || '' : '';
      if (!password) return { ok: false, error: 'Inserisci la password.', kind: 'config' };
    }
    let encrypted;
    try { encrypted = encrypt(password); } catch {
      return { ok: false, error: 'La cifratura di Windows non è disponibile: impossibile salvare la password in modo sicuro.', kind: 'config' };
    }
    const res = await testConfig(cfg, password);
    if (!res.ok) return { ok: false, error: res.message, kind: res.kind, where: res.where, detail: res.detail || '' };
    cfg.user = res.user;
    const d = data();
    const prev = d.accounts[id];
    const serverChanged = !prev || prev.email !== cfg.email || prev.imap?.host !== cfg.imap.host;
    d.accounts[id] = { ...cfg, pass: encrypted, created: prev?.created || Date.now() };
    saveData(d);
    await stopAccount(id);
    if (serverChanged) cacheFor(id).destroy();
    startAccount(id);
    return { ok: true, account: publicInfo(id) };
  });

  // casella di un account collegato con "Accedi con Google / Microsoft" (XOAUTH2, nessuna password)
  handle('setup-oauth', async (id, raw) => {
    needId(id);
    const r = raw && typeof raw === 'object' ? raw : {};
    if (typeof r.accountId !== 'string' || !ACC_ID_RE.test(r.accountId)) throw bad();
    const api = ctx.use('accounts');
    const info = api && api.get(r.accountId);
    if (!info) return { ok: false, error: 'Account non trovato: collegalo di nuovo in Impostazioni › Account e accessi.', kind: 'config' };
    if (!info.uses.includes('mail')) return { ok: false, error: 'Questo account non è stato collegato per la posta: accedi di nuovo scegliendo «Posta».', kind: 'config' };
    const srv = oauthServers(info.provider);
    const { cfg, error } = U.normalizeConfig({
      email: info.email, name: U.str(r.name, 120) || info.name || '', provider: srv.provider, user: info.email, imap: srv.imap, smtp: srv.smtp,
    });
    if (error) return { ok: false, error, kind: 'config' };
    Object.assign(cfg, { auth: 'oauth2', accountId: info.id });
    const getToken = oauthToken(info.id);
    let token;
    try { token = (await getToken(false)).token; } catch (e) { return { ok: false, error: e.friendly.message, kind: e.friendly.kind }; }
    let imap = await testImap(cfg, token, info.email);
    if (!imap.ok && imap.kind === 'auth') {
      try { token = (await getToken(true)).token; } catch (e) { return { ok: false, error: e.friendly.message, kind: e.friendly.kind }; }
      imap = await testImap(cfg, token, info.email);
    }
    if (!imap.ok) return { ok: false, error: imap.kind === 'auth' ? 'Il server di posta non accetta l\'accesso dell\'account collegato.' : imap.message, kind: imap.kind, where: 'imap', detail: imap.detail || '' };
    const smtp = await testSmtp(cfg, token, info.email);
    if (!smtp.ok) return { ok: false, error: smtp.kind === 'auth' ? 'Il server di posta in uscita non accetta l\'accesso dell\'account collegato.' : smtp.message, kind: smtp.kind, where: 'smtp', detail: smtp.detail || '' };
    const d = data();
    const prev = d.accounts[id];
    const serverChanged = !prev || prev.email !== cfg.email || prev.imap?.host !== cfg.imap.host;
    d.accounts[id] = { ...cfg, created: prev?.created || Date.now() };
    saveData(d);
    await stopAccount(id);
    if (serverChanged) cacheFor(id).destroy();
    startAccount(id);
    return { ok: true, account: publicInfo(id) };
  });

  // solo il nome visualizzato (nessun test necessario)
  handle('rename', (id, name) => {
    needId(id);
    const d = data();
    if (!d.accounts[id]) return { ok: false };
    d.accounts[id].name = U.str(name, 120).replace(/[\r\n<>"]/g, '').trim();
    saveData(d);
    const acc = accounts.get(id);
    if (acc) acc.cfg.name = d.accounts[id].name;
    return { ok: true, account: publicInfo(id) };
  });

  handle('remove', async (id) => {
    needId(id);
    await stopAccount(id);
    const d = data();
    delete d.accounts[id];
    saveData(d);
    cacheFor(id).destroy();
    caches.delete(id);
    return { ok: true };
  });

  // apre la connessione (idempotente) e restituisce ciò che serve per disegnare subito
  handle('open', (id) => {
    needId(id);
    const info = publicInfo(id);
    if (!info.configured) return info;
    const acc = accounts.get(id) || startAccount(id);
    return { ...info, ...acc.info(), folders: acc.folders || cacheFor(id).folderList(), special: acc.special };
  });

  handle('close', async (id) => { needId(id); await stopAccount(id); return { ok: true }; });

  handle('retry', (id) => { const acc = needAcc(id); acc.reconnect(); return { ok: true }; });

  handle('folders', (id) => {
    const acc = needAcc(id);
    if (acc.client) acc.loadFolders().catch(() => {});
    return { folders: acc.folders || [], special: acc.special };
  });

  handle('list', (id, folder, opts = {}) => {
    const acc = needAcc(id);
    needFolder(folder);
    const res = acc.listCached(folder);
    if (opts && opts.refresh !== false && acc.client && Date.now() - res.synced > 4000) acc.refreshFolder(folder).catch(() => {});
    return { ok: true, ...res };
  });

  handle('refresh', async (id, folder) => {
    const acc = needAcc(id);
    needFolder(folder);
    await acc.refreshFolder(folder);
    acc.loadFolders().catch(() => {});
    return { ok: true, ...acc.listCached(folder) };
  });

  handle('older', async (id, folder, beforeUid) => {
    const acc = needAcc(id);
    needFolder(folder);
    if (!U.isUid(beforeUid)) throw bad();
    return { ok: true, ...(await acc.loadOlder(folder, beforeUid)) };
  });

  handle('search', async (id, folder, q) => {
    const acc = needAcc(id);
    needFolder(folder);
    const query = U.str(q, 200).trim();
    if (!query) throw bad();
    return { ok: true, ...(await acc.search(folder, query)) };
  });

  handle('message', async (id, folder, uid) => {
    const acc = needAcc(id);
    needFolder(folder);
    if (!U.isUid(uid)) throw bad();
    return { ok: true, message: await acc.getMessage(folder, uid) };
  });

  handle('flags', async (id, folder, uids, add, remove) => {
    const acc = needAcc(id);
    needFolder(folder);
    const list = U.uidList(uids);
    const a = (Array.isArray(add) ? add : []).filter((f) => FLAGS.has(f));
    const r = (Array.isArray(remove) ? remove : []).filter((f) => FLAGS.has(f));
    if (!list || (!a.length && !r.length)) throw bad();
    await acc.setFlags(folder, list, a, r);
    return { ok: true };
  });

  // dest: percorso di una cartella oppure 'archive' | 'junk' | 'inbox' | 'trash'
  handle('move', async (id, folder, uids, dest) => {
    const acc = needAcc(id);
    needFolder(folder);
    const list = U.uidList(uids);
    if (!list) throw bad();
    let target = dest;
    if (['archive', 'junk', 'inbox', 'trash'].includes(dest)) {
      target = dest === 'inbox' ? acc.inbox : await acc.ensureFolder(dest);
      if (!target) throw bad(dest === 'junk' ? 'Cartella Spam non trovata sul server.' : 'Cartella non trovata sul server.');
    }
    needFolder(target);
    return acc.move(folder, list, target);
  });

  // elimina: sposta nel Cestino; dal Cestino/Spam (o senza Cestino) elimina definitivamente solo con confirmed
  handle('delete', async (id, folder, uids, confirmed) => {
    const acc = needAcc(id);
    needFolder(folder);
    const list = U.uidList(uids);
    if (!list) throw bad();
    const trash = acc.special.trash;
    const permanent = !trash || folder === trash || folder === acc.special.junk;
    if (permanent) {
      if (confirmed !== true) return { ok: false, needsConfirm: true };
      return acc.deleteForever(folder, list);
    }
    return acc.move(folder, list, trash);
  });

  handle('attachment', async (id, folder, uid, idx, mode) => {
    const acc = needAcc(id);
    needFolder(folder);
    if (!U.isUid(uid) || !Number.isInteger(idx) || idx < 0 || idx > 1000) throw bad();
    const a = await acc.attachmentContent(folder, uid, idx);
    const name = U.safeFilename(a.filename, 'allegato');
    if (mode === 'open') {
      if (U.isDangerous(name)) return { ok: false, error: 'Per sicurezza questo tipo di file non si apre direttamente: salvalo e controllalo prima.', kind: 'blocked' };
      const dir = path.join(tempDir, crypto.randomBytes(6).toString('hex'));
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, name);
      fs.writeFileSync(file, a.content);
      const err = await shell.openPath(file);
      return err ? { ok: false, error: 'Nessun programma disponibile per aprire questo file.', detail: err } : { ok: true };
    }
    const win = ctx.getWindow();
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: ctx.T('Salva allegato'),
      defaultPath: path.join(app.getPath('downloads'), name),
    });
    if (canceled || !filePath) return { ok: false, canceled: true };
    fs.writeFileSync(filePath, a.content);
    return { ok: true, path: filePath };
  });

  handle('show-file', (p) => {
    if (typeof p === 'string' && path.isAbsolute(p) && fs.existsSync(p)) shell.showItemInFolder(p);
    return { ok: true };
  });

  handle('pick', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(ctx.getWindow(), {
      title: ctx.T('Allega file'), properties: ['openFile', 'multiSelections'],
    });
    if (canceled) return { ok: true, files: [] };
    const files = [];
    for (const p of filePaths.slice(0, 20)) {
      try {
        const st = fs.statSync(p);
        if (!st.isFile()) continue;
        const token = crypto.randomBytes(12).toString('hex');
        picked.set(token, p);
        if (picked.size > 300) picked.delete(picked.keys().next().value);
        files.push({ token, name: path.basename(p), size: st.size });
      } catch { /* ignore */ }
    }
    return { ok: true, files };
  });

  handle('unified-inbox', async (refresh) => {
    if (ctx.isLocked()) return { ok: false };
    const services = ctx.store.get('services') || [];
    const sources = services.filter((svc) => svc?.enabled && U.isId(svc.id) && stored(svc.id))
      .map((svc) => ({ svc, acc: startAccount(svc.id) }));
    const failed = new Set();
    if (refresh === true) {
      await Promise.all(sources.map(async ({ svc, acc }) => {
        if (!acc.client) return;
        try { await acc.refreshFolder(acc.special.inbox || 'INBOX'); } catch { failed.add(svc.id); }
      }));
    }
    if (ctx.isLocked()) return { ok: false };
    const configured = data().accounts;
    const items = [];
    const summary = [];
    const activeIds = new Set((ctx.store.get('services') || []).filter((svc) => svc?.enabled).map((svc) => svc.id));
    for (const { svc, acc } of sources) {
      if (!activeIds.has(svc.id) || !configured[svc.id] || acc !== accounts.get(svc.id)) continue;
      const folder = acc.special.inbox || 'INBOX';
      summary.push({ id: svc.id, name: svc.name, email: acc.cfg.email, online: acc.state === 'online' && !failed.has(svc.id) });
      for (const { uid, subject, from, date, seen, att } of acc.listCached(folder).items) {
        items.push({ id: svc.id, folder, uid, subject, from, date, seen, att });
      }
    }
    items.sort((a, b) => b.date - a.date);
    return { ok: true, accounts: summary, items };
  });

  handle('contacts', (id, q) => {
    needId(id);
    return cacheFor(id).findContacts(U.str(q, 100), 8);
  });

  /** ricerca universale: intestazioni in cache di tutti gli account */
  handle('search-cache', (q) => {
    const s = U.str(q, 100).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    if (s.length < 2) return [];
    const out = [];
    const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const id of Object.keys(data().accounts)) {
      const d = cacheFor(id).load();
      for (const [folder, f] of Object.entries(d.folders)) {
        for (const h of f.items) {
          if (norm(h.subject).includes(s) || norm(h.from?.name).includes(s) || norm(h.from?.address).includes(s)) {
            out.push({ id, folder, uid: h.uid, subject: h.subject, from: h.from, date: h.date, seen: h.seen });
          }
        }
      }
    }
    return out.sort((a, b) => b.date - a.date).slice(0, 30);
  });

  // ---- invio e bozze
  function buildMessage(acc, raw) {
    if (!raw || typeof raw !== 'object') throw bad();
    const rcpt = (v) => (Array.isArray(v) ? v : []).slice(0, 100).map((a) => ({
      name: U.str(a && a.name, 200).replace(/[\r\n"]/g, ''), address: U.str(a && a.address, 320).trim(),
    })).filter((a) => a.address);
    const to = rcpt(raw.to); const cc = rcpt(raw.cc); const bcc = rcpt(raw.bcc);
    for (const a of [...to, ...cc, ...bcc]) if (!U.isEmail(a.address)) throw bad(`Indirizzo non valido: ${a.address}`);
    const attachments = [];
    let total = 0;
    for (const at of (Array.isArray(raw.attachments) ? raw.attachments : []).slice(0, 30)) {
      if (at && typeof at.token === 'string' && picked.has(at.token)) {
        const p = picked.get(at.token);
        const size = fs.statSync(p).size;
        total += size;
        attachments.push({ filename: path.basename(p), path: p });
      } else if (at && at.from && U.isFolder(at.from.folder) && U.isUid(at.from.uid) && Number.isInteger(at.from.idx)) {
        attachments.push({ fwd: at.from });
      }
    }
    return {
      to, cc, bcc,
      subject: U.str(raw.subject, 1000).replace(/[\r\n]+/g, ' '),
      text: U.str(raw.text, 5 * 1024 * 1024),
      html: raw.html ? U.str(raw.html, 5 * 1024 * 1024) : undefined,
      inReplyTo: /^<[^<>\s]{1,500}>$/.test(raw.inReplyTo || '') ? raw.inReplyTo : undefined,
      references: (Array.isArray(raw.references) ? raw.references : []).filter((r) => /^<[^<>\s]{1,500}>$/.test(r)).slice(-30),
      attachments, total,
    };
  }

  async function resolveForwards(acc, msg) {
    let total = msg.total;
    const out = [];
    for (const a of msg.attachments) {
      if (!a.fwd) { out.push(a); continue; }
      const att = await acc.attachmentContent(a.fwd.folder, a.fwd.uid, a.fwd.idx);
      total += att.size || att.content.length;
      out.push({ filename: att.filename || 'allegato', content: att.content, contentType: att.contentType });
    }
    if (total > MAX_ATTACH) throw bad('Allegati troppo grandi (massimo 25 MB in totale).');
    msg.attachments = out;
    return msg;
  }

  handle('send', async (id, raw, extra = {}) => {
    const acc = needAcc(id);
    const msg = await resolveForwards(acc, buildMessage(acc, raw));
    if (!msg.to.length && !msg.cc.length && !msg.bcc.length) throw bad('Aggiungi almeno un destinatario.');
    const res = await acc.send(msg);
    // risposta: segna l'originale come "risposto"; bozza: elimina quella sul server
    const ex = extra && typeof extra === 'object' ? extra : {};
    if (ex.replyTo && U.isFolder(ex.replyTo.folder) && U.isUid(ex.replyTo.uid)) acc.setFlags(ex.replyTo.folder, [ex.replyTo.uid], ['\\Answered'], []).catch(() => {});
    if (U.isUid(ex.draftUid) && acc.special.drafts) acc.deleteForever(acc.special.drafts, [ex.draftUid]).catch(() => {});
    return res;
  });

  handle('draft', async (id, raw, replaceUid) => {
    const acc = needAcc(id);
    const msg = await resolveForwards(acc, buildMessage(acc, raw));
    return acc.saveDraft(msg, U.isUid(replaceUid) ? replaceUid : 0);
  });

  // traduzioni (testi creati nel processo principale)
  ctx.I18N_EN.extend({ 'Salva allegato': 'Save attachment', 'Allega file': 'Attach files' });

  // per i test: provider noti
  return { PROVIDERS };
};
