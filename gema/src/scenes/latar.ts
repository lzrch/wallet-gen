/**
 * Latar prosedural pixel art (Lapisan 1: Pasar Senja — tenda pasar malam,
 * lampu gantung, langit senja). Digambar ulang setiap ukuran berubah.
 * Semua kotak berada di koordinat piksel bulat dan memakai dithering
 * kotak-kotak, bukan gradien halus (tanpa anti-aliasing).
 */
import type * as Phaser from 'phaser';
import { buatRng } from '../core/rng';

const LANGIT = [0x1d1030, 0x2c1640, 0x4a1f4f, 0x7a2f55, 0xb4514f, 0xe08a4f];
const TENDA = [0xe8452c, 0xffd23f, 0x3aa7ff, 0x4cc25a, 0x9b6bd6];
const LAMPU = [0xffd23f, 0xff8fb0, 0x8fe3c8, 0xfff4b8];

export function gambarLatar(g: Phaser.GameObjects.Graphics, w: number, h: number, horizonRasio = 0.3): void {
  g.clear();
  const rng = buatRng(7331);
  const horizon = Math.round(h * horizonRasio);

  // Langit berpita + dithering di tiap batas pita.
  const pita = LANGIT.length;
  for (let i = 0; i < pita; i++) {
    const y0 = Math.round((horizon * i) / pita);
    const y1 = Math.round((horizon * (i + 1)) / pita);
    g.fillStyle(LANGIT[i]!);
    g.fillRect(0, y0, w, y1 - y0);
    if (i + 1 < pita) {
      g.fillStyle(LANGIT[i + 1]!);
      for (let x = 0; x < w; x += 2) g.fillRect(x + ((y1 >> 0) % 2), y1 - 1, 1, 1);
    }
  }
  // Bintang.
  g.fillStyle(0xfff4b8);
  for (let i = 0; i < Math.round(w / 12); i++) g.fillRect(rng.int(0, w - 1), rng.int(0, Math.max(1, Math.round(horizon * 0.5))), 1, 1);

  // Siluet atap tenda di cakrawala.
  let x = -rng.int(0, 10);
  while (x < w) {
    const lebar = rng.int(18, 34);
    const tinggi = rng.int(8, 16);
    const warna = TENDA[rng.int(0, TENDA.length - 1)]!;
    const atas = horizon - tinggi;
    g.fillStyle(0x1b1020);
    g.fillRect(x, atas + 3, lebar, tinggi - 3);
    // Atap segitiga bertingkat (piksel bulat).
    for (let j = 0; j < 4; j++) g.fillRect(x - j + 3, atas + j, lebar - 6 + j * 2, 1);
    g.fillStyle(warna);
    for (let j = 1; j < 4; j++) g.fillRect(x - j + 4, atas + j, lebar - 8 + j * 2, 1);
    // Jendela lapak menyala.
    g.fillStyle(0xffd23f);
    g.fillRect(x + 4, atas + 7, Math.max(2, lebar - 8), 2);
    x += lebar + rng.int(2, 8);
  }

  // Tali lampu menggantung.
  const taliY = Math.max(4, Math.round(horizon * 0.42));
  for (let i = 0; i < w; i++) {
    const lengkung = Math.round(Math.sin((i / w) * Math.PI * 3) * 2);
    g.fillStyle(0x0c0612);
    g.fillRect(i, taliY + Math.abs(lengkung), 1, 1);
    if (i % 9 === 4) {
      g.fillStyle(LAMPU[(i / 9) % LAMPU.length | 0]!);
      g.fillRect(i - 1, taliY + Math.abs(lengkung) + 1, 3, 2);
    }
  }

  // Tanah: ubin batu dengan baris makin rapat ke cakrawala.
  g.fillStyle(0x3a2340);
  g.fillRect(0, horizon, w, h - horizon);
  let y = horizon;
  let tinggiBaris = 3;
  let baris = 0;
  while (y < h) {
    g.fillStyle(baris % 2 === 0 ? 0x452a4a : 0x3a2340);
    g.fillRect(0, y, w, tinggiBaris);
    g.fillStyle(0x2a1830);
    g.fillRect(0, y, w, 1);
    const jarak = 8 + tinggiBaris * 3;
    for (let bx = (baris % 2) * (jarak >> 1); bx < w; bx += jarak) g.fillRect(bx, y, 1, tinggiBaris);
    y += tinggiBaris;
    tinggiBaris = Math.min(14, tinggiBaris + 1);
    baris++;
  }
  // Cahaya lampu jatuh di tanah (dithering terang).
  g.fillStyle(0x5a3658);
  for (let i = 0; i < 4; i++) {
    const cx = Math.round((w * (i + 0.5)) / 4);
    for (let dy = 0; dy < 6; dy++) for (let dx = -12 + dy; dx <= 12 - dy; dx += 2) g.fillRect(cx + dx + (dy % 2), horizon + 2 + dy, 1, 1);
  }
}
