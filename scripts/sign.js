'use strict';
/**
 * Hook di "firma" di electron-builder (nessun certificato: non firma nulla).
 * Serve a impostare la descrizione dell'eseguibile a "CONTROLLO.": è il nome che Windows
 * mostra in testa alle notifiche. Il file resta CONTROLLO.exe perché Windows non ammette
 * nomi di file che finiscono con un punto.
 */
const fs = require('fs');
const path = require('path');
const { NtExecutable, NtExecutableResource, Resource } = require('resedit');

const DISPLAY_NAME = 'CONTROLLO.';

module.exports = async function sign(configuration) {
  const file = configuration.path;
  if (path.basename(file).toLowerCase() !== 'controllo.exe') return;
  const exe = NtExecutable.from(fs.readFileSync(file));
  const res = NtExecutableResource.from(exe);
  const [vi] = Resource.VersionInfo.fromEntries(res.entries);
  if (!vi) return;
  for (const lang of vi.getAllLanguagesForStringValues()) {
    vi.setStringValues(lang, { FileDescription: DISPLAY_NAME, ProductName: DISPLAY_NAME });
  }
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exe);
  fs.writeFileSync(file, Buffer.from(exe.generate()));
};
