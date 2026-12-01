'use strict';
/* global I18N_EN */
/**
 * Lingua dell'interfaccia. L'interfaccia è scritta in italiano; in inglese i testi vengono
 * tradotti mentre vengono disegnati (testi e attributi title/placeholder/aria-label).
 * I contenuti dell'utente (nomi dei servizi, attività, notifiche) non vengono mai tradotti.
 */
(() => {
  const SKIP = '.ib-title, .ib-body, .ib-svc, .txt, .svc-label, .ws-label, .tr-desc.sync-path, .sync-path, .chip-user, [data-no-i18n], webview, textarea, input';
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  let lang = 'it';
  let observer = null;

  const tr = (s) => (lang === 'en' ? I18N_EN.tr(s) : s);

  function skip(el) {
    return !!(el && el.closest && el.closest(SKIP));
  }

  function translateText(node) {
    const p = node.parentElement;
    if (!p || p.closest('style, script') || skip(p)) return;
    const v = node.nodeValue;
    const t = I18N_EN.tr(v);
    if (t !== v) node.nodeValue = t;
  }

  function translateAttrs(el) {
    if (el.closest('webview, [data-no-i18n]')) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (v) { const t = I18N_EN.tr(v); if (t !== v) el.setAttribute(a, t); }
    }
  }

  function translateTree(root) {
    if (root.nodeType === Node.TEXT_NODE) { translateText(root); return; }
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    translateAttrs(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = walker.nextNode();
    while (n) {
      if (n.nodeType === Node.TEXT_NODE) translateText(n);
      else translateAttrs(n);
      n = walker.nextNode();
    }
  }

  function start() {
    if (observer || lang !== 'en') return;
    translateTree(document.body);
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') m.addedNodes.forEach(translateTree);
        else if (m.type === 'characterData') translateText(m.target);
        else if (m.type === 'attributes') translateAttrs(m.target);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  /** 'auto' segue la lingua di Windows: italiano se è italiano, altrimenti inglese */
  function resolve(setting) {
    if (setting === 'it' || setting === 'en') return setting;
    return /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  }

  window.I18N = {
    tr,
    get lang() { return lang; },
    get locale() { return lang === 'en' ? 'en-US' : 'it-IT'; },
    init(setting) {
      lang = resolve(setting);
      document.documentElement.lang = lang;
      start();
    },
  };
})();
