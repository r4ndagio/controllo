'use strict';
/**
 * Logo di CONTROLLO generato via codice (nessun asset binario):
 * quadrato arrotondato con gradiente + "C" a forma di manopola con punto centrale.
 */
const zlib = require('zlib');

const C1 = [99, 91, 255];   // indaco
const C2 = [168, 85, 247];  // viola
const RED = [239, 68, 68];

function renderLogo(size, { dot = false } = {}) {
  const SS = 4;
  const out = Buffer.alloc(size * size * 4);
  const gap = (38 * Math.PI) / 180;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = (x + (sx + 0.5) / SS) / size;
          const v = (y + (sy + 0.5) / SS) / size;
          let col = null;
          // sfondo arrotondato
          const rad = 0.22, half = 0.46;
          const qx = Math.max(Math.abs(u - 0.5) - (half - rad), 0);
          const qy = Math.max(Math.abs(v - 0.5) - (half - rad), 0);
          if (qx * qx + qy * qy <= rad * rad) {
            const t = Math.min(1, Math.max(0, (u + v) / 2));
            col = [C1[0] + (C2[0] - C1[0]) * t, C1[1] + (C2[1] - C1[1]) * t, C1[2] + (C2[2] - C1[2]) * t];
            const dx = u - 0.5, dy = v - 0.5;
            const d = Math.sqrt(dx * dx + dy * dy);
            const ang = Math.atan2(dy, dx);
            const ring = d <= 0.30 && d >= 0.19 && Math.abs(ang) > gap;
            const knob = d <= 0.075;
            if (ring || knob) col = [255, 255, 255];
          }
          if (dot) {
            const ddx = u - 0.8, ddy = v - 0.2;
            const dd = Math.sqrt(ddx * ddx + ddy * ddy);
            if (dd <= 0.2) col = dd <= 0.16 ? RED : [255, 255, 255];
          }
          if (col) { r += col[0]; g += col[1]; b += col[2]; a += 1; }
        }
      }
      const i = (y * size + x) * 4;
      if (a) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
        out[i + 3] = Math.round((a / (SS * SS)) * 255);
      }
    }
  }
  return out;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function toPNG(rgba, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function logoPNG(size, opts) {
  return toPNG(renderLogo(size, opts), size, size);
}

module.exports = { renderLogo, toPNG, logoPNG };
