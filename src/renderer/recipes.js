'use strict';
/* Catalogo servizi disponibili. needsUrl = l'utente deve indicare il proprio indirizzo (self-hosted / team).
 * kw = parole in più per la ricerca. Le categorie compaiono nell'ordine di RECIPE_CATEGORIES. */
window.RECIPE_CATEGORIES = [
  'Messaggi', 'Email', 'Lavoro', 'Produttività', 'Ufficio e documenti', 'Archiviazione', 'Progetti',
  'AI', 'Social', 'Design', 'Sviluppo', 'Marketing e vendite', 'Assistenza clienti', 'Finanza e negozi',
  'Musica e video', 'Notizie e lettura', 'Strumenti', 'Altro',
];

window.RECIPES = [
  // ---------------------------------------------------------------- messaggi
  { id: 'whatsapp', name: 'WhatsApp', url: 'https://web.whatsapp.com/', color: '#25D366', category: 'Messaggi', kw: 'chat whatsapp business' },
  { id: 'telegram', name: 'Telegram', url: 'https://web.telegram.org/a/', color: '#2AABEE', category: 'Messaggi', kw: 'chat' },
  { id: 'messenger', name: 'Messenger', url: 'https://www.messenger.com/', color: '#0084FF', category: 'Messaggi', kw: 'facebook chat' },
  { id: 'discord', name: 'Discord', url: 'https://discord.com/app', color: '#5865F2', category: 'Messaggi', kw: 'chat gaming community' },
  { id: 'gmessages', name: 'Google Messaggi', url: 'https://messages.google.com/web/', color: '#1A73E8', category: 'Messaggi', kw: 'sms rcs android messages' },
  { id: 'element', name: 'Element', url: 'https://app.element.io/', color: '#0DBD8B', category: 'Messaggi', kw: 'matrix chat' },
  { id: 'wechat', name: 'WeChat', url: 'https://web.wechat.com/', color: '#07C160', category: 'Messaggi', kw: 'weixin chat' },
  { id: 'snapchat', name: 'Snapchat', url: 'https://web.snapchat.com/', color: '#FFFC00', category: 'Messaggi', kw: 'chat' },
  { id: 'wire', name: 'Wire', url: 'https://app.wire.com/', color: '#000000', category: 'Messaggi', kw: 'chat sicura' },

  // ---------------------------------------------------------------- email
  { id: 'mail', name: 'Posta', kind: 'mail', url: 'https://mail.controllo.local/', color: '#6D5DFC', category: 'Email', kw: 'imap smtp client posta elettronica pec' },
  { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/mail/', color: '#EA4335', category: 'Email', kw: 'google posta' },
  { id: 'outlook', name: 'Outlook', url: 'https://outlook.live.com/mail/', color: '#0078D4', category: 'Email', kw: 'hotmail live microsoft posta' },
  { id: 'outlook365', name: 'Outlook 365', url: 'https://outlook.office.com/mail/', color: '#0F6CBD', category: 'Email', kw: 'microsoft 365 lavoro exchange posta' },
  { id: 'icloudmail', name: 'iCloud Mail', url: 'https://www.icloud.com/mail/', color: '#3693F3', category: 'Email', kw: 'apple posta' },
  { id: 'yahoomail', name: 'Yahoo Mail', url: 'https://mail.yahoo.com/', color: '#6001D2', category: 'Email', kw: 'posta' },
  { id: 'protonmail', name: 'Proton Mail', url: 'https://mail.proton.me/', color: '#6D4AFF', category: 'Email', kw: 'protonmail posta sicura' },
  { id: 'zohomail', name: 'Zoho Mail', url: 'https://mail.zoho.com/', color: '#E42527', category: 'Email', kw: 'posta' },
  { id: 'fastmail', name: 'Fastmail', url: 'https://app.fastmail.com/', color: '#0067B9', category: 'Email', kw: 'posta' },
  { id: 'tuta', name: 'Tuta Mail', url: 'https://app.tuta.com/', color: '#850122', category: 'Email', kw: 'tutanota posta sicura' },
  { id: 'hey', name: 'HEY', url: 'https://app.hey.com/', color: '#5522FA', category: 'Email', kw: 'posta basecamp' },
  { id: 'gmx', name: 'GMX Mail', url: 'https://www.gmx.com/', color: '#1C449B', category: 'Email', kw: 'posta' },
  { id: 'libero', name: 'Libero Mail', url: 'https://mail.libero.it/', color: '#0058A3', category: 'Email', kw: 'posta italia virgilio' },
  { id: 'aruba', name: 'Aruba Webmail', url: 'https://webmail.aruba.it/', color: '#E2001A', category: 'Email', kw: 'posta pec italia' },

  // ---------------------------------------------------------------- lavoro (chat di team e riunioni)
  { id: 'slack', name: 'Slack', url: 'https://app.slack.com/client', color: '#4A154B', category: 'Lavoro', kw: 'chat team' },
  { id: 'teams', name: 'Microsoft Teams', url: 'https://teams.microsoft.com/v2/', color: '#6264A7', category: 'Lavoro', kw: 'chat riunioni videochiamate lavoro' },
  { id: 'teamslive', name: 'Teams (personale)', url: 'https://teams.live.com/v2/', color: '#6264A7', category: 'Lavoro', kw: 'microsoft teams free skype' },
  { id: 'googlechat', name: 'Google Chat', url: 'https://mail.google.com/chat/', color: '#00AC47', category: 'Lavoro', kw: 'hangouts' },
  { id: 'gmeet', name: 'Google Meet', url: 'https://meet.google.com/', color: '#00897B', category: 'Lavoro', kw: 'riunioni videochiamate' },
  { id: 'zoom', name: 'Zoom', url: 'https://app.zoom.us/wc/home', color: '#0B5CFF', category: 'Lavoro', kw: 'riunioni videochiamate meeting' },
  { id: 'webex', name: 'Webex', url: 'https://web.webex.com/', color: '#07C160', category: 'Lavoro', kw: 'cisco riunioni videochiamate' },
  { id: 'mattermost', name: 'Mattermost', url: '', color: '#1E325C', category: 'Lavoro', needsUrl: true, placeholder: 'https://chat.tuaazienda.it' },
  { id: 'rocketchat', name: 'Rocket.Chat', url: '', color: '#F5455C', category: 'Lavoro', needsUrl: true, placeholder: 'https://tuoteam.rocket.chat' },
  { id: 'nextcloud', name: 'Nextcloud Talk', url: '', color: '#0082C9', category: 'Lavoro', needsUrl: true, placeholder: 'https://cloud.tuaazienda.it/apps/spreed' },
  { id: 'zulip', name: 'Zulip', url: '', color: '#6492FE', category: 'Lavoro', needsUrl: true, placeholder: 'https://tuoteam.zulipchat.com' },

  // ---------------------------------------------------------------- produttività (calendari, note, attività)
  { id: 'gcalendar', name: 'Google Calendar', url: 'https://calendar.google.com/', color: '#4285F4', category: 'Produttività', kw: 'calendario agenda' },
  { id: 'outlookcal', name: 'Calendario Outlook', url: 'https://outlook.live.com/calendar/', color: '#0078D4', category: 'Produttività', kw: 'outlook calendar agenda microsoft' },
  { id: 'protoncalendar', name: 'Proton Calendar', url: 'https://calendar.proton.me/', color: '#50B0E9', category: 'Produttività', kw: 'calendario' },
  { id: 'notioncalendar', name: 'Notion Calendar', url: 'https://calendar.notion.so/', color: '#191919', category: 'Produttività', kw: 'calendario cron' },
  { id: 'notion', name: 'Notion', url: 'https://www.notion.so/', color: '#191919', category: 'Produttività', kw: 'note wiki documenti' },
  { id: 'evernote', name: 'Evernote', url: 'https://www.evernote.com/client/web', color: '#00A82D', category: 'Produttività', kw: 'note appunti' },
  { id: 'onenote', name: 'OneNote', url: 'https://www.onenote.com/notebooks', color: '#7719AA', category: 'Produttività', kw: 'note appunti microsoft' },
  { id: 'gkeep', name: 'Google Keep', url: 'https://keep.google.com/', color: '#FFBB00', category: 'Produttività', kw: 'note appunti promemoria' },
  { id: 'todoist', name: 'Todoist', url: 'https://app.todoist.com/', color: '#E44332', category: 'Produttività', kw: 'attività todo' },
  { id: 'ticktick', name: 'TickTick', url: 'https://ticktick.com/webapp/', color: '#4772FA', category: 'Produttività', kw: 'attività todo' },
  { id: 'mstodo', name: 'Microsoft To Do', url: 'https://to-do.office.com/tasks/', color: '#2564CF', category: 'Produttività', kw: 'attività todo' },
  { id: 'gtasks', name: 'Google Tasks', url: 'https://tasks.google.com/', color: '#2684FC', category: 'Produttività', kw: 'attività todo' },

  // ---------------------------------------------------------------- ufficio e documenti
  { id: 'm365', name: 'Microsoft 365', url: 'https://www.office.com/', color: '#D83B01', category: 'Ufficio e documenti', kw: 'office word excel powerpoint' },
  { id: 'gdocs', name: 'Google Documenti', url: 'https://docs.google.com/document/', color: '#4285F4', category: 'Ufficio e documenti', kw: 'docs testo' },
  { id: 'gsheets', name: 'Google Fogli', url: 'https://docs.google.com/spreadsheets/', color: '#34A853', category: 'Ufficio e documenti', kw: 'sheets fogli di calcolo excel' },
  { id: 'gslides', name: 'Google Presentazioni', url: 'https://docs.google.com/presentation/', color: '#FBBC04', category: 'Ufficio e documenti', kw: 'slides powerpoint' },
  { id: 'airtable', name: 'Airtable', url: 'https://airtable.com/', color: '#18BFFF', category: 'Ufficio e documenti', kw: 'database tabelle' },
  { id: 'smartsheet', name: 'Smartsheet', url: 'https://app.smartsheet.com/', color: '#0563C1', category: 'Ufficio e documenti', kw: 'fogli progetti' },

  // ---------------------------------------------------------------- archiviazione
  { id: 'gdrive', name: 'Google Drive', url: 'https://drive.google.com/', color: '#1FA463', category: 'Archiviazione', kw: 'file cloud' },
  { id: 'onedrive', name: 'OneDrive', url: 'https://onedrive.live.com/', color: '#0078D4', category: 'Archiviazione', kw: 'file cloud microsoft' },
  { id: 'dropbox', name: 'Dropbox', url: 'https://www.dropbox.com/home', color: '#0061FF', category: 'Archiviazione', kw: 'file cloud' },
  { id: 'box', name: 'Box', url: 'https://app.box.com/', color: '#0061D5', category: 'Archiviazione', kw: 'file cloud' },
  { id: 'iclouddrive', name: 'iCloud Drive', url: 'https://www.icloud.com/iclouddrive/', color: '#3693F3', category: 'Archiviazione', kw: 'apple file cloud' },
  { id: 'protondrive', name: 'Proton Drive', url: 'https://drive.proton.me/', color: '#EB508D', category: 'Archiviazione', kw: 'file cloud' },

  // ---------------------------------------------------------------- progetti
  { id: 'trello', name: 'Trello', url: 'https://trello.com/', color: '#0052CC', category: 'Progetti', kw: 'kanban bacheche' },
  { id: 'asana', name: 'Asana', url: 'https://app.asana.com/', color: '#F06A6A', category: 'Progetti', kw: 'attività' },
  { id: 'clickup', name: 'ClickUp', url: 'https://app.clickup.com/', color: '#7B68EE', category: 'Progetti', kw: 'attività' },
  { id: 'monday', name: 'monday.com', url: '', color: '#FF3D57', category: 'Progetti', needsUrl: true, placeholder: 'https://tuoteam.monday.com', kw: 'monday attività' },
  { id: 'jira', name: 'Jira', url: 'https://{team}.atlassian.net/jira', color: '#0052CC', category: 'Progetti', needsUrl: true, placeholder: 'https://tuoteam.atlassian.net/jira', kw: 'atlassian ticket' },
  { id: 'confluence', name: 'Confluence', url: '', color: '#172B4D', category: 'Progetti', needsUrl: true, placeholder: 'https://tuoteam.atlassian.net/wiki', kw: 'atlassian wiki documentazione' },
  { id: 'linear', name: 'Linear', url: 'https://linear.app/', color: '#5E6AD2', category: 'Progetti', kw: 'ticket issue' },
  { id: 'basecamp', name: 'Basecamp', url: 'https://launchpad.37signals.com/', color: '#1D2D35', category: 'Progetti' },
  { id: 'wrike', name: 'Wrike', url: 'https://www.wrike.com/workspace.htm', color: '#08CF65', category: 'Progetti' },
  { id: 'planner', name: 'Microsoft Planner', url: 'https://planner.cloud.microsoft/', color: '#31752F', category: 'Progetti', kw: 'attività' },
  { id: 'miro', name: 'Miro', url: 'https://miro.com/app/dashboard/', color: '#FFD02F', category: 'Progetti', kw: 'lavagna whiteboard' },

  // ---------------------------------------------------------------- AI
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/', color: '#D97757', category: 'AI', kw: 'anthropic assistente' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/', color: '#10A37F', category: 'AI', kw: 'openai assistente gpt' },
  { id: 'gemini', name: 'Gemini', url: 'https://gemini.google.com/app', color: '#8E75B2', category: 'AI', kw: 'google bard assistente' },
  { id: 'copilot', name: 'Microsoft Copilot', url: 'https://copilot.microsoft.com/', color: '#0078D4', category: 'AI', kw: 'bing assistente' },
  { id: 'perplexity', name: 'Perplexity', url: 'https://www.perplexity.ai/', color: '#1FB8CD', category: 'AI', kw: 'ricerca assistente' },
  { id: 'mistral', name: 'Le Chat (Mistral)', url: 'https://chat.mistral.ai/', color: '#FA520F', category: 'AI', kw: 'mistral assistente' },
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com/', color: '#4D6BFE', category: 'AI', kw: 'assistente' },
  { id: 'grok', name: 'Grok', url: 'https://grok.com/', color: '#000000', category: 'AI', kw: 'xai assistente' },
  { id: 'notebooklm', name: 'NotebookLM', url: 'https://notebooklm.google.com/', color: '#000000', category: 'AI', kw: 'google note ricerca' },
  { id: 'poe', name: 'Poe', url: 'https://poe.com/', color: '#5D5CDE', category: 'AI', kw: 'assistente' },

  // ---------------------------------------------------------------- social
  { id: 'facebook', name: 'Facebook', url: 'https://www.facebook.com/', color: '#0866FF', category: 'Social' },
  { id: 'instagram', name: 'Instagram', url: 'https://www.instagram.com/direct/inbox/', color: '#E4405F', category: 'Social' },
  { id: 'x', name: 'X', url: 'https://x.com/messages', color: '#111111', category: 'Social', kw: 'twitter' },
  { id: 'linkedin', name: 'LinkedIn', url: 'https://www.linkedin.com/messaging/', color: '#0A66C2', category: 'Social', kw: 'lavoro' },
  { id: 'threads', name: 'Threads', url: 'https://www.threads.com/', color: '#000000', category: 'Social' },
  { id: 'bluesky', name: 'Bluesky', url: 'https://bsky.app/', color: '#1185FE', category: 'Social' },
  { id: 'mastodon', name: 'Mastodon', url: '', color: '#6364FF', category: 'Social', needsUrl: true, placeholder: 'https://mastodon.social', kw: 'fediverso' },
  { id: 'reddit', name: 'Reddit', url: 'https://www.reddit.com/', color: '#FF4500', category: 'Social' },
  { id: 'pinterest', name: 'Pinterest', url: 'https://www.pinterest.com/', color: '#BD081C', category: 'Social' },
  { id: 'tiktok', name: 'TikTok', url: 'https://www.tiktok.com/', color: '#000000', category: 'Social' },

  // ---------------------------------------------------------------- design
  { id: 'figma', name: 'Figma', url: 'https://www.figma.com/files/', color: '#F24E1E', category: 'Design', kw: 'ui grafica' },
  { id: 'canva', name: 'Canva', url: 'https://www.canva.com/', color: '#00C4CC', category: 'Design', kw: 'grafica' },
  { id: 'adobeexpress', name: 'Adobe Express', url: 'https://new.express.adobe.com/', color: '#FA0F00', category: 'Design', kw: 'grafica' },
  { id: 'penpot', name: 'Penpot', url: 'https://design.penpot.app/', color: '#000000', category: 'Design', kw: 'ui grafica' },
  { id: 'excalidraw', name: 'Excalidraw', url: 'https://excalidraw.com/', color: '#6965DB', category: 'Design', kw: 'lavagna schemi disegno' },

  // ---------------------------------------------------------------- sviluppo
  { id: 'github', name: 'GitHub', url: 'https://github.com/notifications', color: '#24292F', category: 'Sviluppo', kw: 'git codice' },
  { id: 'gitlab', name: 'GitLab', url: 'https://gitlab.com/dashboard/todos', color: '#FC6D26', category: 'Sviluppo', kw: 'git codice' },
  { id: 'bitbucket', name: 'Bitbucket', url: 'https://bitbucket.org/', color: '#0052CC', category: 'Sviluppo', kw: 'git codice atlassian' },
  { id: 'stackoverflow', name: 'Stack Overflow', url: 'https://stackoverflow.com/', color: '#F58025', category: 'Sviluppo' },
  { id: 'sentry', name: 'Sentry', url: 'https://sentry.io/', color: '#362D59', category: 'Sviluppo', kw: 'errori monitoraggio' },
  { id: 'vercel', name: 'Vercel', url: 'https://vercel.com/dashboard', color: '#000000', category: 'Sviluppo', kw: 'hosting deploy' },
  { id: 'netlify', name: 'Netlify', url: 'https://app.netlify.com/', color: '#00AD9F', category: 'Sviluppo', kw: 'hosting deploy' },
  { id: 'cloudflare', name: 'Cloudflare', url: 'https://dash.cloudflare.com/', color: '#F38020', category: 'Sviluppo', kw: 'dns cdn' },
  { id: 'aws', name: 'AWS Console', url: 'https://console.aws.amazon.com/', color: '#FF9900', category: 'Sviluppo', kw: 'amazon cloud' },
  { id: 'azure', name: 'Portale Azure', url: 'https://portal.azure.com/', color: '#0078D4', category: 'Sviluppo', kw: 'microsoft cloud' },
  { id: 'gcloud', name: 'Google Cloud', url: 'https://console.cloud.google.com/', color: '#4285F4', category: 'Sviluppo', kw: 'gcp cloud' },
  { id: 'firebase', name: 'Firebase', url: 'https://console.firebase.google.com/', color: '#DD2C00', category: 'Sviluppo' },
  { id: 'supabase', name: 'Supabase', url: 'https://supabase.com/dashboard', color: '#3FCF8E', category: 'Sviluppo', kw: 'database' },
  { id: 'dockerhub', name: 'Docker Hub', url: 'https://hub.docker.com/', color: '#1D63ED', category: 'Sviluppo', kw: 'container' },
  { id: 'postman', name: 'Postman', url: 'https://web.postman.co/', color: '#FF6C37', category: 'Sviluppo', kw: 'api' },

  // ---------------------------------------------------------------- marketing e vendite
  { id: 'metabusiness', name: 'Meta Business Suite', url: 'https://business.facebook.com/', color: '#0467DF', category: 'Marketing e vendite', kw: 'facebook instagram pagine inserzioni' },
  { id: 'ganalytics', name: 'Google Analytics', url: 'https://analytics.google.com/', color: '#E37400', category: 'Marketing e vendite', kw: 'statistiche sito' },
  { id: 'gads', name: 'Google Ads', url: 'https://ads.google.com/', color: '#4285F4', category: 'Marketing e vendite', kw: 'pubblicità adwords' },
  { id: 'searchconsole', name: 'Search Console', url: 'https://search.google.com/search-console', color: '#458CF5', category: 'Marketing e vendite', kw: 'google seo' },
  { id: 'ytstudio', name: 'YouTube Studio', url: 'https://studio.youtube.com/', color: '#FF0000', category: 'Marketing e vendite', kw: 'canale video' },
  { id: 'buffer', name: 'Buffer', url: 'https://publish.buffer.com/', color: '#231F20', category: 'Marketing e vendite', kw: 'social pianificazione' },
  { id: 'hootsuite', name: 'Hootsuite', url: 'https://hootsuite.com/dashboard', color: '#FF4C46', category: 'Marketing e vendite', kw: 'social pianificazione' },
  { id: 'mailchimp', name: 'Mailchimp', url: 'https://login.mailchimp.com/', color: '#FFE01B', category: 'Marketing e vendite', kw: 'newsletter email' },
  { id: 'hubspot', name: 'HubSpot', url: 'https://app.hubspot.com/', color: '#FF7A59', category: 'Marketing e vendite', kw: 'crm' },
  { id: 'salesforce', name: 'Salesforce', url: 'https://login.salesforce.com/', color: '#00A1E0', category: 'Marketing e vendite', kw: 'crm' },
  { id: 'pipedrive', name: 'Pipedrive', url: 'https://app.pipedrive.com/', color: '#017737', category: 'Marketing e vendite', kw: 'crm vendite' },

  // ---------------------------------------------------------------- assistenza clienti
  { id: 'zendesk', name: 'Zendesk', url: '', color: '#03363D', category: 'Assistenza clienti', needsUrl: true, placeholder: 'https://tuaazienda.zendesk.com/agent', kw: 'ticket supporto helpdesk' },
  { id: 'freshdesk', name: 'Freshdesk', url: '', color: '#25C16F', category: 'Assistenza clienti', needsUrl: true, placeholder: 'https://tuaazienda.freshdesk.com', kw: 'ticket supporto helpdesk' },
  { id: 'intercom', name: 'Intercom', url: 'https://app.intercom.com/', color: '#1F8DED', category: 'Assistenza clienti', kw: 'chat supporto' },
  { id: 'crisp', name: 'Crisp', url: 'https://app.crisp.chat/', color: '#1972F5', category: 'Assistenza clienti', kw: 'chat supporto' },
  { id: 'helpscout', name: 'Help Scout', url: 'https://secure.helpscout.net/', color: '#1292EE', category: 'Assistenza clienti', kw: 'ticket supporto helpdesk' },

  // ---------------------------------------------------------------- finanza e negozi
  { id: 'paypal', name: 'PayPal', url: 'https://www.paypal.com/myaccount/', color: '#002991', category: 'Finanza e negozi', kw: 'pagamenti' },
  { id: 'stripe', name: 'Stripe', url: 'https://dashboard.stripe.com/', color: '#635BFF', category: 'Finanza e negozi', kw: 'pagamenti' },
  { id: 'shopify', name: 'Shopify', url: 'https://admin.shopify.com/', color: '#7AB55C', category: 'Finanza e negozi', kw: 'negozio ecommerce' },
  { id: 'amazonseller', name: 'Amazon Seller Central', url: 'https://sellercentral.amazon.it/', color: '#FF9900', category: 'Finanza e negozi', kw: 'venditori negozio ecommerce' },
  { id: 'fattureincloud', name: 'Fatture in Cloud', url: 'https://secure.fattureincloud.it/', color: '#0D97FF', category: 'Finanza e negozi', kw: 'fatturazione elettronica italia' },
  { id: 'quickbooks', name: 'QuickBooks', url: 'https://qbo.intuit.com/', color: '#2CA01C', category: 'Finanza e negozi', kw: 'contabilità' },
  { id: 'xero', name: 'Xero', url: 'https://go.xero.com/', color: '#13B5EA', category: 'Finanza e negozi', kw: 'contabilità' },

  // ---------------------------------------------------------------- musica e video (senza DRM: Spotify, Netflix & co. non funzionano in Electron)
  { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/', color: '#FF0000', category: 'Musica e video', kw: 'video' },
  { id: 'ytmusic', name: 'YouTube Music', url: 'https://music.youtube.com/', color: '#FF0000', category: 'Musica e video', kw: 'musica' },
  { id: 'soundcloud', name: 'SoundCloud', url: 'https://soundcloud.com/', color: '#FF5500', category: 'Musica e video', kw: 'musica podcast' },
  { id: 'twitch', name: 'Twitch', url: 'https://www.twitch.tv/', color: '#9146FF', category: 'Musica e video', kw: 'live streaming' },

  // ---------------------------------------------------------------- notizie e lettura
  { id: 'feedly', name: 'Feedly', url: 'https://feedly.com/i/my', color: '#2BB24C', category: 'Notizie e lettura', kw: 'rss notizie' },
  { id: 'inoreader', name: 'Inoreader', url: 'https://www.inoreader.com/', color: '#1875F3', category: 'Notizie e lettura', kw: 'rss notizie' },
  { id: 'gnews', name: 'Google News', url: 'https://news.google.com/', color: '#174EA6', category: 'Notizie e lettura', kw: 'notizie' },

  // ---------------------------------------------------------------- strumenti
  { id: 'deepl', name: 'DeepL', url: 'https://www.deepl.com/translator', color: '#0F2B46', category: 'Strumenti', kw: 'traduttore traduzione' },
  { id: 'gtranslate', name: 'Google Traduttore', url: 'https://translate.google.com/', color: '#4285F4', category: 'Strumenti', kw: 'translate traduzione' },
  { id: 'grammarly', name: 'Grammarly', url: 'https://app.grammarly.com/', color: '#027E6F', category: 'Strumenti', kw: 'scrittura inglese' },
  { id: 'bitwarden', name: 'Bitwarden', url: 'https://vault.bitwarden.com/', color: '#175DDC', category: 'Strumenti', kw: 'password' },
  { id: 'onepassword', name: '1Password', url: 'https://my.1password.com/', color: '#145FE4', category: 'Strumenti', kw: 'password' },
  { id: 'protonpass', name: 'Proton Pass', url: 'https://pass.proton.me/', color: '#6D4AFF', category: 'Strumenti', kw: 'password' },

  // ---------------------------------------------------------------- altro
  // servizi nativi (non pagine web): l'URL è solo un segnaposto
  { id: 'browser', name: 'Browser', kind: 'browser', url: 'https://browser.controllo.local/', color: '#0EA5E9', category: 'Altro', kw: 'web navigazione schede' },
  { id: 'custom', name: 'Sito personalizzato', url: '', color: '#64748B', category: 'Altro', needsUrl: true, placeholder: 'https://…', custom: true, kw: 'sito web url' },
];
