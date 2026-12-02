'use strict';
/**
 * Impostazioni predefinite dei provider di posta più comuni.
 * security: 'tls' (SSL/TLS diretto), 'starttls' (STARTTLS obbligatorio), 'none' (in chiaro, sconsigliato).
 */
const PROVIDERS = {
  gmail: {
    name: 'Gmail',
    domains: ['gmail.com', 'googlemail.com'],
    imap: { host: 'imap.gmail.com', port: 993, security: 'tls' },
    smtp: { host: 'smtp.gmail.com', port: 465, security: 'tls' },
    appPassword: true,
    appPasswordUrl: 'https://myaccount.google.com/apppasswords',
    // Gmail salva da solo i messaggi inviati in "Posta inviata"
    saveSent: false,
  },
  outlook: {
    name: 'Outlook / Hotmail',
    domains: ['outlook.com', 'outlook.it', 'hotmail.com', 'hotmail.it', 'live.com', 'live.it', 'msn.com'],
    imap: { host: 'outlook.office365.com', port: 993, security: 'tls' },
    smtp: { host: 'smtp-mail.outlook.com', port: 587, security: 'starttls' },
    oauthOnly: true,
    saveSent: false,
  },
  icloud: {
    name: 'iCloud',
    domains: ['icloud.com', 'me.com', 'mac.com'],
    imap: { host: 'imap.mail.me.com', port: 993, security: 'tls' },
    smtp: { host: 'smtp.mail.me.com', port: 587, security: 'starttls' },
    appPassword: true,
    appPasswordUrl: 'https://account.apple.com/account/manage',
    saveSent: true,
  },
  yahoo: {
    name: 'Yahoo',
    domains: ['yahoo.com', 'yahoo.it', 'ymail.com', 'rocketmail.com'],
    imap: { host: 'imap.mail.yahoo.com', port: 993, security: 'tls' },
    smtp: { host: 'smtp.mail.yahoo.com', port: 465, security: 'tls' },
    appPassword: true,
    appPasswordUrl: 'https://login.yahoo.com/account/security',
    saveSent: true,
  },
  libero: {
    name: 'Libero',
    domains: ['libero.it', 'inwind.it', 'iol.it', 'blu.it', 'giallo.it'],
    imap: { host: 'imapmail.libero.it', port: 993, security: 'tls' },
    smtp: { host: 'smtpmail.libero.it', port: 465, security: 'tls' },
    saveSent: true,
  },
  virgilio: {
    name: 'Virgilio',
    domains: ['virgilio.it', 'tim.it', 'alice.it', 'tin.it'],
    imap: { host: 'imap.virgilio.it', port: 993, security: 'tls' },
    smtp: { host: 'out.virgilio.it', port: 465, security: 'tls' },
    saveSent: true,
  },
  aruba: {
    name: 'Aruba',
    domains: ['aruba.it'],
    imap: { host: 'imaps.aruba.it', port: 993, security: 'tls' },
    smtp: { host: 'smtps.aruba.it', port: 465, security: 'tls' },
    saveSent: true,
  },
  custom: {
    name: 'Altro',
    domains: [],
    imap: { host: '', port: 993, security: 'tls' },
    smtp: { host: '', port: 465, security: 'tls' },
    saveSent: true,
  },
};

/** provider suggerito per un indirizzo email (in base al dominio) */
function providerForEmail(email) {
  const domain = String(email || '').split('@')[1]?.trim().toLowerCase() || '';
  if (!domain) return null;
  for (const [id, p] of Object.entries(PROVIDERS)) if (p.domains.includes(domain)) return id;
  return null;
}

/** elenco "pubblico" per l'interfaccia (senza funzioni) */
function publicProviders() {
  return Object.entries(PROVIDERS).map(([id, p]) => ({
    id, name: p.name, domains: p.domains, imap: { ...p.imap }, smtp: { ...p.smtp },
    appPassword: !!p.appPassword, appPasswordUrl: p.appPasswordUrl || '', oauthOnly: !!p.oauthOnly,
  }));
}

module.exports = { PROVIDERS, providerForEmail, publicProviders };
