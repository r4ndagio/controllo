'use strict';
// Controllo della sintassi di tutti i file JavaScript in src/ e scripts/ (funzioni aggiuntive incluse).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') walk(p); } else if (e.name.endsWith('.js')) files.push(p);
  }
}(path.join(root, 'src')));
for (const f of fs.readdirSync(path.join(root, 'scripts'))) if (f.endsWith('.js')) files.push(path.join(root, 'scripts', f));

let failed = 0;
for (const f of files) {
  try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); } catch (err) {
    failed += 1;
    console.error(`✗ ${path.relative(root, f)}\n${String(err.stderr || err.message)}`);
  }
}
console.log(`${files.length - failed}/${files.length} file OK`);
process.exit(failed ? 1 : 0);
