# CONTROLLO.

**Tutte le tue chat, email e strumenti di lavoro in un'unica app desktop.**

WhatsApp, Telegram, Gmail, Slack, Teams, Outlook, Discord, Notion e altri 25+ servizi, ognuno con la propria sessione isolata, in una sola finestra. Notifiche unificate, badge dei non letti, aree di lavoro, blocco con password e sincronizzazione cifrata tra più PC.

Costruita con [Electron](https://www.electronjs.org/), senza framework né build step per l'interfaccia.

---

## Download

Scarica l'installer per Windows dalla pagina [**Releases**](../../releases/latest) ed eseguilo.

> L'installer non è firmato digitalmente: Windows SmartScreen può mostrare un avviso. Clicca **Ulteriori informazioni → Esegui comunque**.

Aggiornare = installare la nuova versione sopra quella vecchia. Servizi, accessi e impostazioni restano (sono salvati in `%APPDATA%\CONTROLLO`).

## Funzionalità

| | |
|---|---|
| **30+ servizi** | WhatsApp, Telegram, Signal, Slack, Teams, Discord, Messenger, Instagram, Gmail, Outlook, Calendar, Notion, Trello… più siti personalizzati e self-hosted (Mattermost, Rocket.Chat, Nextcloud, Jira) |
| **Multi-account** | Ogni servizio ha una sessione isolata e persistente: aggiungi più account dello stesso servizio |
| **Non letti** | Badge per servizio, totale sull'icona della barra delle applicazioni e nell'area di notifica |
| **Notifiche native** | Le notifiche web diventano notifiche di Windows con il logo del servizio; un clic apre la chat |
| **Centro notifiche** | Cronologia di tutte le notifiche (anche quelle arrivate in *Non disturbare*), con ricerca e filtri — `Ctrl+Shift+N` |
| **Sincronizzazione** | Servizi, aree di lavoro, attività e impostazioni uguali su più PC tramite un file cifrato (AES-256-GCM) in OneDrive, Google Drive, Dropbox o una cartella di rete |
| **Non disturbare** | Silenzia tutto con un clic — `Ctrl+Shift+M` |
| **Aree di lavoro** | Raggruppa i servizi (Lavoro, Personale…) — `Ctrl+Alt+1…9` |
| **Blocco** | Password (PBKDF2), blocco manuale, automatico per inattività o all'avvio |
| **Ibernazione** | Servizi caricati solo quando servono per risparmiare memoria |
| **Attività** | Pannello laterale per le cose da fare — `Ctrl+T` |
| **Ricerca rapida** | Vai a un servizio o esegui un comando — `Ctrl+K` |
| **Per servizio** | Nome, URL, icona e colore, zoom, audio, tema scuro forzato, CSS personalizzato, proxy |
| **Altro** | Controllo ortografico, Trova nella pagina, riordino con trascinamento, avvio con Windows, tema chiaro/scuro, backup e ripristino |

## Sviluppo

Requisiti: [Node.js](https://nodejs.org/) 20 o superiore.

```powershell
npm install
npm start
```

Se `npm install` non scarica il binario di Electron: `node node_modules\electron\install.js`.

| Comando | Cosa fa |
|---|---|
| `npm start` | Avvia l'app in sviluppo |
| `npm run check` | Controllo della sintassi di tutti i file |
| `npm run dist` | Crea l'installer Windows (NSIS) in `dist\` |

Per provare con un profilo separato (senza toccare i tuoi dati):

```powershell
$env:CONTROLLO_USER_DATA = "$env:TEMP\controllo-test"; npm start
```

### Struttura

```
src/main/main.js             processo principale: finestra, tray, menu, sessioni, notifiche, sicurezza
src/main/preload.js          API sicura esposta all'interfaccia
src/main/service-preload.js  iniettato nei servizi: notifiche, conteggio non letti, stili
src/main/sync.js             sincronizzazione cifrata tra PC tramite cartella condivisa
src/main/store.js            salvataggio JSON atomico (%APPDATA%\CONTROLLO\controllo.json)
src/main/icon.js             logo generato via codice
src/renderer/                interfaccia (HTML/CSS/JS vanilla)
scripts/make-icon.js         genera build/icon.png
scripts/sign.js              imposta il nome "CONTROLLO." nell'eseguibile (intestazione delle notifiche)
```

### Sicurezza

- I servizi girano in webview isolate (`contextIsolation`, `sandbox`, nessun accesso a Node).
- L'interfaccia può scrivere solo un insieme limitato di chiavi di configurazione; la password di blocco è gestita solo dal processo principale.
- La password di sincronizzazione è conservata cifrata con le API di sistema (DPAPI).

## Note

Il conteggio dei non letti di alcuni servizi riprende le regole delle *recipe* open source di Franz.
