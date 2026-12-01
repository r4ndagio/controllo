'use strict';
const fs = require('fs');
const path = require('path');

/** Persistenza JSON minimale con scrittura atomica e debounce. */
class Store {
  constructor(file, defaults) {
    this.file = file;
    this.timer = null;
    let loaded = {};
    try {
      loaded = JSON.parse(fs.readFileSync(file, 'utf8')) || {};
    } catch {
      // primo avvio o file corrotto: si riparte dai default (il file corrotto viene salvato a parte)
      if (fs.existsSync(file)) {
        try { fs.copyFileSync(file, `${file}.corrupt-${Date.now()}`); } catch { /* ignore */ }
      }
    }
    this.data = { ...structuredClone(defaults), ...loaded };
    this.data.settings = { ...structuredClone(defaults.settings), ...(loaded.settings || {}) };
  }

  get(key) { return this.data[key]; }

  set(key, value) {
    this.data[key] = value;
    this.save();
  }

  save() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 300);
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('[store] salvataggio fallito', err);
    }
  }
}

module.exports = Store;
