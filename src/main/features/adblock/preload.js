'use strict';
/**
 * Preload di sessione del blocco pubblicità (session.registerPreloadScript, tipo "frame").
 * Gira PRIMA del preload dei servizi (service-preload.js), in modalità sandbox: usa solo "electron".
 *  1. all'avvio della pagina chiede (in modo sincrono) gli stili e gli scriptlet per l'indirizzo:
 *     gli scriptlet (es. quelli che tolgono gli annunci di YouTube) vanno eseguiti prima degli script della pagina
 *  2. a DOM pronto e poi sulle modifiche invia classi/id/link nuovi e riceve gli stili di occultamento mirati
 */
const { ipcRenderer, webFrame } = require('electron');

(() => {
  if (window !== window.top) return;
  const href = String(location.href || '');
  if (!/^https?:/i.test(href)) return;

  let first = null;
  try { first = ipcRenderer.sendSync('feat:adblock:cosmetics', href); } catch { first = null; }
  if (!first || !first.active) return;

  for (const script of first.scripts || []) {
    try { webFrame.executeJavaScript(script).catch(() => {}); } catch { /* ignore */ }
  }
  const addCss = (css) => {
    if (!css) return;
    try { webFrame.insertCSS(css, { cssOrigin: 'user' }); } catch { /* ignore */ }
  };
  addCss(first.styles);

  const known = { classes: new Set(), ids: new Set(), hrefs: new Set() };
  const MAX_KNOWN = 20000;
  let queue = { classes: [], ids: [], hrefs: [] };
  let timer = null;
  let maxTimer = null;

  const note = (kind, v) => {
    if (!v || typeof v !== 'string' || v.length > 200) return;
    const set = known[kind];
    if (set.has(v) || set.size > MAX_KNOWN) return;
    set.add(v);
    queue[kind].push(v);
  };
  const scan = (el) => {
    if (!el || el.nodeType !== 1) return;
    if (el.id) note('ids', el.id);
    const cl = el.classList;
    if (cl) for (let i = 0; i < cl.length; i += 1) note('classes', cl[i]);
    const h = el.getAttribute && el.getAttribute('href');
    if (h) note('hrefs', h);
  };
  const scanTree = (root) => {
    scan(root);
    if (root.querySelectorAll) {
      const list = root.querySelectorAll('[id],[class],[href]');
      for (let i = 0; i < list.length && i < 5000; i += 1) scan(list[i]);
    }
  };
  const flush = () => {
    clearTimeout(timer); clearTimeout(maxTimer); timer = null; maxTimer = null;
    if (!queue.classes.length && !queue.ids.length && !queue.hrefs.length) return;
    const msg = queue;
    queue = { classes: [], ids: [], hrefs: [] };
    ipcRenderer.invoke('feat:adblock:cosmetics-dom', location.href, msg).then(addCss).catch(() => {});
  };
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(flush, 40);
    if (!maxTimer) maxTimer = setTimeout(flush, 800);
  };

  window.addEventListener('DOMContentLoaded', () => {
    scanTree(document.documentElement);
    flush();
    if (!first.observe || typeof MutationObserver === 'undefined') return;
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes') scan(m.target);
        else for (const n of m.addedNodes) if (n.nodeType === 1) scanTree(n);
      }
      schedule();
    });
    mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id', 'href'] });
    window.addEventListener('pagehide', () => mo.disconnect(), { once: true });
  }, { once: true });
})();
