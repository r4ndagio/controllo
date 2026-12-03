'use strict';
/**
 * Password manager nei servizi: 1Password, Bitwarden o Passbolt compilano i moduli di accesso delle pagine.
 *
 * Flusso: la pagina (service-preload) mostra un pulsante a forma di chiave nei campi di accesso; al clic
 * (o dal menu contestuale) il processo principale crea una richiesta legata a quel frame e apre in
 * CONTROLLO. la finestra di scelta. La password viene letta solo dopo la scelta e inviata soltanto a quel
 * frame, dopo aver ricontrollato che l'indirizzo non sia cambiato. All'interfaccia arrivano solo titoli,
 * nomi utente e indirizzi, mai le password.
 *
 * IPC interfaccia:
 *   feat:passwords:status                      → { provider, providers: [{ id, name, installed, ready, needs, detail, install, docs, setup }], inline }
 *   feat:passwords:configure { provider, inline }
 *   feat:passwords:unlock { password }         (solo Bitwarden)
 *   feat:passwords:lock
 *   feat:passwords:search { token, refresh }   → { host, items: [{ id, title, username, vault, urls, match }] }
 *   feat:passwords:fill { token, itemId, allowMismatch }
 *   feat:passwords:open-login                  apre un terminale per l'accesso iniziale alla CLI
 *   evento feat:passwords:request { token, host, title }
 * IPC pagine (guest): feat:passwords:page-state (sync), feat:passwords:page-request, evento pm:fill
 */
const path = require('path');
const crypto = require('crypto');

exports.register = (ctx) => {
  const { ipcMain, electron } = ctx;
  const { webFrameMain } = electron;
  const P = () => require(path.join(__dirname, 'passwords', 'providers'));

  ctx.I18N_EN.extend({
    'Compila con il password manager': 'Fill with password manager',
    'Password manager': 'Password manager',
  });

  // ---------------------------------------------------------------- impostazioni (nessun segreto)
  const data = () => { const d = ctx.getData(); return d && typeof d === 'object' ? d : {}; };
  const providerId = () => (P().PROVIDERS[data().provider] ? data().provider : '');
  const inlineOn = () => data().inline !== false;

  // ---------------------------------------------------------------- ricerca dei programmi
  const bins = new Map(); // id → percorso | null
  async function binOf(id, force) {
    if (!force && bins.has(id)) return bins.get(id);
    const p = await P().locateAny(P().PROVIDERS[id]);
    bins.set(id, p);
    return p;
  }

  // ---------------------------------------------------------------- domini
  const hostOf = (u) => { try { const x = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : `https://${u}`); return /^https?:$/.test(x.protocol) ? x.hostname.toLowerCase().replace(/^www\./, '') : ''; } catch { return ''; } };
  /** la voce vale per la pagina se il dominio coincide o uno è sottodominio dell'altro (es. google.com ↔ accounts.google.com) */
  function matches(pageHost, itemUrls) {
    if (!pageHost) return false;
    return itemUrls.some((u) => {
      const h = hostOf(u);
      if (!h || !h.includes('.')) return false;
      return h === pageHost || pageHost.endsWith(`.${h}`) || h.endsWith(`.${pageHost}`);
    });
  }

  // ---------------------------------------------------------------- richieste dalle pagine
  const requests = new Map(); // token → { processId, routingId, origin, host, fields, ts }
  const cleanup = () => { const now = Date.now(); for (const [k, r] of requests) if (now - r.ts > 10 * 60000) requests.delete(k); };

  function isServicePage(wc) {
    const main = ctx.getWindow();
    if (!wc || wc.isDestroyed() || (main && !main.isDestroyed() && wc === main.webContents)) return false;
    return /^https?:/i.test(wc.getURL());
  }

  function openRequest(frame, fields = {}) {
    if (!frame || !providerId()) return;
    let origin = '';
    try { origin = new URL(frame.url).origin; } catch { return; }
    if (!/^https?:/.test(origin)) return;
    cleanup();
    const token = crypto.randomBytes(16).toString('hex');
    const host = hostOf(frame.url);
    requests.set(token, { processId: frame.processId, routingId: frame.routingId, origin, host, fields: { otp: !!fields.otp }, ts: Date.now() });
    ctx.showWindow();
    ctx.send('feat:passwords:request', { token, host });
  }

  ipcMain.on('feat:passwords:page-state', (e) => {
    const id = providerId();
    e.returnValue = isServicePage(e.sender) && id && inlineOn() ? { enabled: true, name: P().PROVIDERS[id].name } : { enabled: false };
  });

  let lastPageReq = 0;
  ipcMain.on('feat:passwords:page-request', (e, fields) => {
    if (!isServicePage(e.sender) || !e.senderFrame) return;
    if (Date.now() - lastPageReq < 800) return; // niente raffiche dalla pagina
    lastPageReq = Date.now();
    openRequest(e.senderFrame, fields && typeof fields === 'object' ? fields : {});
  });

  ctx.addContextMenuProvider?.((params, contents) => {
    const id = providerId();
    if (!id || !params.isEditable || !isServicePage(contents)) return [];
    const frame = params.frame && !params.frame.isDestroyed?.() ? params.frame : contents.mainFrame;
    return [{ label: `${ctx.T('Compila con il password manager')} (${P().PROVIDERS[id].name})`, click: () => openRequest(frame, { otp: true }) }];
  });

  // ---------------------------------------------------------------- elenco voci (cache breve, senza password)
  let cache = null; // { provider, ts, items }
  async function items(refresh) {
    const id = providerId();
    if (!id) throw new (P().PmError)('Nessun password manager collegato.', 'none');
    if (!refresh && cache && cache.provider === id && Date.now() - cache.ts < 3 * 60000) return cache.items;
    const bin = await binOf(id);
    if (!bin) throw new (P().PmError)('Programma non installato.', 'missing');
    const def = P().PROVIDERS[id];
    const st = await def.status(bin);
    if (!st.ready) throw new (P().PmError)(st.needs === 'unlock' ? 'Bitwarden è bloccato.' : st.needs === 'login' ? 'Accesso alla CLI non ancora effettuato.' : 'Password manager da configurare.', st.needs || 'setup', st.detail || '');
    const list = await def.list(bin);
    cache = { provider: id, ts: Date.now(), items: list };
    return list;
  }

  const fail = (err) => ({ ok: false, error: err?.message || String(err), code: err?.code || 'error', detail: err?.detail || '' });
  const safe = (fn) => async (_e, arg) => { try { return await fn(arg); } catch (err) { return fail(err); } };

  ipcMain.handle('feat:passwords:status', safe(async (arg) => {
    const out = [];
    for (const def of Object.values(P().PROVIDERS)) {
      const bin = await binOf(def.id, !!arg?.refresh);
      let st = { ready: false, needs: bin ? 'setup' : 'install' };
      if (bin && (def.id === providerId() || arg?.all)) { try { st = await def.status(bin); } catch (err) { st = { ready: false, needs: 'setup', detail: err.message }; } }
      out.push({ id: def.id, name: def.name, installed: !!bin, ready: !!st.ready, needs: st.needs || '', detail: st.detail || '', install: def.install, docs: def.docs, setup: def.setup, needsUnlock: !!def.needsUnlock });
    }
    return { ok: true, provider: providerId(), inline: inlineOn(), providers: out };
  }));

  ipcMain.handle('feat:passwords:configure', safe(async (arg) => {
    const d = data();
    if (arg && 'provider' in arg) {
      const p = String(arg.provider || '');
      if (p && !P().PROVIDERS[p]) throw new Error('fornitore non valido');
      d.provider = p; cache = null;
    }
    if (typeof arg?.inline === 'boolean') d.inline = arg.inline;
    ctx.setData(d);
    return { ok: true };
  }));

  ipcMain.handle('feat:passwords:unlock', safe(async (arg) => {
    const id = providerId();
    const def = P().PROVIDERS[id];
    if (!def?.unlock) throw new Error('sblocco non previsto');
    const pw = typeof arg?.password === 'string' ? arg.password : '';
    if (!pw || pw.length > 1000) throw new (P().PmError)('Inserisci la password principale.', 'unlock');
    await def.unlock(await binOf(id), pw);
    cache = null;
    return { ok: true };
  }));

  ipcMain.handle('feat:passwords:lock', safe(async () => {
    const id = providerId();
    const def = P().PROVIDERS[id];
    cache = null;
    if (def?.lock) await def.lock(await binOf(id));
    return { ok: true };
  }));

  ipcMain.handle('feat:passwords:search', safe(async (arg) => {
    const req = requests.get(String(arg?.token || ''));
    if (!req) throw new Error('Richiesta scaduta: riprova dalla pagina.');
    const list = await items(!!arg?.refresh);
    return { ok: true, host: req.host, items: list.map((it) => ({ ...it, match: matches(req.host, it.urls) })) };
  }));

  ipcMain.handle('feat:passwords:fill', safe(async (arg) => {
    const token = String(arg?.token || '');
    const req = requests.get(token);
    if (!req) throw new Error('Richiesta scaduta: riprova dalla pagina.');
    const id = providerId();
    const itemId = String(arg?.itemId || '');
    const item = (cache?.items || []).find((x) => x.id === itemId);
    if (!item) throw new Error('Voce non trovata.');
    if (!matches(req.host, item.urls) && arg?.allowMismatch !== true) throw new (P().PmError)('La voce è di un altro sito.', 'mismatch');
    const frame = webFrameMain.fromId(req.processId, req.routingId);
    if (!frame || frame.isDestroyed?.()) throw new Error('La pagina non è più aperta.');
    let origin = '';
    try { origin = new URL(frame.url).origin; } catch { origin = ''; }
    if (origin !== req.origin) throw new Error('La pagina è cambiata: riprova.');
    const creds = await P().PROVIDERS[id].get(await binOf(id), itemId);
    // ricontrollo dopo l'attesa (lo sblocco può richiedere tempo)
    let origin2 = '';
    try { origin2 = new URL(frame.url).origin; } catch { origin2 = ''; }
    if (frame.isDestroyed?.() || origin2 !== req.origin) throw new Error('La pagina è cambiata: riprova.');
    frame.send('pm:fill', { username: creds.username || '', password: creds.password || '', totp: req.fields.otp ? creds.totp || '' : '' });
    requests.delete(token);
    return { ok: true };
  }));

  ipcMain.handle('feat:passwords:open-login', safe(async () => {
    const id = providerId();
    const bin = await binOf(id);
    if (!bin) throw new (P().PmError)('Programma non installato.', 'missing');
    const { spawn } = require('child_process');
    const comspec = process.env.ComSpec || 'cmd.exe';
    const args = id === 'bitwarden' ? ' login' : id === '1password' ? ' signin' : ' verify';
    if (/["%^&|<>!\r\n]/.test(bin)) throw new Error('percorso non valido');
    const child = spawn(comspec, ['/d', '/c', `start "${P().PROVIDERS[id].name}" "${comspec}" /k ""${bin}"${args}"`], {
      cwd: require('os').homedir(), detached: true, stdio: 'ignore', windowsVerbatimArguments: true,
    });
    child.unref();
    return { ok: true };
  }));
};
