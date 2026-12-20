/**
 * Reducer petualangan (Fase 2): rover di peta, musuh terlihat, peti, jebakan,
 * modul, hadiah & meter Akrab, Titik Rehat, dan hasil battle dungeon.
 * Murni: (state, perintah) → (state baru, event). Tanpa DOM/Phaser.
 */
import type { ModulId } from '../../schemas';
import { mulaiBattle, musuhUntukExp, retakanBawaan } from '../battle/engine';
import type { BattleState, HasilLangkah, Kesulitan, SetupBattle, SetupUnit, Taktik, Tim } from '../battle/types';
import { efektivitasTunggal } from '../battle/elemen';
import { expBattle, expUntukGema, statPadaLevel, tambahExp } from '../gema/stat';
import type { Konten } from '../konten';
import { buatRng, gabungSeed } from '../rng';
import { buatLantai, dalam, dataLantai, idx, jarakDari, petakJalan } from './generator';
import {
  ARAH,
  DELTA,
  PETAK,
  type Arah,
  type EventDungeon,
  type Ekspedisi,
  type GemaMilik,
  type IsiPeti,
  type Lantai,
  type MusuhPeta,
  type PerintahDungeon,
  type Petualangan,
  type Pos,
} from './types';

export const JENIS_ITEM_BATTLE = new Set(['heal', 'semangat', 'status', 'hidupkan', 'meriam']);
const MODUL_URUT: readonly ModulId[] = ['meriam', 'pemindai', 'bor'];

export interface HasilDungeon {
  p: Petualangan;
  ev: EventDungeon[];
}

const salin = <T>(x: T): T => structuredClone(x);

// ---------------------------------------------------------------------------
// Pembantu
// ---------------------------------------------------------------------------

export function hpMaksGema(k: Konten, g: { wujud: string; level: number }): number {
  const w = k.wujud.get(g.wujud);
  return w ? statPadaLevel(k, w, g.level).hpMaks : 1;
}

export function timSiap(p: Petualangan): GemaMilik[] {
  return p.tim.filter((g) => g.hp > 0);
}

export function levelRata(daftar: readonly { level: number }[]): number {
  return daftar.length ? daftar.reduce((a, g) => a + g.level, 0) / daftar.length : 1;
}

function uidBaru(p: Petualangan): string {
  p.nomor += 1;
  return `g${p.nomor}`;
}

function gemaBaru(p: Petualangan, wujud: string, level: number): GemaMilik {
  return { uid: uidBaru(p), wujud, level, exp: 0, hp: 1 };
}

/** Masukkan Gema baru ke tim, atau ke Sarang kalau Ruang Kargo penuh (GDD: tidak ada rekrut yang hilang). */
function tampung(k: Konten, p: Petualangan, g: GemaMilik): 'tim' | 'sarang' {
  if (p.tim.length < k.dungeon.rover.slotTim) {
    p.tim.push(g);
    return 'tim';
  }
  p.sarang.push(g);
  return 'sarang';
}

export function musuhDi(l: Lantai, x: number, y: number): MusuhPeta | undefined {
  return l.musuh.find((m) => m.x === x && m.y === y);
}
const petiTertutupDi = (l: Lantai, x: number, y: number) => l.peti.find((p) => !p.dibuka && p.x === x && p.y === y);
const objekDi = (l: Lantai, x: number, y: number) => l.objek.find((o) => o.x === x && o.y === y);

/** Kabut perang: buka petak di sekitar rover, dan seluruh ruangan yang sedang dimasuki. */
export function terangi(k: Konten, e: Ekspedisi): void {
  const l = e.lantai;
  const r = k.dungeon.rover.radiusTerang;
  const tandai = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dalam(l, x + dx, y + dy)) e.kenal[idx(l, x + dx, y + dy)] = 1;
  };
  const jarak = jarakDari(l, e.pos);
  for (let i = 0; i < jarak.length; i++) {
    const d = jarak[i]!;
    if (d < 0 || d > r) continue;
    const x = i % l.w;
    tandai(x, (i - x) / l.w);
  }
  for (const ru of l.ruang) {
    if (e.pos.x < ru.x || e.pos.y < ru.y || e.pos.x >= ru.x + ru.w || e.pos.y >= ru.y + ru.h) continue;
    for (let y = ru.y - 1; y <= ru.y + ru.h; y++) for (let x = ru.x - 1; x <= ru.x + ru.w; x++) if (dalam(l, x, y)) e.kenal[idx(l, x, y)] = 1;
  }
}

// ---------------------------------------------------------------------------
// Membuat petualangan & masuk lantai
// ---------------------------------------------------------------------------

export function petualanganBaru(k: Konten, starter: string, seed: number): Petualangan {
  const d = k.dungeon;
  if (!d.awal.pilihan.includes(starter)) throw new Error(`Starter tidak valid: ${starter}`);
  const p: Petualangan = {
    seed: seed >>> 0,
    tim: [],
    sarang: [],
    tas: { ...d.awal.tas },
    koin: d.awal.koin,
    daya: d.rover.dayaMaks,
    modul: [],
    progres: {},
    ekspedisi: null,
    tutorial: [],
    telur: [],
    tawaran: null,
    nomor: 0,
    statistik: { lantai: 0, rekrut: 0, peti: 0 },
  };
  p.tim.push(gemaBaru(p, starter, d.awal.level));
  return p;
}

/** Lantai yang boleh dipilih dari Markas: 1, Titik Rehat (setelah dicapai), semua (setelah bos kalah). */
export function lantaiBolehMulai(k: Konten, p: Petualangan, lapisan: number): number[] {
  const pr = p.progres[lapisan];
  const lp = k.dungeon.lapisan.find((x) => x.id === lapisan);
  if (!lp) return [];
  const hasil = [1];
  lp.lantai.forEach((d, i) => {
    const n = i + 1;
    if (n === 1 || !pr) return;
    if (pr.bos ? n <= pr.tertinggi : d.jenis === 'rehat' && pr.rehat) hasil.push(n);
  });
  return hasil;
}

/**
 * Wujud yang elemennya unggul atas salah satu elemen tim. Lantai tutorial (`aman`)
 * tidak memunculkannya: battle 1 lawan 1 di awal permainan hampir selalu ditentukan elemen.
 */
export function musuhPenghukum(k: Konten, tim: readonly GemaMilik[]): string[] {
  const elemenTim = new Set(tim.flatMap((g) => k.wujud.get(g.wujud)?.elemen ?? []));
  return [...k.wujud.values()].filter((w) => w.elemen.some((e) => [...elemenTim].some((b) => efektivitasTunggal(k, e, b) === 'unggul'))).map((w) => w.id);
}

function masukLantai(k: Konten, p: Petualangan, lapisan: number, nomor: number, ev: EventDungeon[]): void {
  p.nomor += 1;
  const lantai = buatLantai(k, gabungSeed(p.seed, lapisan, nomor, p.nomor), lapisan, nomor, { hindari: musuhPenghukum(k, p.tim) });
  const e: Ekspedisi = {
    lapisan,
    lantai,
    pos: { ...lantai.mulai },
    arah: 'bawah',
    kenal: new Array<number>(lantai.w * lantai.h).fill(0),
    dipindai: false,
    langkah: 0,
    tenang: 1,
    rng: gabungSeed(p.seed, lapisan, nomor, p.nomor, 0xa11),
    titikSimpan: { lantai: salin(lantai), pos: { ...lantai.mulai } },
    battle: null,
  };
  terangi(k, e);
  p.ekspedisi = e;
  const pr = (p.progres[lapisan] ??= { tertinggi: 0, rehat: false, bos: false });
  pr.tertinggi = Math.max(pr.tertinggi, nomor);
  if (lantai.jenis === 'rehat') pr.rehat = true;
  p.statistik.lantai += 1;
  ev.push({ t: 'lantai', nomor, jenis: lantai.jenis });
  // Modul baru dari Pak Darsa saat Lapisan mencapai lantainya.
  for (const m of MODUL_URUT) {
    if (!p.modul.includes(m) && nomor >= k.dungeon.rover.modul[m]) {
      p.modul.push(m);
      ev.push({ t: 'modul', modul: m });
    }
  }
}

export function mulaiEkspedisi(k: Konten, p0: Petualangan, lapisan: number, nomor: number): HasilDungeon {
  const p = salin(p0);
  const ev: EventDungeon[] = [];
  if (!lantaiBolehMulai(k, p, lapisan).includes(nomor)) return { p: p0, ev: [{ t: 'tolak', alasan: 'lantaiTerkunci' }] };
  // Berangkat dari Markas dengan tim pulih.
  for (const g of p.tim) g.hp = 1;
  p.daya = k.dungeon.rover.dayaMaks;
  masukLantai(k, p, lapisan, nomor, ev);
  return { p, ev };
}

// ---------------------------------------------------------------------------
// Gerak musuh
// ---------------------------------------------------------------------------

/** Musuh bergerak satu langkah setiap pemain melangkah. true = battle dimulai. */
function gerakMusuh(k: Konten, e: Ekspedisi, ev: EventDungeon[]): boolean {
  if (e.tenang > 0) {
    e.tenang -= 1;
    return false;
  }
  const l = e.lantai;
  const rng = buatRng(e.rng);
  const halang = (x: number, y: number) => !!petiTertutupDi(l, x, y) || !!objekDi(l, x, y);
  const jarak = jarakDari(l, e.pos, halang);
  const kejar = k.dungeon.rover.jarakKejar;
  let mulai = false;
  for (const m of l.musuh) {
    if (m.bos || mulai) continue;
    const di = jarak[idx(l, m.x, m.y)]!;
    const bebas = (x: number, y: number) => dalam(l, x, y) && petakJalan(l.petak[idx(l, x, y)]) && !halang(x, y) && !musuhDi(l, x, y);
    let pilih: Arah | null = null;
    if (di > 0 && di <= kejar) {
      // Kejar: langkah yang mendekatkan ke rover.
      const calon = ARAH.filter((a) => {
        const [dx, dy] = DELTA[a];
        const nx = m.x + dx;
        const ny = m.y + dy;
        if (!dalam(l, nx, ny) || jarak[idx(l, nx, ny)] !== di - 1) return false;
        return (nx === e.pos.x && ny === e.pos.y) || bebas(nx, ny);
      });
      if (calon.length) pilih = rng.pick(calon);
    } else if (rng.chance(0.5)) {
      const calon = ARAH.filter((a) => {
        const [dx, dy] = DELTA[a];
        return bebas(m.x + dx, m.y + dy) && !(m.x + dx === e.pos.x && m.y + dy === e.pos.y);
      });
      if (calon.length) pilih = rng.pick(calon);
    }
    if (!pilih) continue;
    const [dx, dy] = DELTA[pilih];
    m.arah = pilih;
    if (m.x + dx === e.pos.x && m.y + dy === e.pos.y) {
      // Musuh menabrak rover. Dari belakang = musuh dapat Gelombang.
      const sergap: Tim | null = pilih === e.arah ? 'musuh' : null;
      e.battle = { musuh: m.id, sergap, peserta: [] };
      ev.push({ t: 'battle', musuh: m.id, sergap });
      mulai = true;
      continue;
    }
    m.x += dx;
    m.y += dy;
    ev.push({ t: 'musuhGerak', id: m.id, ke: { x: m.x, y: m.y }, arah: pilih });
  }
  e.rng = rng.state;
  return mulai;
}

// ---------------------------------------------------------------------------
// Reducer
// ---------------------------------------------------------------------------

function tolak(p: Petualangan, alasan: string): HasilDungeon {
  return { p, ev: [{ t: 'tolak', alasan }] };
}

export function jalankan(k: Konten, p0: Petualangan, cmd: PerintahDungeon): HasilDungeon {
  // Perintah yang tidak butuh ekspedisi.
  if (cmd.t === 'tawaran') {
    if (!p0.tawaran) return tolak(p0, 'tidakAdaTawaran');
    const p = salin(p0);
    if (cmd.terima) {
      tampung(k, p, p.tawaran!);
      p.statistik.rekrut += 1;
    }
    p.tawaran = null;
    return { p, ev: [] };
  }
  if (cmd.t === 'tutorial') {
    if (p0.tutorial.includes(cmd.id)) return { p: p0, ev: [] };
    const p = salin(p0);
    p.tutorial.push(cmd.id);
    return { p, ev: [] };
  }
  if (cmd.t === 'tukarTim') return tukarTim(p0, cmd.uid, cmd.dengan);
  if (cmd.t === 'pakai') return pakaiItem(k, p0, cmd.item, cmd.uid);

  const e0 = p0.ekspedisi;
  if (!e0) return tolak(p0, 'tidakDiDungeon');
  if (e0.battle) return tolak(p0, 'sedangBattle');
  if (p0.tawaran) return tolak(p0, 'adaTawaran');
  const p = salin(p0);
  const e = p.ekspedisi!;
  const l = e.lantai;
  const ev: EventDungeon[] = [];
  const r = k.dungeon.rover;

  switch (cmd.t) {
    case 'hadap': {
      // Berbalik tanpa melangkah (untuk membidik Gift/Drill): musuh tidak bergerak.
      e.arah = cmd.arah;
      ev.push({ t: 'hadap', arah: cmd.arah });
      return { p, ev };
    }
    case 'gerak': {
      e.arah = cmd.arah;
      const [dx, dy] = DELTA[cmd.arah];
      const x = e.pos.x + dx;
      const y = e.pos.y + dy;
      if (!dalam(l, x, y) || !petakJalan(l.petak[idx(l, x, y)])) {
        ev.push({ t: 'hadap', arah: cmd.arah }, { t: 'tabrak', arah: cmd.arah });
        return { p, ev };
      }
      const m = musuhDi(l, x, y);
      if (m) {
        // Menabrak musuh dari belakang (searah hadapnya) = pemain dapat Gelombang.
        const sergap: Tim | null = !m.bos && cmd.arah === m.arah ? 'pemain' : null;
        e.battle = { musuh: m.id, sergap, peserta: [] };
        ev.push({ t: 'hadap', arah: cmd.arah }, { t: 'battle', musuh: m.id, sergap });
        return { p, ev };
      }
      const peti = petiTertutupDi(l, x, y);
      if (peti) {
        peti.dibuka = true;
        p.statistik.peti += 1;
        terimaIsi(k, p, peti.isi);
        ev.push({ t: 'hadap', arah: cmd.arah }, { t: 'peti', id: peti.id, isi: peti.isi });
        return { p, ev };
      }
      const obj = objekDi(l, x, y);
      if (obj) {
        ev.push({ t: 'hadap', arah: cmd.arah }, { t: 'objek', id: obj.id, jenis: obj.jenis });
        return { p, ev };
      }
      e.pos = { x, y };
      e.langkah += 1;
      // Gema yang sadar pulih sedikit tiap langkah (pingsan tetap pingsan).
      for (const g of p.tim) if (g.hp > 0) g.hp = Math.min(1, g.hp + r.regenLangkah);
      ev.push({ t: 'gerak', ke: { x, y }, arah: cmd.arah });
      const jb = l.jebakan.find((j) => j.x === x && j.y === y);
      if (jb) {
        l.jebakan = l.jebakan.filter((j) => j !== jb);
        ev.push({ t: 'jebakan', id: jb.id, jenis: jb.jenis });
        if (jb.jenis === 'listrik') {
          // Tidak pernah membuat Gema pingsan.
          for (const g of p.tim) if (g.hp > 0) g.hp = Math.max(0.01, g.hp - k.dungeon.jebakan.listrikHp);
        } else if (jb.jenis === 'ranjau') {
          p.daya = Math.max(0, p.daya - k.dungeon.jebakan.ranjauDaya);
        } else {
          // Kabut pengacau peta: peta yang sudah dikenal dan hasil Pemindai hilang.
          e.kenal.fill(0);
          e.dipindai = false;
          for (const j of l.jebakan) j.terlihat = false;
        }
      }
      terangi(k, e);
      if (l.tangga && x === l.tangga.x && y === l.tangga.y) ev.push({ t: 'tangga' });
      gerakMusuh(k, e, ev);
      return { p, ev };
    }
    case 'pindai': {
      if (!p.modul.includes('pemindai')) return tolak(p0, 'modulBelumAda');
      if (e.dipindai) return tolak(p0, 'sudahDipindai');
      if (p.daya < r.biaya.pemindai) return tolak(p0, 'dayaKurang');
      p.daya -= r.biaya.pemindai;
      e.dipindai = true;
      e.kenal.fill(1);
      for (const j of l.jebakan) j.terlihat = true;
      ev.push({ t: 'pindai' });
      return { p, ev };
    }
    case 'bor': {
      if (!p.modul.includes('bor')) return tolak(p0, 'modulBelumAda');
      const [dx, dy] = DELTA[e.arah];
      const x = e.pos.x + dx;
      const y = e.pos.y + dy;
      if (!dalam(l, x, y) || l.petak[idx(l, x, y)] !== PETAK.RETAK) return tolak(p0, 'tidakAdaRetak');
      if (p.daya < r.biaya.bor) return tolak(p0, 'dayaKurang');
      p.daya -= r.biaya.bor;
      l.petak[idx(l, x, y)] = PETAK.LANTAI;
      for (let yy = y - 2; yy <= y + 2; yy++) for (let xx = x - 2; xx <= x + 2; xx++) if (dalam(l, xx, yy)) e.kenal[idx(l, xx, yy)] = 1;
      ev.push({ t: 'bor', pos: { x, y } });
      return { p, ev };
    }
    case 'hadiah': {
      const it = k.item.get(cmd.item);
      if (!it || it.jenis !== 'hadiah' || !it.selera) return tolak(p0, 'bukanHadiah');
      if ((p.tas[cmd.item] ?? 0) <= 0) return tolak(p0, 'itemHabis');
      const [dx, dy] = DELTA[e.arah];
      let sasaran: MusuhPeta | undefined;
      for (let i = 1; i <= r.jarakHadiah; i++) {
        const x = e.pos.x + dx * i;
        const y = e.pos.y + dy * i;
        if (!dalam(l, x, y) || !petakJalan(l.petak[idx(l, x, y)]) || petiTertutupDi(l, x, y) || objekDi(l, x, y)) break;
        sasaran = musuhDi(l, x, y);
        if (sasaran) break;
      }
      if (!sasaran) {
        ev.push({ t: 'hadiahMeleset' });
        return { p, ev };
      }
      if (sasaran.bos) return tolak(p0, 'bosTidakMau');
      p.tas[cmd.item] = (p.tas[cmd.item] ?? 0) - 1;
      const pemimpin = k.wujud.get(sasaran.tim[0]!.wujud);
      const suka = !!pemimpin?.selera.includes(it.selera);
      const a = k.dungeon.akrab;
      const tambah = Math.round(a.dasar * (suka ? a.suka : a.tidakSuka));
      const sebelum = sasaran.akrab;
      sasaran.akrab = Math.min(100, sasaran.akrab + tambah);
      ev.push({ t: 'akrab', musuh: sasaran.id, tambah: sasaran.akrab - sebelum, nilai: sasaran.akrab, suka });
      // Memberi hadiah memakai satu langkah: musuh lain tetap bergerak.
      gerakMusuh(k, e, ev);
      return { p, ev };
    }
    case 'turun': {
      if (!l.tangga || e.pos.x !== l.tangga.x || e.pos.y !== l.tangga.y) return tolak(p0, 'bukanTangga');
      masukLantai(k, p, e.lapisan, l.nomor + 1, ev);
      return { p, ev };
    }
    case 'rawat': {
      if (!l.objek.some((o) => o.jenis === 'rawat')) return tolak(p0, 'bukanRehat');
      for (const g of p.tim) g.hp = 1;
      p.daya = r.dayaMaks;
      e.titikSimpan = { lantai: salin(l), pos: { ...e.pos } };
      ev.push({ t: 'rawat' });
      return { p, ev };
    }
    case 'beli': {
      const d = dataLantai(k, e.lapisan, l.nomor);
      if (d?.jenis !== 'rehat' || !d.toko.includes(cmd.item)) return tolak(p0, 'tidakDijual');
      const it = k.item.get(cmd.item)!;
      const n = Math.max(1, Math.floor(cmd.jumlah));
      if (p.koin < it.harga * n) return tolak(p0, 'koinKurang');
      p.koin -= it.harga * n;
      p.tas[cmd.item] = (p.tas[cmd.item] ?? 0) + n;
      ev.push({ t: 'beli', item: cmd.item, jumlah: n });
      return { p, ev };
    }
    case 'pulang': {
      // Darurat: dari menu, kapan saja di luar battle. Lantai yang sudah dicapai tetap terbuka.
      if (!cmd.darurat && !l.objek.some((o) => o.jenis === 'pulang')) return tolak(p0, 'tidakAdaPortal');
      p.ekspedisi = null;
      for (const g of p.tim) g.hp = 1;
      p.daya = r.dayaMaks;
      ev.push({ t: 'pulang' });
      return { p, ev };
    }
  }
}

function terimaIsi(k: Konten, p: Petualangan, isi: IsiPeti): void {
  if (isi.tipe === 'item') p.tas[isi.item] = (p.tas[isi.item] ?? 0) + isi.jumlah;
  else if (isi.tipe === 'koin') p.koin += isi.jumlah;
  else p.telur.push({ uid: uidBaru(p), wujud: isi.wujud, sisa: k.dungeon.telurBattle });
}

/** Item di luar battle: heal, hidupkan, dan Aki Kancil (Daya rover). */
function pakaiItem(k: Konten, p0: Petualangan, id: string, uid?: string): HasilDungeon {
  const it = k.item.get(id);
  if (!it) return tolak(p0, 'itemTidakDikenal');
  if ((p0.tas[id] ?? 0) <= 0) return tolak(p0, 'itemHabis');
  if (p0.ekspedisi?.battle) return tolak(p0, 'sedangBattle');
  const p = salin(p0);
  if (it.jenis === 'rover') {
    if (p.daya >= k.dungeon.rover.dayaMaks) return tolak(p0, 'dayaPenuh');
    p.daya = Math.min(k.dungeon.rover.dayaMaks, p.daya + Math.round(k.dungeon.rover.dayaMaks * (it.daya ?? 0)));
  } else if (it.jenis === 'heal' || it.jenis === 'hidupkan') {
    const sasaran = it.target === 'tim' ? p.tim.filter((g) => g.hp > 0) : p.tim.filter((g) => g.uid === uid);
    if (sasaran.length === 0) return tolak(p0, 'tidakAdaSasaran');
    if (it.jenis === 'hidupkan') {
      if (sasaran.some((g) => g.hp > 0)) return tolak(p0, 'sasaranTidakPingsan');
    } else {
      if (sasaran.some((g) => g.hp <= 0)) return tolak(p0, 'sasaranPingsan');
      if (sasaran.every((g) => g.hp >= 1)) return tolak(p0, 'hpPenuh');
    }
    for (const ef of it.efek) {
      for (const g of sasaran) {
        if (ef.tipe === 'heal') g.hp = Math.min(1, g.hp + ef.persen);
        else if (ef.tipe === 'hidupkan') g.hp = ef.persen;
      }
    }
  } else {
    return tolak(p0, 'hanyaDiBattle');
  }
  p.tas[id] = p.tas[id]! - 1;
  return { p, ev: [{ t: 'pakai', item: id, uid: uid ?? null }] };
}

/** Tukar urutan dua Gema di tim, atau tukar Gema tim dengan Gema di Sarang. */
function tukarTim(p0: Petualangan, a: string, b: string): HasilDungeon {
  if (p0.ekspedisi?.battle) return tolak(p0, 'sedangBattle');
  const p = salin(p0);
  const ia = p.tim.findIndex((g) => g.uid === a);
  if (ia < 0) return tolak(p0, 'tidakDiTim');
  const ib = p.tim.findIndex((g) => g.uid === b);
  if (ib >= 0) {
    [p.tim[ia], p.tim[ib]] = [p.tim[ib]!, p.tim[ia]!];
    return { p, ev: [] };
  }
  const is = p.sarang.findIndex((g) => g.uid === b);
  if (is < 0) return tolak(p0, 'tidakDitemukan');
  [p.tim[ia], p.sarang[is]] = [p.sarang[is]!, p.tim[ia]!];
  return { p, ev: [] };
}

// ---------------------------------------------------------------------------
// Battle dungeon
// ---------------------------------------------------------------------------

export interface OpsiBattleDungeon {
  seed: number;
  kesulitan: Kesulitan;
  taktikBawaan: Taktik;
}

/** Susun SetupBattle dari tim yang masih sanggup bertarung dan grup musuh di peta. */
export function setupBattleDungeon(k: Konten, p: Petualangan, o: OpsiBattleDungeon): { setup: SetupBattle; peserta: string[] } {
  const e = p.ekspedisi;
  if (!e?.battle) throw new Error('Tidak ada battle dungeon yang menunggu');
  const m = e.lantai.musuh.find((x) => x.id === e.battle!.musuh);
  if (!m) throw new Error(`Musuh ${e.battle.musuh} tidak ada di lantai`);
  const siap = timSiap(p).slice(0, 6);
  if (siap.length === 0) throw new Error('Semua Gema pingsan');
  const rng = buatRng(gabungSeed(o.seed, 0x5e7));
  const pemain: SetupUnit[] = siap.map((g) => ({ wujud: g.wujud, level: g.level, taktik: g.taktik ?? o.taktikBawaan, hpRasio: g.hp }));
  const musuh: SetupUnit[] = m.tim.slice(0, 3).map((u) => {
    const bos = !!k.wujud.get(u.wujud)?.bos;
    const hasil: SetupUnit = { ...u, tipe: bos ? 'bos' : (u.tipe ?? 'biasa') };
    if (u.hampa && !bos && !u.retakan) hasil.retakan = retakanBawaan(k, u.wujud, rng);
    return hasil;
  });
  const tas: Record<string, number> = {};
  for (const [id, n] of Object.entries(p.tas)) if (n > 0 && JENIS_ITEM_BATTLE.has(k.item.get(id)?.jenis ?? '')) tas[id] = n;
  const setup: SetupBattle = { seed: o.seed, kesulitan: o.kesulitan, tas, pemain, musuh };
  if (e.battle.sergap) setup.sergap = e.battle.sergap;
  return { setup, peserta: siap.map((g) => g.uid) };
}

/** Mulai battle dungeon: hasilnya disimpan di GameState.battle oleh pemanggil. */
export function mulaiBattleDungeon(k: Konten, p0: Petualangan, o: OpsiBattleDungeon): { p: Petualangan; battle: HasilLangkah } {
  const { setup, peserta } = setupBattleDungeon(k, p0, o);
  const p = salin(p0);
  p.ekspedisi!.battle!.peserta = peserta;
  return { p, battle: mulaiBattle(setup, k) };
}

export interface LaporanBattle {
  hasil: 'menang' | 'kalah' | 'seri';
  exp: { uid: string; wujud: string; exp: number; level: number; naik: number }[];
  koin: number;
  /** Gema yang menawarkan diri (lihat p.tawaran). */
  tawaran: GemaMilik | null;
  /** Peluang rekrut yang dipakai (0..100), untuk ditampilkan jujur. */
  peluangRekrut: number;
  menetas: { gema: GemaMilik; ke: 'tim' | 'sarang' }[];
  bos: boolean;
}

/** Terapkan hasil battle dungeon ke petualangan: EXP, HP terbawa, item, koin, rekrut, telur. */
export function selesaikanBattle(k: Konten, p0: Petualangan, bs: BattleState): { p: Petualangan; laporan: LaporanBattle } {
  const e0 = p0.ekspedisi;
  if (!e0?.battle) throw new Error('Tidak ada battle dungeon');
  const p = salin(p0);
  const e = p.ekspedisi!;
  const info = e.battle!;
  const l = e.lantai;
  const m = l.musuh.find((x) => x.id === info.musuh);
  const hasil: LaporanBattle['hasil'] = bs.pemenang === 'pemain' ? 'menang' : bs.pemenang === 'musuh' ? 'kalah' : 'seri';
  const laporan: LaporanBattle = { hasil, exp: [], koin: 0, tawaran: null, peluangRekrut: 0, menetas: [], bos: !!m?.bos };

  // Item yang terpakai di battle (Perintah Penjaga) ikut berkurang di tas.
  for (const [id, n] of Object.entries(bs.tas)) p.tas[id] = n;

  // HP terbawa + EXP.
  const peserta = info.peserta.map((uid, i) => ({ g: p.tim.find((x) => x.uid === uid), u: bs.units.find((x) => x.id === `p${i}`) }));
  const musuhExp = musuhUntukExp(bs);
  const dasar = hasil === 'menang' ? expBattle(k, musuhExp) : 0;
  const rata = levelRata(peserta.flatMap(({ g }) => (g ? [g] : [])));
  for (const { g, u } of peserta) {
    if (!g || !u) continue;
    g.hp = u.pingsan ? 0 : Math.max(0.01, u.hp / u.hpMaks);
    if (hasil !== 'menang') continue;
    const exp = expUntukGema(k, dasar, { level: g.level, rataTim: rata, cadangan: u.slot < 0 });
    const naik = tambahExp(k, g.level, g.exp, exp);
    g.level = naik.level;
    g.exp = naik.exp;
    laporan.exp.push({ uid: g.uid, wujud: g.wujud, exp, level: g.level, naik: naik.naik });
  }
  e.battle = null;

  if (hasil === 'menang') {
    laporan.koin = Math.round(musuhExp.reduce((a, x) => a + x.level * k.dungeon.koinPerLevel * (x.bos ? 5 : x.elite ? 2 : 1), 0));
    p.koin += laporan.koin;
    if (m) {
      l.musuh = l.musuh.filter((x) => x !== m);
      if (m.bos) {
        const pr = (p.progres[e.lapisan] ??= { tertinggi: l.nomor, rehat: true, bos: false });
        pr.bos = true;
        l.objek.push({ id: 'pulang', x: m.x, y: m.y, jenis: 'pulang' });
      } else if (m.akrab > 0) {
        // Meter Akrab = peluang rekrut. Calon: musuh yang pingsan terakhir.
        laporan.peluangRekrut = m.akrab;
        const rng = buatRng(e.rng);
        const dapat = rng.next() * 100 < m.akrab;
        e.rng = rng.state;
        const calon = bs.units.find((u) => u.id === bs.pingsanTerakhir) ?? bs.units.find((u) => u.tim === 'musuh');
        if (dapat && calon && !k.wujud.get(calon.wujud)?.hanyaMusuh) {
          p.tawaran = gemaBaru(p, calon.wujud, calon.level);
          laporan.tawaran = p.tawaran;
        }
      }
    }
    // Telur menetas setelah beberapa battle, langsung di level rata-rata tim.
    const levelTim = Math.max(1, Math.round(levelRata(p.tim)));
    for (const t of p.telur) t.sisa -= 1;
    for (const t of p.telur.filter((x) => x.sisa <= 0)) {
      const g = gemaBaru(p, t.wujud, levelTim);
      laporan.menetas.push({ gema: g, ke: tampung(k, p, g) });
    }
    p.telur = p.telur.filter((x) => x.sisa > 0);
    e.tenang = 2;
  } else if (hasil === 'kalah') {
    // GDD: kembali ke titik simpan terakhir di lantai itu, dengan semua item yang sudah ditemukan.
    const dibuka = new Set(l.peti.filter((x) => x.dibuka).map((x) => x.id));
    const lantai = salin(e.titikSimpan.lantai);
    for (const pt of lantai.peti) if (dibuka.has(pt.id)) pt.dibuka = true;
    e.lantai = lantai;
    e.pos = { ...e.titikSimpan.pos };
    e.kenal = new Array<number>(lantai.w * lantai.h).fill(0);
    e.dipindai = false;
    for (const g of p.tim) g.hp = 1;
    e.tenang = 2;
    terangi(k, e);
  } else {
    e.tenang = 3;
  }
  return { p, laporan };
}

/** Lantai di mana rover sedang berdiri adalah tangga? */
export function diTangga(e: Ekspedisi): boolean {
  return !!e.lantai.tangga && e.pos.x === e.lantai.tangga.x && e.pos.y === e.lantai.tangga.y;
}

export function posSama(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}
