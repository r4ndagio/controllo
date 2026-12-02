'use strict';
/** Funzioni di supporto senza dipendenze da Electron (testabili con node). */

// ---------------------------------------------------------------- validazione IPC
const ID_RE = /^[a-z0-9-]{1,64}$/i;
const isId = (v) => typeof v === 'string' && ID_RE.test(v);
const isFolder = (v) => typeof v === 'string' && v.length > 0 && v.length <= 1000 && !/[\r\n\0]/.test(v);
const isUid = (v) => Number.isInteger(v) && v > 0 && v < 2 ** 32;
function uidList(v, max = 2000) {
  if (!Array.isArray(v) || !v.length || v.length > max) return null;
  const out = [...new Set(v)];
  return out.every(isUid) ? out : null;
}
function str(v, max = 2000) {
  return typeof v === 'string' ? v.slice(0, max) : '';
}
const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/;
const isEmail = (v) => typeof v === 'string' && v.length <= 320 && EMAIL_RE.test(v.trim());
const HOST_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$|^\d{1,3}(\.\d{1,3}){3}$|^\[[0-9a-f:]+\]$/i;
const isHost = (v) => typeof v === 'string' && HOST_RE.test(v.trim());
const isPort = (v) => Number.isInteger(v) && v > 0 && v < 65536;
const SECURITY = ['tls', 'starttls', 'none'];

/** normalizza e valida la configurazione di un account inviata dall'interfaccia */
function normalizeConfig(raw) {
  if (!raw || typeof raw !== 'object') return { error: 'Dati non validi.' };
  const email = str(raw.email, 320).trim();
  if (!isEmail(email)) return { error: 'Indirizzo email non valido.' };
  const server = (s, fallbackPort) => {
    const o = s && typeof s === 'object' ? s : {};
    const host = str(o.host, 253).trim().toLowerCase();
    const port = Number(o.port) || fallbackPort;
    const security = SECURITY.includes(o.security) ? o.security : 'tls';
    return { host, port, security };
  };
  const imap = server(raw.imap, 993);
  const smtp = server(raw.smtp, 465);
  if (!isHost(imap.host)) return { error: 'Server di posta in arrivo (IMAP) non valido.' };
  if (!isHost(smtp.host)) return { error: 'Server di posta in uscita (SMTP) non valido.' };
  if (!isPort(imap.port) || !isPort(smtp.port)) return { error: 'Porta non valida.' };
  return {
    cfg: {
      email,
      name: str(raw.name, 120).replace(/[\r\n<>"]/g, '').trim(),
      provider: typeof raw.provider === 'string' && /^[a-z]{1,20}$/.test(raw.provider) ? raw.provider : 'custom',
      user: str(raw.user, 320).trim() || email,
      imap,
      smtp,
      allowInvalidCert: !!raw.allowInvalidCert,
    },
  };
}

// ---------------------------------------------------------------- errori comprensibili
/**
 * Traduce un errore di rete/IMAP/SMTP in un messaggio semplice (italiano, tradotto dall'interfaccia).
 * kind: 'auth' (password), 'network', 'tls', 'server'
 */
function friendlyError(err, where = 'imap') {
  const e = err || {};
  const code = String(e.code || '');
  const text = String(e.responseText || e.response || e.message || '');
  const detail = text.slice(0, 300);
  if (e.authenticationFailed || code === 'EAUTH' || /AUTHENTICATIONFAILED|invalid credentials|authentication failed|login failed|LOGIN failed|\b535\b|username and password not accepted|incorrect password/i.test(text)) {
    return { kind: 'auth', message: where === 'smtp' ? 'Il server di posta in uscita non accetta email o password.' : 'Email o password non accettate dal server.', detail };
  }
  if (/BasicAuthBlocked|basic auth|LOGIN.*disabled|OAuth/i.test(text)) {
    return { kind: 'auth', message: 'Questo account non consente l\'accesso con password (serve l\'accesso OAuth).', detail };
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN' || code === 'EDNS') {
    return { kind: 'network', message: code === 'EAI_AGAIN' ? 'Nessuna connessione a Internet.' : 'Server non trovato: controlla l\'indirizzo del server.', detail };
  }
  if (code === 'ECONNREFUSED') return { kind: 'network', message: 'Il server ha rifiutato la connessione: controlla server e porta.', detail };
  if (['ETIMEDOUT', 'CONNECT_TIMEOUT', 'GREETING_TIMEOUT', 'UPGRADE_TIMEOUT', 'ETIMEOUT', 'ESOCKET', 'ECONNECTION'].includes(code) && !/certificate|self.signed|SSL|TLS/i.test(text)) {
    return { kind: 'network', message: 'Il server non risponde: controlla la connessione, il server e la porta.', detail };
  }
  if (code === 'ECONNRESET' || code === 'EPIPE' || code === 'NoConnection' || code === 'EConnectionClosed' || code === 'ClosedAfterConnectText' || code === 'ClosedAfterConnectTLS') {
    return { kind: 'network', message: 'La connessione al server si è interrotta.', detail };
  }
  if (e.tlsFailed || /certificate|self.signed|SSL|TLS|wrong version number|CERT_|UNABLE_TO_VERIFY/i.test(text + code)) {
    return { kind: 'tls', message: 'Connessione sicura non riuscita: controlla porta e tipo di sicurezza (SSL/TLS o STARTTLS).', detail };
  }
  if (code === 'ETHROTTLE' || /too many|rate limit|try again later/i.test(text)) {
    return { kind: 'server', message: 'Il server chiede di riprovare più tardi (troppe richieste).', detail };
  }
  return { kind: 'server', message: 'Il server ha restituito un errore.', detail: detail || code };
}

// ---------------------------------------------------------------- anteprima (snippet)
function decodeQP(buf) {
  const s = buf.toString('latin1').replace(/=\r?\n/g, '');
  const out = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { out.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
    else out.push(s.charCodeAt(i) & 0xff);
  }
  return Buffer.from(out);
}

function decodeCharset(buf, charset) {
  const cs = String(charset || 'utf-8').toLowerCase().replace(/^(x-|cp)/, (m) => (m === 'cp' ? 'windows-' : ''));
  try { return new TextDecoder(cs, { fatal: false }).decode(buf); } catch { /* charset sconosciuto */ }
  try { return new TextDecoder('utf-8').decode(buf); } catch { return buf.toString('latin1'); }
}

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", egrave: 'è', eacute: 'é', agrave: 'à', ograve: 'ò', ugrave: 'ù', igrave: 'ì', euro: '€', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', ndash: '–', mdash: '—', zwnj: '', zwj: '' };
function htmlToText(html) {
  return String(html)
    .replace(/<(style|script|head|title)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, ent) => {
      if (ent[0] === '#') {
        const n = ent[1] === 'x' || ent[1] === 'X' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
        try { return String.fromCodePoint(n); } catch { return ' '; }
      }
      return ENTITIES[ent.toLowerCase()] ?? m;
    });
}

/** testo di anteprima da una porzione (troncata) di una parte del messaggio */
function snippetFrom(buf, { encoding, charset, html } = {}) {
  if (!buf || !buf.length) return '';
  let data = buf;
  const enc = String(encoding || '').toLowerCase();
  if (enc === 'base64') {
    const clean = buf.toString('latin1').replace(/[^A-Za-z0-9+/=]/g, '');
    data = Buffer.from(clean.slice(0, clean.length - (clean.length % 4)), 'base64');
  } else if (enc === 'quoted-printable') {
    data = decodeQP(buf);
  }
  let text = decodeCharset(data, charset);
  if (html) text = htmlToText(text);
  return cleanSnippet(text);
}

function cleanSnippet(text) {
  return String(text || '')
    .replace(/­|[​-‍⁠﻿͏]/g, '')
    .split(/\r?\n/)
    .filter((l) => !/^\s*>/.test(l)) // niente righe citate
    .join(' ')
    .replace(/\[(image|cid):[^\]]*\]/gi, ' ')
    .replace(/https?:\/\/\S{40,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}

/** trova nella struttura del messaggio la parte di testo migliore per l'anteprima e se ci sono allegati */
function analyzeStructure(node) {
  let plain = null;
  let html = null;
  let attachments = false;
  const walk = (n, depth = 0) => {
    if (!n || depth > 12) return;
    const type = String(n.type || '').toLowerCase();
    const disp = String(n.disposition || '').toLowerCase();
    if (Array.isArray(n.childNodes) && n.childNodes.length) {
      if (type === 'message/rfc822') { attachments = true; return; }
      for (const c of n.childNodes) walk(c, depth + 1);
      return;
    }
    if (type === 'message/rfc822') { attachments = true; return; }
    const isText = type === 'text/plain' || type === 'text/html';
    if (disp === 'attachment') { attachments = true; return; }
    if (!isText) {
      // immagini incorporate nel testo (cid) non contano come allegati
      if (!(type.startsWith('image/') && (disp === 'inline' || n.id))) attachments = true;
      return;
    }
    const info = { part: n.part || '1', encoding: n.encoding, charset: n.parameters?.charset, size: n.size || 0 };
    if (type === 'text/plain' && !plain) plain = info;
    if (type === 'text/html' && !html) html = { ...info, html: true };
  };
  walk(node);
  return { textPart: plain || html, attachments };
}

// ---------------------------------------------------------------- intestazioni
const addr = (a) => (a && (a.address || a.name) ? { name: String(a.name || '').slice(0, 200), address: String(a.address || '').slice(0, 320) } : null);
const addrs = (list, max = 20) => (Array.isArray(list) ? list.map(addr).filter(Boolean).slice(0, max) : []);

/** riduce un messaggio restituito da FETCH alle informazioni mostrate in elenco */
function headerFromFetch(m) {
  const env = m.envelope || {};
  const flags = m.flags || new Set();
  const st = m.bodyStructure ? analyzeStructure(m.bodyStructure) : { attachments: false };
  const date = env.date ? new Date(env.date) : (m.internalDate ? new Date(m.internalDate) : null);
  const idate = m.internalDate ? new Date(m.internalDate) : date;
  return {
    uid: m.uid,
    date: date && !Number.isNaN(date.getTime()) ? date.getTime() : (idate ? idate.getTime() : 0),
    from: addr((env.from || [])[0]) || addr((env.sender || [])[0]),
    to: addrs(env.to, 5),
    cc: addrs(env.cc, 5),
    subject: String(env.subject || '').slice(0, 500),
    messageId: String(env.messageId || '').slice(0, 500),
    snippet: '',
    seen: flags.has('\\Seen'),
    flagged: flags.has('\\Flagged'),
    answered: flags.has('\\Answered'),
    draft: flags.has('\\Draft'),
    att: !!st.attachments,
    size: m.size || 0,
  };
}

// ---------------------------------------------------------------- cartelle
const SPECIAL_ORDER = ['\\Inbox', '\\Drafts', '\\Sent', '\\Archive', '\\Flagged', '\\All', '\\Junk', '\\Trash'];
function sortFolders(list) {
  const rank = (f) => {
    const i = SPECIAL_ORDER.indexOf(f.specialUse || (f.path.toUpperCase() === 'INBOX' ? '\\Inbox' : ''));
    return i < 0 ? 100 : i;
  };
  return list.slice().sort((a, b) => rank(a) - rank(b) || a.path.localeCompare(b.path, 'it', { sensitivity: 'base' }));
}

// ---------------------------------------------------------------- allegati
const DANGEROUS_EXT = new Set(['exe', 'com', 'bat', 'cmd', 'scr', 'pif', 'msi', 'msp', 'mst', 'js', 'jse', 'vbs', 'vbe', 'wsf', 'wsh', 'ps1', 'psm1', 'hta', 'lnk', 'jar', 'cpl', 'reg', 'scf', 'url', 'inf', 'msc', 'application', 'gadget', 'appref-ms', 'vb', 'iso', 'img', 'vhd', 'vhdx', 'ws', 'sct', 'chm', 'dll', 'sys', 'appx', 'appxbundle', 'msix', 'msixbundle', 'settingcontent-ms', 'library-ms', 'diagcab', 'xll', 'mht', 'mhtml', 'svg', 'html', 'htm', 'xhtml', 'shtml']);
function safeFilename(name, fallback = 'allegato') {
  let n = String(name || '').replace(/[\x00-\x1f<>:"/\\|?*]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 180);
  if (!n) n = fallback;
  if (/^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(n)) n = `_${n}`;
  return n;
}
function isDangerous(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  return DANGEROUS_EXT.has(ext);
}

module.exports = {
  isId, isFolder, isUid, uidList, str, isEmail, isHost, isPort, normalizeConfig,
  friendlyError, snippetFrom, cleanSnippet, htmlToText, decodeQP, decodeCharset, analyzeStructure,
  headerFromFetch, addr, addrs, sortFolders, safeFilename, isDangerous,
};
