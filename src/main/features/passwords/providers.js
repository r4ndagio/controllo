'use strict';
/**
 * Password manager collegati tramite i loro programmi ufficiali a riga di comando:
 *  - 1Password: CLI "op" con l'integrazione dell'app desktop (sblocco con Windows Hello / app 1Password)
 *  - Bitwarden: CLI "bw" (sblocco con la password principale, chiave di sessione solo in memoria)
 *  - Passbolt: go-passbolt-cli "passbolt" (configurato dall'utente con "passbolt configure")
 *
 * Sicurezza: argomenti fissi o validati (SAFE_ARG), segreti mai sulla riga di comando (si usano variabili
 * d'ambiente), elenchi verso l'interfaccia sempre senza password. Le password escono da qui solo per la
 * compilazione, verso la pagina che l'ha chiesta.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { locate, launchSpec, runProcess, SAFE_ARG } = require('../ai/cli');

class PmError extends Error {
  constructor(message, code, detail = '') { super(message); this.code = code; this.detail = detail; }
}

async function run(bin, args, { env = {}, input = '', totalMs = 60000, idleMs = 60000 } = {}) {
  for (const a of args) if (!SAFE_ARG.test(a)) throw new PmError('Argomento non valido.', 'arg');
  const spec = await launchSpec(bin, args);
  Object.assign(spec.env, env);
  let stdout = '';
  const res = await runProcess(spec, input, { onStdout: (d) => { if (stdout.length < 40e6) stdout += d; }, totalMs, idleMs });
  return { ...res, stdout };
}

const parseJson = (s) => { try { return JSON.parse(String(s).trim() || 'null'); } catch { return null; } };
const pick = (o, ...keys) => { if (!o || typeof o !== 'object') return undefined; for (const k of keys) { for (const kk of Object.keys(o)) if (kk.toLowerCase() === k.toLowerCase()) return o[kk]; } return undefined; };
const str = (v, max = 500) => (typeof v === 'string' ? v.slice(0, max) : v == null ? '' : String(v).slice(0, max));
const tail = (s) => String(s || '').trim().split(/\r?\n/).slice(-4).join('\n').slice(0, 400);

// ------------------------------------------------------------------ 1Password
const onePassword = {
  id: '1password', name: '1Password', bins: ['op'],
  install: 'winget install AgileBits.1Password.CLI',
  docs: 'https://developer.1password.com/docs/cli/get-started/',
  setup: "Nell'app 1Password: Impostazioni › Sviluppatore › «Integra con 1Password CLI». Così CONTROLLO. chiede lo sblocco all'app (anche con Windows Hello).",
  async status(bin) {
    const r = await run(bin, ['account', 'list', '--format', 'json'], { totalMs: 20000 });
    const list = parseJson(r.stdout);
    if (r.code !== 0) return { ready: false, needs: 'setup', detail: tail(r.stderr) };
    if (!Array.isArray(list) || !list.length) return { ready: false, needs: 'setup', detail: 'Nessun account: attiva l\'integrazione con la CLI nell\'app 1Password.' };
    return { ready: true, accounts: list.length };
  },
  async list(bin) {
    const r = await run(bin, ['item', 'list', '--categories', 'Login', '--format', 'json'], { totalMs: 120000, idleMs: 120000 });
    if (r.code !== 0) throw new PmError('1Password non ha restituito l\'elenco.', 'list', tail(r.stderr));
    const arr = parseJson(r.stdout) || [];
    return arr.map((it) => ({
      id: str(it.id, 64), title: str(it.title, 200), username: str(it.additional_information, 200), vault: str(it.vault?.name, 100),
      urls: (it.urls || []).map((u) => str(u.href, 500)).filter(Boolean),
    }));
  },
  async get(bin, id) {
    const r = await run(bin, ['item', 'get', id, '--reveal', '--format', 'json'], { totalMs: 120000, idleMs: 120000 });
    if (r.code !== 0) throw new PmError('1Password non ha restituito la voce.', 'get', tail(r.stderr));
    const it = parseJson(r.stdout) || {};
    const fields = it.fields || [];
    const byPurpose = (p) => fields.find((f) => f.purpose === p)?.value;
    const otp = fields.find((f) => f.type === 'OTP');
    return {
      username: str(byPurpose('USERNAME') ?? fields.find((f) => /user|email/i.test(f.label || ''))?.value, 500),
      password: str(byPurpose('PASSWORD') ?? '', 2000),
      totp: str(otp?.totp || '', 20),
    };
  },
};

// ------------------------------------------------------------------ Bitwarden
let bwSession = null; // chiave di sessione: solo in memoria, persa alla chiusura
const bwEnv = () => (bwSession ? { BW_SESSION: bwSession, BW_NOINTERACTION: 'true' } : { BW_NOINTERACTION: 'true' });
const bitwarden = {
  id: 'bitwarden', name: 'Bitwarden', bins: ['bw'],
  install: 'npm install -g @bitwarden/cli',
  docs: 'https://bitwarden.com/help/cli/',
  setup: 'Esegui una volta «bw login» nel terminale (per un server tuo, prima «bw config server https://…»). Poi sblocchi da qui con la password principale.',
  needsUnlock: true,
  async status(bin) {
    const r = await run(bin, ['status'], { env: bwEnv(), totalMs: 30000 });
    const j = parseJson(r.stdout.slice(r.stdout.indexOf('{')));
    const st = j?.status;
    if (st === 'unlocked') return { ready: true };
    if (st === 'locked') { bwSession = null; return { ready: false, needs: 'unlock' }; }
    if (st === 'unauthenticated') return { ready: false, needs: 'login' };
    return { ready: false, needs: 'setup', detail: tail(r.stderr) };
  },
  async unlock(bin, password) {
    const r = await run(bin, ['unlock', '--passwordenv', 'CTRL_BW_PASSWORD', '--raw'], { env: { CTRL_BW_PASSWORD: String(password), BW_NOINTERACTION: 'true' }, totalMs: 60000 });
    const key = r.stdout.trim();
    if (r.code !== 0 || !key || /\s/.test(key)) throw new PmError('Password principale errata o sblocco non riuscito.', 'unlock', tail(r.stderr));
    bwSession = key;
    return true;
  },
  async lock(bin) { try { await run(bin, ['lock'], { env: bwEnv(), totalMs: 20000 }); } catch { /* ignore */ } bwSession = null; },
  async list(bin) {
    const r = await run(bin, ['list', 'items'], { env: bwEnv(), totalMs: 120000 });
    if (r.code !== 0) { if (/locked|unauthenticated|not logged/i.test(r.stderr)) bwSession = null; throw new PmError('Bitwarden non ha restituito l\'elenco.', 'list', tail(r.stderr)); }
    const arr = parseJson(r.stdout) || [];
    // le voci di Bitwarden contengono già le password: qui si tengono solo i campi non segreti
    return arr.filter((it) => it && it.type === 1 && it.login).map((it) => ({
      id: str(it.id, 64), title: str(it.name, 200), username: str(it.login.username, 200), vault: '',
      urls: (it.login.uris || []).map((u) => str(u.uri, 500)).filter(Boolean),
    }));
  },
  async get(bin, id) {
    const r = await run(bin, ['get', 'item', id], { env: bwEnv(), totalMs: 60000 });
    if (r.code !== 0) throw new PmError('Bitwarden non ha restituito la voce.', 'get', tail(r.stderr));
    const it = parseJson(r.stdout) || {};
    let totp = '';
    if (it.login?.totp) {
      const t = await run(bin, ['get', 'totp', id], { env: bwEnv(), totalMs: 30000 }).catch(() => null);
      if (t && t.code === 0) totp = t.stdout.trim().slice(0, 12);
    }
    return { username: str(it.login?.username, 500), password: str(it.login?.password, 2000), totp };
  },
};

// ------------------------------------------------------------------ Passbolt
const passboltConfig = () => path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'go-passbolt-cli', 'go-passbolt-cli.toml');
const passbolt = {
  id: 'passbolt', name: 'Passbolt', bins: ['passbolt', 'go-passbolt-cli'],
  install: 'go install github.com/passbolt/go-passbolt-cli@latest',
  docs: 'https://github.com/passbolt/go-passbolt-cli',
  setup: 'Configura una volta la CLI nel terminale: passbolt configure --serverAddress https://il-tuo-passbolt --userPrivateKeyFile chiave.asc --userPassword … (poi «passbolt verify»).',
  async status(bin) {
    let configured = false;
    try { configured = fs.statSync(passboltConfig()).isFile(); } catch { configured = false; }
    if (!configured) return { ready: false, needs: 'setup', detail: 'CLI non ancora configurata (passbolt configure).' };
    return { ready: true };
  },
  async list(bin) {
    const r = await run(bin, ['list', 'resource', '--json', '--column', 'ID', '--column', 'Name', '--column', 'Username', '--column', 'URI'], { totalMs: 120000 });
    if (r.code !== 0) throw new PmError('Passbolt non ha restituito l\'elenco.', 'list', tail(r.stderr));
    const arr = parseJson(r.stdout) || [];
    return arr.map((it) => ({
      id: str(pick(it, 'ID', 'id'), 64), title: str(pick(it, 'Name', 'name'), 200), username: str(pick(it, 'Username', 'username'), 200), vault: '',
      urls: [str(pick(it, 'URI', 'uri'), 500)].filter(Boolean),
    }));
  },
  async get(bin, id) {
    const r = await run(bin, ['get', 'resource', '--id', id, '--json'], { totalMs: 60000 });
    if (r.code !== 0) throw new PmError('Passbolt non ha restituito la voce.', 'get', tail(r.stderr));
    const it = parseJson(r.stdout) || {};
    return { username: str(pick(it, 'Username', 'username'), 500), password: str(pick(it, 'Password', 'password') ?? '', 2000), totp: '' };
  },
};

const PROVIDERS = { '1password': onePassword, bitwarden, passbolt };

async function locateAny(def) {
  for (const b of def.bins) {
    const p = await locate(b);
    if (p) return p;
  }
  // 1Password CLI installato con winget
  if (def.id === '1password') {
    const local = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
    for (const p of [path.join(local, 'Microsoft', 'WinGet', 'Links', 'op.exe'), path.join(process.env.ProgramFiles || 'C:\\Program Files', '1Password CLI', 'op.exe')]) {
      try { if (fs.statSync(p).isFile()) return p; } catch { /* ignore */ }
    }
  }
  return null;
}

module.exports = { PROVIDERS, PmError, locateAny };
