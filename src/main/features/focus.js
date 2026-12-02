'use strict';
/** Focus / Pomodoro: scorciatoia di menu e notifica di Windows a fine sessione. */
exports.register = (ctx) => {
  ctx.I18N_EN.extend({ Focus: 'Focus' });
  ctx.addMenuItem({ label: 'Focus', accelerator: 'CmdOrCtrl+Shift+F', command: 'focus-open' });

  let last = 0;
  ctx.ipcMain.handle('feat:focus:notify', (_e, p) => {
    if (!p || typeof p !== 'object') return false;
    // al massimo una notifica ogni 2 secondi (protezione da cicli)
    if (Date.now() - last < 2000) return false;
    last = Date.now();
    ctx.notify({
      title: String(p.title || '').slice(0, 120) || 'CONTROLLO.',
      body: String(p.body || '').slice(0, 300),
      onClick: () => ctx.send('feat:focus:open'),
    });
    return true;
  });
};
