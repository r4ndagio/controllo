'use strict';
// Genera build/icon.png (512x512) usato da electron-builder per l'eseguibile/installer.
const fs = require('fs');
const path = require('path');
const { logoPNG } = require('../src/main/icon');

const out = path.join(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, logoPNG(512));
console.log('Icona creata:', out);
