'use strict';
/**
 * Sincronizzazione della configurazione tra PC tramite una cartella condivisa
 * (OneDrive, Google Drive, Dropbox, rete…). Il file è cifrato con AES-256-GCM
 * usando una chiave derivata (scrypt) dalla password scelta dall'utente.
 * La password viene conservata localmente cifrata con safeStorage (DPAPI su Windows).
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const FILE_NAME = 'CONTROLLO-sync.ctl';
const FORMAT = 1;
// impostazioni che restano diverse su ogni PC
const LOCAL_ONLY = ['launchAtStartup', 'startMinimized', 'hardwareAcceleration', 'todosOpen', 'inboxOpen', 'dnd'];
// dati delle funzioni aggiuntive (store "feat") che viaggiano tra i PC; tutto il resto resta locale
// (es. la cronologia degli appunti non lascia mai il PC)
// ("ai" resta locale: la cronologia delle chat può contenere il testo delle notifiche)
const SYNC_FEAT = ['notes', 'calendar', 'today', 'widgets', 'browser', 'adblock', 'focus', 'mail'];
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const hashOf = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');

function encrypt(obj, pass) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(String(pass), salt, 32, SCRYPT);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return { kdf: 'scrypt', salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}

function decrypt(env, pass) {
  try {
    const key = crypto.scryptSync(String(pass), Buffer.from(env.salt, 'base64'), 32, SCRYPT);
    const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(env.iv, 'base64'));
    d.setAuthTag(Buffer.from(env.tag, 'base64'));
    const out = Buffer.concat([d.update(Buffer.from(env.data, 'base64')), d.final()]);
    return JSON.parse(out.toString('utf8'));
  } catch {
    throw new Error('Password di sincronizzazione errata (o file danneggiato).');
  }
}

function createSync({ store, safeStorage, defaultSettings, onRemoteChange }) {
  let pushTimer = null;
  let busy = false;

  const cfg = () => store.get('sync') || null;
  const setCfg = (patch) => store.set('sync', { ...(cfg() || {}), ...patch });
  const enabled = () => !!(cfg() && cfg().enabled && cfg().folder);
  const fileIn = (folder) => path.join(folder, FILE_NAME);

  function deviceId() {
    let c = cfg();
    if (!c || !c.deviceId) { setCfg({ deviceId: crypto.randomUUID() }); c = cfg(); }
    return c.deviceId;
  }

  function password() {
    const c = cfg();
    if (!c || !c.secret) return null;
    try { return safeStorage.decryptString(Buffer.from(c.secret, 'base64')); } catch { return null; }
  }

  function payload() {
    const settings = { ...store.get('settings') };
    LOCAL_ONLY.forEach((k) => delete settings[k]);
    return {
      settings,
      services: store.get('services') || [],
      workspaces: store.get('workspaces') || [],
      todos: store.get('todos') || [],
      feat: Object.fromEntries(SYNC_FEAT.filter((k) => (store.get('feat') || {})[k] !== undefined).map((k) => [k, store.get('feat')[k]])),
    };
  }

  /** legge solo i metadati in chiaro del file remoto (senza decifrare) */
  function readMeta(folder) {
    const f = fileIn(folder);
    if (!fs.existsSync(f)) return null;
    const parsed = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (parsed.app !== 'CONTROLLO' || !parsed.crypto) throw new Error('Il file di sincronizzazione non è valido.');
    return parsed;
  }

  function summary(meta, data) {
    return {
      updatedAt: meta.updatedAt, device: meta.device, mine: meta.deviceId === deviceId(),
      services: data ? (data.services || []).length : undefined,
    };
  }

  function writeRemote(folder, data, pass) {
    const meta = {
      app: 'CONTROLLO', format: FORMAT, updatedAt: new Date().toISOString(),
      device: os.hostname(), deviceId: deviceId(), crypto: encrypt(data, pass),
    };
    const f = fileIn(folder);
    const tmp = `${f}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(meta, null, 1));
    fs.renameSync(tmp, f);
    return meta;
  }

  function applyData(data) {
    if (!data || !Array.isArray(data.services)) throw new Error('Dati di sincronizzazione non validi.');
    const local = store.get('settings') || {};
    const keep = Object.fromEntries(LOCAL_ONLY.filter((k) => k in local).map((k) => [k, local[k]]));
    const services = data.services.filter((s) => s && /^[a-z0-9-]{1,64}$/i.test(s.id) && /^https?:\/\//i.test(s.url || ''));
    store.data.services = services;
    store.data.workspaces = Array.isArray(data.workspaces) ? data.workspaces : [];
    store.data.todos = Array.isArray(data.todos) ? data.todos : [];
    store.data.settings = { ...defaultSettings, ...(data.settings || {}), ...keep };
    if (data.feat && typeof data.feat === 'object') {
      const feat = { ...(store.data.feat || {}) };
      for (const k of SYNC_FEAT) if (data.feat[k] !== undefined) feat[k] = data.feat[k];
      store.data.feat = feat;
    }
    if (store.data.activeService && !services.some((s) => s.id === store.data.activeService)) store.data.activeService = services[0]?.id || null;
    if (store.data.activeWorkspace && !store.data.workspaces.some((w) => w.id === store.data.activeWorkspace)) store.data.activeWorkspace = null;
  }

  function markSynced(meta) {
    setCfg({ lastHash: hashOf(payload()), lastRemoteAt: meta.updatedAt, lastSync: new Date().toISOString(), lastDevice: meta.device, error: null });
  }

  const remoteIsNewer = (meta) => !!meta && meta.deviceId !== deviceId() && meta.updatedAt !== cfg()?.lastRemoteAt;
  const localChanged = () => hashOf(payload()) !== cfg()?.lastHash;

  // ------------------------------------------------------------------ operazioni
  function status() {
    const c = cfg() || {};
    return {
      enabled: enabled(), folder: c.folder || '', lastSync: c.lastSync || null, lastDevice: c.lastDevice || null,
      error: c.error || null, device: os.hostname(), encryptionAvailable: safeStorage.isEncryptionAvailable(),
      suggestedFolder: process.env.OneDrive || process.env.OneDriveConsumer || process.env.OneDriveCommercial || '',
    };
  }

  /** mode: 'auto' (chiede se esiste già un file), 'pull' (usa il remoto), 'push' (sovrascrive il remoto) */
  function enable(folder, pass, mode = 'auto') {
    folder = String(folder || '').trim();
    if (!folder || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return { ok: false, error: 'Cartella non trovata.' };
    if (typeof pass !== 'string' || pass.length < 8) return { ok: false, error: 'La password deve avere almeno 8 caratteri.' };
    if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: 'Cifratura di sistema non disponibile su questo PC.' };
    try {
      const meta = readMeta(folder);
      let remote = null;
      if (meta) remote = decrypt(meta.crypto, pass); // verifica la password prima di tutto
      if (meta && mode === 'auto') return { ok: false, needsChoice: true, remote: summary(meta, remote) };
      setCfg({ enabled: true, folder, secret: safeStorage.encryptString(pass).toString('base64'), deviceId: deviceId() });
      let action;
      if (meta && mode === 'pull') {
        applyData(remote);
        markSynced(meta);
        action = 'pulled';
      } else {
        markSynced(writeRemote(folder, payload(), pass));
        action = 'pushed';
      }
      store.flush();
      return { ok: true, action };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  function disable() {
    clearTimeout(pushTimer);
    const c = cfg() || {};
    store.set('sync', { deviceId: c.deviceId });
    return { ok: true };
  }

  function push(force = false) {
    if (!enabled()) return { ok: false, action: 'none' };
    const pass = password();
    if (!pass) { setCfg({ error: 'Password non disponibile: riattiva la sincronizzazione.' }); return { ok: false, error: cfg().error }; }
    const { folder } = cfg();
    try {
      if (!force) {
        if (!localChanged()) return { ok: true, action: 'none' };
        const meta = readMeta(folder);
        if (remoteIsNewer(meta)) {
          onRemoteChange({ conflict: true, ...summary(meta) });
          return { ok: false, action: 'conflict', remote: summary(meta) };
        }
      }
      markSynced(writeRemote(folder, payload(), pass));
      return { ok: true, action: 'pushed' };
    } catch (err) {
      setCfg({ error: `Scrittura non riuscita: ${err.message}` });
      return { ok: false, error: err.message };
    }
  }

  function pull() {
    if (!enabled()) return { ok: false, error: 'Sincronizzazione non attiva.' };
    const pass = password();
    if (!pass) return { ok: false, error: 'Password non disponibile: riattiva la sincronizzazione.' };
    try {
      const meta = readMeta(cfg().folder);
      if (!meta) return { ok: false, error: 'Nessun file di sincronizzazione nella cartella.' };
      applyData(decrypt(meta.crypto, pass));
      markSynced(meta);
      store.flush();
      return { ok: true, action: 'pulled', count: store.data.services.length };
    } catch (err) {
      setCfg({ error: err.message });
      return { ok: false, error: err.message };
    }
  }

  /** controlla il file remoto; restituisce cosa farebbe "Sincronizza ora" */
  function inspect() {
    if (!enabled()) return { state: 'off' };
    try {
      const meta = readMeta(cfg().folder);
      const newer = remoteIsNewer(meta);
      const changed = localChanged();
      if (cfg().error) setCfg({ error: null });
      if (newer && changed) return { state: 'conflict', remote: summary(meta) };
      if (newer) return { state: 'remote-newer', remote: summary(meta) };
      if (changed || !meta) return { state: 'local-newer' };
      return { state: 'same' };
    } catch (err) {
      setCfg({ error: err.message });
      return { state: 'error', error: err.message };
    }
  }

  function syncNow() {
    const s = inspect();
    if (s.state === 'remote-newer') return pull();
    if (s.state === 'local-newer') return push(true);
    if (s.state === 'conflict') return { ok: false, action: 'conflict', remote: s.remote };
    if (s.state === 'error') return { ok: false, error: s.error };
    if (s.state === 'same') setCfg({ lastSync: new Date().toISOString() });
    return { ok: true, action: 'none' };
  }

  /** all'avvio: se un altro PC ha aggiornato e qui non ci sono modifiche, applica in silenzio */
  function startup() {
    const s = inspect();
    if (s.state === 'remote-newer') pull();
    else if (s.state === 'local-newer') push(true);
  }

  /** controllo periodico */
  function poll() {
    if (busy || !enabled()) return;
    busy = true;
    try {
      const s = inspect();
      if (s.state === 'remote-newer') onRemoteChange({ conflict: false, ...s.remote });
      else if (s.state === 'conflict') onRemoteChange({ conflict: true, ...s.remote });
    } finally { busy = false; }
  }

  function schedulePush() {
    if (!enabled()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => push(false), 4000);
  }

  function flush() {
    if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; push(false); }
  }

  return { status, enable, disable, push, pull, syncNow, startup, poll, schedulePush, flush, FILE_NAME };
}

module.exports = { createSync };
