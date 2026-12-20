/**
 * Membuat ikon PWA (PNG) dari sprite pixel art prosedural, tanpa aset luar.
 * Jalankan: npm run icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { rgbaSprite } from '../src/grafis/piksel';

const TABEL_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of buf) c = TABEL_CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(jenis: string, data: Uint8Array): Buffer {
  const panjang = Buffer.alloc(4);
  panjang.writeUInt32BE(data.length);
  const isi = Buffer.concat([Buffer.from(jenis, 'ascii'), Buffer.from(data)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(isi));
  return Buffer.concat([panjang, isi, crc]);
}

function png(w: number, h: number, rgba: Uint8Array): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const mentah = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    mentah[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(mentah, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(mentah, { level: 9 })), chunk('IEND', new Uint8Array())]);
}

/** Ikon: latar senja berpita + Kancilo diperbesar dengan skala bulat. */
function ikon(ukuran: number, rasioIsi: number): Buffer {
  const data = new Uint8Array(ukuran * ukuran * 4);
  const pita = [
    [0x1d, 0x10, 0x30],
    [0x2c, 0x16, 0x40],
    [0x4a, 0x1f, 0x4f],
    [0x7a, 0x2f, 0x55],
    [0xb4, 0x51, 0x4f],
  ];
  for (let y = 0; y < ukuran; y++) {
    const p = pita[Math.min(pita.length - 1, Math.floor((y / ukuran) * pita.length))]!;
    for (let x = 0; x < ukuran; x++) {
      const i = (y * ukuran + x) * 4;
      data[i] = p[0]!;
      data[i + 1] = p[1]!;
      data[i + 2] = p[2]!;
      data[i + 3] = 255;
    }
  }
  const s = rgbaSprite('kancilo', { warnaElemen: '#4cc25a' });
  const skala = Math.max(1, Math.floor((ukuran * rasioIsi) / s.w));
  const ox = Math.floor((ukuran - s.w * skala) / 2);
  const oy = Math.floor((ukuran - s.h * skala) / 2);
  for (let y = 0; y < s.h * skala; y++) {
    for (let x = 0; x < s.w * skala; x++) {
      const si = (Math.floor(y / skala) * s.w + Math.floor(x / skala)) * 4;
      if (s.data[si + 3] === 0) continue;
      const di = ((oy + y) * ukuran + (ox + x)) * 4;
      data[di] = s.data[si]!;
      data[di + 1] = s.data[si + 1]!;
      data[di + 2] = s.data[si + 2]!;
      data[di + 3] = 255;
    }
  }
  return png(ukuran, ukuran, data);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', ikon(192, 0.84));
writeFileSync('public/icons/icon-512.png', ikon(512, 0.84));
writeFileSync('public/icons/icon-maskable-512.png', ikon(512, 0.62));
writeFileSync('public/icons/apple-touch-icon.png', ikon(180, 0.8));
console.log('✓ Ikon dibuat di public/icons/');
