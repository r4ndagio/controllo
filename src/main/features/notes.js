'use strict';
/** Note: solo la voce di menu con la scorciatoia (i dati vivono nell'interfaccia, CTRL.store('notes')). */
exports.register = (ctx) => {
  ctx.I18N_EN.extend({ Note: 'Notes' });
  ctx.addMenuItem({ label: 'Note', accelerator: 'CmdOrCtrl+Shift+E', command: 'notes-open' });
};
