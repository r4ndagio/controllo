<div align="center">

<img src="docs/logo.png" alt="CONTROLLO. logo" width="128" height="128">

# CONTROLLO.

**Your operations center: chats, email, calendar, browser, notes and AI in one desktop app.**
WhatsApp, Telegram, Gmail, Slack, Teams, Discord, Notion and 140+ more, side by side, each in its own private session.

![Version](https://img.shields.io/badge/version-1.6.1-6d5dfc?style=flat)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat&logo=windows11&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-coming%20soon-lightgrey?style=flat&logo=apple&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat&logo=electron&logoColor=white)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20Italiano-a855f7?style=flat)
![No telemetry](https://img.shields.io/badge/telemetry-none-10b981?style=flat)
[![License: MIT](https://img.shields.io/badge/license-MIT-f59e0b?style=flat)](LICENSE)

[![Download for Windows](https://img.shields.io/badge/DOWNLOAD-CONTROLLO._for_Windows-6d5dfc?style=for-the-badge&logo=windows11&logoColor=white)](https://github.com/r4ndagio/controllo/releases/latest)

</div>

## Contents

- [Highlights](#highlights)
- [Features](#features)
  - [Services and accounts](#services-and-accounts) · [Notifications](#notifications) · [Icons](#icons)
  - [Today dashboard and calendar](#today-dashboard-and-calendar) · [Interactive tour](#interactive-tour) · [Mail](#mail)
  - [Built-in browser and ad blocker](#built-in-browser-and-ad-blocker) · [AI assistant](#ai-assistant) · [Productivity](#productivity)
  - [Organize](#organize) · [Sync between PCs](#sync-between-pcs) · [Privacy and security](#privacy-and-security) · [Everything else](#everything-else)
- [Supported services](#supported-services)
- [Install](#install)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Is it safe?](#is-it-safe) · [FAQ](#faq)
- [Roadmap](#roadmap)
- [Build from source](#build-from-source) · [Project layout](#project-layout)
- [Credits](#credits) · [License](#license)

CONTROLLO. puts every messaging, email and productivity web app you use in a single window, with a sidebar to jump
between them, one place for all your notifications and one badge for everything you haven't read yet. Every service
runs in its own isolated, persistent session, so you can sign in to **two WhatsApp numbers, three Gmail accounts and
a couple of Slack workspaces at the same time**, without them ever seeing each other.

It is a modern take on the "all-in-one messenger" idea (Franz, Ferdium, Rambox): fast, private by design, with no
account to create, no subscription and no telemetry.

> 📸 Screenshots are coming soon.

## Highlights

- 🧭 **A real cockpit**: the **Today** dashboard with your agenda, unread messages, tasks, notifications and widgets.
- 📬 **Built-in mail client** (IMAP/SMTP) and a fast **built-in browser** with an aggressive, adjustable **ad blocker** (popups and YouTube ads included).
- 🤖 **AI assistant** with your API key (Claude, OpenAI, Gemini, Grok) or your existing subscription (Claude Code, Codex, Gemini CLI).
- 📝 **Notes, quick capture from any app, clipboard history and Focus/Pomodoro**, all one shortcut away; **universal search** with Ctrl+K.
- 🪟 **Split view** for two services side by side, and **separate windows** for any service.
- 🧩 **140+ services ready to go**, plus any website you want and self-hosted servers (Mattermost, Rocket.Chat, Nextcloud, Jira…).
- 👥 **True multi-account**: every service has its own sandboxed session.
- 🔔 **Native notifications** with the service's own logo, and a **Notification Center** that keeps them all, even the ones you missed in Do Not Disturb.
- 🎨 **Beautiful, sharp icons** in six styles and any color, or upload your own.
- 🔄 **Encrypted sync between PCs** through the cloud folder you already use (OneDrive, Google Drive, Dropbox).
- 🔒 **Password lock**, auto-lock when you step away, and hidden previews while locked.
- 🌍 **English and Italian** interface, light and dark themes.

## Features

### Services and accounts

- **Catalog** of 140+ services in 18 categories (messaging, email, meetings, productivity, office, cloud storage, projects, AI, social, design, development, marketing, customer support, finance, media, news, tools), with search and category filters.
- **Custom websites**: add any address as a service; self-hosted apps ask for your own server URL.
- **Isolated sessions**: cookies and storage are separate for every service you add, and persist across restarts.
- **Per-service settings**: name, address, icon and color, zoom, mute audio, forced dark theme, custom CSS, proxy.
- **Hibernation**: load a service only when you open it, or hibernate it from the right-click menu to free memory. Services set to "load only when opened" hibernate on their own after 30 minutes in the background.
- **Sidebar**: drag services to reorder them and middle-click to reload. Use **Settings → Sidebar** to choose which built-in buttons to show, including Settings and the update indicator. Use `Ctrl+,` or right-click the sidebar to restore hidden buttons.
- **Password managers**: connect **1Password**, **Bitwarden** or **Passbolt** (through their official command-line tools). A key appears in the sign-in fields of every service: click it, or right-click › *Fill with password manager*, pick the item and CONTROLLO. fills user name, password and, when present, the 2FA code. Items for the current site come first; filling an item of another site asks for confirmation. Passwords are never stored in CONTROLLO. and never reach its interface (*Settings › Password manager*).

### Notifications

- Web notifications from your services become **native Windows notifications**, headed by CONTROLLO. and showing the **service's logo** at full resolution. Click one to jump straight to that chat.
- **Unread badges** on each service, a total on the taskbar icon, and a dot on the system tray icon.
- **Notification Center** (`Ctrl+Shift+N`): the history of every notification, grouped by day, with full-text search (matches are highlighted), filters per service and an *Unread* view. Suppressed notifications are kept and marked *silenced*. History stays on your PC, for 1 to 90 days.
- **Do Not Disturb** in one click (`Ctrl+Shift+M`), per-service notification switches, silent notifications, and an option to hide sender and text. Mark a service as a priority to receive its enabled notifications during Do Not Disturb.
- **Notification rules** (*Settings › Notifications › Rules*): **VIP contacts** and **important keywords** break through Do Not Disturb and paused services, while **muted words** keep matching notifications off your screen. Rule matches are labeled in the Notification Center.
- **Pause a service**: right-click its icon and choose **Pause notifications for 1 hour** or **until 8:00 AM**. The icon shows when notifications resume, and missed notifications stay in the Notification Center.

### Icons

- Every service in the catalog comes with a **vector logo**, so icons stay crisp at any size: in the sidebar, in the catalog and in Windows notifications.
- Pick a **style** for each service: *Color*, *Gradient*, *Light*, *Dark*, *Soft* or *Black & white*, all filling the whole squircle.
- Choose the **original brand color**, one of the presets, or any color you like.
- Prefer the original? Use the **website icon**, or **upload your own** image (PNG, JPG, WEBP or SVG).
- Custom websites get the same styles with their initial. Website icons and uploaded images keep their proportions and original transparency.

### Today dashboard and calendar

- **Daily overview** with shortcuts to remaining events, unread messages and open tasks. Pin up to three tasks as priorities, save work links and open Focus, Notes, Unified inbox or Clipboard from the quick actions widget.

- **Today** (`Ctrl+Shift+O`): a greeting, your **upcoming meetings** with a countdown and a **Join** button (Meet, Teams, Zoom, Webex…), unread messages per service, tasks, the latest notifications and every widget, in a layout you can rearrange.
- **Calendar**: connect Google, Outlook or iCloud calendars with their private ICS link (no account permissions needed). Recurring events, reminders before meetings, optional **Do Not Disturb during meetings**. Calendar links are stored encrypted on your PC.
- **Widgets**: world clocks, weather (open-meteo), system status (CPU, RAM, battery, network), Focus, pinned notes, AI summary, blocked ads.

### Interactive tour

- The **Interactive tour** opens automatically on first use and highlights the relevant sidebar buttons and controls across ten steps. Choose **Do not show at startup** to skip future automatic launches. Open it again from the welcome screen, About or `Ctrl+K`.

### Mail

- **Unified inbox** combines synced inbox messages from enabled, configured mail accounts. Switch between all accounts or a single mailbox, filter unread mail and read messages alongside the list. Open the original account to reply or manage the message.

- A built-in **IMAP/SMTP client**, added like any other service (one service per account): folders, threads list, search, read, reply, forward, attachments, drafts, formatted signatures (several per account, with links and logo, default for new mail and for replies, switchable while writing), push for new mail with IMAP IDLE.
- **Multi-select**: hover a message to show its checkbox, or use `Ctrl`+click, `Shift`+click, `X` and `Ctrl+A`. Then mark as read or unread, star, archive, move or delete all selected messages at once.
- **Sign in with Google** through your browser: no passwords, no app passwords. Your Google calendars can be picked directly too (*Settings › Account e accessi*).
- Presets for Gmail, iCloud, Yahoo, Libero, Virgilio, Aruba and any custom server (app passwords). HTML mail is shown in a sandbox with **remote images blocked** until you allow them. Passwords are encrypted on your PC and never reach the interface.

### Built-in browser and ad blocker

- A fast **tabbed browser** as a service: omnibox with local suggestions, bookmarks (with bar and folders), history, downloads, find in page, per-site zoom, tab restore, and **automatic tab sleeping** to save memory.
- **Import** bookmarks and history from Chrome, Edge, Brave, Opera, Vivaldi and Firefox (cookies from Firefox only: Chromium browsers protect them so no other app can read them).
- **Ad blocker** with four levels (Off, Standard, Aggressive, Max) using uBlock Origin–compatible lists: ads, trackers, cookie banners, annoyances, **popups and unwanted new tabs**, and **YouTube video ads**. Per-site allowlist, statistics, optional blocking inside your services too.

### AI assistant

- Chat panel (`Ctrl+Shift+A`) with **Claude, OpenAI, Gemini or Grok** via your API key, or your **subscription** through the official command-line tools you already have (Claude Code, Codex, Gemini CLI).
- **"What did I miss?"**: a summary of your unread notifications with action items, also as a Today widget. CONTROLLO. asks for your consent before sending any notification text to an AI provider.
- **AI actions on mail and notifications**: use the ✨ button in a message, or next to a notification in the Notification Center, to **create tasks** (with due dates when the message mentions them) or **suggest a reply**. You review and edit everything before it is saved or sent; mail replies open in the composer.
- Keys are encrypted on your PC; chat history stays on this PC.

### Productivity

- **Notes** (`Ctrl+Shift+E`): Markdown notes with live preview, checklists, pinning and colors, synced between your PCs; turn lines into tasks.
- **Quick capture** (`Ctrl+Alt+Space`, from **any** program): a tiny window to save a task or a note without leaving what you're doing.
- **Clipboard history** (`Ctrl+Shift+V`): your last 50 copies (text and images), searchable and pinnable; never synced, paused while locked.
- **Focus / Pomodoro** (`Ctrl+Shift+F`): a timer that turns on Do Not Disturb and shows you what arrived when it ends.
- **Universal search** (`Ctrl+K`): services, commands, notifications, tasks, notes, mail, bookmarks, history, clipboard and events in one box.

### Organize

- **Workspaces**: group services (Work, Personal…) and switch with `Ctrl+Alt+1…9`. Services in other workspaces can keep running or hibernate.
- **Split view**: right-click a service › *Show side by side* to see two services at once, with a draggable divider.
- **Separate windows**: right-click › *Open in a separate window* (optionally always on top); notifications and unread counts keep flowing into CONTROLLO.
- **Tasks**: a side panel to jot down to-dos while you chat (`Ctrl+T`).
- **Find in page** (`Ctrl+F`), spell check in 10 languages, zoom per service.

### Sync between PCs

Keep the same setup on your desktop and your laptop. CONTROLLO. writes one encrypted file into a folder that is
already synced by your cloud (OneDrive is detected automatically) and reads it on your other PCs:

1. On the first PC: *Settings › Sync*, choose the folder, pick a password, turn it on.
2. On the second PC: choose the same folder and the same password, then **Use it**.
3. From then on, changes are sent a few seconds after you make them. Changes from other PCs are applied at startup,
   or you're asked whether to apply them right away. If both PCs changed, you choose which version to keep.

**Synced:** services, icons, workspaces, tasks and settings.
**Not synced:** sign-ins to the services (you sign in once on each PC), the lock password, notification history,
start with Windows and Do Not Disturb.

### Privacy and security

- **Password lock** (`Ctrl+Shift+L`), auto-lock after 1 minute to 1 hour of inactivity, optional lock at startup. While locked, notifications arrive without a preview.
- **Backup and restore** your configuration to a JSON file.
- See [Is it safe?](#is-it-safe) for how your data is handled.

### Everything else

- Start with Windows (minimized to the tray), close or minimize to the tray.
- Light, dark or system theme, 8 color palettes (including pure black), main and secondary accent colors, sidebar color and position (left, right, top or bottom), with a separate position for **vertical screens** (top by default: side panels then open over the page instead of squeezing it), icon size and shape (icons shrink automatically when many services do not fit), optional service names, font choice, interface size (90–160%), reduced motion.
- Hardware acceleration switch, developer tools for each service.

## Supported services

| Category | Services |
|---|---|
| **Messaging** | WhatsApp · Telegram · Messenger · Discord · Element |
| **Email** | Gmail · Outlook · Outlook 365 · Proton Mail |
| **Work** | Slack · Microsoft Teams · Google Chat · Google Meet · Mattermost¹ · Rocket.Chat¹ · Nextcloud Talk¹ · Zulip¹ |
| **Productivity** | Google Calendar · Google Drive · Notion · Trello · Asana · Todoist · ClickUp |
| **Social** | Instagram · LinkedIn · X |
| **Development** | GitHub · GitLab · Jira¹ |
| **AI** | Claude · ChatGPT |
| **Anything else** | Any website, as a custom service |

¹ Self-hosted or team-specific: you enter your own server or team address.

## Install

1. Download **`CONTROLLO-Setup-<version>.exe`** from the [latest release](https://github.com/r4ndagio/controllo/releases/latest).
2. Run it and pick where to install. It installs for your user only, no administrator rights needed.
3. Windows SmartScreen may warn you because the installer isn't code-signed yet: click **More info → Run anyway**.

**Updating:** install the new version over the old one. Your services, sign-ins and settings are kept.
Starting with version 1.4.1, the installed app checks GitHub at startup and every four hours for a newer stable release.
On Windows, **Settings → About → Check for updates** shows the last check. When a verified installer is available,
choose **Update now** from the prompt or use the download icon in the sidebar. CONTROLLO downloads the installer,
checks its SHA-256 against GitHub's release metadata, and restarts after installation. You can also open the official
release page for a manual update. If you have version 1.4.0 or earlier, install the latest release manually to enable
update notifications.

**Uninstalling:** *Settings › Apps › Installed apps › CONTROLLO › Uninstall*. Your data stays in `%APPDATA%\CONTROLLO`
unless you delete that folder.

Requirements: Windows 10 or 11, 64-bit. A macOS version is planned.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+1` … `Ctrl+9` | Open service 1–9 |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous service |
| `Ctrl+K` | Quick search (services and commands) |
| `Ctrl+N` | Add a service |
| `Ctrl+R` | Reload the service |
| `Ctrl+Shift+H` | Service home page |
| `Alt+←` / `Alt+→` | Back / forward |
| `Ctrl+F` | Find in page |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | Zoom in / out / reset |
| `Ctrl+Shift+N` | Notification Center |
| `Ctrl+T` | Tasks |
| `Ctrl+Alt+0` … `Ctrl+Alt+9` | Switch workspace (0 = all services) |
| `Ctrl+Shift+M` | Do Not Disturb |
| `Ctrl+Shift+L` | Lock |
| `Ctrl+,` | Settings |
| `Ctrl+Shift+I` | Developer tools of the service |
| `F11` | Full screen |

## Is it safe?

A fair question for an app that holds your chats and email. You don't have to take it on trust:

- **No account, no server, no telemetry.** CONTROLLO. has no backend. Nothing about you or your usage is collected or sent anywhere.
- **Network.** Apart from the services you add (which talk to their own servers, exactly as in a browser), the app contacts only:
  - `api.github.com`, to check for CONTROLLO updates;
  - `t3.gstatic.com` (Google's favicon service), to fetch the icon of a website when you choose the *Website icon* style or add a custom site;
  - Google's dictionary download servers, the first time you enable spell check for a language (built into Chromium/Electron);
  - only if you use the related feature: your calendar's ICS link, `open-meteo.com` (the city you pick for the weather), the ad-block filter lists (EasyList, uBlock Origin lists on GitHub/CDNs, refreshed daily), your mail server (IMAP/SMTP), and the AI provider you connect (Anthropic, OpenAI, Google, xAI — or their official CLI tools, which talk to their own servers).
- **Keys and passwords** (AI keys, mail passwords, calendar links, sync password) are encrypted with Windows DPAPI in the main process and never shown back to the interface.
- **Isolation.** Each service runs in a sandboxed web view with context isolation and no access to your files or to Node.js. Services can't see each other's cookies or storage.
- **Your data stays on your PC** in `%APPDATA%\CONTROLLO`: the configuration, the notification history and each service's session.
- **Lock password** is stored only as a salted PBKDF2 hash (150,000 iterations), checked in the main process, with a delay after each wrong attempt.
- **Sync** never goes through a server of ours: the file is written to the folder you choose and encrypted with **AES-256-GCM**, using a key derived from your password with scrypt. The password is kept on your PC encrypted by Windows (DPAPI) for your user only. Without it the file is unreadable, even to someone with access to your cloud.
- **Source available.** Every line is in this repository: read it, and build it yourself (see below).

## FAQ

**Google says "This browser or app may not be secure" when I sign in.**
CONTROLLO. presents itself to Google's sign-in page as a regular desktop browser and leaves sign-in pages untouched
(since 1.7.0 this also fixes Gemini and other Google services). If Google still blocks it, sign in again after a few
minutes, or use *Open in browser* from the service's right-click menu.

**The first notification after installing didn't appear.**
Windows uses the very first notification from a new app to register it. From the second one on, they show up normally.

**Why is it 100+ MB?**
Like every Electron app, CONTROLLO. ships its own copy of Chromium, the engine behind Chrome. That is what makes
WhatsApp, Teams and Google work exactly as they do in Chrome. The app's own code is under 1 MB.

**Does it use a lot of memory?**
Each open service is like a browser tab. Use *Load only when opened* and *Hibernate* for services you check rarely,
and turn off *Keep services in other workspaces running* to hibernate everything outside the current workspace.

**Can I use it in Italian?**
Yes. The interface follows the Windows language automatically (Italian on Italian Windows, English otherwise); you can
change it in *Settings › General › Interface language*.

## Roadmap

- [ ] macOS version
- [ ] Signed installer (no more SmartScreen warning)
- [ ] Scheduled focus hours
- [ ] Quick replies and text snippets

Have an idea? [Open an issue](https://github.com/r4ndagio/controllo/issues).

## Build from source

Requirements: [Node.js](https://nodejs.org/) 20 or later.

```powershell
npm install
npm start
```

If `npm install` doesn't download the Electron binary, run `node node_modules\electron\install.js`.

| Command | What it does |
|---|---|
| `npm start` | Run the app in development |
| `npm run check` | Syntax check of every source file |
| `npm run dist` | Build the Windows installer (NSIS) into `dist\` |
| `npm run brand-icons` | Regenerate the vector service icons |
| `npm run icon` | Regenerate the app icon |

Maintainers can build and publish installers with the [Windows release workflow](docs/RELEASING.md).

Run with a separate test profile, without touching your own data:

```powershell
$env:CONTROLLO_USER_DATA = "$env:TEMP\controllo-test"; npm start
```

### Project layout

```
src/main/main.js             main process: window, tray, menus, sessions, notifications, security
src/main/preload.js          safe API exposed to the interface
src/main/service-preload.js  injected into services: notifications, unread counts, styles
src/main/sync.js             encrypted sync between PCs through a shared folder
src/main/store.js            atomic JSON storage (%APPDATA%\CONTROLLO\controllo.json)
src/main/icon.js             app logo, drawn in code
src/renderer/                interface (vanilla HTML/CSS/JS, no build step)
src/renderer/i18n*.js        English translation and language switching
src/renderer/brand-icons.js  vector service logos (generated)
src/main/features/           main-process part of each feature (mail, AI, browser, adblock, today, notes…)
src/renderer/features/       interface part of each feature, loaded automatically
scripts/                     syntax check, icon generators and the build hook that names the executable
```

Want to add a feature? Each one is a self-contained module: see [docs/FEATURES.md](docs/FEATURES.md).

## Credits

- Service logos from [Simple Icons](https://simpleicons.org/) (CC0). Unread counting rules are inspired by the open-source [Franz](https://github.com/meetfranz) recipes.
- Built with [Electron](https://www.electronjs.org/) and packaged with [electron-builder](https://www.electron.build/).

All product names, logos and brands are property of their respective owners. CONTROLLO. is an independent project and
is not affiliated with, endorsed by or sponsored by any of the services it can display.

## License

CONTROLLO. is released under the [MIT License](LICENSE): you can use, copy, modify and distribute it freely, as long
as the copyright notice is kept. The service logos are not covered by this license and belong to their owners.
