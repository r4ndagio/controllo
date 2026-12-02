'use strict';
/* global CTRL */
/**
 * Account e accessi: account Google e Microsoft collegati con l'accesso dal browser (applicazioni
 * OAuth incluse nell'app; sostituibili solo in modalità sviluppo). Espone window.CTRLAccounts per Posta e Calendario:
 *   CTRLAccounts.state() → Promise<stato>
 *   CTRLAccounts.connect({ provider, uses, ask, loginHint }) → Promise<{ ok, account } | null>
 */
(() => {
  if (!window.CTRL) return;
  const { ui: { h, ICON, toast, openModal, confirmDialog }, app } = CTRL;
  const inv = (name, ...args) => CTRL.invoke(`feat:accounts:${name}`, ...args);
  const tr = (s) => CTRL.tr(s);

  const P = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const AI = {
    key: P('<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>'),
    user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    mail: P('<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>'),
    calendar: P('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    alert: P('<path d="m21.7 18-8-14a2 2 0 0 0-3.5 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>'),
    check: P('<path d="M20 6 9 17l-5-5"/>'),
    browser: P('<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 8h20M6 5.5h.01M9 5.5h.01"/>'),
    google: '<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.94l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.9 10.9 0 0 0 12 1 11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>',
    microsoft: '<svg viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  };
  const NAMES = { google: 'Google', microsoft: 'Microsoft' };
  const USE_LABEL = { mail: 'Posta', calendar: 'Calendario' };

  // ---------------------------------------------------------------- traduzioni
  CTRL.i18n.extend({
    'Account e accessi': 'Accounts and sign-in',
    'Accedi ai tuoi account Google e Microsoft dal browser, in modo sicuro e senza password per le app. Poi li usi in Posta e nel calendario di Oggi.': 'Sign in to your Google and Microsoft accounts from the browser, securely and without app passwords. Then use them in Mail and in the Today calendar.',
    'La cifratura di Windows non è disponibile: l\'accesso non può essere salvato.': 'Windows encryption is not available: the sign-in cannot be saved.',
    'L\'accesso con Google e Microsoft non è disponibile in questa versione di CONTROLLO.': 'Google and Microsoft sign-in is not available in this version of CONTROLLO.',
    'L\'accesso resta solo su questo PC, cifrato con Windows, e non viene sincronizzato. La password non passa mai da CONTROLLO.': 'The sign-in stays only on this PC, encrypted by Windows, and is not synced. Your password never goes through CONTROLLO.',
    'L\'accesso con questo provider non è disponibile in questa versione di CONTROLLO.': 'Sign-in with this provider is not available in this version of CONTROLLO.',
    'Il provider non accetta l\'applicazione CONTROLLO.: riprova più tardi o aggiorna l\'app.': 'The provider does not accept the CONTROLLO. app: try again later or update the app.',
    'Avanzate per sviluppatori': 'Developer options', Sostituita: 'Overridden', 'Inclusa nell\'app': 'Built into the app', 'Non disponibile': 'Not available',
    'Sostituisce le applicazioni OAuth incluse nell\'app (visibile solo con CONTROLLO_DEV=1).': 'Overrides the OAuth apps built into the app (visible only with CONTROLLO_DEV=1).',
    'Account collegati': 'Connected accounts', 'Nessun account collegato.': 'No accounts connected.',
    'Collega account Google': 'Connect Google account', 'Collega account Microsoft': 'Connect Microsoft account',
    'Applicazioni OAuth': 'OAuth apps', 'Configurata': 'Configured', 'Da configurare': 'Not configured',
    Configura: 'Set up', Modifica: 'Edit', Rimuovi: 'Remove', Salva: 'Save', Annulla: 'Cancel', 'Guida completa': 'Full guide',
    'ID client': 'Client ID', 'Segreto client': 'Client secret', 'ID applicazione (client)': 'Application (client) ID',
    'Tenant (directory)': 'Tenant (directory)', 'Lascia "common" per account personali e aziendali.': 'Leave "common" for personal and work accounts.',
    'Lascia vuoto per mantenere quello attuale': 'Leave empty to keep the current one',
    'Da ricollegare': 'Needs reconnecting', Ricollega: 'Reconnect', Posta: 'Mail', Calendario: 'Calendar',
    'Rimuovere l\'account?': 'Remove the account?',
    'CONTROLLO. non potrà più accedere a questo account. Posta e calendari collegati a questo account smetteranno di aggiornarsi.': 'CONTROLLO. will no longer be able to access this account. Mail and calendars linked to this account will stop updating.',
    'Account rimosso': 'Account removed', 'Applicazione salvata': 'App saved', 'Applicazione rimossa': 'App removed',
    'Rimuovere l\'applicazione OAuth?': 'Remove the OAuth app?',
    'Gli account collegati con questa applicazione smetteranno di aggiornarsi finché non la configuri di nuovo.': 'Accounts connected with this app will stop updating until you set it up again.',
    'In Google Cloud Console crea un progetto e attiva «Gmail API» e «Google Calendar API».': 'In Google Cloud Console create a project and enable "Gmail API" and "Google Calendar API".',
    'Configura la schermata di consenso OAuth e aggiungi il tuo indirizzo Gmail tra gli utenti di test.': 'Set up the OAuth consent screen and add your Gmail address as a test user.',
    'Crea credenziali › ID client OAuth, tipo «App desktop», e copia qui ID client e segreto.': 'Create credentials › OAuth client ID, type "Desktop app", and copy the client ID and secret here.',
    'Nel portale Azure apri Microsoft Entra ID › Registrazioni app › Nuova registrazione.': 'In the Azure portal open Microsoft Entra ID › App registrations › New registration.',
    'Scegli «Account in qualsiasi directory organizzativa e account Microsoft personali».': 'Choose "Accounts in any organizational directory and personal Microsoft accounts".',
    'In Autenticazione aggiungi la piattaforma «Applicazioni per dispositivi mobili e desktop» con l\'URI http://localhost.': 'Under Authentication add the "Mobile and desktop applications" platform with the URI http://localhost.',
    'Copia qui l\'ID applicazione (client). Il segreto non serve.': 'Copy the Application (client) ID here. No secret is needed.',
    'Le credenziali restano solo su questo PC, cifrate con Windows, e non vengono sincronizzate.': 'Credentials stay only on this PC, encrypted by Windows, and are not synced.',
    'Cosa vuoi usare?': 'What do you want to use?', 'Leggi e invia email nell\'app Posta.': 'Read and send email in the Mail app.',
    'Vedi i tuoi impegni in Oggi.': 'See your events in Today.', 'Continua nel browser': 'Continue in the browser',
    'Completa l\'accesso nel browser': 'Finish signing in in your browser',
    'Si è aperta una scheda del browser: scegli l\'account e consenti l\'accesso, poi torna qui.': 'A browser tab has opened: choose the account and allow access, then come back here.',
    'Non vedi la scheda? Controlla la barra delle applicazioni.': 'Don\'t see the tab? Check the taskbar.',
    'Scegli almeno un uso (Posta o Calendario).': 'Choose at least one use (Mail or Calendar).', Riprova: 'Try again',
    'Accesso non riuscito': 'Sign-in failed',
    'La cifratura di Windows non è disponibile: le credenziali non possono essere salvate.': 'Windows encryption is not available: credentials cannot be saved.',
    // dal processo principale
    'Account non trovato: collegalo di nuovo in Impostazioni › Account e accessi.': 'Account not found: connect it again in Settings › Accounts and sign-in.',
    'Questo account non è stato collegato per questo uso: ricollegalo attivando l\'opzione.': 'This account was not connected for this use: reconnect it with the option turned on.',
    'La cifratura di Windows non è disponibile: impossibile salvare l\'accesso in modo sicuro.': 'Windows encryption is not available: the sign-in cannot be saved securely.',
    'Accesso non leggibile su questo PC: ricollega l\'account.': 'The sign-in cannot be read on this PC: reconnect the account.',
    'Connessione non riuscita: controlla la rete e riprova.': 'Connection failed: check your network and try again.',
    'Tempo scaduto: l\'accesso non è stato completato entro 5 minuti.': 'Timed out: sign-in was not completed within 5 minutes.',
    'Accesso annullato.': 'Sign-in canceled.', 'Accesso annullato nel browser.': 'Sign-in canceled in the browser.',
    'L\'accesso è scaduto o è stato revocato: ricollega l\'account.': 'The sign-in expired or was revoked: reconnect the account.',
    'Il provider ha restituito un errore. Riprova tra poco.': 'The provider returned an error. Try again shortly.',
    'Impossibile leggere l\'indirizzo email dell\'account.': 'Could not read the account\'s email address.',
    'Permesso non concesso: ricollega l\'account e consenti l\'accesso richiesto.': 'Permission not granted: reconnect the account and allow the requested access.',
    'Impossibile avviare l\'accesso su questo PC (porta locale non disponibile).': 'Could not start sign-in on this PC (local port unavailable).',
    'Hai raggiunto il numero massimo di account collegati.': 'You have reached the maximum number of connected accounts.',
    'ID client non valido: deve finire con .apps.googleusercontent.com': 'Invalid client ID: it must end with .apps.googleusercontent.com',
    'Segreto client non valido (di solito inizia con GOCSPX-).': 'Invalid client secret (it usually starts with GOCSPX-).',
    'ID applicazione (client) non valido: è un codice come 1a2b3c4d-1234-5678-9abc-1234567890ab.': 'Invalid application (client) ID: it is a code like 1a2b3c4d-1234-5678-9abc-1234567890ab.',
    'Tenant non valido: lascia "common" se non sai cosa inserire.': 'Invalid tenant: leave "common" if you are not sure.',
    'Dati non validi.': 'Invalid data.',
  }, [
    [/^Account collegato: (.+)$/, 'Account connected: $1'],
  ]);

  // ---------------------------------------------------------------- stato
  let ST = null;
  let settingsRerender = null;
  let settingsAnchor = null;
  const state = async () => { ST = await inv('state'); return ST; };
  CTRL.onMain('feat:accounts:changed', (s) => {
    if (!s || !s.clients) return;
    ST = s;
    if (settingsRerender && settingsAnchor?.isConnected) { try { settingsRerender(); } catch { /* ignore */ } }
  });

  const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));

  // ---------------------------------------------------------------- accesso dal browser
  /**
   * Finestra di accesso: (facoltativo) scelta degli usi, poi attesa del browser con "Annulla".
   * Risolve con il risultato del processo principale, o null se l'utente chiude.
   */
  function connect({ provider, uses = ['mail', 'calendar'], ask = false, loginHint = '' } = {}) {
    return new Promise((resolve) => {
      let result = null;
      let running = false;
      const chosen = new Set(uses);
      const body = h('div', { class: 'accounts-connect' });
      const foot = h('div', { class: 'accounts-foot' });
      const close = openModal({
        title: provider === 'google' ? 'Collega account Google' : 'Collega account Microsoft', size: 'sm',
        body: [body, foot],
        onClose: () => { if (running) inv('cancel').catch(() => {}); resolve(result); },
      });

      function choose() {
        const opt = (k, desc, icon) => h('label', { class: 'accounts-use' },
          h('input', { type: 'checkbox', checked: chosen.has(k), onchange: (e) => { if (e.target.checked) chosen.add(k); else chosen.delete(k); } }),
          h('span', { class: 'accounts-use-icon', html: icon }),
          h('span', { class: 'accounts-use-text' }, h('b', {}, USE_LABEL[k]), h('span', {}, desc)));
        const err = h('div', { class: 'accounts-err', hidden: true });
        fill(body,
          h('div', { class: 'accounts-provider-head' }, h('span', { class: 'accounts-plogo', html: AI[provider] }), h('div', { class: 'label' }, 'Cosa vuoi usare?')),
          opt('mail', 'Leggi e invia email nell\'app Posta.', AI.mail),
          opt('calendar', 'Vedi i tuoi impegni in Oggi.', AI.calendar),
          err);
        fill(foot,
          h('button', { class: 'btn', onclick: () => close() }, 'Annulla'),
          h('button', { class: 'btn primary', onclick: () => {
            if (!chosen.size) { err.hidden = false; err.textContent = tr('Scegli almeno un uso (Posta o Calendario).'); return; }
            go();
          } }, h('span', { html: AI.browser }), 'Continua nel browser'));
      }

      async function go() {
        running = true;
        fill(body, h('div', { class: 'accounts-wait' },
          h('div', { class: 'accounts-wait-logo' }, h('span', { class: 'accounts-plogo big', html: AI[provider] }), h('span', { class: 'accounts-spin' })),
          h('h3', {}, 'Completa l\'accesso nel browser'),
          h('p', {}, 'Si è aperta una scheda del browser: scegli l\'account e consenti l\'accesso, poi torna qui.'),
          h('p', { class: 'accounts-small' }, 'Non vedi la scheda? Controlla la barra delle applicazioni.')));
        fill(foot, h('button', { class: 'btn', onclick: () => close() }, 'Annulla'));
        let res;
        try { res = await inv('connect', { provider, uses: [...chosen], loginHint }); } catch (e) { res = { ok: false, error: String(e.message || e) }; }
        running = false;
        if (res && res.ok) {
          result = res;
          toast(tr(`Account collegato: ${res.account.email}`));
          close();
          return;
        }
        if (res && res.canceled) return; // chiuso dall'utente (o sostituito da un nuovo accesso)
        fill(body, h('div', { class: 'accounts-wait' },
          h('div', { class: 'accounts-fail-icon', html: AI.alert }),
          h('h3', {}, 'Accesso non riuscito'),
          h('p', {}, res?.error || '?'),
          res?.detail ? h('p', { class: 'accounts-small', 'data-no-i18n': '' }, res.detail) : null));
        fill(foot, h('button', { class: 'btn', onclick: () => close() }, 'Annulla'),
          h('button', { class: 'btn primary', onclick: () => (ask ? choose() : go()) }, 'Riprova'));
      }

      if (ask) choose(); else go();
    });
  }

  window.CTRLAccounts = Object.freeze({ state, connect, openSettings: () => app.openSettings('accounts') });

  // ---------------------------------------------------------------- impostazioni
  function accountRow(a, st, rerender) {
    const configured = st.clients[a.provider]?.configured;
    return h('div', { class: 'toggle-row accounts-row' },
      h('span', { class: 'accounts-plogo', html: AI[a.provider] || AI.user }),
      h('div', { class: 'tr-text' },
        h('div', { class: 'tr-title', 'data-no-i18n': '' }, a.email),
        h('div', { class: 'tr-desc accounts-tags' },
          h('span', {}, NAMES[a.provider]),
          ...(a.uses || []).map((u) => h('span', { class: 'accounts-tag' }, USE_LABEL[u] || u)),
          a.status === 'reauth' ? h('span', { class: 'accounts-tag warn' }, h('span', { html: AI.alert }), 'Da ricollegare') : null)),
      a.status === 'reauth' ? h('button', { class: 'btn', disabled: !configured, onclick: async () => {
        await connect({ provider: a.provider, uses: a.uses?.length ? a.uses : ['mail', 'calendar'], loginHint: a.email });
        rerender();
      } }, 'Ricollega') : null,
      h('button', { class: 'icon-btn', title: 'Rimuovi', html: ICON.trash, onclick: async () => {
        const ok = await confirmDialog('Rimuovere l\'account?', 'CONTROLLO. non potrà più accedere a questo account. Posta e calendari collegati a questo account smetteranno di aggiornarsi.', 'Rimuovi', true);
        if (!ok) return;
        await inv('remove', a.id);
        toast('Account rimosso');
        await state();
        rerender();
      } }));
  }

  const STEPS = {
    google: [
      'In Google Cloud Console crea un progetto e attiva «Gmail API» e «Google Calendar API».',
      'Configura la schermata di consenso OAuth e aggiungi il tuo indirizzo Gmail tra gli utenti di test.',
      'Crea credenziali › ID client OAuth, tipo «App desktop», e copia qui ID client e segreto.',
    ],
    microsoft: [
      'Nel portale Azure apri Microsoft Entra ID › Registrazioni app › Nuova registrazione.',
      'Scegli «Account in qualsiasi directory organizzativa e account Microsoft personali».',
      'In Autenticazione aggiungi la piattaforma «Applicazioni per dispositivi mobili e desktop» con l\'URI http://localhost.',
      'Copia qui l\'ID applicazione (client). Il segreto non serve.',
    ],
  };
  const openForm = { google: false, microsoft: false };

  function clientCard(provider, st, rerender) {
    const dc = (st.devClients || {})[provider] || {};
    const c = { configured: !!dc.override, tenant: dc.tenant };
    const card = h('div', { class: 'card pad accounts-client' });
    const head = h('div', { class: 'accounts-client-head' },
      h('span', { class: 'accounts-plogo', html: AI[provider] }),
      h('div', { class: 'grow' }, h('b', {}, NAMES[provider]),
        h('div', { class: `accounts-status${dc.override || dc.bundled ? ' ok' : ''}` }, dc.override || dc.bundled ? h('span', { html: AI.check }) : null,
          dc.override ? 'Sostituita' : (dc.bundled ? 'Inclusa nell\'app' : 'Non disponibile'))),
      openForm[provider] ? null : h('button', { class: 'btn', onclick: () => { openForm[provider] = true; rerender(); } }, c.configured ? 'Modifica' : 'Configura'));
    card.append(head);
    if (!openForm[provider]) return card;

    const err = h('div', { class: 'accounts-err', hidden: true });
    const idIn = h('input', { type: 'text', spellcheck: 'false', autocomplete: 'off', 'data-no-i18n': '',
      placeholder: provider === 'google' ? '1234567890-abc….apps.googleusercontent.com' : '1a2b3c4d-1234-5678-9abc-1234567890ab' });
    const secretIn = h('input', { type: 'password', spellcheck: 'false', autocomplete: 'new-password', placeholder: c.configured ? 'Lascia vuoto per mantenere quello attuale' : 'GOCSPX-…' });
    const tenantIn = h('input', { type: 'text', spellcheck: 'false', value: c.tenant || 'common', 'data-no-i18n': '' });
    const fields = provider === 'google'
      ? [h('div', { class: 'field' }, h('label', {}, 'ID client'), idIn), h('div', { class: 'field' }, h('label', {}, 'Segreto client'), secretIn)]
      : [h('div', { class: 'field' }, h('label', {}, 'ID applicazione (client)'), idIn),
        h('details', { class: 'accounts-adv' }, h('summary', {}, 'Tenant (directory)'),
          h('div', { class: 'field' }, tenantIn, h('div', { class: 'hint' }, 'Lascia "common" per account personali e aziendali.')))];
    const saveBtn = h('button', { class: 'btn primary', onclick: async () => {
      saveBtn.disabled = true;
      const res = await inv('set-client', provider, { clientId: idIn.value, clientSecret: secretIn.value, tenant: tenantIn.value }).catch((e) => ({ ok: false, error: e.message }));
      saveBtn.disabled = false;
      if (!res || !res.ok) { err.hidden = false; err.textContent = tr(res?.error || '?'); (res?.field === 'clientSecret' ? secretIn : res?.field === 'tenant' ? tenantIn : idIn).focus(); return; }
      ST = res.state;
      openForm[provider] = false;
      toast('Applicazione salvata');
      rerender();
    } }, 'Salva');
    card.append(
      h('ol', { class: 'accounts-steps' }, STEPS[provider].map((s) => h('li', {}, s))),
      ...fields, err,
      h('div', { class: 'row accounts-actions' },
        h('button', { class: 'btn accounts-link', onclick: () => inv('open-guide') }, h('span', { html: ICON.external }), 'Guida completa'),
        h('span', { class: 'spacer' }),
        c.configured ? h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog('Rimuovere l\'applicazione OAuth?', 'Gli account collegati con questa applicazione smetteranno di aggiornarsi finché non la configuri di nuovo.', 'Rimuovi', true))) return;
          const res = await inv('set-client', provider, { remove: true });
          if (res?.state) ST = res.state;
          openForm[provider] = false;
          toast('Applicazione rimossa');
          rerender();
        } }, 'Rimuovi') : null,
        h('button', { class: 'btn', onclick: () => { openForm[provider] = false; rerender(); } }, 'Annulla'),
        saveBtn));
    setTimeout(() => idIn.focus(), 30);
    return card;
  }

  CTRL.registerSettingsTab({
    id: 'accounts', label: 'Account e accessi', icon: AI.key,
    render(rerender) {
      settingsRerender = rerender;
      settingsAnchor = h('div', { class: 'accounts-anchor' });
      if (!ST) {
        state().then(() => { if (settingsAnchor?.isConnected) rerender(); }).catch(() => {});
        return [settingsAnchor, h('div', { class: 'accounts-loading' }, h('span', { class: 'accounts-spin' }))];
      }
      const st = ST;
      const available = ['google', 'microsoft'].filter((p) => st.clients[p]?.configured);
      const btn = (p) => h('button', {
        class: 'btn accounts-connect-btn',
        onclick: async () => { await connect({ provider: p, ask: true }); rerender(); },
      }, h('span', { class: 'accounts-plogo sm', html: AI[p] }), p === 'google' ? 'Collega account Google' : 'Collega account Microsoft');
      return [
        settingsAnchor,
        h('p', { class: 'accounts-intro' }, 'Accedi ai tuoi account Google e Microsoft dal browser, in modo sicuro e senza password per le app. Poi li usi in Posta e nel calendario di Oggi.'),
        st.encryption === false ? h('div', { class: 'accounts-err' }, 'La cifratura di Windows non è disponibile: l\'accesso non può essere salvato.') : null,
        CTRL.ui.section('Account collegati'),
        st.accounts.length
          ? h('div', { class: 'card' }, st.accounts.map((a) => accountRow(a, st, rerender)))
          : h('div', { class: 'card pad accounts-none' }, 'Nessun account collegato.'),
        available.length
          ? h('div', { class: 'row accounts-connect-row' }, available.map(btn))
          : h('div', { class: 'hint accounts-hint' }, 'L\'accesso con Google e Microsoft non è disponibile in questa versione di CONTROLLO.'),
        h('p', { class: 'accounts-small accounts-privacy' }, h('span', { html: ICON.shield || AI.key }), h('span', {}, 'L\'accesso resta solo su questo PC, cifrato con Windows, e non viene sincronizzato. La password non passa mai da CONTROLLO.')),
        st.dev ? h('details', { class: 'accounts-dev' }, h('summary', {}, 'Avanzate per sviluppatori'),
          h('p', { class: 'accounts-small' }, 'Sostituisce le applicazioni OAuth incluse nell\'app (visibile solo con CONTROLLO_DEV=1).'),
          clientCard('google', st, rerender),
          clientCard('microsoft', st, rerender)) : null,
      ];
    },
  });

  CTRL.registerFeature({ id: 'accounts', init: () => { state().catch(() => {}); } });
})();
