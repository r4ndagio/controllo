'use strict';
/**
 * Preload di sessione (session.registerPreloadScript, tipo "frame"), attivo solo su accounts.google.com.
 * L'header User-Agent verso Google è quello di Firefox (main.js): qui la pagina vede la stessa identità
 * (navigator.userAgent, appVersion, platform, vendor e niente userAgentData, che Firefox non ha),
 * altrimenti Google nota l'incongruenza e mostra "Impossibile eseguire l'accesso – browser non sicuro".
 * Gira in sandbox: usa solo "electron".
 */
const { ipcRenderer, webFrame } = require('electron');

(() => {
  if (location.hostname !== 'accounts.google.com') return;
  let info = null;
  try { info = ipcRenderer.sendSync('google-signin:ua'); } catch { info = null; }
  if (!info || typeof info.ua !== 'string') return;
  const ua = JSON.stringify(info.ua);
  const platform = JSON.stringify(String(info.platform || 'Win32'));
  const script = `(() => {
    const P = Navigator.prototype;
    const def = (k, v) => { try { Object.defineProperty(P, k, { get: () => v, configurable: true }); } catch (e) {} };
    def('userAgent', ${ua});
    def('appVersion', ${JSON.stringify(String(info.appVersion || '5.0 (Windows)'))});
    def('platform', ${platform});
    def('vendor', '');
    def('productSub', '20100101');
    try { delete P.userAgentData; } catch (e) {}
  })();`;
  try { webFrame.executeJavaScript(script).catch(() => {}); } catch { /* ignore */ }
})();
