'use strict';
/* Browser integrato: schede, barra degli indirizzi, preferiti, cronologia, download.
 * Ogni scheda è una <webview> nella sessione del servizio ("persist:svc-<id>"), creata solo quando serve. */
(() => {
  if (!window.CTRL) return;
  const { ui, store } = CTRL;
  const { h, toast, openModal, confirmDialog, promptDialog } = ui;
  const STORE = 'browser';
  const NEWTAB = 'controllo://newtab';
  const INTERNAL = ['newtab', 'history', 'bookmarks'];

  // ================================================================ traduzioni
  CTRL.i18n.extend({
    'Nuova scheda': 'New tab', 'Nuova scheda (Ctrl+T)': 'New tab (Ctrl+T)', 'Chiudi scheda': 'Close tab', 'Chiudi scheda (Ctrl+W)': 'Close tab (Ctrl+W)',
    'Indietro (Alt+←)': 'Back (Alt+←)', 'Avanti (Alt+→)': 'Forward (Alt+→)', 'Ricarica (F5)': 'Reload (F5)', 'Interrompi caricamento': 'Stop loading',
    'Pagina iniziale (Alt+Home)': 'Home page (Alt+Home)', 'Aggiungi ai preferiti (Ctrl+D)': 'Bookmark this page (Ctrl+D)', 'Modifica preferito': 'Edit bookmark',
    'Blocco pubblicità': 'Ad blocker', 'Download (Ctrl+J)': 'Downloads (Ctrl+J)', 'Menu del browser': 'Browser menu',
    'Cerca o digita un indirizzo': 'Search or type a web address',
    'Riapri scheda chiusa': 'Reopen closed tab', 'Cronologia': 'History', 'Download': 'Downloads', 'Preferiti': 'Bookmarks',
    'Mostra barra dei preferiti': 'Show bookmarks bar', 'Trova nella pagina…': 'Find in page…', 'Stampa…': 'Print…', 'Salva pagina…': 'Save page as…',
    'Apri nel browser predefinito': 'Open in default browser', 'Importa da un altro browser…': 'Import from another browser…',
    'Cancella dati di navigazione…': 'Clear browsing data…', 'Cancella dati di navigazione': 'Clear browsing data', 'Impostazioni del browser': 'Browser settings',
    'Strumenti per sviluppatori': 'Developer tools', 'Zoom': 'Zoom', 'Riduci': 'Zoom out', 'Ingrandisci': 'Zoom in', 'Ripristina': 'Reset',
    'Nuova scheda a destra': 'New tab to the right', 'Duplica': 'Duplicate', 'Disattiva audio del sito': 'Mute site', 'Riattiva audio del sito': 'Unmute site',
    'Sospendi scheda (libera memoria)': 'Discard tab (free memory)', 'Chiudi altre schede': 'Close other tabs', 'Chiudi schede a destra': 'Close tabs to the right',
    'Disattiva audio': 'Mute tab', 'Riattiva audio': 'Unmute tab', 'Riproduzione audio': 'Playing audio',
    'Apri': 'Open', 'Apri in nuova scheda': 'Open in new tab', 'Modifica…': 'Edit…', 'Elimina': 'Delete', 'Rinomina…': 'Rename…',
    'Preferito aggiunto': 'Bookmark added', 'Nome': 'Name', 'Cartella': 'Folder', 'Barra dei preferiti': 'Bookmarks bar', 'Rimuovi': 'Remove', 'Fine': 'Done',
    'Nuova cartella': 'New folder', 'Nuova cartella…': 'New folder…', 'Nome della cartella': 'Folder name', 'Indirizzo': 'Address', 'Salva': 'Save',
    'Tutti i preferiti': 'All bookmarks', 'Importa preferiti…': 'Import bookmarks…',
    'Aggiungi qui i tuoi siti preferiti con la stella nella barra degli indirizzi.': 'Add your favourite sites here with the star in the address bar.',
    'Nessun preferito': 'No bookmarks', 'Questa cartella è vuota': 'This folder is empty', 'Eliminare la cartella?': 'Delete the folder?',
    'Verranno eliminati anche tutti i preferiti che contiene.': 'All bookmarks inside it will be deleted too.',
    'Siti più visitati': 'Most visited', 'I siti che visiti più spesso compariranno qui.': 'The sites you visit most will appear here.',
    'Motore di ricerca': 'Search engine',
    'Cerca nella cronologia': 'Search history', 'Mostra altri': 'Show more', 'Nessuna pagina nella cronologia': 'No pages in history',
    'Nessun risultato': 'No results', 'Oggi': 'Today', 'Ieri': 'Yesterday', 'Rimuovi dalla cronologia': 'Remove from history',
    'La cronologia resta solo su questo PC.': 'History stays on this PC only.',
    'La connessione non è privata': 'Your connection is not private',
    'Il certificato di sicurezza di questo sito non è valido: qualcuno potrebbe cercare di rubare le tue informazioni. Per proteggerti, la pagina non è stata aperta.': "This site's security certificate isn't valid: someone might be trying to steal your information. To protect you, the page wasn't opened.",
    'Impossibile trovare il sito': "This site can't be found", "Controlla che l'indirizzo sia scritto correttamente.": 'Check that the address is spelled correctly.',
    'Nessuna connessione a Internet': 'No internet connection', 'Controlla la connessione di rete e riprova.': 'Check your network connection and try again.',
    'Impossibile raggiungere il sito': "This site can't be reached", 'Il sito potrebbe essere temporaneamente non disponibile.': 'The site may be temporarily unavailable.',
    'Si è verificato un problema con questa pagina': 'Something went wrong with this page', 'Ricarica la pagina per riprovare.': 'Reload the page to try again.',
    'Riprova': 'Try again', 'Torna indietro': 'Go back',
    'La connessione è sicura': 'Connection is secure', 'Le informazioni che invii a questo sito (password, carte di credito) sono protette.': 'The information you send to this site (passwords, credit cards) is protected.',
    'Non sicuro': 'Not secure', 'La connessione a questo sito non è sicura': 'Your connection to this site is not secure',
    'Non inserire informazioni riservate (password, carte di credito) in questo sito.': "Don't enter sensitive information (passwords, credit cards) on this site.",
    'Pagina di CONTROLLO.': 'CONTROLLO. page',
    'Blocco pubblicità e tracker': 'Ads & trackers blocker', 'elementi bloccati': 'items blocked', 'popup bloccati': 'pop-ups blocked',
    'Attivo su questo sito': 'On for this site', 'Livello di protezione': 'Protection level', 'Disattivato': 'Off', 'Standard': 'Standard', 'Alto': 'High', 'Massimo': 'Maximum',
    'Il blocco pubblicità non è disponibile.': 'The ad blocker is not available.',
    'Nessun download': 'No downloads', 'Cancella elenco': 'Clear list', 'Mostra nella cartella': 'Show in folder', 'Pausa': 'Pause', 'Riprendi': 'Resume', 'Annulla': 'Cancel',
    'In pausa': 'Paused', 'Annullato': 'Cancelled', 'Non riuscito': 'Failed', 'File eliminato o spostato': 'File deleted or moved', 'In attesa…': 'Waiting…',
    'Aprire questo file?': 'Open this file?', 'Questo tipo di file può danneggiare il computer. Aprilo solo se ti fidi del sito da cui proviene.': 'This type of file can harm your computer. Only open it if you trust the site it came from.',
    'Cronologia di navigazione': 'Browsing history', 'Cookie e altri dati dei siti': 'Cookies and other site data', 'Verrai disconnesso dalla maggior parte dei siti.': "You'll be signed out of most sites.",
    'Immagini e file nella cache': 'Cached images and files', 'Libera spazio; alcuni siti si caricheranno più lentamente la prossima volta.': 'Frees up space; some sites may load more slowly next time.',
    'Cancella dati': 'Clear data', 'Dati di navigazione cancellati': 'Browsing data cleared',
    'Ricerca': 'Search', 'Motore di ricerca predefinito': 'Default search engine', 'Usato dalla barra degli indirizzi e dalla nuova scheda.': 'Used by the address bar and the new tab page.',
    'Avvio e pagina iniziale': 'Startup and home page', "All'avvio": 'On startup', 'Riapri le schede della volta precedente': 'Reopen the tabs from last time', 'Apri la pagina iniziale': 'Open the home page',
    'Pagina iniziale': 'Home page', 'Indirizzo personalizzato': 'Custom address', 'Indirizzo della pagina iniziale': 'Home page address',
    'Mostra la barra dei preferiti': 'Show the bookmarks bar', 'Sotto la barra degli indirizzi.': 'Below the address bar.',
    'Prestazioni': 'Performance', 'Sospendi le schede inutilizzate dopo': 'Discard unused tabs after', 'Le schede sospese liberano memoria e si ricaricano quando le riapri.': 'Discarded tabs free memory and reload when you open them again.',
    'Schede attive al massimo': 'Maximum active tabs', 'Oltre questo numero, le schede usate meno di recente vengono sospese.': 'Beyond this number, the least recently used tabs are discarded.',
    '5 minuti': '5 minutes', '10 minuti': '10 minutes', '20 minuti': '20 minutes', '30 minuti': '30 minutes', '1 ora': '1 hour', 'Mai': 'Never',
    'Privacy e sicurezza': 'Privacy and security', 'Usa sempre connessioni sicure (HTTPS)': 'Always use secure connections (HTTPS)',
    'Prova prima la versione sicura dei siti; se non esiste apre quella normale.': "Tries the secure version of sites first; if there isn't one, opens the normal one.",
    'Notifiche dei siti': 'Site notifications', 'Mostra le notifiche dei siti web aperti nel browser.': 'Show notifications from websites open in the browser.',
    'Cancella cronologia, cookie e cache di tutti i browser.': 'Clear history, cookies and cache of every browser.',
    'Cartella dei download': 'Downloads folder', 'Cambia…': 'Change…', 'Predefinita': 'Default', 'Chiedi dove salvare ogni file': 'Ask where to save each file',
    'Importa': 'Import', 'Preferiti, cronologia e accessi da Chrome, Edge o Firefox.': 'Bookmarks, history and sign-ins from Chrome, Edge or Firefox.',
    "L'importazione non è disponibile in questa versione.": 'Import is not available in this version.',
    'Aggiungi un servizio Browser dal catalogo per usare queste impostazioni.': 'Add a Browser service from the catalog to use these settings.',
    'Visitato': 'Visited', 'Pagina': 'Page', 'Barra degli indirizzi': 'Address bar', 'Vai': 'Go',
  }, [
    [/^Cerca con (.+) o digita un indirizzo$/, 'Search with $1 or type a web address'],
    [/^Cerca con (Google|DuckDuckGo|Bing|Ecosia|Startpage)$/, 'Search with $1'],
    [/^([\d.,]+ (?:B|KB|MB|GB)) di ([\d.,]+ (?:B|KB|MB|GB))$/, '$1 of $2'],
    [/^Zoom (\d+)% · ripristina$/, 'Zoom $1% · reset'],
    [/^(\d+) preferiti importati$/, '$1 bookmarks imported'],
  ]);
  const tr = (s) => CTRL.tr(s);

  // ================================================================ icone
  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const BI = {
    back: P('<path d="M19 12H5M12 19l-7-7 7-7"/>'),
    forward: P('<path d="M5 12h14M12 5l7 7-7 7"/>'),
    reload: P('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'),
    x: P('<path d="M18 6 6 18M6 6l12 12"/>'),
    home: P('<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    star: P('<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>'),
    starFill: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
    shield: P('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/>'),
    download: P('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
    dots: P('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
    globe: P('<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'),
    lock: P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    warn: P('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    search: P('<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>'),
    history: P('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>'),
    folder: P('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
    undo: P('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>'),
    print: P('<path d="M6 9V2h12v7"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>'),
    save: P('<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>'),
    external: P('<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'),
    upload: P('<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>'),
    trash: P('<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
    gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    code: P('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>'),
    volume: P('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>'),
    volumeX: P('<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    file: P('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>'),
    pause: P('<path d="M8 5v14M16 5v14"/>'),
    play: P('<path d="m7 4 13 8-13 8z"/>'),
    edit: P('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    moon: P('<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>'),
    chevron: P('<path d="m9 18 6-6-6-6"/>'),
  };

  // ================================================================ impostazioni e dati
  const ENGINES = {
    duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s' },
    google: { name: 'Google', url: 'https://www.google.com/search?q=%s' },
    bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s' },
    ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=%s' },
    startpage: { name: 'Startpage', url: 'https://www.startpage.com/do/search?query=%s' },
  };
  // DuckDuckGo come predefinito: nessun banner dei cookie al primo uso, nessun profilo pubblicitario
  const DEF = { engine: 'duckduckgo', home: '', restoreTabs: true, bookmarksBar: true, discardMinutes: 20, maxLive: 8, httpsFirst: false, siteNotifications: false };
  const data = () => { const d = store.get(STORE, {}); return d && typeof d === 'object' ? d : {}; };
  const conf = () => {
    const c = { ...DEF, ...(data().settings || {}) };
    if (!ENGINES[c.engine]) c.engine = DEF.engine;
    return c;
  };
  const engine = () => ENGINES[conf().engine];
  const searchUrl = (q) => engine().url.replace('%s', encodeURIComponent(q));

  const INSTANCES = new Map(); // serviceId → istanza
  const pendingOpen = new Map();

  function sendConfig() {
    const c = conf();
    CTRL.invoke('feat:browser:config', { httpsFirst: c.httpsFirst, engine: c.engine }).catch(() => {});
  }
  function setConf(patch) {
    store.update(STORE, (d) => ({ ...(d || {}), settings: { ...conf(), ...patch } }), {});
    sendConfig();
    INSTANCES.forEach((i) => i.refresh());
  }

  // ================================================================ utilità
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isWeb = (u) => typeof u === 'string' && /^https?:\/\//i.test(u);
  const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const isLocalHost = (host) => /^(localhost|127\.|10\.|192\.168\.|\[)/i.test(host) || /\.(local|localhost|test)$/i.test(host);
  const internalOf = (u) => {
    const m = /^controllo:\/\/([a-z]+)/i.exec(String(u || ''));
    if (!m) return null;
    const k = m[1].toLowerCase();
    return INTERNAL.includes(k) ? k : 'newtab';
  };
  const INTERNAL_TITLE = { newtab: 'Nuova scheda', history: 'Cronologia', bookmarks: 'Preferiti' };
  const fmtBytes = (n) => {
    n = Number(n) || 0;
    const u = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i += 1; }
    return `${n.toLocaleString(CTRL.locale, { maximumFractionDigits: i >= 2 ? 1 : 0 })} ${u[i]}`;
  };
  function displayUrl(u) {
    if (!u || u === NEWTAB) return '';
    try { return decodeURI(u); } catch { return u; }
  }

  /** testo digitato → { url, isUrl, internal, fallback } */
  function resolveInput(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    if (/^controllo:\/\//i.test(s)) return { url: `controllo://${internalOf(s)}`, isUrl: true, internal: true };
    if (/^https?:\/\/\S+$/i.test(s)) { try { return { url: new URL(s).href, isUrl: true }; } catch { /* non valido: ricerca */ } }
    if (!/\s/.test(s) && !/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(s)) {
      const m = /^([a-z0-9-]+(?:\.[a-z0-9-]+)+|localhost|\[[0-9a-f:]+\])(:\d{1,5})?([/?#].*)?$/i.exec(s);
      if (m) {
        const host = m[1];
        const tld = host.split('.').pop();
        if (host === 'localhost' || host.startsWith('[') || /^\d+$/.test(tld) || /^[a-z][a-z0-9-]{1,23}$/i.test(tld)) {
          if (isLocalHost(host)) return { url: `http://${s}`, isUrl: true };
          try { return { url: new URL(`https://${s}`).href, isUrl: true, fallback: new URL(`http://${s}`).href }; } catch { /* ricerca */ }
        }
      }
    }
    return { url: searchUrl(s), isUrl: false };
  }

  function faviconNode(src, cls = 'browser-fav', fallback = BI.globe) {
    if (isWeb(src) || /^data:image\//.test(src || '')) {
      const img = h('img', { class: cls, src, alt: '', referrerpolicy: 'no-referrer', draggable: 'false' });
      img.addEventListener('error', () => img.replaceWith(h('span', { class: `${cls} browser-fav-svg`, html: fallback })), { once: true });
      return img;
    }
    return h('span', { class: `${cls} browser-fav-svg`, html: fallback });
  }
  function letterTile(url, title) {
    const host = hostOf(url).replace(/^www\./, '');
    let hash = 0;
    for (const c of host) hash = (hash * 31 + c.charCodeAt(0)) % 360;
    return h('span', { class: 'browser-letter', style: { background: `hsl(${hash} 55% 48%)` } }, (title || host || '?').trim().charAt(0).toUpperCase());
  }

  // ================================================================ popover e menu
  let openPop = null;
  function closePop() {
    if (!openPop) return;
    const p = openPop;
    openPop = null;
    p.el.remove();
    p.cleanup();
    try { p.onClose?.(); } catch { /* ignore */ }
  }
  function popover(anchor, content, opts = {}) {
    if (openPop && anchor && openPop.anchor === anchor && !opts.replace) { closePop(); return null; }
    closePop();
    const el = opts.bare ? content : h('div', { class: `browser-pop ${opts.className || ''}` }, content);
    el.classList.add('browser-popover');
    document.body.append(el);
    const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: anchor.x, right: anchor.x, top: anchor.y, bottom: anchor.y };
    const w = el.offsetWidth;
    const ht = el.offsetHeight;
    const left = clamp(opts.align === 'right' ? r.right - w : r.left, 8, window.innerWidth - w - 8);
    let top = r.bottom + 6;
    if (top + ht > window.innerHeight - 8) top = Math.max(8, r.top - ht - 6);
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
    const onDown = (e) => { if (!el.contains(e.target) && !(anchor?.contains && anchor.contains(e.target))) closePop(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } };
    document.addEventListener('mousedown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('blur', closePop);
    window.addEventListener('resize', closePop);
    openPop = {
      el, anchor, onClose: opts.onClose,
      cleanup: () => {
        document.removeEventListener('mousedown', onDown, true);
        document.removeEventListener('keydown', onKey, true);
        window.removeEventListener('blur', closePop);
        window.removeEventListener('resize', closePop);
      },
    };
    return el;
  }
  function menu(anchor, items, opts = {}) {
    const box = h('div', { class: 'ctx-menu browser-menu' });
    for (const it of items) {
      if (!it) continue;
      if (it === 'sep') { if (box.lastElementChild && box.lastElementChild.tagName !== 'HR') box.append(h('hr')); continue; }
      if (it.node) { box.append(it.node); continue; }
      box.append(h('button', {
        class: `${it.danger ? 'danger' : ''}${it.checked ? ' checked' : ''}`, disabled: !!it.disabled,
        onclick: () => { if (!it.keepOpen) closePop(); it.fn?.(); },
        onauxclick: (e) => { if (e.button === 1 && it.middle) { closePop(); it.middle(); } },
      },
      h('span', { class: 'browser-mi-icon', html: it.icon || '' }),
      h('span', { class: 'browser-mi-label', ...(it.raw ? { 'data-no-i18n': '' } : {}) }, it.label),
      it.shortcut ? h('span', { class: 'shortcut' }, it.shortcut) : null));
    }
    return popover(anchor, box, { ...opts, bare: true });
  }

  // ================================================================ preferiti (sincronizzati)
  const BM = {
    all: () => (Array.isArray(data().bookmarks) ? data().bookmarks.filter((b) => b && b.id) : []),
    save(list) {
      store.update(STORE, (d) => ({ ...(d || {}), bookmarks: list }), {});
      INSTANCES.forEach((i) => i.refreshBookmarks());
    },
    children: (parent, list = BM.all()) => list.filter((b) => (b.parent || null) === (parent || null)),
    find: (url) => BM.all().find((b) => b.type !== 'folder' && b.url === url),
    folders(list = BM.all()) {
      const out = [];
      const walk = (parent, depth) => {
        for (const f of BM.children(parent, list).filter((b) => b.type === 'folder')) {
          out.push({ id: f.id, title: f.title, depth });
          if (depth < 8) walk(f.id, depth + 1);
        }
      };
      walk(null, 0);
      return out;
    },
    add(b) {
      const item = { id: CTRL.uid(), type: 'link', title: String(b.title || b.url).slice(0, 300), url: b.url, parent: b.parent || null, favicon: isWeb(b.favicon) ? b.favicon : '', ts: Date.now() };
      BM.save([...BM.all(), item]);
      return item;
    },
    addFolder(title, parent = null) {
      const f = { id: CTRL.uid(), type: 'folder', title: String(title).slice(0, 120), parent, ts: Date.now() };
      BM.save([...BM.all(), f]);
      return f;
    },
    update(id, patch) { BM.save(BM.all().map((b) => (b.id === id ? { ...b, ...patch } : b))); },
    remove(id) {
      const list = BM.all();
      const gone = new Set([id]);
      let grew = true;
      while (grew) {
        grew = false;
        for (const b of list) if (b.parent && gone.has(b.parent) && !gone.has(b.id)) { gone.add(b.id); grew = true; }
      }
      BM.save(list.filter((b) => !gone.has(b.id)));
    },
  };

  // importazione da altri browser (funzione "browser-import")
  CTRL.on('custom:browser-import', (p) => {
    const list = Array.isArray(p?.bookmarks) ? p.bookmarks : [];
    if (!list.length) return;
    const src = String(p.browser || p.source || p.from || '').trim().slice(0, 60) || 'un altro browser';
    const all = BM.all().slice();
    const seen = new Set(all.filter((b) => b.url).map((b) => b.url));
    const rootName = `Importati da ${src}`;
    let root = all.find((b) => b.type === 'folder' && !b.parent && b.title === rootName);
    if (!root) { root = { id: CTRL.uid(), type: 'folder', title: rootName, parent: null, ts: Date.now() }; all.push(root); }
    const folderFor = (path) => {
      const parts = (Array.isArray(path) ? path : String(path || '').split(/\s*[/>\\]\s*/)).map((s) => String(s).trim()).filter(Boolean).slice(0, 6);
      let parent = root.id;
      for (const name of parts) {
        let f = all.find((b) => b.type === 'folder' && b.parent === parent && b.title === name);
        if (!f) { f = { id: CTRL.uid(), type: 'folder', title: name.slice(0, 120), parent, ts: Date.now() }; all.push(f); }
        parent = f.id;
      }
      return parent;
    };
    let added = 0;
    for (const b of list.slice(0, 20000)) {
      if (!b || !isWeb(b.url) || b.url.length > 4096 || seen.has(b.url)) continue;
      seen.add(b.url);
      all.push({ id: CTRL.uid(), type: 'link', title: String(b.title || b.url).slice(0, 300), url: b.url, parent: folderFor(b.folder), favicon: '', ts: Date.now() });
      added += 1;
    }
    BM.save(all);
    if (added && !p.silent) toast(`${added} preferiti importati`);
  });

  function importOpen(serviceId) {
    CTRL.emit('browser-import-open', { serviceId });
    // se la funzione di importazione non c'è, nessuna finestra si apre: avvisa
    setTimeout(() => {
      if (!document.querySelector('#modal-root')?.children.length) toast("L'importazione non è disponibile in questa versione.");
    }, 700);
  }

  // ================================================================ download (elenco globale)
  const DL = { list: [], loaded: false, popEl: null };
  const DANGER = /\.(exe|msi|msix|appx|bat|cmd|com|scr|pif|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|lnk|reg|cpl|jar|dll|iso|img|vhd|vhdx)$/i;
  async function loadDownloads() {
    try { DL.list = await CTRL.invoke('feat:browser:downloads-list'); } catch { DL.list = []; }
    DL.loaded = true;
  }
  CTRL.onMain('feat:browser:download', (d) => {
    if (!d || !d.id) return;
    const i = DL.list.findIndex((x) => x.id === d.id);
    const isNew = i < 0;
    if (isNew) DL.list.unshift(d); else DL.list[i] = d;
    INSTANCES.forEach((inst) => inst.onDownload(d, isNew));
    if (DL.popEl && DL.popEl.isConnected) renderDownloadRows(DL.popEl.querySelector('.browser-dl-list'));
  });
  function dlStatus(d) {
    if (d.state === 'progressing') {
      if (d.paused) return 'In pausa';
      return d.total > 0 ? `${fmtBytes(d.received)} di ${fmtBytes(d.total)}` : (d.received ? fmtBytes(d.received) : 'In attesa…');
    }
    if (d.state === 'completed') return `${fmtBytes(d.total || d.received)} · ${hostOf(d.url).replace(/^www\./, '')}`;
    if (d.state === 'cancelled') return 'Annullato';
    return 'Non riuscito';
  }
  async function dlAction(d, act) {
    if (act === 'open' && DANGER.test(d.filename || '')) {
      if (!(await confirmDialog('Aprire questo file?', 'Questo tipo di file può danneggiare il computer. Aprilo solo se ti fidi del sito da cui proviene.', 'Apri', true))) return;
    }
    const ok = await CTRL.invoke('feat:browser:download-action', d.id, act);
    if (!ok && act === 'open') toast('File eliminato o spostato', { error: true });
    if (act === 'remove') { DL.list = DL.list.filter((x) => x.id !== d.id); if (DL.popEl) renderDownloadRows(DL.popEl.querySelector('.browser-dl-list')); }
  }
  function renderDownloadRows(box) {
    if (!box) return;
    if (!DL.list.length) { box.replaceChildren(h('div', { class: 'empty-hint browser-empty' }, 'Nessun download')); return; }
    box.replaceChildren(...DL.list.slice(0, 30).map((d) => {
      const prog = d.state === 'progressing';
      const pct = prog && d.total > 0 ? Math.round((d.received / d.total) * 100) : 0;
      const row = h('div', { class: `browser-dl-row ${d.state}`, title: d.path || d.url },
        h('span', { class: 'browser-dl-icon', html: BI.file }),
        h('div', { class: 'browser-dl-text' },
          h('div', { class: 'browser-dl-name', 'data-no-i18n': '' }, d.filename || hostOf(d.url)),
          prog ? h('div', { class: 'browser-dl-bar' }, h('span', { style: { width: `${pct}%` } })) : null,
          h('div', { class: 'browser-dl-sub' }, dlStatus(d))),
        h('div', { class: 'browser-dl-actions' },
          prog ? h('button', { class: 'icon-btn', title: d.paused ? 'Riprendi' : 'Pausa', html: d.paused ? BI.play : BI.pause, onclick: (e) => { e.stopPropagation(); dlAction(d, d.paused ? 'resume' : 'pause'); } }) : null,
          prog ? h('button', { class: 'icon-btn', title: 'Annulla', html: BI.x, onclick: (e) => { e.stopPropagation(); dlAction(d, 'cancel'); } }) : null,
          d.state === 'completed' ? h('button', { class: 'icon-btn', title: 'Mostra nella cartella', html: BI.folder, onclick: (e) => { e.stopPropagation(); dlAction(d, 'show'); } }) : null,
          !prog ? h('button', { class: 'icon-btn', title: 'Rimuovi', html: BI.x, onclick: (e) => { e.stopPropagation(); dlAction(d, 'remove'); } }) : null));
      if (d.state === 'completed') row.addEventListener('click', () => dlAction(d, 'open'));
      return row;
    }));
  }
  async function downloadsPop(anchor) {
    if (!DL.loaded) await loadDownloads();
    const list = h('div', { class: 'browser-dl-list' });
    renderDownloadRows(list);
    const el = popover(anchor, [
      h('div', { class: 'browser-pop-head' }, h('b', {}, 'Download'), h('span', { class: 'grow' }),
        h('button', { class: 'btn browser-small', onclick: async () => { DL.list = await CTRL.invoke('feat:browser:downloads-clear'); renderDownloadRows(list); } }, 'Cancella elenco')),
      list,
    ], { className: 'browser-dl-pop', align: 'right', onClose: () => { DL.popEl = null; } });
    DL.popEl = el;
  }

  // ================================================================ dati di navigazione
  function browserServices() {
    return CTRL.app.services().filter((s) => s && (s.kind === 'browser' || s.recipe === 'browser'));
  }
  function clearDataDialog(sids) {
    const opts = { history: true, cookies: true, cache: true };
    const row = (key, label, desc) => ui.toggleRow(label, desc, opts[key], (v) => { opts[key] = v; });
    openModal({
      title: 'Cancella dati di navigazione', size: 'sm',
      body: h('div', { class: 'card' },
        row('history', 'Cronologia di navigazione', 'La cronologia resta solo su questo PC.'),
        row('cookies', 'Cookie e altri dati dei siti', 'Verrai disconnesso dalla maggior parte dei siti.'),
        row('cache', 'Immagini e file nella cache', 'Libera spazio; alcuni siti si caricheranno più lentamente la prossima volta.')),
      footer: (close) => [
        h('button', { class: 'btn', onclick: close }, 'Annulla'),
        h('button', { class: 'btn danger', onclick: async (e) => {
          e.target.disabled = true;
          try {
            await CTRL.invoke('feat:browser:clear-data', sids, opts);
            toast('Dati di navigazione cancellati');
          } catch (err) { toast(String(err.message || err), { error: true }); }
          close();
          INSTANCES.forEach((i) => i.refresh(true));
        } }, 'Cancella dati'),
      ],
    });
  }

  async function openIn(serviceId, url) {
    await CTRL.app.activate(serviceId);
    const inst = INSTANCES.get(serviceId);
    if (inst && inst.isReady()) inst.openUrl(url);
    else pendingOpen.set(serviceId, url);
  }

  // altre funzioni (es. l'assistente AI) possono chiedere di aprire un indirizzo nel browser integrato
  CTRL.on('custom:browser-open', (p) => {
    const url = String(p?.url || '');
    if (!/^https?:\/\//i.test(url)) return;
    const svc = CTRL.app.services().find((s) => s.enabled && (s.kind === 'browser' || s.recipe === 'browser'));
    if (svc) openIn(svc.id, url); else CTRL.app.openExternal(url);
  });

  // ================================================================ eventi dal processo principale
  CTRL.onMain('feat:browser:open-tab', (p) => INSTANCES.get(p?.serviceId)?.openFromMain(p));
  CTRL.onMain('feat:browser:key', (p) => INSTANCES.get(p?.serviceId)?.doAction(p.action));
  CTRL.onMain('feat:browser:audio', (p) => INSTANCES.get(p?.serviceId)?.onAudio(p.wcId, p.audible));
  CTRL.onMain('feat:browser:popup-blocked', (p) => INSTANCES.get(p?.serviceId)?.refreshShield());
  CTRL.onMain('feat:browser:appcmd', (cmd) => INSTANCES.forEach((i) => i.appCommand(cmd)));
  CTRL.on('service', closePop);
  CTRL.on('view', closePop);
  CTRL.on('lock', closePop);

  // ================================================================ suggerimenti della barra degli indirizzi
  function attachSuggest(input, anchor, sid, go) {
    const box = h('div', { class: 'browser-suggest', hidden: true });
    anchor.append(box);
    let items = [];
    let sel = 0;
    let seq = 0;
    let timer = null;
    const close = () => { items = []; box.hidden = true; box.replaceChildren(); };
    const highlight = () => box.querySelectorAll('.browser-sug').forEach((r, i) => r.classList.toggle('sel', i === sel));
    const render = () => {
      box.replaceChildren(...items.map((it, i) => {
        const r = h('div', { class: `browser-sug${i === sel ? ' sel' : ''}` },
          it.kind === 'search' ? h('span', { class: 'browser-fav browser-fav-svg', html: BI.search })
            : it.kind === 'bookmark' ? h('span', { class: 'browser-fav browser-fav-svg browser-sug-star', html: BI.starFill })
              : it.favicon ? faviconNode(it.favicon) : h('span', { class: 'browser-fav browser-fav-svg', html: it.kind === 'history' ? BI.history : BI.globe }),
          h('span', { class: 'browser-sug-title', 'data-no-i18n': '' }, it.title),
          it.sub ? h('span', { class: 'browser-sug-sub', ...(it.kind === 'search' ? {} : { 'data-no-i18n': '' }) }, it.sub) : null);
        r.addEventListener('mousedown', (e) => { e.preventDefault(); close(); go(it.url, { newTab: e.button === 1 || e.ctrlKey }); });
        return r;
      }));
      box.hidden = !items.length;
    };
    const update = () => {
      const q = input.value.trim();
      const my = ++seq;
      clearTimeout(timer);
      if (!q) { close(); return; }
      const base = [];
      const r = resolveInput(q);
      if (r.isUrl && !r.internal) base.push({ kind: 'url', title: displayUrl(r.url), url: r.url });
      base.push({ kind: 'search', title: q, url: searchUrl(q), sub: `Cerca con ${engine().name}` });
      const words = norm(q).split(/\s+/).filter(Boolean);
      const bms = BM.all().filter((b) => b.type !== 'folder' && words.every((w) => norm(`${b.title} ${b.url}`).includes(w))).slice(0, 3)
        .map((b) => ({ kind: 'bookmark', title: b.title || b.url, sub: displayUrl(b.url), url: b.url }));
      items = base.concat(bms);
      sel = 0;
      render();
      timer = setTimeout(async () => {
        let hist = [];
        try { hist = await CTRL.invoke('feat:browser:history-search', [sid], q, 6); } catch { hist = []; }
        if (my !== seq || document.activeElement !== input) return;
        const seen = new Set(items.map((x) => x.url));
        const more = hist.filter((x) => !seen.has(x.url)).map((x) => ({ kind: 'history', title: x.title || displayUrl(x.url), sub: displayUrl(x.url), url: x.url, favicon: x.favicon }));
        items = items.concat(more).slice(0, 9);
        render();
      }, 70);
    };
    input.addEventListener('input', update);
    input.addEventListener('blur', () => setTimeout(close, 120));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && items.length) { sel = (sel + 1) % items.length; highlight(); e.preventDefault(); } else if (e.key === 'ArrowUp' && items.length) { sel = (sel - 1 + items.length) % items.length; highlight(); e.preventDefault(); } else if (e.key === 'Enter') {
        e.preventDefault();
        const it = items[sel];
        const url = it ? it.url : resolveInput(input.value)?.url;
        close();
        if (url) go(url, { newTab: e.altKey, fallback: !it || it.kind === 'url' ? resolveInput(input.value)?.fallback : null });
      } else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
    });
    return { close };
  }

  // ================================================================ istanza del browser
  function createBrowser(el, ctx) {
    const sid = ctx.service().id;
    const S = { tabs: [], active: null, closed: [], adblock: false, ready: false, destroyed: false, svcMuted: !!ctx.service().muteAudio };
    el.classList.add('browser');
    ctx.setUnread(0);

    // ---------------------------------------------------------- struttura
    const tabList = h('div', { class: 'browser-tablist', role: 'tablist' });
    const newTabBtn = h('button', { class: 'browser-newtab', title: 'Nuova scheda (Ctrl+T)', html: BI.plus, onclick: () => newTab() });
    const strip = h('div', { class: 'browser-strip' }, tabList, newTabBtn);
    const tb = (icon, title, fn, cls = '') => h('button', { class: `browser-tb ${cls}`, title, html: icon, onclick: fn });
    const backBtn = tb(BI.back, 'Indietro (Alt+←)', () => goBack());
    const fwdBtn = tb(BI.forward, 'Avanti (Alt+→)', () => goForward());
    const reloadBtn = tb(BI.reload, 'Ricarica (F5)', () => { const t = cur(); if (t?.loading && t.wv) stop(); else reload(); });
    const homeBtn = tb(BI.home, 'Pagina iniziale (Alt+Home)', () => goHome());
    const secBtn = h('button', { class: 'browser-sec', onclick: () => siteInfo() });
    const omni = h('input', { class: 'browser-omni-input', type: 'text', spellcheck: false, autocomplete: 'off', 'aria-label': 'Barra degli indirizzi' });
    const zoomBadge = h('button', { class: 'browser-zoom-badge', hidden: true, onclick: () => zoom(0) });
    const starBtn = h('button', { class: 'browser-star', title: 'Aggiungi ai preferiti (Ctrl+D)', html: BI.star, onclick: () => bookmarkCurrent() });
    const omniBox = h('div', { class: 'browser-omni' }, secBtn, omni, zoomBadge, starBtn);
    const shieldCount = h('span', { class: 'browser-shield-n', 'data-no-i18n': '' });
    const shieldBtn = h('button', { class: 'browser-tb browser-shield', title: 'Blocco pubblicità', hidden: true, onclick: () => shieldPop() }, h('span', { html: BI.shield }), shieldCount);
    const dlBtn = tb(BI.download, 'Download (Ctrl+J)', () => downloadsPop(dlBtn), 'browser-dl');
    const menuBtn = tb(BI.dots, 'Menu del browser', () => mainMenu());
    const toolbar = h('div', { class: 'browser-toolbar' }, backBtn, fwdBtn, reloadBtn, homeBtn, omniBox, shieldBtn, dlBtn, menuBtn);
    const bmBar = h('div', { class: 'browser-bmbar', hidden: true });
    const progress = h('div', { class: 'browser-progress', hidden: true });
    const page = h('div', { class: 'browser-page', hidden: true });
    const statusEl = h('div', { class: 'browser-status', 'data-no-i18n': '', hidden: true });
    const stage = h('div', { class: 'browser-stage' }, page, progress, statusEl);
    el.append(strip, toolbar, bmBar, stage);

    const cur = () => S.tabs.find((t) => t.id === S.active) || null;
    let saveTimer = null;
    let dragId = null;
    let omniEditing = false;

    // ---------------------------------------------------------- schede
    function makeTab(url, o = {}) {
      const t = {
        id: CTRL.uid(), url: url || NEWTAB, title: o.title || '', favicon: o.favicon || '', muted: !!o.muted,
        wv: null, ready: false, loading: false, canBack: false, canFwd: false, error: null, internal: internalOf(url || NEWTAB),
        lastActive: Date.now(), audible: false, wcId: 0, httpFallback: null, openerId: null, iconKey: '',
      };
      if (t.internal) t.url = `controllo://${t.internal}`;
      t.el = tabEl(t);
      renderTab(t);
      return t;
    }

    function tabEl(t) {
      const icon = h('span', { class: 'browser-tab-icon' });
      const title = h('span', { class: 'browser-tab-title' });
      const audio = h('button', { class: 'browser-tab-audio', hidden: true, onclick: (e) => { e.stopPropagation(); toggleMute(t); } });
      const close = h('button', { class: 'browser-tab-close', title: tr('Chiudi scheda (Ctrl+W)'), html: BI.x, onclick: (e) => { e.stopPropagation(); closeTab(t); } });
      const node = h('div', { class: 'browser-tab', role: 'tab', draggable: 'true', 'data-no-i18n': '' }, icon, title, audio, close);
      node.addEventListener('mousedown', (e) => {
        if (e.button === 1) e.preventDefault();
        else if (e.button === 0 && !e.target.closest('button')) activateTab(t);
      });
      node.addEventListener('auxclick', (e) => { if (e.button === 1) { e.preventDefault(); closeTab(t); } });
      node.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) e.preventDefault(); });
      node.addEventListener('contextmenu', (e) => { e.preventDefault(); tabMenu(t, { x: e.clientX, y: e.clientY }); });
      node.addEventListener('dragstart', (e) => {
        dragId = t.id;
        e.dataTransfer.effectAllowed = 'move';
        if (isWeb(t.url)) e.dataTransfer.setData('text/uri-list', t.url);
        node.classList.add('dragging');
      });
      node.addEventListener('dragend', () => {
        dragId = null;
        node.classList.remove('dragging');
        tabList.querySelectorAll('.drop-before, .drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
      });
      node.addEventListener('dragover', (e) => {
        if (!dragId || dragId === t.id) return;
        e.preventDefault();
        const r = node.getBoundingClientRect();
        const after = e.clientX > r.left + r.width / 2;
        node.classList.toggle('drop-after', after);
        node.classList.toggle('drop-before', !after);
      });
      node.addEventListener('dragleave', () => node.classList.remove('drop-before', 'drop-after'));
      node.addEventListener('drop', (e) => {
        if (!dragId) return;
        e.preventDefault();
        const from = S.tabs.find((x) => x.id === dragId);
        const after = node.classList.contains('drop-after');
        node.classList.remove('drop-before', 'drop-after');
        if (!from || from === t) return;
        S.tabs.splice(S.tabs.indexOf(from), 1);
        S.tabs.splice(S.tabs.indexOf(t) + (after ? 1 : 0), 0, from);
        renderTabs();
        scheduleSave();
      });
      t.parts = { icon, title, audio, close };
      return node;
    }

    const tabTitle = (t) => t.title || (t.internal ? tr(INTERNAL_TITLE[t.internal]) : (hostOf(t.url) || t.url));

    function renderTab(t) {
      const { icon, title, audio } = t.parts;
      const label = tabTitle(t);
      if (title.textContent !== label) title.textContent = label;
      t.el.title = label;
      const key = t.loading && !t.internal ? 'L' : t.internal ? `i:${t.internal}` : (t.favicon || 'g');
      if (key !== t.iconKey) {
        t.iconKey = key;
        if (key === 'L') icon.replaceChildren(h('span', { class: 'browser-spin' }));
        else if (t.internal) icon.replaceChildren(h('span', { class: 'browser-fav browser-fav-svg', html: t.internal === 'history' ? BI.history : t.internal === 'bookmarks' ? BI.star : BI.globe }));
        else icon.replaceChildren(faviconNode(t.favicon));
      }
      const showAudio = t.audible || t.muted;
      audio.hidden = !showAudio;
      if (showAudio) {
        const html = t.muted ? BI.volumeX : BI.volume;
        if (audio.dataset.k !== html.length + String(t.muted)) { audio.innerHTML = html; audio.dataset.k = html.length + String(t.muted); }
        audio.title = tr(t.muted ? 'Riattiva audio' : 'Disattiva audio');
      }
      t.el.classList.toggle('active', t.id === S.active);
      t.el.classList.toggle('discarded', !t.wv && !t.internal);
      t.el.classList.toggle('audible', !!t.audible && !t.muted);
    }

    function renderTabs() {
      tabList.replaceChildren(...S.tabs.map((t) => t.el));
      S.tabs.forEach(renderTab);
      tabList.classList.toggle('many', S.tabs.length > 10);
    }

    function openTab(url, o = {}) {
      const t = makeTab(url, o);
      let idx = S.tabs.length;
      if (o.index != null) idx = clamp(o.index, 0, S.tabs.length);
      else if (o.opener) {
        let i = S.tabs.indexOf(o.opener);
        if (i >= 0) {
          while (i + 1 < S.tabs.length && S.tabs[i + 1].openerId === o.opener.id) i += 1;
          idx = i + 1;
          t.openerId = o.opener.id;
        }
      }
      if (o.fallback) t.httpFallback = o.fallback;
      S.tabs.splice(idx, 0, t);
      renderTabs();
      if (o.background) {
        if (!t.internal) createWv(t, t.url);
        t.lastActive = Date.now();
        scheduleSave();
      } else activateTab(t);
      return t;
    }

    function newTab() {
      const t = openTab(NEWTAB);
      setTimeout(() => { omni.focus(); omni.select(); }, 30);
      return t;
    }

    function activateTab(t) {
      if (!t) return;
      const prev = cur();
      if (prev && prev !== t) {
        prev.lastActive = Date.now();
        try { if (prev.wv && prev.ready) prev.wv.stopFindInPage('clearSelection'); } catch { /* ignore */ }
      }
      S.active = t.id;
      t.lastActive = Date.now();
      if (!t.internal && !t.wv) createWv(t, t.error?.url || t.url);
      syncVisibility();
      S.tabs.forEach(renderTab);
      showPage(true);
      updateToolbar();
      setStatus('');
      scheduleSave();
      if (ctx.isActive()) {
        if (omniEditing) omni.blur();
        focusTab(t);
      }
      try { t.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* ignore */ }
    }

    function syncVisibility() {
      for (const x of S.tabs) if (x.wv) x.wv.classList.toggle('active', x.id === S.active && !x.internal);
    }

    function focusTab(t) {
      if (!t) return;
      if (t.internal === 'newtab') { page.querySelector('.browser-ntp-input')?.focus(); return; }
      if (t.wv && !t.internal && !t.error) { try { t.wv.focus(); } catch { /* ignore */ } }
    }

    function closeTab(t) {
      const i = S.tabs.indexOf(t);
      if (i < 0) return;
      if (t.internal !== 'newtab') {
        S.closed.push({ url: t.url, title: t.title, favicon: t.favicon, index: i });
        if (S.closed.length > 25) S.closed.shift();
      }
      if (t.wv) { try { t.wv.remove(); } catch { /* ignore */ } t.wv = null; }
      t.el.remove();
      S.tabs.splice(i, 1);
      if (!S.tabs.length) { openTab(NEWTAB); return; }
      if (S.active === t.id) {
        const opener = S.tabs.find((x) => x.id === t.openerId);
        const right = S.tabs[i];
        activateTab(right && right.openerId === t.openerId && t.openerId ? right : (opener || right || S.tabs[i - 1]));
      }
      renderTabs();
      scheduleSave();
    }

    function reopenClosed() {
      const c = S.closed.pop();
      if (c) openTab(c.url, { title: c.title, favicon: c.favicon, index: c.index });
    }

    function cycleTab(dir) {
      const i = S.tabs.findIndex((t) => t.id === S.active);
      if (S.tabs.length > 1) activateTab(S.tabs[(i + dir + S.tabs.length) % S.tabs.length]);
    }

    function discard(t) {
      if (!t.wv || t.id === S.active) return;
      try { t.wv.remove(); } catch { /* ignore */ }
      t.wv = null; t.ready = false; t.loading = false; t.audible = false; t.wcId = 0;
      renderTab(t);
    }

    function enforceCap(except) {
      const max = Math.max(2, Number(conf().maxLive) || DEF.maxLive);
      const live = S.tabs.filter((x) => x.wv && x !== except);
      while (live.length >= max) {
        const cand = live.filter((x) => x.id !== S.active && !x.audible).sort((a, b) => a.lastActive - b.lastActive)[0];
        if (!cand) break;
        discard(cand);
        live.splice(live.indexOf(cand), 1);
      }
    }

    // le schede non viste da N minuti vengono sospese (restano titolo, icona e indirizzo)
    const discardTimer = setInterval(() => {
      const mins = Number(conf().discardMinutes) || 0;
      if (!mins) return;
      const limit = Date.now() - mins * 60000;
      for (const t of S.tabs) if (t.wv && t.id !== S.active && !t.audible && t.lastActive < limit) discard(t);
    }, 60000);

    function toggleMute(t) {
      t.muted = !t.muted;
      if (t.wv && t.ready) { try { t.wv.setAudioMuted(t.muted || S.svcMuted); } catch { /* ignore */ } }
      renderTab(t);
      scheduleSave();
    }

    // ---------------------------------------------------------- webview
    function createWv(t, url) {
      if (!isWeb(url)) return;
      enforceCap(t);
      const wv = document.createElement('webview');
      wv.className = 'browser-wv';
      wv.setAttribute('partition', `persist:svc-${sid}`);
      wv.setAttribute('allowpopups', '');
      wv.setAttribute('webpreferences', 'spellcheck=yes');
      wv.setAttribute('src', url);
      t.wv = wv; t.ready = false; t.loading = true; t.url = url;
      bindWv(t, wv);
      stage.insertBefore(wv, page);
      syncVisibility();
      renderTab(t);
    }

    function bindWv(t, wv) {
      const isCur = () => S.active === t.id;
      const alive = () => t.wv === wv;
      wv.addEventListener('dom-ready', () => {
        if (!alive()) return;
        t.ready = true;
        try { t.wcId = wv.getWebContentsId(); } catch { /* ignore */ }
        try { wv.setAudioMuted(t.muted || S.svcMuted); } catch { /* ignore */ }
        applyZoom(t);
        updateNav(t);
        if (isCur()) updateToolbar();
      });
      wv.addEventListener('did-start-loading', () => { if (!alive()) return; t.loading = true; renderTab(t); if (isCur()) updateToolbar(); });
      wv.addEventListener('did-stop-loading', () => {
        if (!alive()) return;
        t.loading = false;
        updateNav(t);
        renderTab(t);
        if (isCur()) { updateToolbar(); refreshShield(); }
        scheduleSave();
      });
      wv.addEventListener('did-start-navigation', (e) => {
        if (!alive() || !e.isMainFrame || e.isInPlace || e.isSameDocument) return;
        if (t.error) { t.error = null; if (isCur()) showPage(); }
      });
      wv.addEventListener('did-navigate', (e) => {
        if (!alive()) return;
        t.url = e.url;
        t.internal = null;
        if (!t.error) t.httpFallback = null;
        updateNav(t);
        applyZoom(t);
        renderTab(t);
        if (isCur()) updateToolbar();
        scheduleSave();
      });
      wv.addEventListener('did-navigate-in-page', (e) => {
        if (!alive() || !e.isMainFrame) return;
        t.url = e.url;
        updateNav(t);
        if (isCur()) updateToolbar();
        scheduleSave();
      });
      wv.addEventListener('page-title-updated', (e) => { if (!alive()) return; t.title = String(e.title || '').slice(0, 300); renderTab(t); scheduleSave(); });
      wv.addEventListener('page-favicon-updated', (e) => {
        if (!alive()) return;
        const f = (e.favicons || []).find((x) => isWeb(x) && x.length < 1500);
        if (f && f !== t.favicon) { t.favicon = f; renderTab(t); scheduleSave(); }
      });
      wv.addEventListener('did-fail-load', (e) => {
        if (!alive() || !e.isMainFrame || e.errorCode === -3) return;
        const failed = e.validatedURL || t.url;
        if (t.httpFallback && failed.replace(/^https:/i, 'http:') === t.httpFallback) {
          const u = t.httpFallback;
          t.httpFallback = null;
          wv.loadURL(u).catch(() => {});
          return;
        }
        t.error = { code: e.errorCode, desc: e.errorDescription || '', url: failed };
        t.url = failed;
        t.loading = false;
        renderTab(t);
        if (isCur()) { showPage(); updateToolbar(); }
      });
      wv.addEventListener('render-process-gone', () => {
        if (!alive()) return;
        t.error = { code: 'crash', desc: '', url: t.url };
        t.loading = false;
        renderTab(t);
        if (isCur()) { showPage(); updateToolbar(); }
      });
      wv.addEventListener('update-target-url', (e) => { if (alive() && isCur()) setStatus(e.url); });
      wv.addEventListener('found-in-page', (e) => {
        const r = e.result || {};
        if (!r.finalUpdate) return;
        const c = document.getElementById('find-count');
        if (c) c.textContent = r.matches ? `${r.activeMatchOrdinal}/${r.matches}` : 'Nessun risultato';
      });
      wv.addEventListener('enter-html-full-screen', () => el.classList.add('browser-fs'));
      wv.addEventListener('leave-html-full-screen', () => el.classList.remove('browser-fs'));
      wv.addEventListener('ipc-message', (e) => {
        if (e.channel === 'notification' && conf().siteNotifications) {
          const n = e.args[0] || {};
          ctx.notify({ title: String(n.title || hostOf(t.url)), body: String(n.body || '') });
        }
      });
      wv.addEventListener('close', () => { if (alive()) closeTab(t); });
      wv.addEventListener('focus', () => { closePop(); });
    }

    // stato e comandi indietro/avanti tramite il processo principale (navigationHistory)
    function updateNav(t, action = 'state') {
      if (!t.wv || !t.ready || !t.wcId) return;
      CTRL.invoke('feat:browser:nav', t.wcId, action).then((r) => {
        if (!r || S.destroyed) return;
        t.canBack = !!r.canBack;
        t.canFwd = !!r.canFwd;
        if (S.active === t.id) updateToolbar();
      }).catch(() => {});
    }

    // ---------------------------------------------------------- navigazione
    function navigate(input, o = {}) {
      const r = typeof input === 'string' ? resolveInput(input) : input;
      if (!r) return;
      let { url } = r;
      let fallback = o.fallback || r.fallback || null;
      if (!r.internal && conf().httpsFirst && /^http:\/\//i.test(url) && !isLocalHost(hostOf(url))) { fallback = url; url = url.replace(/^http:/i, 'https:'); }
      if (o.newTab) { openTab(url, { background: !!o.background, opener: cur(), fallback }); return; }
      const t = cur();
      if (t) loadInTab(t, url, fallback);
    }

    function loadInTab(t, url, fallback = null) {
      const internal = internalOf(url);
      t.error = null;
      if (internal) {
        t.internal = internal;
        t.url = `controllo://${internal}`;
        t.title = '';
      } else {
        if (!isWeb(url)) return;
        t.internal = null;
        t.httpFallback = fallback;
        t.url = url;
        if (t.wv) {
          if (t.ready) t.wv.loadURL(url).catch(() => {});
          else t.wv.setAttribute('src', url);
        } else createWv(t, url);
      }
      syncVisibility();
      renderTab(t);
      if (cur() === t) { showPage(true); updateToolbar(); if (!internal) focusTab(t); }
      scheduleSave();
    }

    function goBack() {
      const t = cur();
      if (!t) return;
      if (t.internal && t.wv) {
        t.internal = null;
        try { t.url = t.wv.getURL(); t.title = t.wv.getTitle(); } catch { /* ignore */ }
        syncVisibility(); renderTab(t); showPage(true); updateToolbar(); scheduleSave();
        return;
      }
      if (t.canBack) updateNav(t, 'back');
    }
    function goForward() { const t = cur(); if (t && !t.internal && t.canFwd) updateNav(t, 'forward'); }
    function goHome() { navigate(conf().home || NEWTAB); }
    function stop() { const t = cur(); try { t?.wv?.stop(); } catch { /* ignore */ } }
    function reload(hard) {
      const t = cur();
      if (!t) return;
      if (t.internal) { showPage(true); return; }
      if (!t.wv) { createWv(t, t.url); return; }
      if (!t.ready) return;
      if (t.error) { t.wv.loadURL(t.error.url).catch(() => {}); return; }
      if (hard) t.wv.reloadIgnoringCache(); else t.wv.reload();
    }
    function openInternal(kind) {
      const existing = S.tabs.find((x) => x.internal === kind);
      if (existing) { activateTab(existing); if (kind !== 'newtab') showPage(true); return; }
      const t = cur();
      if (t && t.internal === 'newtab') loadInTab(t, `controllo://${kind}`);
      else openTab(`controllo://${kind}`, { opener: t });
    }

    // ---------------------------------------------------------- zoom per sito
    const zoomMap = () => data().zoom || {};
    const siteZoom = (url) => Number(zoomMap()[hostOf(url)]) || 1;
    function applyZoom(t) {
      if (!t.wv || !t.ready || t.internal || !isWeb(t.url)) return;
      try { t.wv.setZoomFactor(siteZoom(t.url)); } catch { /* ignore */ }
    }
    const STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2, 2.5, 3, 4, 5];
    function zoom(dir, quiet) {
      const t = cur();
      if (!t || t.internal || !isWeb(t.url)) return;
      const host = hostOf(t.url);
      const z = siteZoom(t.url);
      const next = dir === 0 ? 1 : dir > 0 ? (STEPS.find((s) => s > z + 0.001) || 5) : ([...STEPS].reverse().find((s) => s < z - 0.001) || 0.25);
      store.update(STORE, (d) => {
        const zm = { ...((d || {}).zoom || {}) };
        if (next === 1) delete zm[host]; else zm[host] = next;
        const keys = Object.keys(zm);
        if (keys.length > 300) delete zm[keys[0]];
        return { ...(d || {}), zoom: zm };
      }, {});
      INSTANCES.forEach((inst) => inst.applyZoomHost(host));
      updateToolbar();
      if (!quiet) toast(`Zoom ${Math.round(next * 100)}%`, { duration: 1200 });
    }

    // ---------------------------------------------------------- pagina interna / errore
    let pageKey = '';
    function showPage(force) {
      const t = cur();
      if (!t) return;
      let key = '';
      if (t.internal) key = `${t.id}:${t.internal}`;
      else if (t.error) key = `${t.id}:err:${t.error.code}:${t.error.url}`;
      progress.hidden = !(t.loading && !t.internal && !t.error);
      if (!key) { page.hidden = true; if (pageKey) { page.replaceChildren(); pageKey = ''; } return; }
      page.hidden = false;
      if (key === pageKey && !force) return;
      pageKey = key;
      page.scrollTop = 0;
      if (t.error) page.replaceChildren(renderError(t));
      else if (t.internal === 'history') page.replaceChildren(renderHistory());
      else if (t.internal === 'bookmarks') page.replaceChildren(renderBookmarksPage());
      else page.replaceChildren(renderNewTab());
    }

    function renderError(t) {
      const e = t.error;
      const code = e.code;
      let title = 'Impossibile raggiungere il sito';
      let desc = 'Il sito potrebbe essere temporaneamente non disponibile.';
      let icon = BI.globe;
      const cert = typeof code === 'number' && code <= -200 && code > -300;
      if (cert) { title = 'La connessione non è privata'; desc = 'Il certificato di sicurezza di questo sito non è valido: qualcuno potrebbe cercare di rubare le tue informazioni. Per proteggerti, la pagina non è stata aperta.'; icon = BI.warn; } else if (code === 'crash') { title = 'Si è verificato un problema con questa pagina'; desc = 'Ricarica la pagina per riprovare.'; } else if (code === -105 || code === -137) { title = 'Impossibile trovare il sito'; desc = "Controlla che l'indirizzo sia scritto correttamente."; } else if (code === -106 || code === -21) { title = 'Nessuna connessione a Internet'; desc = 'Controlla la connessione di rete e riprova.'; }
      return h('div', { class: `browser-error${cert ? ' cert' : ''}` },
        h('div', { class: 'browser-error-icon', html: icon }),
        h('h2', {}, title),
        h('p', {}, desc),
        h('div', { class: 'browser-error-host', 'data-no-i18n': '' }, hostOf(e.url) || e.url),
        code !== 'crash' ? h('div', { class: 'browser-error-code', 'data-no-i18n': '' }, `${e.desc || 'ERR'} (${code})`) : null,
        h('div', { class: 'row browser-error-actions' },
          t.canBack ? h('button', { class: 'btn', onclick: () => goBack() }, 'Torna indietro') : null,
          h('button', { class: 'btn primary', onclick: () => reload() }, 'Riprova')));
    }

    function tileFor(item, extraCls = '') {
      const b = h('button', { class: `browser-tile ${extraCls}`, title: item.url },
        h('span', { class: 'browser-tile-icon' }, item.favicon ? faviconNode(item.favicon, 'browser-tile-img') : letterTile(item.url, item.title)),
        h('span', { class: 'browser-tile-title', 'data-no-i18n': '' }, item.title || hostOf(item.url).replace(/^www\./, '')));
      b.addEventListener('click', (e) => navigate(item.url, { newTab: e.ctrlKey, background: e.ctrlKey }));
      b.addEventListener('auxclick', (e) => { if (e.button === 1) navigate(item.url, { newTab: true, background: true }); });
      return b;
    }

    function renderNewTab() {
      const c = conf();
      const input = h('input', { type: 'text', class: 'browser-ntp-input', spellcheck: false, autocomplete: 'off', placeholder: `Cerca con ${engine().name} o digita un indirizzo` });
      const box = h('div', { class: 'browser-ntp-search' }, h('span', { class: 'browser-ntp-sicon', html: BI.search }), input);
      attachSuggest(input, box, sid, (url, o) => navigate(url, o));
      const top = h('div', { class: 'browser-tiles' });
      CTRL.invoke('feat:browser:top-sites', sid, 8).then((list) => {
        top.replaceChildren(...(list.length ? list.map((x) => tileFor(x)) : [h('div', { class: 'browser-ntp-hint' }, 'I siti che visiti più spesso compariranno qui.')]));
      }).catch(() => {});
      const bms = BM.children(null).filter((b) => b.type !== 'folder').slice(0, 10);
      const engineSel = h('select', { class: 'browser-ntp-engine', onchange: (e) => setConf({ engine: e.target.value }) },
        Object.entries(ENGINES).map(([k, v]) => h('option', { value: k, selected: k === c.engine }, v.name)));
      return h('div', { class: 'browser-ntp' },
        h('div', { class: 'browser-ntp-inner' },
          h('div', { class: 'browser-ntp-brand' }, 'CONTROLLO', h('span', {}, '.')),
          box,
          h('div', { class: 'browser-ntp-section' }, h('div', { class: 'browser-ntp-label' }, 'Siti più visitati'), top),
          bms.length ? h('div', { class: 'browser-ntp-section' }, h('div', { class: 'browser-ntp-label' }, 'Preferiti'), h('div', { class: 'browser-tiles' }, bms.map((b) => tileFor(b, 'bm')))) : null,
          h('div', { class: 'browser-ntp-foot' },
            h('label', {}, h('span', {}, 'Motore di ricerca'), engineSel),
            h('button', { class: 'btn browser-small', onclick: () => CTRL.app.openSettings('browser') }, h('span', { html: BI.gear }), 'Impostazioni del browser'))));
    }

    function renderHistory() {
      const q = h('input', { type: 'search', placeholder: 'Cerca nella cronologia', spellcheck: false });
      const list = h('div', { class: 'browser-hist-list' });
      const more = h('button', { class: 'btn', hidden: true, onclick: () => load(false) }, 'Mostra altri');
      let offset = 0;
      let lastDay = '';
      let seq = 0;
      const dayLabel = (ts) => {
        const d = new Date(ts);
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const diff = Math.round((today - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
        if (diff <= 0) return tr('Oggi');
        if (diff === 1) return tr('Ieri');
        return d.toLocaleDateString(CTRL.locale, { weekday: 'long', day: 'numeric', month: 'long', year: d.getFullYear() !== today.getFullYear() ? 'numeric' : undefined });
      };
      async function load(reset) {
        const my = ++seq;
        if (reset) { offset = 0; lastDay = ''; }
        let r = { items: [], total: 0 };
        try { r = await CTRL.invoke('feat:browser:history-list', sid, { q: q.value, offset, limit: 150 }); } catch { /* ignore */ }
        if (my !== seq) return;
        if (reset) list.replaceChildren();
        for (const it of r.items) {
          const day = dayLabel(it.ts);
          if (day !== lastDay) { lastDay = day; list.append(h('div', { class: 'browser-hist-day', 'data-no-i18n': '' }, day)); }
          const row = h('div', { class: 'browser-hist-row' },
            h('span', { class: 'browser-hist-time', 'data-no-i18n': '' }, new Date(it.ts).toLocaleTimeString(CTRL.locale, { hour: '2-digit', minute: '2-digit' })),
            faviconNode(it.favicon),
            h('a', { class: 'browser-hist-title', href: '#', title: it.url, 'data-no-i18n': '', onclick: (e) => { e.preventDefault(); navigate(it.url, { newTab: e.ctrlKey }); } }, it.title || it.url),
            h('span', { class: 'browser-hist-host', 'data-no-i18n': '' }, hostOf(it.url).replace(/^www\./, '')),
            h('button', { class: 'icon-btn', title: 'Rimuovi dalla cronologia', html: BI.x, onclick: async () => { await CTRL.invoke('feat:browser:history-delete', sid, it.url); row.remove(); } }));
          row.addEventListener('auxclick', (e) => { if (e.button === 1) navigate(it.url, { newTab: true, background: true }); });
          list.append(row);
        }
        offset += r.items.length;
        more.hidden = offset >= r.total;
        if (!list.children.length) list.append(h('div', { class: 'empty-hint browser-empty' }, q.value ? 'Nessun risultato' : 'Nessuna pagina nella cronologia'));
      }
      let qt = null;
      q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => load(true), 150); });
      load(true);
      return h('div', { class: 'browser-doc' },
        h('div', { class: 'browser-doc-head' }, h('h1', {}, 'Cronologia'), h('span', { class: 'grow' }),
          h('button', { class: 'btn', onclick: () => clearDataDialog([sid]) }, h('span', { html: BI.trash }), 'Cancella dati di navigazione…')),
        h('div', { class: 'browser-doc-search' }, h('span', { html: BI.search }), q),
        h('div', { class: 'card browser-hist-card' }, list),
        h('div', { class: 'browser-doc-more' }, more),
        h('p', { class: 'hint' }, 'La cronologia resta solo su questo PC.'));
    }

    function renderBookmarksPage() {
      const box = h('div', { class: 'browser-bm-tree' });
      const draw = () => {
        const all = BM.all();
        const block = (parent, depth) => BM.children(parent, all).sort((a, b) => (a.type === 'folder' ? 0 : 1) - (b.type === 'folder' ? 0 : 1)).map((b) => {
          if (b.type === 'folder') {
            const kids = block(b.id, depth + 1);
            const det = h('details', { class: 'browser-bm-folder', open: depth === 0 },
              h('summary', {},
                h('span', { class: 'browser-fav browser-fav-svg', html: BI.folder }),
                h('span', { class: 'browser-bm-name', 'data-no-i18n': '' }, b.title),
                h('span', { class: 'grow' }),
                h('button', { class: 'icon-btn', title: 'Rinomina…', html: BI.edit, onclick: async (e) => { e.preventDefault(); const n = await promptDialog('Rinomina…', 'Nome della cartella', b.title); if (n) BM.update(b.id, { title: n.slice(0, 120) }); } }),
                h('button', { class: 'icon-btn', title: 'Elimina', html: BI.trash, onclick: async (e) => { e.preventDefault(); if (await confirmDialog('Eliminare la cartella?', 'Verranno eliminati anche tutti i preferiti che contiene.', 'Elimina', true)) BM.remove(b.id); } })),
              kids.length ? kids : h('div', { class: 'browser-bm-empty' }, 'Questa cartella è vuota'));
            return det;
          }
          return h('div', { class: 'browser-bm-row' },
            faviconNode(b.favicon),
            h('a', { href: '#', class: 'browser-bm-name', title: b.url, 'data-no-i18n': '', onclick: (e) => { e.preventDefault(); navigate(b.url, { newTab: e.ctrlKey }); } }, b.title || b.url),
            h('span', { class: 'browser-hist-host', 'data-no-i18n': '' }, hostOf(b.url).replace(/^www\./, '')),
            h('button', { class: 'icon-btn', title: 'Modifica…', html: BI.edit, onclick: () => editBookmark(b) }),
            h('button', { class: 'icon-btn', title: 'Elimina', html: BI.trash, onclick: () => BM.remove(b.id) }));
        });
        const items = block(null, 0);
        box.replaceChildren(...(items.length ? items : [h('div', { class: 'empty-hint browser-empty' }, 'Nessun preferito')]));
      };
      draw();
      box.redraw = draw;
      return h('div', { class: 'browser-doc' },
        h('div', { class: 'browser-doc-head' }, h('h1', {}, 'Preferiti'), h('span', { class: 'grow' }),
          h('button', { class: 'btn', onclick: async () => { const n = await promptDialog('Nuova cartella', 'Nome della cartella'); if (n) BM.addFolder(n); } }, h('span', { html: BI.folder }), 'Nuova cartella…'),
          h('button', { class: 'btn', onclick: () => importOpen(sid) }, h('span', { html: BI.upload }), 'Importa da un altro browser…')),
        h('div', { class: 'card browser-bm-card' }, box));
    }

    function folderSelect(value) {
      return h('select', {}, h('option', { value: '', selected: !value }, tr('Barra dei preferiti')),
        BM.folders().map((f) => h('option', { value: f.id, selected: f.id === value, 'data-no-i18n': '' }, `${'  '.repeat(f.depth + 1)}${f.title}`)));
    }

    function editBookmark(b) {
      const name = h('input', { type: 'text', value: b.title || '' });
      const url = h('input', { type: 'text', value: b.url || '', spellcheck: false });
      const folder = folderSelect(b.parent);
      openModal({
        title: 'Modifica preferito', size: 'sm',
        body: h('div', { class: 'form-grid' },
          h('div', { class: 'field' }, h('label', {}, 'Nome'), name),
          h('div', { class: 'field' }, h('label', {}, 'Indirizzo'), url),
          h('div', { class: 'field' }, h('label', {}, 'Cartella'), folder)),
        footer: (close) => [
          h('button', { class: 'btn', onclick: close }, 'Annulla'),
          h('button', { class: 'btn primary', onclick: () => {
            const r = resolveInput(url.value);
            if (!r || !r.isUrl || r.internal) { url.focus(); return; }
            BM.update(b.id, { title: name.value.trim().slice(0, 300) || r.url, url: r.url, parent: folder.value || null });
            close();
          } }, 'Salva'),
        ],
      });
    }

    // ---------------------------------------------------------- barra degli strumenti
    function setStatus(url) {
      const v = url ? displayUrl(url) : '';
      statusEl.textContent = v;
      statusEl.hidden = !v;
    }

    function updateToolbar() {
      const t = cur();
      if (!t) return;
      backBtn.disabled = !((t.internal && t.wv) || (!t.internal && t.canBack));
      fwdBtn.disabled = !(!t.internal && t.canFwd);
      const loading = t.loading && !t.internal && !!t.wv;
      const rk = loading ? 'stop' : 'reload';
      if (reloadBtn.dataset.k !== rk) {
        reloadBtn.dataset.k = rk;
        reloadBtn.innerHTML = loading ? BI.x : BI.reload;
        reloadBtn.title = tr(loading ? 'Interrompi caricamento' : 'Ricarica (F5)');
      }
      if (!omniEditing) omni.value = displayUrl(t.url);
      omni.placeholder = tr(`Cerca con ${engine().name} o digita un indirizzo`);
      // indicatore di sicurezza
      let sk = 'page';
      if (t.internal) sk = 'internal';
      else if (t.error && typeof t.error.code === 'number' && t.error.code <= -200 && t.error.code > -300) sk = 'danger';
      else if (t.error) sk = 'page';
      else if (/^https:/i.test(t.url)) sk = 'secure';
      else if (/^http:/i.test(t.url)) sk = 'insecure';
      if (secBtn.dataset.k !== sk) {
        secBtn.dataset.k = sk;
        secBtn.className = `browser-sec ${sk}`;
        secBtn.replaceChildren(h('span', { html: sk === 'secure' ? BI.lock : sk === 'internal' ? BI.search : (sk === 'insecure' || sk === 'danger') ? BI.warn : BI.globe }));
        if (sk === 'insecure' || sk === 'danger') secBtn.append(h('span', { class: 'browser-sec-label' }, tr('Non sicuro')));
        secBtn.title = tr(sk === 'secure' ? 'La connessione è sicura' : sk === 'internal' ? 'Pagina di CONTROLLO.' : 'Non sicuro');
      }
      const web = !t.internal && isWeb(t.url);
      const bm = web && BM.find(t.url);
      starBtn.hidden = !web;
      starBtn.innerHTML = bm ? BI.starFill : BI.star;
      starBtn.classList.toggle('on', !!bm);
      starBtn.title = tr(bm ? 'Modifica preferito' : 'Aggiungi ai preferiti (Ctrl+D)');
      const z = web ? siteZoom(t.url) : 1;
      zoomBadge.hidden = z === 1;
      zoomBadge.textContent = `${Math.round(z * 100)}%`;
      zoomBadge.title = tr(`Zoom ${Math.round(z * 100)}% · ripristina`);
      progress.hidden = !loading || !!t.error;
    }

    omni.addEventListener('focus', () => { omniEditing = true; setTimeout(() => { if (document.activeElement === omni) omni.select(); }, 0); });
    omni.addEventListener('blur', () => { omniEditing = false; setTimeout(() => { if (document.activeElement !== omni) updateToolbar(); }, 130); });
    omni.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { omniEditing = false; updateToolbar(); omni.select(); }
    });
    attachSuggest(omni, omniBox, sid, (url, o) => { omniEditing = false; omni.blur(); navigate(url, o); });

    // ---------------------------------------------------------- barra dei preferiti
    function openBookmark(b, e) {
      const nt = e && (e.ctrlKey || e.button === 1);
      navigate(b.url, { newTab: nt, background: nt });
    }
    function folderMenu(anchor, folderId) {
      const kids = BM.children(folderId);
      menu(anchor, kids.length ? kids.map((b) => (b.type === 'folder'
        ? { label: b.title, raw: true, icon: BI.folder, keepOpen: true, fn: () => folderMenu(anchor, b.id) }
        : { label: b.title || b.url, raw: true, icon: '', fn: () => openBookmark(b), middle: () => openBookmark(b, { button: 1 }) }))
        : [{ label: 'Questa cartella è vuota', disabled: true }], { replace: true });
      // icone dei siti
      openPop?.el.querySelectorAll('.browser-mi-icon:empty').forEach((sp, i) => {
        const b = kids.filter((x) => x.type !== 'folder')[i];
        if (b) sp.append(faviconNode(b.favicon));
      });
    }
    function bmItemMenu(b, at) {
      menu(at, b.type === 'folder'
        ? [{ label: 'Rinomina…', icon: BI.edit, fn: async () => { const n = await promptDialog('Rinomina…', 'Nome della cartella', b.title); if (n) BM.update(b.id, { title: n.slice(0, 120) }); } },
          { label: 'Elimina', icon: BI.trash, danger: true, fn: async () => { if (await confirmDialog('Eliminare la cartella?', 'Verranno eliminati anche tutti i preferiti che contiene.', 'Elimina', true)) BM.remove(b.id); } }]
        : [{ label: 'Apri', icon: BI.globe, fn: () => openBookmark(b) },
          { label: 'Apri in nuova scheda', icon: BI.plus, fn: () => navigate(b.url, { newTab: true }) },
          'sep',
          { label: 'Modifica…', icon: BI.edit, fn: () => editBookmark(b) },
          { label: 'Elimina', icon: BI.trash, danger: true, fn: () => BM.remove(b.id) }]);
    }
    function renderBookmarksBar() {
      const show = !!conf().bookmarksBar;
      bmBar.hidden = !show;
      if (!show) return;
      const items = BM.children(null);
      if (!items.length) {
        bmBar.replaceChildren(h('span', { class: 'browser-bm-hint' }, 'Aggiungi qui i tuoi siti preferiti con la stella nella barra degli indirizzi.'),
          h('button', { class: 'browser-bm-item', onclick: () => importOpen(sid) }, h('span', { class: 'browser-fav browser-fav-svg', html: BI.upload }), h('span', {}, 'Importa preferiti…')));
        return;
      }
      bmBar.replaceChildren(...items.map((b) => {
        const node = h('button', { class: 'browser-bm-item', title: b.type === 'folder' ? b.title : `${b.title}\n${b.url}`, 'data-no-i18n': '' },
          b.type === 'folder' ? h('span', { class: 'browser-fav browser-fav-svg', html: BI.folder }) : faviconNode(b.favicon),
          h('span', {}, b.title || hostOf(b.url)));
        node.addEventListener('click', (e) => (b.type === 'folder' ? folderMenu(node, b.id) : openBookmark(b, e)));
        node.addEventListener('auxclick', (e) => { if (e.button === 1 && b.type !== 'folder') openBookmark(b, e); });
        node.addEventListener('contextmenu', (e) => { e.preventDefault(); bmItemMenu(b, { x: e.clientX, y: e.clientY }); });
        return node;
      }), h('span', { class: 'grow' }),
      h('button', { class: 'browser-bm-item', onclick: () => openInternal('bookmarks') }, h('span', { class: 'browser-fav browser-fav-svg', html: BI.folder }), h('span', {}, 'Tutti i preferiti')));
    }

    function bookmarkCurrent() {
      const t = cur();
      if (!t || t.internal || !isWeb(t.url)) return;
      let b = BM.find(t.url);
      const isNew = !b;
      if (!b) b = BM.add({ title: t.title || hostOf(t.url), url: t.url, favicon: t.favicon });
      updateToolbar();
      const name = h('input', { type: 'text', value: b.title });
      const folder = folderSelect(b.parent);
      const done = () => { BM.update(b.id, { title: name.value.trim().slice(0, 300) || b.url, parent: folder.value || null }); closePop(); };
      name.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
      popover(starBtn, [
        h('div', { class: 'browser-pop-head' }, h('b', {}, isNew ? 'Preferito aggiunto' : 'Modifica preferito')),
        h('div', { class: 'field' }, h('label', {}, 'Nome'), name),
        h('div', { class: 'field' }, h('label', {}, 'Cartella'), folder),
        h('div', { class: 'row browser-pop-actions' },
          h('button', { class: 'btn danger', onclick: () => { BM.remove(b.id); closePop(); updateToolbar(); } }, 'Rimuovi'),
          h('span', { class: 'grow' }),
          h('button', { class: 'btn primary', onclick: done }, 'Fine')),
      ], { className: 'browser-bm-pop', align: 'right', onClose: () => updateToolbar() });
      setTimeout(() => { name.focus(); name.select(); }, 30);
    }

    // ---------------------------------------------------------- blocco pubblicità
    let shieldSeq = 0;
    async function refreshShield() {
      if (!S.adblock || S.destroyed) return;
      const my = ++shieldSeq;
      const t = cur();
      let info = null;
      try { info = await CTRL.invoke('feat:browser:adblock-info', sid, t && !t.internal ? hostOf(t.url) : ''); } catch { info = null; }
      if (my !== shieldSeq || !info) return;
      shieldBtn.hidden = !info.available;
      const n = (info.blocked || 0) + (info.popups || 0);
      shieldCount.textContent = n ? (n > 999 ? `${Math.floor(n / 1000)}k` : String(n)) : '';
      shieldBtn.classList.toggle('off', info.level === 'off' || info.allowlisted);
    }
    async function shieldPop() {
      const t = cur();
      const host = t && !t.internal && isWeb(t.url) ? hostOf(t.url) : '';
      let info;
      try { info = await CTRL.invoke('feat:browser:adblock-info', sid, host); } catch { info = { available: false }; }
      if (!info.available) { popover(shieldBtn, h('p', { class: 'hint' }, 'Il blocco pubblicità non è disponibile.'), { align: 'right' }); return; }
      const fmt = (n) => Number(n || 0).toLocaleString(CTRL.locale);
      popover(shieldBtn, [
        h('div', { class: 'browser-pop-head' }, h('span', { class: 'browser-shield-big', html: BI.shield }), h('b', {}, 'Blocco pubblicità e tracker')),
        h('div', { class: 'browser-shield-stats' },
          h('div', {}, h('b', { 'data-no-i18n': '' }, fmt(info.blocked)), h('span', {}, 'elementi bloccati')),
          h('div', {}, h('b', { 'data-no-i18n': '' }, fmt(info.popups)), h('span', {}, 'popup bloccati'))),
        host ? ui.toggleRow('Attivo su questo sito', null, !info.allowlisted, async (v) => {
          await CTRL.invoke('feat:browser:adblock-allow', host, !v);
          refreshShield();
          reload();
        }) : null,
        host ? h('div', { class: 'browser-shield-host', 'data-no-i18n': '' }, host) : null,
        ui.selectRow('Livello di protezione', null, info.level, [['off', 'Disattivato'], ['standard', 'Standard'], ['aggressive', 'Alto'], ['max', 'Massimo']], async (v) => {
          await CTRL.invoke('feat:browser:adblock-level', v);
          refreshShield();
        }),
      ], { className: 'browser-shield-pop', align: 'right' });
    }

    // ---------------------------------------------------------- menu
    function siteInfo() {
      const t = cur();
      if (!t) return;
      if (t.internal) { omni.focus(); return; }
      const secure = /^https:/i.test(t.url) && !t.error;
      const z = siteZoom(t.url);
      popover(secBtn, [
        h('div', { class: `browser-pop-head browser-site ${secure ? 'secure' : 'insecure'}` }, h('span', { html: secure ? BI.lock : BI.warn }),
          h('b', {}, secure ? 'La connessione è sicura' : 'La connessione a questo sito non è sicura')),
        h('p', { class: 'hint' }, secure ? 'Le informazioni che invii a questo sito (password, carte di credito) sono protette.' : 'Non inserire informazioni riservate (password, carte di credito) in questo sito.'),
        h('div', { class: 'browser-site-host', 'data-no-i18n': '' }, hostOf(t.url)),
        z !== 1 ? h('button', { class: 'btn browser-small', onclick: () => { zoom(0); closePop(); } }, tr(`Zoom ${Math.round(z * 100)}% · ripristina`)) : null,
      ], { className: 'browser-site-pop' });
    }

    function zoomRow() {
      const t = cur();
      const web = t && !t.internal && isWeb(t.url);
      const pct = h('span', { class: 'browser-zoom-pct', 'data-no-i18n': '' }, `${Math.round((web ? siteZoom(t.url) : 1) * 100)}%`);
      const upd = () => { const c = cur(); pct.textContent = `${Math.round((c && isWeb(c.url) ? siteZoom(c.url) : 1) * 100)}%`; };
      return h('div', { class: 'browser-zoom-row' }, h('span', { class: 'browser-mi-icon', html: BI.search }), h('span', { class: 'grow' }, 'Zoom'),
        h('button', { class: 'icon-btn', title: 'Riduci', disabled: !web, onclick: () => { zoom(-1, true); upd(); } }, '−'),
        pct,
        h('button', { class: 'icon-btn', title: 'Ingrandisci', disabled: !web, onclick: () => { zoom(1, true); upd(); } }, '+'));
    }

    function mainMenu() {
      const t = cur();
      const web = !!(t && !t.internal && isWeb(t.url) && t.wv);
      menu(menuBtn, [
        { label: 'Nuova scheda', icon: BI.plus, shortcut: 'Ctrl+T', fn: () => newTab() },
        { label: 'Riapri scheda chiusa', icon: BI.undo, shortcut: 'Ctrl+Shift+T', fn: reopenClosed, disabled: !S.closed.length },
        'sep',
        { label: 'Cronologia', icon: BI.history, shortcut: 'Ctrl+H', fn: () => openInternal('history') },
        { label: 'Download', icon: BI.download, shortcut: 'Ctrl+J', fn: () => downloadsPop(dlBtn) },
        { label: 'Preferiti', icon: BI.star, fn: () => openInternal('bookmarks') },
        { label: 'Mostra barra dei preferiti', icon: '', checked: conf().bookmarksBar, fn: () => setConf({ bookmarksBar: !conf().bookmarksBar }) },
        'sep',
        { node: zoomRow() },
        { label: 'Trova nella pagina…', icon: BI.search, shortcut: 'Ctrl+F', disabled: !web, fn: () => CTRL.invoke('feat:browser:open-find') },
        { label: 'Stampa…', icon: BI.print, shortcut: 'Ctrl+P', disabled: !web, fn: () => print() },
        { label: 'Salva pagina…', icon: BI.save, disabled: !web || !t.ready, fn: () => CTRL.invoke('feat:browser:save-page', t.wcId) },
        { label: 'Apri nel browser predefinito', icon: BI.external, disabled: !(t && isWeb(t.url) && !t.internal), fn: () => CTRL.app.openExternal(t.url) },
        'sep',
        { label: 'Importa da un altro browser…', icon: BI.upload, fn: () => importOpen(sid) },
        { label: 'Cancella dati di navigazione…', icon: BI.trash, fn: () => clearDataDialog([sid]) },
        { label: 'Impostazioni del browser', icon: BI.gear, fn: () => CTRL.app.openSettings('browser') },
        { label: 'Strumenti per sviluppatori', icon: BI.code, shortcut: 'Ctrl+Shift+I', disabled: !web, fn: () => t.wv.openDevTools() },
      ], { align: 'right' });
    }

    function tabMenu(t, at) {
      const i = S.tabs.indexOf(t);
      menu(at, [
        { label: 'Nuova scheda a destra', icon: BI.plus, fn: () => { openTab(NEWTAB, { index: i + 1 }); setTimeout(() => omni.focus(), 30); } },
        { label: 'Ricarica', icon: BI.reload, fn: () => { activateTab(t); reload(); } },
        { label: 'Duplica', icon: BI.globe, fn: () => openTab(t.url, { index: i + 1, title: t.title, favicon: t.favicon }) },
        { label: t.muted ? 'Riattiva audio del sito' : 'Disattiva audio del sito', icon: t.muted ? BI.volume : BI.volumeX, fn: () => toggleMute(t) },
        { label: 'Sospendi scheda (libera memoria)', icon: BI.moon, disabled: !t.wv || t.id === S.active || t.audible, fn: () => discard(t) },
        'sep',
        { label: 'Chiudi scheda', icon: BI.x, shortcut: 'Ctrl+W', fn: () => closeTab(t) },
        { label: 'Chiudi altre schede', disabled: S.tabs.length < 2, fn: () => { S.tabs.filter((x) => x !== t).forEach(closeTab); activateTab(t); } },
        { label: 'Chiudi schede a destra', disabled: i >= S.tabs.length - 1, fn: () => { S.tabs.slice(i + 1).forEach(closeTab); } },
        'sep',
        { label: 'Riapri scheda chiusa', icon: BI.undo, shortcut: 'Ctrl+Shift+T', disabled: !S.closed.length, fn: reopenClosed },
      ]);
    }

    function print() { const t = cur(); if (t?.wv && t.ready && !t.internal) { try { t.wv.print(); } catch { /* ignore */ } } }

    // ---------------------------------------------------------- tastiera
    function doAction(a) {
      if (S.destroyed || !S.ready) return;
      switch (a) {
        case 'new-tab': newTab(); break;
        case 'close-tab': if (cur()) closeTab(cur()); break;
        case 'reopen-tab': reopenClosed(); break;
        case 'next-tab': cycleTab(1); break;
        case 'prev-tab': cycleTab(-1); break;
        case 'focus-omnibox': omni.focus(); omni.select(); break;
        case 'bookmark': bookmarkCurrent(); break;
        case 'history': openInternal('history'); break;
        case 'downloads': downloadsPop(dlBtn); break;
        case 'print': print(); break;
        case 'zoom-in': zoom(1); break;
        case 'zoom-out': zoom(-1); break;
        case 'zoom-reset': zoom(0); break;
        case 'reload': reload(); break;
        case 'hard-reload': reload(true); break;
        case 'home': goHome(); break;
        default: break;
      }
    }
    function domKeyAction(e) {
      const k = e.key;
      const kl = String(k).toLowerCase();
      const c = e.ctrlKey || e.metaKey;
      if (c && !e.altKey) {
        if (kl === 't') return e.shiftKey ? 'reopen-tab' : 'new-tab';
        if (kl === 'w' && !e.shiftKey) return 'close-tab';
        if (k === 'Tab') return e.shiftKey ? 'prev-tab' : 'next-tab';
        if (k === 'PageDown') return 'next-tab';
        if (k === 'PageUp') return 'prev-tab';
        if (k === 'F5') return 'hard-reload';
        if (!e.shiftKey && ['l', 'd', 'h', 'j'].includes(kl)) return { l: 'focus-omnibox', d: 'bookmark', h: 'history', j: 'downloads' }[kl];
        if (e.target.closest('input, textarea, select')) return null;
        if (k === '+' || k === '=') return 'zoom-in';
        if (k === '-') return 'zoom-out';
        if (k === '0') return 'zoom-reset';
        return null;
      }
      if (!c && !e.altKey && !e.shiftKey && k === 'F5') return 'reload';
      if (e.altKey && !c && k === 'Home') return 'home';
      return null;
    }
    el.addEventListener('keydown', (e) => {
      const a = domKeyAction(e);
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      doAction(a);
    });
    tabList.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tabList.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    strip.addEventListener('dblclick', (e) => { if (e.target === strip || e.target === tabList) newTab(); });

    // ---------------------------------------------------------- sessione (schede aperte)
    function snapshot() {
      return {
        tabs: S.tabs.map((t) => ({ url: t.url, title: t.title, favicon: t.favicon, muted: t.muted })),
        active: Math.max(0, S.tabs.findIndex((t) => t.id === S.active)),
      };
    }
    function scheduleSave() {
      if (!S.ready || S.destroyed) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { saveTimer = null; CTRL.invoke('feat:browser:session-save', sid, snapshot()).catch(() => {}); }, 800);
    }
    const flushSave = () => {
      if (!S.ready || !saveTimer) return;
      clearTimeout(saveTimer);
      saveTimer = null;
      CTRL.send('feat:browser:session-save-now', sid, snapshot());
    };
    window.addEventListener('beforeunload', flushSave);

    // ---------------------------------------------------------- l'app usa questi metodi sull'elemento
    el.focus = () => { const t = cur(); if (t) focusTab(t); };
    // lo zoom del servizio (menu Visualizza) diventa lo zoom del sito aperto
    let appZoom = Number(ctx.service().zoom) || 1;
    el.setZoomFactor = (z) => {
      z = Number(z) || 1;
      const d = z - appZoom;
      appZoom = z;
      if (Math.abs(d) < 0.001) return;
      if (z === 1) zoom(0, true); else zoom(d > 0 ? 1 : -1, true);
    };

    // ---------------------------------------------------------- avvio
    (async () => {
      try {
        const r = await CTRL.invoke('feat:browser:prepare', sid);
        S.adblock = !!r?.adblock;
      } catch (err) {
        ctx.setError(String(err?.message || err));
        return;
      }
      if (S.destroyed) return;
      let saved = { tabs: [], active: 0 };
      if (conf().restoreTabs) { try { saved = await CTRL.invoke('feat:browser:session-get', sid); } catch { /* ignore */ } }
      if (S.destroyed) return;
      for (const st of saved.tabs || []) S.tabs.push(makeTab(st.url, st));
      if (!S.tabs.length) S.tabs.push(makeTab(conf().home || NEWTAB));
      renderTabs();
      renderBookmarksBar();
      S.ready = true;
      activateTab(S.tabs[clamp(Number(saved.active) || 0, 0, S.tabs.length - 1)]);
      const pend = pendingOpen.get(sid);
      if (pend) { pendingOpen.delete(sid); navigate(pend, { newTab: true }); }
      shieldBtn.hidden = !S.adblock;
      refreshShield();
      if (!DL.loaded) { await loadDownloads(); inst.onDownload(); }
    })();

    const inst = {
      // interfaccia richiesta dall'app
      destroy() {
        flushSave();
        S.destroyed = true;
        clearInterval(discardTimer);
        window.removeEventListener('beforeunload', flushSave);
        for (const t of S.tabs) if (t.wv) { try { t.wv.remove(); } catch { /* ignore */ } t.wv = null; }
        if (INSTANCES.get(sid) === inst) INSTANCES.delete(sid);
        closePop();
      },
      reload: () => reload(),
      home: () => goHome(),
      getURL: () => { const t = cur(); return t && isWeb(t.url) ? t.url : ''; },
      find(text, opts) { const t = cur(); if (t?.wv && t.ready && !t.internal && text) t.wv.findInPage(text, opts || {}); },
      stopFind() { for (const t of S.tabs) if (t.wv && t.ready) { try { t.wv.stopFindInPage('clearSelection'); } catch { /* ignore */ } } },
      canGoBack: () => { const t = cur(); return !!t && ((t.internal && !!t.wv) || (!t.internal && t.canBack)); },
      goBack: () => goBack(),
      canGoForward: () => { const t = cur(); return !!t && !t.internal && t.canFwd; },
      goForward: () => goForward(),
      setMuted(m) {
        S.svcMuted = !!m;
        for (const t of S.tabs) if (t.wv && t.ready) { try { t.wv.setAudioMuted(t.muted || S.svcMuted); } catch { /* ignore */ } }
      },
      openDevTools() { const t = cur(); if (t?.wv && t.ready) t.wv.openDevTools(); },
      // uso interno della funzione
      isReady: () => S.ready && !S.destroyed,
      doAction,
      openUrl: (url) => navigate(url, { newTab: true }),
      openFromMain(p) {
        if (!S.ready || !isWeb(p.url)) return;
        const opener = S.tabs.find((x) => x.wcId && x.wcId === p.openerId) || cur();
        openTab(p.url, { background: p.disposition === 'background-tab', opener });
      },
      onAudio(wcId, audible) {
        const t = S.tabs.find((x) => x.wcId === wcId && x.wv);
        if (!t || t.audible === !!audible) return;
        t.audible = !!audible;
        renderTab(t);
      },
      appCommand(cmd) { if (ctx.isActive()) { if (cmd === 'back') goBack(); else if (cmd === 'forward') goForward(); } },
      onDownload(d, isNew) {
        const active = DL.list.filter((x) => x.state === 'progressing');
        const tot = active.reduce((a, x) => a + (x.total || 0), 0);
        const rec = active.reduce((a, x) => a + (x.received || 0), 0);
        dlBtn.classList.toggle('busy', active.length > 0);
        dlBtn.style.setProperty('--p', tot ? `${Math.round((rec / tot) * 100)}%` : '0%');
        if (d && isNew && d.sid === sid && ctx.isActive() && !DL.popEl) downloadsPop(dlBtn);
      },
      refreshShield,
      refreshBookmarks() {
        if (S.destroyed) return;
        renderBookmarksBar();
        updateToolbar();
        const t = cur();
        if (t && (t.internal === 'bookmarks' || t.internal === 'newtab') && !openPop) showPage(true);
      },
      applyZoomHost(host) { for (const t of S.tabs) if (t.wv && t.ready && hostOf(t.url) === host) applyZoom(t); },
      refresh(pages) {
        if (S.destroyed || !S.ready) return;
        renderBookmarksBar();
        updateToolbar();
        const t = cur();
        if (t && (t.internal === 'newtab' || (pages && t.internal))) showPage(true);
      },
      // debug / test
      _state: S,
      _discard: (i) => discard(S.tabs[i]),
    };
    INSTANCES.set(sid, inst);
    el._browser = inst; // ispezione e test (DevTools)
    return inst;
  }

  CTRL.registerServiceType({ type: 'browser', create: (el, ctx) => createBrowser(el, ctx) });

  // ================================================================ impostazioni
  CTRL.registerSettingsTab({
    id: 'browser', label: 'Browser', icon: BI.globe,
    render: (rerender) => {
      const c = conf();
      const sids = browserServices().map((s) => s.id);
      const dlBox = h('div', { class: 'card' });
      const drawDl = async () => {
        let st = { dir: '', custom: false, ask: false };
        try { st = await CTRL.invoke('feat:browser:dl-settings'); } catch { /* ignore */ }
        dlBox.replaceChildren(
          h('div', { class: 'toggle-row' },
            h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Cartella dei download'), h('div', { class: 'tr-desc sync-path', 'data-no-i18n': '' }, st.dir)),
            st.custom ? h('button', { class: 'btn', onclick: async () => { await CTRL.invoke('feat:browser:dl-set', { resetDir: true }); drawDl(); } }, 'Predefinita') : null,
            h('button', { class: 'btn', onclick: async () => { await CTRL.invoke('feat:browser:dl-choose-dir'); drawDl(); } }, 'Cambia…')),
          ui.toggleRow('Chiedi dove salvare ogni file', null, st.ask, async (v) => { await CTRL.invoke('feat:browser:dl-set', { ask: v }); }));
      };
      drawDl();
      const homeInput = h('input', { type: 'text', value: c.home, placeholder: 'https://…', spellcheck: false });
      homeInput.addEventListener('change', () => {
        const r = resolveInput(homeInput.value);
        setConf({ home: r && r.isUrl && !r.internal ? r.url : '' });
        rerender();
      });
      return [
        !sids.length ? h('p', { class: 'hint' }, 'Aggiungi un servizio Browser dal catalogo per usare queste impostazioni.') : null,
        ui.section('Ricerca'),
        h('div', { class: 'card' },
          ui.selectRow('Motore di ricerca predefinito', 'Usato dalla barra degli indirizzi e dalla nuova scheda.', c.engine,
            Object.entries(ENGINES).map(([k, v]) => [k, v.name]), (v) => setConf({ engine: v }))),
        ui.section('Avvio e pagina iniziale'),
        h('div', { class: 'card' },
          ui.selectRow("All'avvio", null, c.restoreTabs ? 'restore' : 'home',
            [['restore', 'Riapri le schede della volta precedente'], ['home', 'Apri la pagina iniziale']], (v) => setConf({ restoreTabs: v === 'restore' })),
          ui.selectRow('Pagina iniziale', null, c.home ? 'custom' : 'newtab', [['newtab', 'Nuova scheda'], ['custom', 'Indirizzo personalizzato']], (v) => {
            if (v === 'newtab') { setConf({ home: '' }); rerender(); } else { homeInput.parentElement.hidden = false; homeInput.focus(); }
          }),
          h('div', { class: 'field browser-set-home', hidden: !c.home }, h('label', {}, 'Indirizzo della pagina iniziale'), homeInput),
          ui.toggleRow('Mostra la barra dei preferiti', 'Sotto la barra degli indirizzi.', c.bookmarksBar, (v) => setConf({ bookmarksBar: v }))),
        ui.section('Prestazioni'),
        h('div', { class: 'card' },
          ui.selectRow('Sospendi le schede inutilizzate dopo', 'Le schede sospese liberano memoria e si ricaricano quando le riapri.', c.discardMinutes,
            [[5, '5 minuti'], [10, '10 minuti'], [20, '20 minuti'], [30, '30 minuti'], [60, '1 ora'], [0, 'Mai']], (v) => setConf({ discardMinutes: Number(v) })),
          ui.selectRow('Schede attive al massimo', 'Oltre questo numero, le schede usate meno di recente vengono sospese.', c.maxLive,
            [[4, '4'], [6, '6'], [8, '8'], [12, '12'], [20, '20']], (v) => setConf({ maxLive: Number(v) }))),
        ui.section('Privacy e sicurezza'),
        h('div', { class: 'card' },
          ui.toggleRow('Usa sempre connessioni sicure (HTTPS)', 'Prova prima la versione sicura dei siti; se non esiste apre quella normale.', c.httpsFirst, (v) => setConf({ httpsFirst: v })),
          ui.toggleRow('Notifiche dei siti', 'Mostra le notifiche dei siti web aperti nel browser.', c.siteNotifications, (v) => setConf({ siteNotifications: v })),
          h('div', { class: 'toggle-row' },
            h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Cancella dati di navigazione'), h('div', { class: 'tr-desc' }, 'Cancella cronologia, cookie e cache di tutti i browser.')),
            h('button', { class: 'btn danger', disabled: !sids.length, onclick: () => clearDataDialog(sids) }, 'Cancella dati…'))),
        ui.section('Download'),
        dlBox,
        ui.section('Importa'),
        h('div', { class: 'card' },
          h('div', { class: 'toggle-row' },
            h('div', { class: 'tr-text' }, h('div', { class: 'tr-title' }, 'Importa da un altro browser…'), h('div', { class: 'tr-desc' }, 'Preferiti, cronologia e accessi da Chrome, Edge o Firefox.')),
            h('button', { class: 'btn', disabled: !sids.length, onclick: () => importOpen(sids[0]) }, 'Importa'))),
      ];
    },
  });
  CTRL.i18n.extend({ 'Cancella dati…': 'Clear data…' });

  // ================================================================ ricerca universale
  CTRL.registerSearchProvider({
    id: 'browser', label: 'Browser', limit: 6,
    search: async (raw, q) => {
      const svcs = browserServices().filter((s) => s.enabled !== false);
      if (!svcs.length || !q) return [];
      const words = q.split(/\s+/).filter(Boolean);
      const out = BM.all().filter((b) => b.type !== 'folder' && words.every((w) => norm(`${b.title} ${b.url}`).includes(w))).slice(0, 4)
        .map((b) => ({ title: b.title || b.url, subtitle: b.url, icon: BI.star, run: () => openIn(svcs[0].id, b.url) }));
      let hist = [];
      try { hist = await CTRL.invoke('feat:browser:history-search', svcs.map((s) => s.id), raw, 6); } catch { hist = []; }
      const seen = new Set(out.map((x) => x.subtitle));
      for (const x of hist) {
        if (seen.has(x.url)) continue;
        seen.add(x.url);
        const svc = svcs.find((s) => s.id === x.sid);
        out.push({ title: x.title || x.url, subtitle: x.url, icon: BI.history, service: svcs.length > 1 ? svc : undefined, meta: new Date(x.ts).toLocaleDateString(CTRL.locale, { day: 'numeric', month: 'short' }), run: () => openIn(x.sid, x.url) });
      }
      return out;
    },
  });

  CTRL.registerFeature({ id: 'browser', init: () => sendConfig() });
  sendConfig();
})();
