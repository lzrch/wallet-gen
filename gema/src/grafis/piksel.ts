/**
 * Generator pixel art placeholder untuk Gema (Fase 0–2 di GDD: "Gema berupa
 * bentuk sederhana berwarna elemen, dibuat otomatis oleh kode").
 *
 * Panduan gaya GDD diterapkan otomatis:
 *  - cahaya selalu dari kiri atas (highlight & bayangan dihitung dari tepi),
 *  - garis tepi gelap satu piksel,
 *  - tanpa anti-aliasing (semua operasi di grid piksel bulat).
 *
 * Varian Hampa dibuat dari sprite yang sama: warna tercuci + retakan putih.
 */

type Rgb = readonly [number, number, number];

function hex(h: string): Rgb {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function campur(a: Rgb, b: Rgb, t: number): Rgb {
  return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
}
const PUTIH: Rgb = [255, 248, 236];
const TINTA: Rgb = hex('#1b1020');

/** Satu warna dasar punya tiga tingkat: terang, dasar, gelap. */
interface Ramp {
  terang: Rgb;
  dasar: Rgb;
  gelap: Rgb;
  /** true = tidak diberi shading (mata, cahaya). */
  datar?: boolean;
}
function ramp(h: string, datar = false): Ramp {
  const d = hex(h);
  return { dasar: d, terang: campur(d, PUTIH, 0.35), gelap: campur(d, TINTA, 0.35), datar };
}

class Kanvas {
  readonly px: Int16Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.px = new Int16Array(w * h).fill(-1);
  }
  set(x: number, y: number, c: number): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }
  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    return this.px[y * this.w + x]!;
  }
  elips(cx: number, cy: number, rx: number, ry: number, c: number): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, c);
      }
    }
  }
  kotak(x: number, y: number, w: number, h: number, c: number): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  segitiga(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: number): void {
    const minX = Math.floor(Math.min(ax, bx, cx));
    const maxX = Math.ceil(Math.max(ax, bx, cx));
    const minY = Math.floor(Math.min(ay, by, cy));
    const maxY = Math.ceil(Math.max(ay, by, cy));
    const sisi = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => (x - x2) * (y1 - y2) - (x1 - x2) * (y - y2);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + 0.5;
        const py = y + 0.5;
        const d1 = sisi(px, py, ax, ay, bx, by);
        const d2 = sisi(px, py, bx, by, cx, cy);
        const d3 = sisi(px, py, cx, cy, ax, ay);
        const neg = d1 < 0 || d2 < 0 || d3 < 0;
        const pos = d1 > 0 || d2 > 0 || d3 > 0;
        if (!(neg && pos)) this.set(x, y, c);
      }
    }
  }
  garis(x0: number, y0: number, x1: number, y1: number, c: number): void {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const xe = Math.round(x1);
    const ye = Math.round(y1);
    const dx = Math.abs(xe - x);
    const dy = -Math.abs(ye - y);
    const sx = x < xe ? 1 : -1;
    const sy = y < ye ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x, y, c);
      if (x === xe && y === ye) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
}

/** Mata besar khas Gema: putih + pupil + kilau. */
function mata(k: Kanvas, x: number, y: number, putih: number, pupil: number, besar = 2): void {
  k.kotak(x, y, besar + 1, besar + 2, putih);
  k.kotak(x + 1, y + 1, besar, besar + 1, pupil);
  k.set(x + 1, y + 1, putih);
}

interface DefSprite {
  w: number;
  h: number;
  ramps: Ramp[];
  gambar: (k: Kanvas) => void;
}

// Indeks warna bersama: 0.. = ramps per sprite. Mata selalu dua indeks terakhir.
const SPRITE: Record<string, () => DefSprite> = {
  kancilo: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#b9824f'), ramp('#e9c79a'), ramp('#4cc25a'), ramp('#2f2a2e'), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      const [badan, perut, daun, kaki, putih, pupil] = [0, 1, 2, 3, 4, 5];
      // Ekor daun
      k.elips(25, 17, 3, 2, daun);
      // Kaki ramping
      for (const x of [11, 14, 19, 22]) k.kotak(x, 24, 2, 5, kaki);
      // Badan
      k.elips(17, 20, 9, 6, badan);
      k.elips(16, 22, 6, 3, perut);
      // Kepala
      k.elips(11, 12, 7, 6.5, badan);
      k.elips(9, 15, 4, 2.5, perut);
      // Telinga daun
      k.segitiga(7, 8, 4, 0, 10, 6, daun);
      k.segitiga(14, 7, 17, 0, 12, 5, daun);
      // Mata & hidung
      mata(k, 6, 10, putih, pupil, 2);
      mata(k, 11, 10, putih, pupil, 2);
      k.set(6, 15, pupil);
      k.set(5, 15, pupil);
    },
  }),
  lampito: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#e8452c'), ramp('#ffd23f'), ramp('#a8322a'), ramp('#d9a441'), ramp('#fff8ec', true), ramp('#1b1020', true), ramp('#fff1a8', true)],
    gambar(k) {
      const [kertas, nyala, rusuk, emas, putih, pupil, cahaya] = [0, 1, 2, 3, 4, 5, 6];
      // Gantungan & tutup
      k.kotak(15, 1, 2, 3, emas);
      k.kotak(10, 4, 12, 3, emas);
      // Badan lampion
      k.elips(16, 16, 10, 9.5, kertas);
      // Rusuk
      for (const y of [10, 14, 18, 22]) for (let x = 7; x < 26; x++) if (k.get(x, y) === kertas) k.set(x, y, rusuk);
      // Nyala di dalam
      k.elips(16, 17, 4, 4, nyala);
      k.elips(16, 18, 2, 2, cahaya);
      // Bawah & rumbai
      k.kotak(11, 25, 10, 2, emas);
      for (const x of [12, 15, 18]) k.kotak(x, 27, 2, 3, nyala);
      // Wajah
      mata(k, 10, 12, putih, pupil, 2);
      mata(k, 19, 12, putih, pupil, 2);
    },
  }),
  pausi: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#3aa7ff'), ramp('#d6f0ff'), ramp('#2b6fb8'), ramp('#9fe3ff', true), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      const [badan, perut, sirip, semprot, putih, pupil] = [0, 1, 2, 3, 4, 5];
      // Semburan air
      k.kotak(12, 3, 2, 4, semprot);
      k.set(10, 3, semprot);
      k.set(15, 2, semprot);
      k.set(9, 1, semprot);
      k.set(16, 0, semprot);
      // Ekor
      k.segitiga(24, 16, 31, 9, 30, 19, sirip);
      // Badan
      k.elips(14, 19, 12, 9, badan);
      k.elips(13, 24, 9, 4, perut);
      // Sirip samping
      k.segitiga(14, 23, 20, 23, 17, 28, sirip);
      // Mata & senyum
      mata(k, 6, 15, putih, pupil, 3);
      k.garis(9, 22, 12, 23, pupil);
      k.set(13, 22, pupil);
    },
  }),
  kunangi: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#4a3b62'), ramp('#fff4b8', true), ramp('#c8ecff'), ramp('#ffd23f'), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      const [badan, pendar, sayap, antena, putih, pupil] = [0, 1, 2, 3, 4, 5];
      // Sayap
      k.elips(10, 11, 6, 4, sayap);
      k.elips(22, 11, 6, 4, sayap);
      // Antena
      k.garis(13, 7, 10, 2, antena);
      k.garis(18, 7, 21, 2, antena);
      k.set(10, 1, pendar);
      k.set(21, 1, pendar);
      // Badan & kepala
      k.elips(16, 12, 5, 5, badan);
      // Perut bercahaya
      k.elips(16, 21, 6, 6, pendar);
      k.elips(16, 17, 4, 2, badan);
      // Mata
      mata(k, 12, 10, putih, pupil, 2);
      mata(k, 17, 10, putih, pupil, 2);
    },
  }),
  kafano: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#ece4f6'), ramp('#9b6bd6'), ramp('#c9b8e6'), ramp('#fff8ec', true), ramp('#1b1020', true), ramp('#ff8fb0', true)],
    gambar(k) {
      const [kain, ikat, lipat, putih, pupil, pipi] = [0, 1, 2, 3, 4, 5];
      // Simpul atas
      k.elips(16, 3, 2.5, 2, ikat);
      k.segitiga(13, 1, 16, 3, 12, 5, ikat);
      k.segitiga(19, 1, 16, 3, 20, 5, ikat);
      // Badan kain
      k.elips(16, 14, 9, 9, kain);
      k.kotak(7, 14, 19, 10, kain);
      // Ujung bergelombang
      for (let x = 7; x < 26; x++) {
        const tinggi = 24 + (Math.floor((x - 7) / 3) % 2 === 0 ? 2 : 0);
        for (let y = 24; y < tinggi; y++) k.set(x, y, kain);
      }
      // Lipatan kain
      k.garis(11, 17, 11, 22, lipat);
      k.garis(21, 17, 21, 22, lipat);
      // Wajah
      mata(k, 11, 10, putih, pupil, 3);
      mata(k, 18, 10, putih, pupil, 3);
      k.kotak(10, 15, 2, 1, pipi);
      k.kotak(21, 15, 2, 1, pipi);
      k.kotak(15, 16, 2, 1, pupil);
    },
  }),
  bemoni: () => ({
    w: 32,
    h: 32,
    ramps: [ramp('#ffd23f'), ramp('#3c4a6b'), ramp('#2a2430'), ramp('#9aa3b5'), ramp('#e8452c'), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      const [cat, kaca, ban, velg, lampu, putih, pupil] = [0, 1, 2, 3, 4, 5, 6];
      // Antena kilat
      k.garis(22, 2, 20, 6, lampu);
      k.garis(20, 6, 23, 6, lampu);
      k.garis(23, 6, 21, 9, lampu);
      // Badan
      k.kotak(5, 10, 22, 14, cat);
      k.elips(10, 12, 5, 4, cat);
      k.kotak(9, 8, 16, 4, cat);
      // Kaca depan (= mata)
      k.kotak(7, 11, 8, 6, kaca);
      k.kotak(17, 11, 8, 6, kaca);
      mata(k, 9, 12, putih, pupil, 2);
      mata(k, 19, 12, putih, pupil, 2);
      // Strip petir
      k.garis(6, 20, 26, 20, lampu);
      // Lampu depan
      k.kotak(4, 18, 2, 2, putih);
      // Roda (tiga)
      for (const x of [9, 22]) {
        k.elips(x, 25, 3.5, 3.5, ban);
        k.elips(x, 25, 1.5, 1.5, velg);
      }
    },
  }),
  gerobak_hampa: () => ({
    w: 48,
    h: 48,
    ramps: [ramp('#c0583a'), ramp('#f3e2c0'), ramp('#e8452c'), ramp('#6b4a33'), ramp('#2a2430'), ramp('#9aa3b5'), ramp('#ffd23f', true), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      const [kayu, tenda, merah, gelapKayu, ban, velg, api, putih, pupil] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      // Tenda bergaris
      for (let x = 4; x < 44; x++) {
        const c = Math.floor((x - 4) / 5) % 2 === 0 ? merah : tenda;
        for (let y = 6; y < 13; y++) k.set(x, y, c);
        if (Math.floor((x - 4) / 5) % 2 === 0) k.set(x, 13, merah);
      }
      // Tiang
      k.kotak(7, 13, 2, 12, gelapKayu);
      k.kotak(39, 13, 2, 12, gelapKayu);
      // Badan gerobak
      k.kotak(4, 24, 40, 13, kayu);
      k.kotak(4, 24, 40, 2, gelapKayu);
      // Mulut menganga
      k.kotak(12, 27, 24, 7, pupil);
      for (let x = 13; x < 35; x += 3) {
        k.segitiga(x, 27, x + 2, 27, x + 1, 29, putih);
        k.segitiga(x, 34, x + 2, 34, x + 1, 32, putih);
      }
      // Mata di tenda
      mata(k, 14, 15, putih, pupil, 4);
      mata(k, 28, 15, putih, pupil, 4);
      // Api kompor
      k.segitiga(40, 23, 44, 23, 42, 17, api);
      // Roda
      for (const x of [12, 36]) {
        k.elips(x, 40, 6, 6, ban);
        k.elips(x, 40, 2.5, 2.5, velg);
      }
    },
  }),
};

/** Bentuk sederhana untuk Gema tanpa gambar khusus: bola elemen dengan mata. */
function spriteCadangan(warna: string): DefSprite {
  return {
    w: 32,
    h: 32,
    ramps: [ramp(warna), ramp('#fff8ec', true), ramp('#1b1020', true)],
    gambar(k) {
      k.elips(16, 19, 11, 10, 0);
      mata(k, 10, 15, 1, 2, 3);
      mata(k, 18, 15, 1, 2, 3);
    },
  };
}

export interface OpsiSprite {
  hampa?: boolean;
  /** Warna elemen untuk sprite cadangan. */
  warnaElemen?: string;
}

/** Hitung piksel RGBA sprite (tanpa DOM) — dipakai canvas Phaser & potret HTML. */
export function rgbaSprite(id: string, o: OpsiSprite = {}): { w: number; h: number; data: Uint8ClampedArray } {
  const def = (SPRITE[id] ?? (() => spriteCadangan(o.warnaElemen ?? '#9aa3b5')))();
  const k = new Kanvas(def.w, def.h);
  def.gambar(k);
  const data = new Uint8ClampedArray(def.w * def.h * 4);
  const tulis = (x: number, y: number, c: Rgb) => {
    let warna = c;
    if (o.hampa) {
      const abu = Math.round(c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11);
      warna = campur(c, [abu, abu, abu + 8], 0.78);
    }
    const i = (y * def.w + x) * 4;
    data[i] = warna[0];
    data[i + 1] = warna[1];
    data[i + 2] = warna[2];
    data[i + 3] = 255;
  };
  for (let y = 0; y < def.h; y++) {
    for (let x = 0; x < def.w; x++) {
      const c = k.get(x, y);
      if (c < 0) {
        // Garis tepi: piksel kosong yang bersebelahan dengan isi.
        const tetangga = [k.get(x - 1, y), k.get(x + 1, y), k.get(x, y - 1), k.get(x, y + 1)].some((n) => n >= 0);
        if (tetangga) tulis(x, y, TINTA);
        continue;
      }
      const r = def.ramps[c]!;
      if (r.datar) {
        tulis(x, y, r.dasar);
        continue;
      }
      // Cahaya dari kiri atas: tepi kiri/atas terang, tepi kanan/bawah gelap.
      const kosongKiriAtas = k.get(x - 1, y) !== c || k.get(x, y - 1) !== c;
      const kosongKananBawah = k.get(x + 1, y) !== c || k.get(x, y + 1) !== c || k.get(x + 1, y + 1) !== c;
      tulis(x, y, kosongKiriAtas && !kosongKananBawah ? r.terang : kosongKananBawah && !kosongKiriAtas ? r.gelap : r.dasar);
    }
  }
  if (o.hampa) {
    // Retakan putih: pola deterministik di atas badan.
    const retak = [
      [0.3, 0.25, 0.45, 0.45],
      [0.45, 0.45, 0.38, 0.62],
      [0.45, 0.45, 0.62, 0.55],
      [0.62, 0.55, 0.7, 0.72],
    ];
    const kanvasRetak = new Kanvas(def.w, def.h);
    for (const [x0, y0, x1, y1] of retak) kanvasRetak.garis(x0! * def.w, y0! * def.h, x1! * def.w, y1! * def.h, 0);
    for (let y = 0; y < def.h; y++) {
      for (let x = 0; x < def.w; x++) {
        if (kanvasRetak.get(x, y) === 0 && k.get(x, y) >= 0) {
          const i = (y * def.w + x) * 4;
          data[i] = 250;
          data[i + 1] = 250;
          data[i + 2] = 255;
        }
      }
    }
  }
  return { w: def.w, h: def.h, data };
}

/** Buat <canvas> berisi sprite (ukuran asli, untuk tekstur Phaser). */
export function kanvasSprite(id: string, o: OpsiSprite = {}): HTMLCanvasElement {
  const { w, h, data } = rgbaSprite(id, o);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c;
}

const cachePotret = new Map<string, string>();
/** Data URL sprite untuk potret di UI HTML (di-cache). */
export function urlPotret(id: string, o: OpsiSprite = {}): string {
  const kunci = `${id}|${o.hampa ? 1 : 0}|${o.warnaElemen ?? ''}`;
  let url = cachePotret.get(kunci);
  if (!url) {
    url = kanvasSprite(id, o).toDataURL('image/png');
    cachePotret.set(kunci, url);
  }
  return url;
}

/**
 * Ikon peta 16×16 dari sprite 32×32 (atau 48×48): tiap blok dipilih warna isi
 * yang paling sering (garis tepi diabaikan), lalu diberi garis tepi 1 piksel
 * baru. Hasilnya tetap pixel art tajam, bukan sprite yang diperkecil kabur.
 */
export function rgbaIkon(id: string, o: OpsiSprite = {}, ukuran = 16): { w: number; h: number; data: Uint8ClampedArray } {
  const src = rgbaSprite(id, o);
  const f = src.w / ukuran;
  const isi = new Array<Rgb | null>(ukuran * ukuran).fill(null);
  const tinta = TINTA.join(',');
  for (let y = 0; y < ukuran; y++) {
    for (let x = 0; x < ukuran; x++) {
      const hitung = new Map<string, number>();
      let kosong = 0;
      for (let yy = 0; yy < f; yy++) {
        for (let xx = 0; xx < f; xx++) {
          const i = ((Math.floor(y * f) + yy) * src.w + Math.floor(x * f) + xx) * 4;
          if (src.data[i + 3] === 0) {
            kosong++;
            continue;
          }
          const kunci = `${src.data[i]},${src.data[i + 1]},${src.data[i + 2]}`;
          if (kunci === tinta) continue;
          hitung.set(kunci, (hitung.get(kunci) ?? 0) + 1);
        }
      }
      if (kosong * 2 > f * f || hitung.size === 0) continue;
      const [terbanyak] = [...hitung.entries()].sort((a, b) => b[1] - a[1])[0]!;
      isi[y * ukuran + x] = terbanyak.split(',').map(Number) as unknown as Rgb;
    }
  }
  const data = new Uint8ClampedArray(ukuran * ukuran * 4);
  for (let y = 0; y < ukuran; y++) {
    for (let x = 0; x < ukuran; x++) {
      const c = isi[y * ukuran + x];
      const tepi = !c && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
        const nx = x + dx!;
        const ny = y + dy!;
        return nx >= 0 && ny >= 0 && nx < ukuran && ny < ukuran && !!isi[ny * ukuran + nx];
      });
      const warna = c ?? (tepi ? TINTA : null);
      if (!warna) continue;
      const i = (y * ukuran + x) * 4;
      data[i] = warna[0];
      data[i + 1] = warna[1];
      data[i + 2] = warna[2];
      data[i + 3] = 255;
    }
  }
  return { w: ukuran, h: ukuran, data };
}

export function kanvasIkon(id: string, o: OpsiSprite = {}): HTMLCanvasElement {
  const { w, h, data } = rgbaIkon(id, o);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  return c;
}
