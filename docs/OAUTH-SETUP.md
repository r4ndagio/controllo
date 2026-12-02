# Sign in with Google and Microsoft (OAuth setup)

CONTROLLO. can sign in to your Google and Microsoft accounts **through your own browser**, the same secure way
Thunderbird or Outlook do. That enables:

- **Mail without passwords**: Gmail, Outlook.com/Hotmail and Microsoft 365 in the built-in mail client
  (Outlook personal accounts *only* work this way: Microsoft no longer accepts passwords for IMAP).
- **Calendars without ICS links**: pick your Google or Outlook calendars directly.

**This guide is for whoever builds and publishes CONTROLLO.** End users never see any of this: in the released app they
just click *Sign in with Google / Microsoft*, choose their account in the browser and they're done.

Google and Microsoft require every app that signs users in to be registered with its own **OAuth client ID**. The
maintainer creates these once, and the build embeds them in the installer (they are **not** committed to the repository):

```powershell
$env:CONTROLLO_GOOGLE_CLIENT_ID = "…apps.googleusercontent.com"
$env:CONTROLLO_GOOGLE_CLIENT_SECRET = "…"
$env:CONTROLLO_MS_CLIENT_ID = "…"
npm run dist
```

`npm run dist` writes them to `src/main/oauth-clients.json` (git-ignored) before packaging. A provider without a client
ID simply doesn't show its sign-in button. For desktop apps these values are not confidential (they ship inside every
installer, like Thunderbird's), but keep them out of the repository so forks register their own.

> You only need the providers you want to offer. Skip Microsoft if you only offer Google, and vice versa.

---

## Google (Gmail and Google Calendar)

1. Open **[Google Cloud Console](https://console.cloud.google.com/)** and sign in with your Google account.
2. **Create a project**: project picker at the top › **New project** › name it `CONTROLLO` › **Create**. Make sure it is selected.
3. **Enable the Calendar API** (only for calendars): **APIs & Services › Library** › search *Google Calendar API* › **Enable**.
   Gmail over IMAP needs no API to enable.
4. **Configure the consent screen**: **Google Auth Platform** (or *APIs & Services › OAuth consent screen*) › **Get started**:
   - App name: `CONTROLLO.` · User support email: your email › **Next**
   - Audience: **External** › **Next**
   - Contact information: your email › **Next** › agree › **Create**
5. **Add the scopes**: **Data access** › **Add or remove scopes** › paste these in *Manually add scopes* › **Add to table** › **Update** › **Save**:
   ```
   https://mail.google.com/
   https://www.googleapis.com/auth/calendar.readonly
   openid
   email
   ```
6. **Add yourself as a test user**: **Audience** › *Test users* › **Add users** › your Gmail address(es) › **Save**.
7. **Create the client**: **Clients** › **Create client** › Application type **Desktop app** › name `CONTROLLO. desktop` › **Create**.
   Copy the **Client ID** and the **Client secret**.
   (For desktop apps Google's "secret" is not really secret: it's fine for it to live on your PC.)
8. Set `CONTROLLO_GOOGLE_CLIENT_ID` and `CONTROLLO_GOOGLE_CLIENT_SECRET` and run `npm run dist` (see above).

**Publishing to everyone — Google's rules:**
- While the app is in *Testing*, only the test users you list can sign in, and their sign-in expires after **7 days**.
- **Audience › Publish app** makes it available to any Google account. Until Google verifies the app, users see an
  *"unverified app"* warning and the app is limited to **100 users**.
- To remove the warning and the limit, submit the app for **verification** (*Verification centre*). You'll need a homepage,
  a privacy policy and a verified domain. `calendar.readonly` is a *sensitive* scope (verification only);
  `https://mail.google.com/` (Gmail over IMAP) is a *restricted* scope, which also requires a yearly third-party security
  assessment (CASA). If that's too much, offer Google sign-in for the calendar only and keep Gmail as the web service.

---

## Microsoft (Outlook.com, Hotmail, Microsoft 365)

You need access to the **Microsoft Entra admin center**. With a work/school account that's usually available. With a
personal Outlook/Hotmail account, create a **free Azure account** first (azure.microsoft.com › *Try Azure for free*; you
won't be charged for this), which gives you a directory where you can register apps.

1. Open **[Microsoft Entra admin center](https://entra.microsoft.com/)** › **Applications › App registrations** › **New registration**.
2. Fill in:
   - Name: `CONTROLLO.`
   - Supported account types: **Accounts in any organizational directory and personal Microsoft accounts**
   - Redirect URI: platform **Public client/native (mobile & desktop)**, value `http://localhost`
   › **Register**.
3. Copy the **Application (client) ID** from the *Overview* page.
4. **Authentication** › *Advanced settings* › **Allow public client flows: Yes** › **Save**.
5. **API permissions** › **Add a permission**:
   - **Microsoft Graph** › *Delegated* › `offline_access`, `openid`, `email`, `Calendars.Read`
   - **APIs my organization uses** › search *Office 365 Exchange Online* › *Delegated* › `IMAP.AccessAsUser.All`, `SMTP.Send`
   › **Add permissions**. (No admin consent is needed for personal accounts.)
6. No client secret: CONTROLLO. uses PKCE, the method Microsoft recommends for desktop apps.
7. Set `CONTROLLO_MS_CLIENT_ID` and run `npm run dist`. For a public release, also complete **Branding & properties ›
   Publisher verification** (needs a Microsoft Partner account) so users see a verified publisher instead of "unverified".

**Microsoft 365 work accounts:** your company may require an administrator to approve the app. If you see *"Need admin
approval"*, ask your IT department (or use the Outlook / Teams web services in the sidebar instead).

---

## Privacy

- Users' sign-in tokens are encrypted with Windows (DPAPI) on their PC and never synced; there is no CONTROLLO. server.
- Sign-in happens in your browser: CONTROLLO. never sees your Google or Microsoft password.
- You can disconnect an account any time in **Settings › Account e accessi** (on Google this also revokes the access),
  and from your account's security page (Google: *Third-party connections*; Microsoft: *Apps and services*).
