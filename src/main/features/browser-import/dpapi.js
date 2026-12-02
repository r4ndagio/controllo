'use strict';
/**
 * Decifra con DPAPI di Windows (utente corrente) la chiave "v10" dei cookie Chromium.
 * Usa una breve chiamata a PowerShell: [System.Security.Cryptography.ProtectedData]::Unprotect.
 * Il dato passa da stdin/stdout (mai sulla riga di comando) e la chiave resta solo in memoria.
 * Non funziona (e non ci prova) per la cifratura "app-bound" v20 di Chrome/Edge/Brave.
 */
const { execFile } = require('child_process');
const path = require('path');

const SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -AssemblyName System.Security',
  '$in = [Console]::In.ReadToEnd().Trim()',
  '$bytes = [Convert]::FromBase64String($in)',
  "$out = [System.Security.Cryptography.ProtectedData]::Unprotect($bytes, $null, 'CurrentUser')",
  '[Console]::Out.Write([Convert]::ToBase64String($out))',
].join('; ');

function unprotect(buf) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') { reject(new Error('DPAPI non disponibile')); return; }
    const ps = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    const child = execFile(ps, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', SCRIPT],
      { windowsHide: true, timeout: 20000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
        if (err) { reject(new Error('DPAPI non riuscito')); return; }
        const out = Buffer.from(String(stdout).trim(), 'base64');
        if (!out.length) { reject(new Error('DPAPI non riuscito')); return; }
        resolve(out);
      });
    child.stdin.end(Buffer.from(buf).toString('base64'));
  });
}

/** chiave AES-256 per i cookie "v10" da Local State (os_crypt.encrypted_key, prefisso "DPAPI") */
async function chromiumV10Key(localState) {
  const b64 = localState?.os_crypt?.encrypted_key;
  if (typeof b64 !== 'string' || !b64) return null;
  const raw = Buffer.from(b64, 'base64');
  if (raw.slice(0, 5).toString('latin1') !== 'DPAPI') return null;
  const key = await unprotect(raw.slice(5));
  return key.length === 32 ? key : null;
}

module.exports = { unprotect, chromiumV10Key };
