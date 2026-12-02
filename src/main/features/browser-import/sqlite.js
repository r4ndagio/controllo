'use strict';
/**
 * Lettura dei database SQLite dei browser con sql.js (WASM, caricato solo quando serve).
 * Il file originale non viene mai aperto direttamente: si copia (con l'eventuale -wal) in una
 * cartella temporanea, si legge la copia e la si cancella subito dopo.
 * sql.js lavora in memoria e non legge il file -wal: le pagine del WAL vengono applicate qui
 * al buffer del database (solo le transazioni complete e con checksum valido).
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const MAX_DB_BYTES = 512 * 1024 * 1024;
let sqlPromise = null;

function loadSql() {
  if (!sqlPromise) {
    const initSqlJs = require('sql.js');
    const wasm = require.resolve('sql.js/dist/sql-wasm.wasm');
    sqlPromise = initSqlJs({ locateFile: () => wasm }).catch((err) => { sqlPromise = null; throw err; });
  }
  return sqlPromise;
}

/** checksum del WAL (due interi a 32 bit cumulativi) */
function walChecksum(buf, start, end, bigEndian, s0, s1) {
  for (let i = start; i < end; i += 8) {
    const a = bigEndian ? buf.readUInt32BE(i) : buf.readUInt32LE(i);
    const b = bigEndian ? buf.readUInt32BE(i + 4) : buf.readUInt32LE(i + 4);
    s0 = (s0 + a + s1) >>> 0;
    s1 = (s1 + b + s0) >>> 0;
  }
  return [s0, s1];
}

/**
 * Applica al database le transazioni confermate presenti nel WAL e lo marca come
 * "rollback journal" (byte 18-19 = 1) così che sql.js possa aprirlo da solo.
 */
function mergeWal(dbBuf, walBuf) {
  let db = Buffer.from(dbBuf);
  if (db.length >= 100) { db[18] = 1; db[19] = 1; }
  if (!walBuf || walBuf.length < 32) return db;
  const magic = walBuf.readUInt32BE(0);
  if (magic !== 0x377f0682 && magic !== 0x377f0683) return db;
  const bigEndian = (magic & 1) === 1;
  const pageSize = walBuf.readUInt32BE(8) || 65536;
  const salt1 = walBuf.readUInt32BE(16);
  const salt2 = walBuf.readUInt32BE(20);
  let [s0, s1] = walChecksum(walBuf, 0, 24, bigEndian, 0, 0);
  if (s0 !== walBuf.readUInt32BE(24) || s1 !== walBuf.readUInt32BE(28)) return db;

  const frameSize = 24 + pageSize;
  let pending = [];
  let committed = new Map();
  let dbPages = db.length >= 100 ? Math.floor(db.length / pageSize) : 0;
  for (let off = 32; off + frameSize <= walBuf.length; off += frameSize) {
    if (walBuf.readUInt32BE(off + 8) !== salt1 || walBuf.readUInt32BE(off + 12) !== salt2) break;
    [s0, s1] = walChecksum(walBuf, off, off + 8, bigEndian, s0, s1);
    [s0, s1] = walChecksum(walBuf, off + 24, off + frameSize, bigEndian, s0, s1);
    if (s0 !== walBuf.readUInt32BE(off + 16) || s1 !== walBuf.readUInt32BE(off + 20)) break;
    const pgno = walBuf.readUInt32BE(off);
    pending.push([pgno, off + 24]);
    const commitSize = walBuf.readUInt32BE(off + 4);
    if (commitSize) {
      for (const [p, at] of pending) committed.set(p, at);
      pending = [];
      dbPages = commitSize;
    }
  }
  if (!committed.size) return db;
  const out = Buffer.alloc(dbPages * pageSize);
  db.copy(out, 0, 0, Math.min(db.length, out.length));
  for (const [pgno, at] of committed) {
    if (pgno >= 1 && pgno <= dbPages) walBuf.copy(out, (pgno - 1) * pageSize, at, at + pageSize);
  }
  out[18] = 1; out[19] = 1;
  return out;
}

/** errore "file in uso" (il browser è aperto e tiene il file bloccato) */
function isBusy(err) {
  return ['EBUSY', 'EPERM', 'EACCES'].includes(err?.code);
}

/**
 * Copia il database in una cartella temporanea, lo apre con sql.js e lo restituisce.
 * Chi chiama deve usare withDatabase (chiude e cancella sempre).
 */
async function withDatabase(file, fn) {
  const st = fs.statSync(file);
  if (!st.isFile()) throw new Error('not a file');
  if (st.size > MAX_DB_BYTES) { const e = new Error('too large'); e.code = 'TOO_LARGE'; throw e; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'controllo-import-'));
  let db = null;
  try {
    const name = crypto.randomBytes(6).toString('hex');
    const copy = path.join(dir, `${name}.sqlite`);
    fs.copyFileSync(file, copy);
    let wal = null;
    if (fs.existsSync(`${file}-wal`)) {
      try { fs.copyFileSync(`${file}-wal`, `${copy}-wal`); wal = fs.readFileSync(`${copy}-wal`); } catch { wal = null; }
    }
    const buf = mergeWal(fs.readFileSync(copy), wal);
    const SQL = await loadSql();
    db = new SQL.Database(buf);
    return await fn(db);
  } finally {
    try { db?.close(); } catch { /* già chiuso */ }
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* temporaneo */ }
  }
}

/** esegue una query e restituisce le righe come oggetti */
function all(db, sql, params = []) {
  const st = db.prepare(sql);
  const rows = [];
  try {
    st.bind(params);
    while (st.step()) rows.push(st.getAsObject());
  } finally {
    st.free();
  }
  return rows;
}

function hasTable(db, name) {
  return all(db, "SELECT 1 AS x FROM sqlite_master WHERE type = 'table' AND name = ?", [name]).length > 0;
}

function columns(db, table) {
  return new Set(all(db, `PRAGMA table_info(${table})`).map((r) => r.name));
}

module.exports = { loadSql, mergeWal, withDatabase, all, hasTable, columns, isBusy };
