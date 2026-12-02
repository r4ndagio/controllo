'use strict';
// Genera src/main/oauth-clients.json (non versionato) con le applicazioni OAuth di CONTROLLO.
//
// Google (le variabili d'ambiente hanno la precedenza sul file):
//   CONTROLLO_GOOGLE_CLIENT_ID, CONTROLLO_GOOGLE_CLIENT_SECRET
//   oppure il file scaricato da Google Cloud ("Scarica JSON", forma { "installed": { client_id, client_secret } }):
//   1) percorso in CONTROLLO_GOOGLE_CLIENT_FILE, 2) oauth/google-client.json nella cartella del progetto
// Microsoft: CONTROLLO_MS_CLIENT_ID (CONTROLLO_MS_TENANT facoltativo, predefinito "common").
// Valori mancanti = stringa vuota: il relativo "Accedi con …" non compare nell'app. Il segreto non viene mai stampato.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const env = (k) => String(process.env[k] || '').trim();

function googleFile() {
  const candidates = [env('CONTROLLO_GOOGLE_CLIENT_FILE'), path.join(root, 'oauth', 'google-client.json')].filter(Boolean);
  for (const p of candidates) {
    let raw;
    try { raw = fs.readFileSync(p, 'utf8'); } catch { continue; }
    try {
      const j = JSON.parse(raw.replace(/^﻿/, ''));
      const c = (j && (j.installed || j.web)) || {};
      return { clientId: String(c.client_id || '').trim(), clientSecret: String(c.client_secret || '').trim(), from: p };
    } catch {
      console.warn(`Attenzione: ${p} non è un file JSON valido, ignorato.`);
    }
  }
  return { clientId: '', clientSecret: '', from: '' };
}

const file = googleFile();
const config = {
  google: {
    clientId: env('CONTROLLO_GOOGLE_CLIENT_ID') || file.clientId,
    clientSecret: env('CONTROLLO_GOOGLE_CLIENT_SECRET') || file.clientSecret,
  },
  microsoft: { clientId: env('CONTROLLO_MS_CLIENT_ID'), tenant: env('CONTROLLO_MS_TENANT') || 'common' },
};

const out = path.join(root, 'src', 'main', 'oauth-clients.json');
fs.writeFileSync(out, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

const tail = (id) => `client …${id.slice(-6)}`;
const g = config.google;
const m = config.microsoft;
console.log(`oauth-clients.json scritto in ${path.relative(root, out)}`);
console.log(g.clientId && g.clientSecret ? `Google: configurato (${tail(g.clientId.replace(/\.apps\.googleusercontent\.com$/, ''))})` : 'Google: non configurato');
console.log(m.clientId ? `Microsoft: configurato (${tail(m.clientId)}, tenant ${m.tenant})` : 'Microsoft: non configurato');
