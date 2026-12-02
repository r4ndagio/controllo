'use strict';
/**
 * Genera src/renderer/brand-icons.js con i tracciati vettoriali (24×24) dei servizi del catalogo.
 * Fonte: Simple Icons (CC0, https://simpleicons.org). I marchi ritirati dalle versioni recenti
 * (Slack, Teams, Outlook, LinkedIn, OpenAI) sono in scripts/brand-extra/ (da simple-icons 9.21.0).
 * I marchi appartengono ai rispettivi proprietari.
 *
 * Uso: npm run brand-icons
 */
const fs = require('fs');
const path = require('path');
const si = require('simple-icons');

// id del servizio nel catalogo → slug di Simple Icons
const MAP = {
  whatsapp: 'whatsapp', telegram: 'telegram', messenger: 'messenger', instagram: 'instagram', discord: 'discord',
  slack: 'slack', teams: 'microsoftteams', googlechat: 'googlechat', element: 'element', gmail: 'gmail',
  outlook: 'microsoftoutlook', outlook365: 'microsoftoutlook', protonmail: 'protonmail', gcalendar: 'googlecalendar',
  gdrive: 'googledrive', gmeet: 'googlemeet', linkedin: 'linkedin', x: 'x', notion: 'notion', trello: 'trello',
  asana: 'asana', todoist: 'todoist', clickup: 'clickup', github: 'github', gitlab: 'gitlab', jira: 'jira',
  claude: 'claude', chatgpt: 'openai', mattermost: 'mattermost', rocketchat: 'rocketdotchat', nextcloud: 'nextcloud',
  zulip: 'zulip',
  // catalogo esteso (i servizi senza icona qui usano l'icona del sito)
  gmessages: 'googlemessages', wechat: 'wechat', snapchat: 'snapchat', wire: 'wire',
  icloudmail: 'icloud', zohomail: 'zoho', tuta: 'tuta', hey: 'hey', gmx: 'gmx',
  zoom: 'zoom', webex: 'webex', teamslive: 'microsoftteams',
  protoncalendar: 'protoncalendar', notioncalendar: 'notion', evernote: 'evernote', gkeep: 'googlekeep',
  ticktick: 'ticktick', gtasks: 'googletasks', outlookcal: 'microsoftoutlook',
  gdocs: 'googledocs', gsheets: 'googlesheets', gslides: 'googleslides', airtable: 'airtable',
  dropbox: 'dropbox', box: 'box', iclouddrive: 'icloud', protondrive: 'protondrive',
  confluence: 'confluence', linear: 'linear', basecamp: 'basecamp', miro: 'miro',
  gemini: 'googlegemini', perplexity: 'perplexity', mistral: 'mistralai', deepseek: 'deepseek',
  notebooklm: 'notebooklm', poe: 'poe',
  facebook: 'facebook', threads: 'threads', bluesky: 'bluesky', mastodon: 'mastodon', reddit: 'reddit',
  pinterest: 'pinterest', tiktok: 'tiktok',
  figma: 'figma', penpot: 'penpot', excalidraw: 'excalidraw',
  bitbucket: 'bitbucket', stackoverflow: 'stackoverflow', sentry: 'sentry', vercel: 'vercel', netlify: 'netlify',
  cloudflare: 'cloudflare', gcloud: 'googlecloud', firebase: 'firebase', supabase: 'supabase', dockerhub: 'docker',
  postman: 'postman',
  metabusiness: 'meta', ganalytics: 'googleanalytics', gads: 'googleads', searchconsole: 'googlesearchconsole',
  ytstudio: 'youtubestudio', buffer: 'buffer', hootsuite: 'hootsuite', mailchimp: 'mailchimp', hubspot: 'hubspot',
  zendesk: 'zendesk', intercom: 'intercom', helpscout: 'helpscout',
  paypal: 'paypal', stripe: 'stripe', shopify: 'shopify', quickbooks: 'quickbooks', xero: 'xero',
  youtube: 'youtube', ytmusic: 'youtubemusic', soundcloud: 'soundcloud', twitch: 'twitch',
  feedly: 'feedly', inoreader: 'inoreader', gnews: 'googlenews',
  deepl: 'deepl', gtranslate: 'googletranslate', grammarly: 'grammarly', bitwarden: 'bitwarden', onepassword: '1password',
};
const EXTRA_HEX = { slack: '4A154B', microsoftteams: '6264A7', microsoftoutlook: '0078D4', linkedin: '0A66C2', openai: '412991' };

const bySlug = new Map(Object.values(si).filter((i) => i && i.slug).map((i) => [i.slug, i]));

const out = {};
for (const [id, slug] of Object.entries(MAP)) {
  const icon = bySlug.get(slug);
  if (icon) { out[id] = { hex: icon.hex, path: icon.path }; continue; }
  const file = path.join(__dirname, 'brand-extra', `${slug}.svg`);
  if (!fs.existsSync(file)) { console.warn(`! nessuna icona per ${id} (${slug})`); continue; }
  const d = /<path[^>]*\sd="([^"]+)"/.exec(fs.readFileSync(file, 'utf8'));
  if (!d || !/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]+$/.test(d[1])) { console.warn(`! tracciato non valido: ${file}`); continue; }
  out[id] = { hex: EXTRA_HEX[slug] || '64748B', path: d[1] };
}

const target = path.join(__dirname, '..', 'src', 'renderer', 'brand-icons.js');
fs.writeFileSync(target, `'use strict';
/* File generato da scripts/make-brand-icons.js – non modificare a mano.
 * Icone: Simple Icons (CC0). I marchi appartengono ai rispettivi proprietari. */
window.BRAND_ICONS = ${JSON.stringify(out, null, 0).replace(/},"/g, '},\n  "').replace(/^{/, '{\n  ').replace(/}$/, '\n}')};
`);
console.log(`Icone generate: ${Object.keys(out).length}/${Object.keys(MAP).length} → ${path.relative(process.cwd(), target)}`);
