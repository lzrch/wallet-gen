/**
 * Generator lantai ber-seed (GDD "Eksplorasi dan dungeon"). Murni: seed yang
 * sama selalu menghasilkan lantai yang sama.
 *
 * Jaminan (dites untuk ratusan seed):
 *  - semua petak lantai yang bisa diinjak saling terhubung tanpa melewati
 *    peti atau jebakan, jadi jebakan "selalu bisa dilewati atau dihindari";
 *  - tangga selalu bisa dicapai tanpa Bor;
 *  - musuh tidak muncul dekat titik mulai.
 */
import type { LantaiData, LapisanData } from '../../schemas';
import type { SetupUnit } from '../battle/types';
import type { Konten } from '../konten';
import { buatRng, type Rng } from '../rng';
import { ARAH, DELTA, PETAK, type IsiPeti, type Lantai, type MusuhPeta, type Petak, type Pos, type Ruang } from './types';

export const JARAK_AMAN_MUSUH = 6;

export const idx = (l: { w: number }, x: number, y: number) => y * l.w + x;
export const dalam = (l: { w: number; h: number }, x: number, y: number) => x >= 0 && y >= 0 && x < l.w && y < l.h;

/** Petak bisa diinjak (abaikan objek). */
export function petakJalan(p: Petak | undefined): boolean {
  return p === PETAK.LANTAI || p === PETAK.TANGGA;
}

/** BFS jarak dari satu titik; `halang` = petak tambahan yang tidak bisa dilewati. */
export function jarakDari(l: Lantai, awal: Pos, halang: (x: number, y: number) => boolean = () => false): Int32Array {
  const jarak = new Int32Array(l.w * l.h).fill(-1);
  if (!dalam(l, awal.x, awal.y)) return jarak;
  const antre: number[] = [idx(l, awal.x, awal.y)];
  jarak[antre[0]!] = 0;
  for (let i = 0; i < antre.length; i++) {
    const c = antre[i]!;
    const x = c % l.w;
    const y = (c - x) / l.w;
    for (const a of ARAH) {
      const [dx, dy] = DELTA[a];
      const nx = x + dx;
      const ny = y + dy;
      if (!dalam(l, nx, ny)) continue;
      const n = idx(l, nx, ny);
      if (jarak[n]! >= 0 || !petakJalan(l.petak[n]) || halang(nx, ny)) continue;
      jarak[n] = jarak[c]! + 1;
      antre.push(n);
    }
  }
  return jarak;
}

/** Ambil acak berbobot. */
function pilihBobot<T extends { bobot: number }>(rng: Rng, daftar: readonly T[]): T {
  const total = daftar.reduce((a, b) => a + b.bobot, 0);
  let r = rng.next() * total;
  for (const d of daftar) {
    r -= d.bobot;
    if (r < 0) return d;
  }
  return daftar[daftar.length - 1]!;
}

function kosong(w: number, h: number, nomor: number, lapisan: number, jenis: Lantai['jenis']): Lantai {
  return { lapisan, nomor, jenis, w, h, petak: new Array<Petak>(w * h).fill(PETAK.DINDING), ruang: [], mulai: { x: 1, y: 1 }, tangga: null, musuh: [], peti: [], jebakan: [], objek: [] };
}

function gali(l: Lantai, x: number, y: number): void {
  if (dalam(l, x, y) && x > 0 && y > 0 && x < l.w - 1 && y < l.h - 1) l.petak[idx(l, x, y)] = PETAK.LANTAI;
}

const tengah = (r: Ruang): Pos => ({ x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) });
const diRuang = (r: Ruang, x: number, y: number) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

/** Isi peti acak dari tabel loot. */
export function isiPetiAcak(k: Konten, rng: Rng, lapisan: LapisanData): IsiPeti {
  const d = pilihBobot(rng, k.dungeon.peti);
  if (d.tipe === 'item') return { tipe: 'item', item: d.item, jumlah: rng.int(d.jumlah[0], d.jumlah[1]) };
  if (d.tipe === 'koin') return { tipe: 'koin', jumlah: rng.int(d.jumlah[0], d.jumlah[1]) };
  return { tipe: 'telur', wujud: pilihBobot(rng, lapisan.musuh).wujud };
}

/** Tim musuh satu grup di peta. */
function timMusuh(rng: Rng, kolam: LapisanData['musuh'], d: Extract<LantaiData, { jenis: 'biasa' }>, elite: boolean): SetupUnit[] {
  const n = rng.int(d.grup[0], d.grup[1]);
  const tim: SetupUnit[] = [];
  for (let i = 0; i < n; i++) {
    const u: SetupUnit = { wujud: pilihBobot(rng, kolam).wujud, level: rng.int(d.level[0], d.level[1]) };
    if (rng.chance(d.hampa)) u.hampa = true;
    if (elite && i === 0) {
      u.tipe = 'elite';
      u.level += 2;
    }
    tim.push(u);
  }
  return tim;
}

/** Semua petak jalan (tanpa peti/jebakan) masih satu wilayah terhubung? */
function tetapTerhubung(l: Lantai, blok: Set<number>): boolean {
  const halang = (x: number, y: number) => blok.has(idx(l, x, y));
  const jarak = jarakDari(l, l.mulai, halang);
  for (let i = 0; i < l.petak.length; i++) {
    if (!petakJalan(l.petak[i]) || blok.has(i)) continue;
    if (jarak[i]! < 0) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Lantai prosedural
// ---------------------------------------------------------------------------

function lantaiBiasa(k: Konten, seed: number, lapisan: LapisanData, nomor: number, d: Extract<LantaiData, { jenis: 'biasa' }>, hindari: readonly string[]): Lantai {
  const rng = buatRng(seed);
  const tersaring = lapisan.musuh.filter((m) => !hindari.includes(m.wujud) && m.bobot > 0);
  const kolam = tersaring.length ? tersaring : lapisan.musuh;
  const [w, h] = d.ukuran;
  const l = kosong(w, h, nomor, lapisan.id, 'biasa');
  const target = rng.int(d.ruang[0], d.ruang[1]);

  // 1. Ruangan tidak bertumpuk (dengan jarak 1 petak).
  for (let coba = 0; coba < 400 && l.ruang.length < target; coba++) {
    const rw = rng.int(4, 7);
    const rh = rng.int(3, 5);
    const r: Ruang = { x: rng.int(1, w - rw - 2), y: rng.int(1, h - rh - 2), w: rw, h: rh };
    const tabrak = l.ruang.some((o) => r.x - 1 <= o.x + o.w && o.x - 1 <= r.x + r.w && r.y - 1 <= o.y + o.h && o.y - 1 <= r.y + r.h);
    if (tabrak) continue;
    l.ruang.push(r);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) gali(l, x, y);
  }

  // 2. Hubungkan dengan pohon rentang minimum (Prim) + 1 sambungan ekstra untuk putaran.
  const c = l.ruang.map(tengah);
  const masuk = new Set([0]);
  const sambung: [number, number][] = [];
  while (masuk.size < c.length) {
    let terbaik: [number, number, number] | null = null;
    for (const a of masuk) {
      for (let b = 0; b < c.length; b++) {
        if (masuk.has(b)) continue;
        const dd = Math.abs(c[a]!.x - c[b]!.x) + Math.abs(c[a]!.y - c[b]!.y);
        if (!terbaik || dd < terbaik[2]) terbaik = [a, b, dd];
      }
    }
    masuk.add(terbaik![1]);
    sambung.push([terbaik![0], terbaik![1]]);
  }
  if (c.length > 3) {
    const a = rng.int(0, c.length - 1);
    let b = rng.int(0, c.length - 1);
    if (b === a) b = (a + 1) % c.length;
    sambung.push([a, b]);
  }
  for (const [a, b] of sambung) {
    const p = c[a]!;
    const q = c[b]!;
    const datarDulu = rng.chance(0.5);
    const tikungan = datarDulu ? { x: q.x, y: p.y } : { x: p.x, y: q.y };
    for (const [u, v] of [[p, tikungan], [tikungan, q]] as const) {
      for (let x = Math.min(u.x, v.x); x <= Math.max(u.x, v.x); x++) gali(l, x, u.y);
      for (let y = Math.min(u.y, v.y); y <= Math.max(u.y, v.y); y++) gali(l, v.x, y);
    }
  }

  // 3. Mulai di ruang pertama, tangga di ruang terjauh (jarak jalan).
  l.mulai = c[0]!;
  const jarakMulai = jarakDari(l, l.mulai);
  let jauh = 1;
  for (let i = 1; i < c.length; i++) if (jarakMulai[idx(l, c[i]!.x, c[i]!.y)]! > jarakMulai[idx(l, c[jauh]!.x, c[jauh]!.y)]!) jauh = i;
  const rt = l.ruang[jauh]!;
  l.tangga = { x: rng.int(rt.x, rt.x + rt.w - 1), y: rng.int(rt.y, rt.y + rt.h - 1) };
  l.petak[idx(l, l.tangga.x, l.tangga.y)] = PETAK.TANGGA;

  const terpakai = new Set<number>([idx(l, l.mulai.x, l.mulai.y), idx(l, l.tangga.x, l.tangga.y)]);
  const sekitarMulai = (x: number, y: number) => Math.abs(x - l.mulai.x) + Math.abs(y - l.mulai.y) <= 2;
  let nomorId = 0;

  // 4. Ceruk rahasia di balik dinding retak (butuh Bor), masing-masing berisi peti.
  const blok = new Set<number>();
  for (let i = 0, coba = 0; i < d.retak && coba < 200; coba++) {
    const r = rng.pick(l.ruang);
    const a = rng.pick(ARAH);
    const [dx, dy] = DELTA[a];
    // Titik di tepi ruang menghadap ke luar.
    const tx = a === 'kiri' ? r.x - 1 : a === 'kanan' ? r.x + r.w : rng.int(r.x, r.x + r.w - 1);
    const ty = a === 'atas' ? r.y - 1 : a === 'bawah' ? r.y + r.h : rng.int(r.y, r.y + r.h - 1);
    const ceruk = [
      [tx + dx, ty + dy],
      [tx + dx * 2, ty + dy * 2],
    ] as const;
    const semua = [[tx, ty], ...ceruk] as const;
    // Dinding & ceruk harus padat dinding, termasuk tetangga samping ceruk (supaya tidak bocor ke koridor).
    const aman = semua.every(([x, y]) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && l.petak[idx(l, x, y)] === PETAK.DINDING) &&
      ceruk.every(([x, y]) => ARAH.every((b) => {
        const [ex, ey] = DELTA[b];
        const nx = x + ex;
        const ny = y + ey;
        if ((nx === tx && ny === ty) || ceruk.some(([cx, cy]) => cx === nx && cy === ny)) return true;
        return l.petak[idx(l, nx, ny)] === PETAK.DINDING;
      }));
    if (!aman) continue;
    l.petak[idx(l, tx, ty)] = PETAK.RETAK;
    for (const [x, y] of ceruk) l.petak[idx(l, x, y)] = PETAK.LANTAI;
    const [px, py] = ceruk[1];
    l.peti.push({ id: `c${nomorId++}`, x: px, y: py, isi: isiPetiAcak(k, rng, lapisan), dibuka: false });
    terpakai.add(idx(l, px, py));
    i++;
  }
  // Ceruk tertutup Dinding Retak: periksa konektivitas tanpa ceruk.
  const cerukPetak = new Set<number>();
  for (const p of l.peti) {
    cerukPetak.add(idx(l, p.x, p.y));
    for (const a of ARAH) {
      const [dx, dy] = DELTA[a];
      const n = idx(l, p.x + dx, p.y + dy);
      if (l.petak[n] === PETAK.LANTAI && !l.ruang.some((r) => diRuang(r, p.x + dx, p.y + dy))) cerukPetak.add(n);
    }
  }
  for (const n of cerukPetak) blok.add(n);

  // 5. Peti di dalam ruangan, tanpa memutus jalan.
  const jumlahPeti = rng.int(d.peti[0], d.peti[1]);
  for (let i = 0, coba = 0; i < jumlahPeti && coba < 200; coba++) {
    const r = rng.pick(l.ruang);
    const x = rng.int(r.x, r.x + r.w - 1);
    const y = rng.int(r.y, r.y + r.h - 1);
    const n = idx(l, x, y);
    if (terpakai.has(n) || sekitarMulai(x, y)) continue;
    blok.add(n);
    if (!tetapTerhubung(l, blok)) {
      blok.delete(n);
      continue;
    }
    terpakai.add(n);
    l.peti.push({ id: `p${nomorId++}`, x, y, isi: isiPetiAcak(k, rng, lapisan), dibuka: false });
    i++;
  }

  // 6. Jebakan (tersembunyi sampai dipindai), juga tanpa memutus jalan.
  const jumlahJebakan = rng.int(d.jebakan[0], d.jebakan[1]);
  const jenisJebakan = ['listrik', 'ranjau', 'kabut'] as const;
  for (let i = 0, coba = 0; i < jumlahJebakan && coba < 300; coba++) {
    const x = rng.int(1, w - 2);
    const y = rng.int(1, h - 2);
    const n = idx(l, x, y);
    if (l.petak[n] !== PETAK.LANTAI || terpakai.has(n) || blok.has(n) || sekitarMulai(x, y)) continue;
    blok.add(n);
    if (!tetapTerhubung(l, blok)) {
      blok.delete(n);
      continue;
    }
    terpakai.add(n);
    l.jebakan.push({ id: `j${nomorId++}`, x, y, jenis: rng.pick(jenisJebakan), terlihat: false });
    i++;
  }

  // 7. Musuh terlihat, jauh dari titik mulai.
  const jarak = jarakDari(l, l.mulai, (x, y) => blok.has(idx(l, x, y)));
  const jumlahMusuh = rng.int(d.musuh[0], d.musuh[1]);
  for (let i = 0, coba = 0; i < jumlahMusuh && coba < 300; coba++) {
    const r = rng.pick(l.ruang);
    const x = rng.int(r.x, r.x + r.w - 1);
    const y = rng.int(r.y, r.y + r.h - 1);
    const n = idx(l, x, y);
    if (terpakai.has(n) || jarak[n]! < JARAK_AMAN_MUSUH) continue;
    terpakai.add(n);
    const elite = i < d.elite;
    const m: MusuhPeta = { id: `m${nomorId++}`, x, y, arah: rng.pick(ARAH), tim: timMusuh(rng, kolam, d, elite), akrab: 0, elite, bos: false };
    l.musuh.push(m);
    i++;
  }
  return l;
}

// ---------------------------------------------------------------------------
// Lantai buatan tangan
// ---------------------------------------------------------------------------

/**
 * Peta teks: # dinding, . lantai, S mulai, > tangga, R rawat, T toko, P pulang, B bos.
 * Titik Rehat dan ruang bos didesain tangan (GDD: "Bos Lapisan (desain tangan)").
 */
const PETA_REHAT = [
  '###############',
  '#.............#',
  '#..R.......T..#',
  '#.............#',
  '#.....###.....#',
  '#.....#P#.....#',
  '#.............#',
  '#.............#',
  '#......S......#',
  '#.............#',
  '#......>......#',
  '###############',
];

const PETA_BOS = [
  '#################',
  '#######...#######',
  '#####.......#####',
  '####.........####',
  '###...........###',
  '###.....B.....###',
  '###...........###',
  '####.........####',
  '#####.......#####',
  '#######...#######',
  '########.########',
  '########.########',
  '#######...#######',
  '#######.S.#######',
  '#######..R#######',
  '#################',
];

function dariTeks(baris: readonly string[], lapisan: number, nomor: number, jenis: Lantai['jenis']): { l: Lantai; tanda: Map<string, Pos> } {
  const l = kosong(baris[0]!.length, baris.length, nomor, lapisan, jenis);
  const tanda = new Map<string, Pos>();
  baris.forEach((b, y) =>
    [...b].forEach((ch, x) => {
      if (ch === '#') return;
      l.petak[idx(l, x, y)] = ch === '>' ? PETAK.TANGGA : PETAK.LANTAI;
      if (ch !== '.' && ch !== '>') tanda.set(ch, { x, y });
      if (ch === '>') l.tangga = { x, y };
    }),
  );
  l.mulai = tanda.get('S')!;
  l.ruang.push({ x: 1, y: 1, w: l.w - 2, h: l.h - 2 });
  return { l, tanda };
}

function lantaiRehat(lapisan: number, nomor: number): Lantai {
  const { l, tanda } = dariTeks(PETA_REHAT, lapisan, nomor, 'rehat');
  l.objek.push({ id: 'rawat', ...tanda.get('R')!, jenis: 'rawat' }, { id: 'toko', ...tanda.get('T')!, jenis: 'toko' }, { id: 'pulang', ...tanda.get('P')!, jenis: 'pulang' });
  return l;
}

function lantaiBos(lapisan: number, nomor: number, d: Extract<LantaiData, { jenis: 'bos' }>): Lantai {
  const { l, tanda } = dariTeks(PETA_BOS, lapisan, nomor, 'bos');
  const b = tanda.get('B')!;
  l.musuh.push({ id: 'bos', x: b.x, y: b.y, arah: 'bawah', tim: d.tim.map((u) => ({ ...u })), akrab: 0, elite: false, bos: true });
  // Mata air sebelum bos: pulih penuh + titik simpan, supaya percobaan pertama adil.
  l.objek.push({ id: 'rawat', ...tanda.get('R')!, jenis: 'rawat' });
  return l;
}

/** Buat lantai ke-`nomor` (mulai dari 1) suatu Lapisan. */
export interface OpsiLantai {
  /** Wujud yang tidak boleh muncul sebagai musuh (lantai tutorial `aman`). Diabaikan bila kolam jadi kosong. */
  hindari?: readonly string[];
}

export function buatLantai(k: Konten, seed: number, lapisanId: number, nomor: number, opsi: OpsiLantai = {}): Lantai {
  const lapisan = k.dungeon.lapisan.find((x) => x.id === lapisanId);
  if (!lapisan) throw new Error(`Lapisan tidak dikenal: ${lapisanId}`);
  const d = lapisan.lantai[nomor - 1];
  if (!d) throw new Error(`Lapisan ${lapisanId} tidak punya lantai ${nomor}`);
  if (d.jenis === 'rehat') return lantaiRehat(lapisanId, nomor);
  if (d.jenis === 'bos') return lantaiBos(lapisanId, nomor, d);
  return lantaiBiasa(k, seed, lapisan, nomor, d, d.aman ? (opsi.hindari ?? []) : []);
}

export function dataLantai(k: Konten, lapisanId: number, nomor: number): LantaiData | undefined {
  return k.dungeon.lapisan.find((x) => x.id === lapisanId)?.lantai[nomor - 1];
}
