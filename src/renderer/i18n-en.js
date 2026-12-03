'use strict';
/**
 * Traduzione inglese di CONTROLLO. – dizionario italiano → inglese condiviso tra
 * interfaccia (window.I18N_EN) e processo principale (require).
 * Le chiavi sono i testi italiani esattamente come compaiono nell'interfaccia.
 */
(function (root) {
  const EN = {
    // ---- generale
    'Servizio': 'Service', 'Servizi': 'Services', 'Aggiungi': 'Add', 'Modifica': 'Edit', 'Modifica…': 'Edit…',
    'Chiudi': 'Close', 'Conferma': 'Confirm', 'Annulla': 'Cancel', 'Salva': 'Save', 'Rimuovi': 'Remove', 'Elimina': 'Delete',
    'Applica': 'Apply', 'Attiva': 'Activate', 'Attiva ✓': 'Active ✓', 'Attivo': 'Enabled', 'Disattiva': 'Turn off', 'Riprova': 'Retry',
    'Ricarica': 'Reload', 'Riavvia': 'Restart', 'Imposta': 'Set', 'Errore': 'Error', 'Nessun risultato': 'No results',
    'Testo': 'Text', 'Nome': 'Name', 'Icona': 'Icon', 'Colore': 'Color', 'Zoom': 'Zoom', 'Proxy': 'Proxy', 'Password': 'Password',
    'Cartella': 'Folder', 'Questo PC': 'This PC', 'Versione': 'Version', 'Sistema': 'System', 'Dati': 'Data', 'Area': 'Workspace',
    'Sync': 'Sync', 'Oggi': 'Today', 'Ieri': 'Yesterday', 'Mai': 'Never', 'Svuota': 'Clear', 'Importa': 'Import',
    'Aggiornamento disponibile': 'Update available', 'Versione installata': 'Installed version',
    'Nuova versione': 'New version', 'Scarica aggiornamento': 'Download update', 'Più tardi': 'Later',
    'Importa…': 'Import…', 'Esporta…': 'Export…', 'Backup': 'Backup', 'Badge': 'Badges', 'Tema': 'Theme', 'Lingua': 'Language',

    'Aggiorna ora': 'Update now', 'Pagina della release': 'Release page', 'Aggiornamenti': 'Updates',
    'CONTROLLO. scaricherà l’aggiornamento e si riavvierà al termine.': 'CONTROLLO. will download the update and restart when it is installed.',
    'Aggiornamento di CONTROLLO.': 'Updating CONTROLLO.', 'Avanzamento aggiornamento': 'Update progress',
    'Installazione in corso…': 'Installing…', 'Download in corso…': 'Downloading…',
    'Aggiornamento non riuscito. Riprova o apri la pagina della release.': 'Update failed. Try again or open the release page.',
    'Controlla aggiornamenti': 'Check for updates',
    'Controlla se è disponibile una nuova versione.': 'Check whether a new version is available.',
    'Il controllo degli aggiornamenti è disponibile su Windows.': 'Update checks are available on Windows.',
    'Hai già la versione più recente.': 'You already have the latest version.',
    'Controllo non riuscito. Riprova tra poco.': 'Update check failed. Try again shortly.',
    'Controllo in corso…': 'Checking for updates…', 'Ultimo controllo': 'Last checked',
    'Non disturbare attivato': 'Do Not Disturb enabled',
    'Notifiche prioritarie': 'Priority notifications',
    'Regole': 'Rules', 'Contatti VIP': 'VIP contacts', 'Parole chiave importanti': 'Important keywords', 'Parole da silenziare': 'Muted words', 'Es.': 'E.g.',
    'Una voce per riga. Maiuscole e accenti non contano. Per mettere in pausa un singolo servizio, fai clic destro sulla sua icona.': 'One entry per line. Case and accents are ignored. To pause a single service, right-click its icon.',
    'Le notifiche di questi mittenti arrivano anche in Non disturbare e con il servizio in pausa. Scrivi il nome come appare nelle notifiche.': 'Notifications from these senders come through during Do Not Disturb and while the service is paused. Enter the name as it appears in notifications.',
    'Le notifiche che contengono queste parole arrivano anche in Non disturbare e con il servizio in pausa.': 'Notifications that contain these words come through during Do Not Disturb and while the service is paused.',
    'Le notifiche che contengono queste parole non vengono mostrate, ma restano nel Centro notifiche. Hanno la precedenza sulle altre regole.': 'Notifications that contain these words are not shown, but they stay in the Notification Center. These words take precedence over the other rules.',
    'Mittente nei contatti VIP': 'Sender in VIP contacts', 'Contiene una parola chiave importante': 'Contains an important keyword',
    'Silenziata da una regola di notifica': 'Silenced by a notification rule', '• silenziata da una regola': '• silenced by a rule', '• parola chiave': '• keyword',
    'Riprendi le notifiche': 'Resume notifications', 'Pausa notifiche per 1 ora': 'Pause notifications for 1 hour', 'Pausa notifiche fino alle 8:00': 'Pause notifications until 8:00 AM',
    'Ricevi le notifiche di questo servizio anche in Non disturbare.': 'Receive notifications from this service during Do Not Disturb.',
    'Silenzia le notifiche dei servizi senza priorità.': 'Mute notifications from services without priority.',
    'Posta unificata': 'Unified inbox', 'Account di posta': 'Mail account', 'Tutti gli account': 'All accounts',
    'Messaggi sincronizzati delle caselle in arrivo dei tuoi account.': 'Synced messages from your account inboxes.',
    'Cerca per oggetto o mittente': 'Search by subject or sender', 'Solo non letti': 'Unread only',
    'Configura account di posta': 'Set up a mail account',
    'Nessun messaggio corrisponde ai filtri.': 'No messages match the filters.',
    'Impossibile caricare la posta.': 'Could not load mail.', 'Caricamento…': 'Loading…',
    'Configura un account nel servizio Posta per vedere i messaggi qui.': 'Set up an account in Mail to see messages here.',
    'Alcuni account sono in connessione o offline. I messaggi salvati restano disponibili.': 'Some accounts are connecting or offline. Cached messages are still available.',
    'Funzioni nella barra laterale': 'Sidebar features', 'Ripristina pulsanti': 'Restore buttons',
    'Scegli quali pulsanti mostrare. Le funzioni restano disponibili dai comandi e dalle scorciatoie.': 'Choose which buttons to show. Features remain available from commands and shortcuts.',
    'Non mostrare all’avvio': 'Do not show at startup',
    'Cerca un’app nel catalogo o aggiungi un sito. Ogni servizio ha una sessione separata, così puoi usare più account.': 'Find an app in the catalog or add a website. Each service has a separate session, so you can use multiple accounts.',
    'Fissa fino a tre attività e spuntale dalla dashboard. Da Personalizza puoi riordinare o nascondere i widget.': 'Pin up to three tasks and tick them off on the dashboard. Use Customize to reorder or hide widgets.',
    'Passa da tutti gli account a una singola casella. Seleziona un messaggio per leggerlo accanto alla lista.': 'Switch between all accounts and a single inbox. Select a message to read it beside the list.',
    'Raccogli appunti, checklist e idee. Fissa le note importanti per ritrovarle nella dashboard Oggi.': 'Collect notes, checklists and ideas. Pin important notes to find them in Today.',
    'Avvia un timer di concentrazione per alternare lavoro e pause.': 'Start a focus timer to alternate work and breaks.',
    'Personalizza la barra laterale': 'Customize the sidebar',
    'Scegli quali pulsanti mostrare in Impostazioni → Barra laterale.': 'Choose which buttons to show in Settings → Sidebar.',
    'Apri nell’account': 'Open in account',
    'Puoi caricare PNG, SVG, WebP, GIF o JPEG (max 1 MB). Le immagini mantengono le proporzioni e la trasparenza originale.': 'Upload PNG, SVG, WebP, GIF or JPEG (up to 1 MB). Images keep their original proportions and transparency.',
    'Tutorial interattivo': 'Interactive tour', 'Esci dal tutorial': 'Exit tour', 'Fine': 'Done',
    'Raggruppa i servizi per progetto o per area, ad esempio Lavoro e Personale.': 'Group services by project or workspace, such as Work and Personal.',
    'Nel catalogo trovi chat, strumenti di lavoro e siti da aggiungere. Ogni servizio ha una sessione separata.': 'Find chats, work tools and sites in the catalog. Each service has a separate session.',
    'La dashboard riunisce appuntamenti, attività e messaggi non letti.': 'The dashboard brings together appointments, tasks and unread messages.',
    'Consulta le caselle collegate, filtra per account e apri il messaggio nella casella corretta.': 'Browse connected inboxes, filter by account and open each message in its own mailbox.',
    'Ritrova gli avvisi dei servizi anche dopo averli chiusi. Nelle impostazioni di un servizio puoi renderli prioritari.': 'Find service alerts after dismissing them. Enable priority notifications in a service’s settings.',
    'In Informazioni trovi la versione installata e puoi cercare aggiornamenti per Windows.': 'In About, see your installed version and check for Windows updates.',

    // ---- barra laterale e strumenti
    'Aree di lavoro': 'Workspaces', 'Tutti i servizi': 'All services', 'Nuova area di lavoro…': 'New workspace…',
    'Gestisci aree di lavoro': 'Manage workspaces', 'Gestisci aree di lavoro…': 'Manage workspaces…', 'Nuova area di lavoro': 'New workspace',
    'Nome (es. Lavoro, Personale)': 'Name (e.g. Work, Personal)', 'Aggiungi servizio (Ctrl+N)': 'Add service (Ctrl+N)',
    'Attività (Ctrl+T)': 'Tasks (Ctrl+T)', 'Centro notifiche (Ctrl+Shift+N)': 'Notification Center (Ctrl+Shift+N)',
    'Non disturbare (Ctrl+Shift+M)': 'Do Not Disturb (Ctrl+Shift+M)', 'Blocca (Ctrl+Shift+L)': 'Lock (Ctrl+Shift+L)',
    'Impostazioni (Ctrl+,)': 'Settings (Ctrl+,)', 'Non disturbare attivo – clic per disattivare (Ctrl+Shift+M)': 'Do Not Disturb is on – click to turn off (Ctrl+Shift+M)',
    'Attiva Non disturbare (Ctrl+Shift+M)': 'Turn on Do Not Disturb (Ctrl+Shift+M)', 'Notifiche disattivate': 'Notifications off',
    'Audio disattivato': 'Audio muted', 'Nuova attività': 'New activity', 'Servizi': 'Services',
    'Trova nella pagina…': 'Find in page…', 'Precedente (Shift+Invio)': 'Previous (Shift+Enter)', 'Successivo (Invio)': 'Next (Enter)', 'Chiudi (Esc)': 'Close (Esc)',

    // ---- stato del servizio e benvenuto
    'Il servizio si è chiuso inaspettatamente.': 'The service closed unexpectedly.', 'Errore di rete': 'Network error',
    'Il servizio non viene caricato e non riceve notifiche.': 'The service is not loaded and receives no notifications.',
    'Attiva servizio': 'Enable service', 'Impossibile caricare il servizio': "Couldn't load the service", 'Controlla la connessione.': 'Check your connection.',
    'Benvenuto in': 'Welcome to', 'Sfoglia tutti i servizi': 'Browse all services',
    "Tutte le tue chat, email e strumenti di lavoro in un'unica finestra. Ogni servizio ha la sua sessione isolata: puoi aggiungere anche più account dello stesso servizio.":
      'All your chats, email and work tools in one window. Every service has its own isolated session, so you can add several accounts of the same service.',

    // ---- notifiche e azioni
    'Hai un nuovo messaggio': 'You have a new message', 'Non disturbare attivato: notifiche silenziate': 'Do Not Disturb on: notifications silenced',
    'Non disturbare disattivato': 'Do Not Disturb off', 'Il servizio verrà eliminato insieme a cookie e dati di accesso salvati.': 'The service will be deleted along with its cookies and saved sign-ins.',
    'Verrai disconnesso: cookie, cache e archiviazione locale del servizio saranno eliminati.': "You'll be signed out: the service's cookies, cache and local storage will be deleted.",
    'Cancella dati': 'Clear data', 'Dati del servizio cancellati': 'Service data cleared',

    // ---- menu contestuale del servizio
    'Torna alla home': 'Go to home page', 'Disattiva notifiche': 'Turn off notifications', 'Attiva notifiche': 'Turn on notifications',
    'Riattiva audio': 'Unmute', 'Disattiva audio': 'Mute', 'Tema scuro forzato': 'Force dark theme', 'Iberna (libera memoria)': 'Hibernate (free memory)',
    'Risveglia': 'Wake up', 'Disattiva servizio': 'Disable service', 'Apri nel browser': 'Open in browser', 'Strumenti sviluppatore': 'Developer tools',
    'Cancella dati e disconnetti': 'Clear data and sign out', 'Rimuovi servizio': 'Remove service',

    // ---- catalogo
    'Cerca tra i servizi…': 'Search services…', 'Nessun servizio trovato.': 'No service found.', 'Sito personalizzato': 'Custom website',
    'Aggiungi come sito personalizzato': 'Add as a custom website', 'Aggiungi un servizio': 'Add a service',
    'Messaggi': 'Messaging', 'Social': 'Social', 'Lavoro': 'Work', 'Email': 'Email', 'Produttività': 'Productivity', 'Sviluppo': 'Development', 'AI': 'AI', 'Altro': 'Other',

    // ---- scheda del servizio
    'Scegli un colore': 'Pick a color', 'Immagine troppo grande (max 1 MB)': 'Image too large (max 1 MB)',
    'Sfumato': 'Gradient', 'Chiaro': 'Light', 'Scuro': 'Dark', 'Tenue': 'Soft', 'Bianco e nero': 'Black & white',
    'Icona del sito': 'Website icon', 'La tua immagine': 'Your image', 'Cambia…': 'Change…', 'Carica…': 'Upload…',
    'Colore originale del servizio': "Service's original color", 'Indirizzo (URL)': 'Address (URL)',
    "Inserisci l'indirizzo del tuo team o server.": 'Enter your team or server address.',
    'Puoi cambiarlo per usare un indirizzo diverso (es. workspace specifico).': 'You can change it to use a different address (e.g. a specific workspace).',
    "Le icone riempiono tutto lo squircle. Puoi caricare PNG, JPG, WEBP o SVG (max 1 MB); un'immagine quadrata di almeno 256 px è l'ideale.":
      'Icons fill the whole squircle. You can upload PNG, JPG, WEBP or SVG (max 1 MB); a square image of at least 256 px works best.',
    'Comportamento': 'Behavior', 'Servizio attivo': 'Service enabled', 'Se disattivato non viene caricato.': "When off, it isn't loaded.",
    'Notifiche': 'Notifications', 'Mostra le notifiche desktop di questo servizio.': "Show this service's desktop notifications.",
    'Silenzia suoni e chiamate del servizio.': "Silence the service's sounds and calls.", 'Mostra badge non letti': 'Show unread badge',
    'Includi nel totale': 'Include in total', "Conta i non letti nell'icona della barra delle applicazioni.": 'Count unread messages on the taskbar icon.',
    'Carica solo quando aperto': 'Load only when opened', 'Risparmia memoria: il servizio parte ibernato.': 'Saves memory: the service starts hibernated.',
    'Aspetto e avanzate': 'Appearance and advanced', 'Inverte i colori del sito (sperimentale).': "Inverts the site's colors (experimental).",
    'es. http://proxy:8080 oppure socks5://127.0.0.1:1080': 'e.g. http://proxy:8080 or socks5://127.0.0.1:1080', 'Vuoto = proxy di sistema.': 'Empty = system proxy.',
    'CSS personalizzato': 'Custom CSS', '/* es. nascondi banner */\n.banner { display: none !important; }': '/* e.g. hide a banner */\n.banner { display: none !important; }',
    'Inserisci un indirizzo valido (https://…)': 'Enter a valid address (https://…)', 'Aggiungi servizio': 'Add service',

    // ---- impostazioni
    'Impostazioni': 'Settings', 'Generale': 'General', 'Aspetto': 'Appearance', 'Sicurezza': 'Security', 'Scorciatoie': 'Shortcuts',
    'Sincronizzazione': 'Sync', 'Informazioni': 'About',
    'Italiano': 'Italian', 'Inglese (USA)': 'English (US)', 'Inglese (UK)': 'English (UK)', 'Tedesco': 'German', 'Francese': 'French',
    'Spagnolo': 'Spanish', 'Portoghese (BR)': 'Portuguese (BR)', 'Portoghese': 'Portuguese', 'Olandese': 'Dutch', 'Polacco': 'Polish',
    "Lingua dell'interfaccia": 'Interface language', 'Automatica (come Windows)': 'Automatic (same as Windows)',
    'Avvio': 'Startup', "Avvia all'accesso a Windows": 'Start when you sign in to Windows',
    "CONTROLLO. parte in background all'avvio del PC.": 'CONTROLLO. starts in the background when your PC starts.',
    'Avvia ridotto a icona': 'Start minimized', 'Finestra e area di notifica': 'Window and system tray',
    "Mostra icona nell'area di notifica": 'Show icon in the system tray', "Chiudi nell'area di notifica": 'Close to the system tray',
    "La X nasconde la finestra invece di chiudere l'app.": 'The X hides the window instead of quitting the app.',
    "Riduci nell'area di notifica": 'Minimize to the system tray', 'Controllo ortografico': 'Spell check', 'Prestazioni': 'Performance',
    'Mantieni attivi i servizi delle altre aree di lavoro': 'Keep services in other workspaces running',
    'Se disattivato, cambiando area i servizi nascosti vengono ibernati.': 'When off, hidden services are hibernated when you switch workspace.',
    'Accelerazione hardware': 'Hardware acceleration', 'Richiede il riavvio.': 'Requires a restart.',
    'Riavvia CONTROLLO. per applicare la modifica': 'Restart CONTROLLO. to apply the change',
    'Abilita notifiche': 'Enable notifications', 'Non disturbare': 'Do Not Disturb', 'Silenzia temporaneamente tutte le notifiche.': 'Temporarily silence all notifications.',
    'Mostra anteprima del messaggio': 'Show message preview', 'Se disattivato le notifiche non mostrano mittente e testo.': "When off, notifications don't show sender and text.",
    'Notifiche silenziose': 'Silent notifications', 'Nessun suono di sistema.': 'No system sound.', 'Centro notifiche': 'Notification Center',
    'Salva la cronologia delle notifiche': 'Keep notification history',
    'Le ritrovi nel Centro notifiche (Ctrl+Shift+N), anche quelle arrivate in Non disturbare. Restano solo su questo PC.':
      'Find them in the Notification Center (Ctrl+Shift+N), including those received during Do Not Disturb. They stay on this PC only.',
    'Conserva per': 'Keep for', '1 giorno': '1 day', '7 giorni': '7 days', '30 giorni': '30 days', '90 giorni': '90 days',
    'Svuota cronologia': 'Clear history', 'Badge sulla barra delle applicazioni': 'Taskbar badge',
    "Mostra il numero di messaggi non letti sull'icona.": 'Show the number of unread messages on the icon.',
    'Includi attività indirette': 'Include indirect activity', 'Es. canali con nuovi messaggi senza menzioni.': 'E.g. channels with new messages but no mentions.',
    'Le notifiche funzionano correttamente ✓': 'Notifications are working ✓', 'Invia notifica di prova': 'Send test notification',
    'Come il sistema': 'Same as system', 'Colore principale': 'Accent color', 'Barra laterale': 'Sidebar', 'Dimensione icone': 'Icon size',
    'Piccole': 'Small', 'Normali': 'Normal', 'Grandi': 'Large', 'Mostra i nomi dei servizi': 'Show service names',
    'Sposta su': 'Move up', 'Sposta giù': 'Move down', 'Nessun servizio ancora.': 'No services yet.',
    "Raggruppa i servizi (es. Lavoro / Personale) e passa da un gruppo all'altro con Ctrl+Alt+1…9.": 'Group your services (e.g. Work / Personal) and switch between groups with Ctrl+Alt+1…9.',
    'I servizi non verranno rimossi.': "Services won't be removed.",
    'Apri il servizio n.': 'Open service no.', 'Servizio successivo / precedente': 'Next / previous service', 'Ricerca rapida (servizi e comandi)': 'Quick search (services and commands)',
    'Ricarica servizio': 'Reload service', 'Trova nella pagina': 'Find in page', 'Home del servizio': 'Service home page', 'Indietro / Avanti': 'Back / Forward',
    'Mostra/nascondi attività': 'Show/hide tasks', 'Cambia area di lavoro': 'Switch workspace', 'Blocca': 'Lock', 'DevTools del servizio': 'Service DevTools',
    'Clic centrale su icona': 'Middle-click on icon', 'Schermo intero': 'Full screen', 'Scorciatoie da tastiera': 'Keyboard shortcuts',
    'Backup della configurazione': 'Configuration backup',
    'Esporta servizi, aree di lavoro, attività e impostazioni in un file JSON. Le sessioni di accesso (cookie) e la password di blocco non vengono esportate.':
      "Export services, workspaces, tasks and settings to a JSON file. Sign-in sessions (cookies) and the lock password aren't exported.",
    'Configurazione esportata': 'Configuration exported', 'Importare una configurazione?': 'Import a configuration?',
    'Servizi e aree di lavoro attuali verranno sostituiti.': 'Your current services and workspaces will be replaced.',
    'Tutti i tuoi servizi, un solo posto.': 'All your services, one place.',

    // ---- sicurezza
    'Nuova password (min. 4 caratteri)': 'New password (min. 4 characters)', 'Ripeti la nuova password': 'Repeat the new password',
    'Password attuale': 'Current password', 'Le password non coincidono.': "Passwords don't match.", 'Password di blocco salvata': 'Lock password saved',
    'Blocco rimosso': 'Lock removed', 'Blocco con password': 'Password lock',
    'Blocca CONTROLLO. per nascondere chat e email quando ti allontani. I servizi restano connessi e le notifiche arrivano senza anteprima.':
      'Lock CONTROLLO. to hide chats and email when you step away. Services stay connected and notifications arrive without a preview.',
    'Cambia password': 'Change password', 'Imposta password': 'Set password', 'Rimuovi blocco': 'Remove lock', 'Blocca ora': 'Lock now',
    'Blocco automatico': 'Auto-lock', 'Dopo un periodo di inattività del PC.': 'After a period of PC inactivity.',
    '1 minuto': '1 minute', '5 minuti': '5 minutes', '10 minuti': '10 minutes', '15 minuti': '15 minutes', '30 minuti': '30 minutes', '1 ora': '1 hour',
    "Blocca all'avvio": 'Lock at startup', 'Imposta prima una password di blocco': 'Set a lock password first',
    'CONTROLLO. è bloccato': 'CONTROLLO. is locked', 'Inserisci la password per sbloccare': 'Enter your password to unlock', 'Sblocca': 'Unlock',
    'Password errata': 'Wrong password', 'La password deve avere almeno 4 caratteri.': 'The password must be at least 4 characters.',
    'Password attuale errata.': 'Current password is wrong.',

    // ---- ricerca rapida
    'Disattiva Non disturbare': 'Turn off Do Not Disturb', 'Attiva Non disturbare': 'Turn on Do Not Disturb', 'Attività': 'Tasks',
    'Sincronizza ora': 'Sync now', 'Blocca CONTROLLO.': 'Lock CONTROLLO.', 'Ricarica servizio attivo': 'Reload active service',
    'Vai a un servizio o esegui un comando…': 'Go to a service or run a command…', '↑↓ per navigare': '↑↓ to navigate',
    'Invio per aprire': 'Enter to open', 'Esc per chiudere': 'Esc to close',

    // ---- attività
    'Nuova attività… (Invio)': 'New task… (Enter)', 'Modifica attività': 'Edit task', 'Nessuna attività. Annota qui le cose da fare mentre chatti.': 'No tasks. Jot down your to-dos here while you chat.',
    'Rimuovi completate': 'Remove completed',

    // ---- centro notifiche
    'Notifiche': 'Notifications', 'Cerca nelle notifiche…': 'Search notifications…', 'Segna tutte come lette': 'Mark all as read',
    'Svuotare la cronologia?': 'Clear history?', 'Tutte le notifiche salvate verranno eliminate.': 'All saved notifications will be deleted.',
    'Tutte': 'All', 'Da leggere': 'Unread', 'Nessuna notifica corrisponde ai filtri.': 'No notifications match the filters.',
    'Qui trovi tutte le notifiche dei tuoi servizi, anche quelle arrivate in "Non disturbare".': 'All your services\' notifications land here, including those received during "Do Not Disturb".',
    'La cronologia delle notifiche è disattivata (Impostazioni › Notifiche).': 'Notification history is off (Settings › Notifications).',
    'Apri nel servizio': 'Open in the service', 'Arrivata mentre le notifiche erano silenziate': 'Received while notifications were silenced',
    '• silenziata': '• silenced', 'Tutto letto': 'All read',

    // ---- sincronizzazione
    'Configurazione aggiornata, ricarico…': 'Configuration updated, reloading…', 'Sincronizzazione non riuscita': 'Sync failed',
    'Configurazione modificata su due PC': 'Configuration changed on two PCs',
    "Le modifiche fatte su questo PC dall'ultima sincronizzazione andranno perse.": 'Changes made on this PC since the last sync will be lost.',
    'Configurazione di questo PC inviata': "This PC's configuration was sent", 'Invio non riuscito': 'Sending failed',
    'Mantieni quella di questo PC': "Keep this PC's version", 'Sovrascrive la configurazione condivisa.': 'Overwrites the shared configuration.',
    'Sincronizzazione tra PC': 'Sync between PCs',
    'Tieni servizi, aree di lavoro, attività e impostazioni uguali su più computer. CONTROLLO. salva un file cifrato in una cartella sincronizzata (OneDrive, Google Drive, Dropbox o una cartella di rete) e lo legge dagli altri PC.':
      'Keep services, workspaces, tasks and settings the same on several computers. CONTROLLO. saves an encrypted file in a synced folder (OneDrive, Google Drive, Dropbox or a network folder) and reads it from your other PCs.',
    'Nessuna cartella scelta': 'No folder selected', 'Password di sincronizzazione (min. 8 caratteri)': 'Sync password (min. 8 characters)',
    'Ripeti la password': 'Repeat the password', 'Attiva sincronizzazione': 'Turn on sync', "Configurazione importata dall'altro PC, ricarico…": 'Configuration imported from the other PC, reloading…',
    'Sincronizzazione attiva': 'Sync is on', 'Scegli una cartella.': 'Choose a folder.', 'Trovata una configurazione esistente': 'Existing configuration found',
    'Usa quella (consigliato su un nuovo PC)': 'Use it (recommended on a new PC)',
    "I servizi di questo PC vengono sostituiti. Dovrai solo rifare l'accesso ai servizi.": "This PC's services are replaced. You'll only need to sign in to each service again.",
    'Sostituiscila con quella di questo PC': "Replace it with this PC's version", 'La configurazione condivisa viene sovrascritta.': 'The shared configuration is overwritten.',
    'Cartella condivisa': 'Shared folder', 'Scegli cartella…': 'Choose folder…',
    'Sugli altri PC scegli la stessa cartella (sincronizzata) e la stessa password.': 'On your other PCs, choose the same (synced) folder and the same password.',
    '✓ Sincronizzati: servizi, icone, aree di lavoro, attività, impostazioni.': '✓ Synced: services, icons, workspaces, tasks, settings.',
    '✗ Non sincronizzati: accessi ai servizi (vanno rifatti su ogni PC), password di blocco, cronologia notifiche, avvio con Windows e Non disturbare.':
      '✗ Not synced: service sign-ins (needed on each PC), lock password, notification history, start with Windows and Do Not Disturb.',
    'Il file è cifrato (AES-256): senza la password nessuno può leggerlo, nemmeno dal cloud.': 'The file is encrypted (AES-256): without the password nobody can read it, not even from the cloud.',
    "Configurazione aggiornata dall'altro PC, ricarico…": 'Configuration updated from the other PC, reloading…', 'Modifiche inviate': 'Changes sent',
    'Già tutto sincronizzato': 'Everything is already in sync', 'Problema di sincronizzazione': 'Sync problem',
    "Le modifiche vengono inviate automaticamente dopo pochi secondi; quelle fatte su altri PC vengono applicate all'avvio oppure ti viene chiesto se applicarle subito.":
      'Changes are sent automatically after a few seconds; changes made on other PCs are applied at startup, or you are asked whether to apply them right away.',
    'Disattivare la sincronizzazione?': 'Turn off sync?', 'Questo PC smetterà di inviare e ricevere modifiche. Il file nella cartella condivisa non viene eliminato.':
      "This PC will stop sending and receiving changes. The file in the shared folder isn't deleted.",
    'Sincronizzazione disattivata': 'Sync turned off',
    // errori restituiti dal processo principale
    'Cartella non trovata.': 'Folder not found.', 'La password deve avere almeno 8 caratteri.': 'The password must be at least 8 characters.',
    'Cifratura di sistema non disponibile su questo PC.': 'System encryption is not available on this PC.',
    'Password di sincronizzazione errata (o file danneggiato).': 'Wrong sync password (or damaged file).',
    'Il file di sincronizzazione non è valido.': 'The sync file is not valid.', 'Dati di sincronizzazione non validi.': 'Invalid sync data.',
    'Password non disponibile: riattiva la sincronizzazione.': 'Password not available: turn sync on again.', 'Sincronizzazione non attiva.': 'Sync is not on.',
    'Nessun file di sincronizzazione nella cartella.': 'No sync file in the folder.', 'File non valido: servizi mancanti.': 'Invalid file: services missing.',

    // ---- processo principale: menu, area di notifica, finestre
    'Nessun suggerimento': 'No suggestions', 'Apri link nel browser': 'Open link in browser', 'Copia indirizzo link': 'Copy link address',
    'Copia immagine': 'Copy image', 'Salva immagine con nome…': 'Save image as…', 'Ripeti': 'Redo', 'Taglia': 'Cut', 'Copia': 'Copy',
    'Incolla': 'Paste', 'Incolla senza formattazione': 'Paste without formatting', 'Seleziona tutto': 'Select all', 'Indietro': 'Back', 'Avanti': 'Forward',
    'Ispeziona elemento': 'Inspect element', 'Mostra CONTROLLO.': 'Show CONTROLLO.', 'Esci': 'Quit', 'Aggiungi servizio…': 'Add service…',
    'Ricerca rapida…': 'Quick search…', 'Impostazioni…': 'Settings…', 'Servizio successivo': 'Next service', 'Servizio precedente': 'Previous service',
    'Visualizza': 'View', 'Aumenta zoom': 'Zoom in', 'Aumenta zoom (=)': 'Zoom in (=)', 'Riduci zoom': 'Zoom out', 'Zoom predefinito': 'Actual size',
    'Strumenti sviluppatore del servizio': 'Service developer tools', 'Strumenti sviluppatore di CONTROLLO.': 'CONTROLLO. developer tools',
    'Ricarica CONTROLLO.': 'Reload CONTROLLO.', 'Aiuto': 'Help', 'Informazioni su CONTROLLO.': 'About CONTROLLO.',
    'Scegli la cartella di sincronizzazione (es. OneDrive)': 'Choose the sync folder (e.g. OneDrive)', 'Esporta configurazione': 'Export configuration',
    'Importa configurazione': 'Import configuration',
    // ---- vista affiancata, finestre separate, funzioni aggiuntive
    'Sempre in primo piano': 'Always on top', 'Riporta in CONTROLLO.': 'Move back to CONTROLLO.',
    'Chiudi vista affiancata': 'Close split view', 'Affianca al servizio aperto': 'Show side by side with the open service',
    'Riporta nella finestra principale': 'Move back to the main window', 'Apri in finestra separata': 'Open in a separate window',
    'Mostra finestra': 'Show window', 'Riporta qui': 'Move back here', 'Impossibile aprire la finestra': "Couldn't open the window",
    'Le notifiche e i messaggi non letti continuano ad arrivare qui.': 'Notifications and unread counts keep arriving here.',
    'Trascina per ridimensionare · doppio clic per centrare': 'Drag to resize · double-click to center',
    'Strumenti': 'Tools', 'Cerca servizi, notifiche, note, comandi…': 'Search services, notifications, notes, commands…',
    'Posta': 'Mail', 'Browser': 'Browser', 'Appunto rapido (da qualsiasi programma)': 'Quick capture (from any program)',
    // catalogo servizi
    'Tutti': 'All', 'Ufficio e documenti': 'Office & documents', 'Archiviazione': 'Cloud storage', 'Progetti': 'Projects',
    'Design': 'Design', 'Marketing e vendite': 'Marketing & sales', 'Assistenza clienti': 'Customer support',
    'Finanza e negozi': 'Finance & shops', 'Musica e video': 'Music & video', 'Notizie e lettura': 'News & reading',
    'Google Messaggi': 'Google Messages', 'Google Documenti': 'Google Docs', 'Google Fogli': 'Google Sheets',
    'Google Presentazioni': 'Google Slides', 'Google Traduttore': 'Google Translate', 'Calendario Outlook': 'Outlook Calendar',
    'Teams (personale)': 'Teams (personal)', 'Portale Azure': 'Azure Portal',
    // impostazioni › aspetto
    'Modalità': 'Mode', 'Chiara, scura o automatica come Windows.': 'Light, dark, or automatic like Windows.', 'Tavolozza': 'Palette',
    'Colori': 'Colors', 'Pulsanti, selezioni e indicatori.': 'Buttons, selections and indicators.', 'Colore secondario': 'Secondary color',
    'Usato nei gradienti.': 'Used in gradients.', 'Abbinato automaticamente al colore principale.': 'Automatically matched to the main color.',
    'Automatico': 'Automatic', 'Come la tavolozza': 'Same as the palette', 'Come le finestre (chiara/scura)': 'Same as windows (light/dark)',
    'Personalizzato': 'Custom', 'Posizione': 'Position', 'A sinistra': 'Left', 'A destra': 'Right', 'In alto': 'Top', "Rimpicciolisci le icone se non c'è spazio": 'Shrink icons when space runs out', 'Con tanti servizi le icone diventano più piccole, così restano tutte visibili senza scorrere.': 'With many services the icons get smaller so they all stay visible without scrolling.', 'In basso': 'Bottom', 'Come sopra': 'Same as above', 'Posizione su schermo verticale': 'Position on a vertical screen', 'Quando la finestra è più alta che larga (monitor ruotato). In alto o in basso lascia più spazio in larghezza ai servizi.': 'When the window is taller than it is wide (rotated monitor). Top or bottom leaves more width for your services.', 'Forma icone': 'Icon shape',
    'Squircle': 'Squircle', 'Quadrate arrotondate': 'Rounded squares', 'Rotonde': 'Round', 'Testo e dimensioni': 'Text and size',
    'Carattere': 'Font', 'Predefinito (Segoe UI)': 'Default (Segoe UI)', 'Bahnschrift – moderno': 'Bahnschrift – modern',
    'Calibri – compatto': 'Calibri – compact', 'Verdana – molto leggibile': 'Verdana – very readable', 'Georgia – con grazie': 'Georgia – serif',
    'Cascadia – monospazio': 'Cascadia – monospace', 'Dimensione dell\'interfaccia': 'Interface size',
    'Ingrandisce barre, menu e finestre di CONTROLLO. (non le pagine dei servizi: per quelle usa Ctrl + / Ctrl -).': 'Enlarges CONTROLLO.\'s bars, menus and windows (not the service pages: use Ctrl + / Ctrl - for those).',
    'Riduci le animazioni': 'Reduce motion', 'Niente transizioni ed effetti di movimento.': 'No transitions or motion effects.',
    'Ripristinare l\'aspetto predefinito?': 'Restore the default look?', 'Tema, colori, barra laterale e caratteri tornano come all\'inizio.': 'Theme, colors, sidebar and fonts go back to how they were at the start.',
    'Ripristina': 'Restore', 'Ripristina aspetto predefinito': 'Restore default look',
    'Grafite': 'Graphite', 'Oceano': 'Ocean', 'Foresta': 'Forest', 'Tramonto': 'Sunset', 'Rosa': 'Rose', 'Artico': 'Arctic', 'Nero assoluto': 'Pure black',
  };

  // testi con parti variabili: [espressione, sostituzione]
  const PATTERNS = [
    [/^(.+) è in una finestra separata$/, '$1 is in a separate window'],
    [/^Area di lavoro: Tutti i servizi$/, 'Workspace: All services'], [/^Area di lavoro: (.+)$/, 'Workspace: $1'],
    [/^Proxy non valido per (.+)$/, 'Invalid proxy for $1'], [/^Errore di rete \((.+)\)$/, 'Network error ($1)'],
    [/^(.+) è disattivato$/, '$1 is disabled'], [/^Caricamento di (.+)…$/, 'Loading $1…'],
    [/^L'area di lavoro "(.+)" non contiene ancora servizi\. Aggiungine uno o assegna quelli esistenti dalle impostazioni\.$/, 'The "$1" workspace has no services yet. Add one, or assign existing ones in Settings.'],
    [/^Nuovo messaggio su (.+)$/, 'New message on $1'], [/^(.+) ibernato: libera memoria finché non lo riapri$/, '$1 hibernated: memory is freed until you open it again'],
    [/^Rimuovere (.+)\?$/, 'Remove $1?'], [/^(.+) rimosso$/, '$1 removed'], [/^Cancellare i dati di (.+)\?$/, 'Clear data for $1?'],
    [/^(.+) aggiunto$/, '$1 added'], [/^Aggiungi (.+)$/, 'Add $1'], [/^Impostazioni di (.+)$/, '$1 settings'],
    [/^Area "(.+)" creata\. Aggiungi servizi dalle impostazioni o dalla scheda del servizio\.$/, 'Workspace "$1" created. Add services from Settings or from a service\'s settings.'],
    [/^(\d+) notifiche salvate$/, '$1 saved notifications'], [/^Notifica di prova da (.+) ✓$/, 'Test notification from $1 ✓'],
    [/^Servizi \((\d+)\)$/, 'Services ($1)'], [/^Eliminare "(.+)"\?$/, 'Delete "$1"?'], [/^Importati (\d+) servizi$/, 'Imported $1 services'],
    [/^Area: (.+)$/, 'Workspace: $1'], [/^(\d+) non letti$/, '$1 unread'], [/^(\d+) da fare$/, '$1 to do'],
    [/^Centro notifiche – (\d+) da leggere \(Ctrl\+Shift\+N\)$/, 'Notification Center – $1 unread (Ctrl+Shift+N)'],
    [/^(\d+) da leggere$/, '$1 unread'], [/^Conservate (\d+) giorni$/, 'Kept for $1 days'],
    [/^Configurazione modificata su (.+) \((.+)\)$/, 'Configuration changed on $1 ($2)'],
    [/^Hai fatto modifiche qui, ma anche (.+) ha aggiornato la configurazione \((.+)\)\. Quale vuoi tenere\?$/, 'You made changes here, but $1 also updated the configuration ($2). Which one do you want to keep?'],
    [/^Usa quella di (.+)$/, "Use $1's version"],
    [/^In questa cartella c'è già la configurazione di (.+?)(?: \((.+)\))? con (.+) servizi\.$/, 'This folder already has the configuration of $1 with $3 services.'],
    [/^Ultima sincronizzazione: (.+) · ultimo aggiornamento da (.+)$/, 'Last sync: $1 · last update from $2'], [/^Ultima sincronizzazione: mai$/, 'Last sync: never'],
    [/^Ultima sincronizzazione: (.+)$/, 'Last sync: $1'], [/^Scrittura non riuscita: (.+)$/, 'Write failed: $1'],
    [/^Zoom (\d+)%$/, 'Zoom $1%'], [/^Cerca tra (\d+) servizi…$/, 'Search $1 services…'], [/^Errore di avvio: ([\s\S]+)$/, 'Startup error: $1'],
    // processo principale
    [/^Aggiungi "(.+)" al dizionario$/, 'Add "$1" to dictionary'], [/^Cerca "(.+)" sul web$/, 'Search the web for "$1"'],
    [/^(.+): notifiche in pausa fino alle (.+)$/, '$1: notifications paused until $2'], [/^(.+): notifiche in pausa fino a domani alle (.+)$/, '$1: notifications paused until tomorrow at $2'],
    [/^(.+): notifiche riattivate$/, '$1: notifications resumed'], [/^Notifiche in pausa fino alle (.+)$/, 'Notifications paused until $1'],
    [/^Notifiche in pausa fino a domani alle (.+)$/, 'Notifications paused until tomorrow at $1'],
    [/^Servizio (\d+)$/, 'Service $1'], [/^Area (\d+)$/, 'Workspace $1'], [/^(\d+) messaggi non letti$/, '$1 unread messages'],
    [/^CONTROLLO\. – (\d+) non letti$/, 'CONTROLLO. – $1 unread'],
  ];
  const INNER = [[/\bun altro PC\b/g, 'another PC'], [/\baltro PC\b/g, 'other PC']];

  /** traduce un testo italiano in inglese (se non c'è traduzione restituisce il testo originale) */
  function tr(s) {
    if (typeof s !== 'string') return s;
    const key = s.trim();
    if (!key) return s;
    let out = Object.prototype.hasOwnProperty.call(EN, key) ? EN[key] : undefined;
    if (out === undefined) {
      for (const [re, rep] of PATTERNS) {
        if (re.test(key)) { out = key.replace(re, rep); break; }
      }
      if (out !== undefined) for (const [re, rep] of INNER) out = out.replace(re, rep);
    }
    if (out === undefined) return s;
    return s.replace(key, () => out);
  }

  /** le funzioni aggiuntive registrano qui le proprie traduzioni */
  function extend(dict = {}, patterns = []) {
    Object.assign(EN, dict);
    for (const p of patterns) if (Array.isArray(p) && p[0] instanceof RegExp) PATTERNS.unshift(p);
  }

  const api = { EN, PATTERNS, tr, extend };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.I18N_EN = api;
}(typeof window !== 'undefined' ? window : globalThis));
