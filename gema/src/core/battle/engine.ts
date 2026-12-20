/**
 * Mesin battle GEMA — logika murni tanpa Phaser/DOM.
 *
 *   terapkan(state, perintah) → { state baru, events[] }
 *
 * State lama tidak pernah diubah. Semua keacakan lewat RNG ber-seed yang
 * state-nya disimpan di BattleState, jadi hasil battle bisa diulang persis.
 * Scene Phaser hanya memutar ulang `events`.
 */
import type { Efek, ElemenId, SkillData, StatusId } from '../../schemas';
import { konten as kontenBawaan, type Konten } from '../konten';
import { buatRng, type Rng } from '../rng';
import { khasTerbuka, loadoutBawaan, statPadaLevel } from '../gema/stat';
import { faktorFokus, peluangKena, rumusDamage, statEfektif } from './damage';
import { pengaliElemen } from './elemen';
import { bangunAntrian, terapkanGoyah, terapkanNyalip, unitAktif } from './giliran';
import { cariResonansi } from './resonansi';
import { pilihAksiOtomatis, tingkatAcak } from './ai';
import {
  STATUS_BURUK,
  aktifTim,
  arahkanTarget,
  biayaHpPaksa,
  biayaSemangat,
  cariUnit,
  daftarSkillUnit,
  jumlahBuruk,
  lawanDari,
  skillData,
} from './util';
import type {
  BattleEvent,
  BattleState,
  EntriGiliran,
  Efektivitas,
  HasilLangkah,
  Perintah,
  SetupBattle,
  SetupUnit,
  Tim,
  Unit,
} from './types';

interface Ctx {
  s: BattleState;
  rng: Rng;
  ev: BattleEvent[];
  k: Konten;
}

/** Penyerang: Gema di arena, atau rover (Meriam Item) yang memakai rata-rata tim. */
interface Penyerang {
  tim: Tim;
  unit: Unit | null;
  kuat: number;
  level: number;
}

function penyerangDari(u: Unit, k: Konten): Penyerang {
  return { tim: u.tim, unit: u, kuat: statEfektif(k, u, 'kuat'), level: u.level };
}

function penyerangRover(c: Ctx): Penyerang {
  const tim = aktifTim(c.s, 'pemain');
  const rata = (f: (u: Unit) => number) => (tim.length ? tim.reduce((a, u) => a + f(u), 0) / tim.length : 1);
  return { tim: 'pemain', unit: null, kuat: rata((u) => statEfektif(c.k, u, 'kuat')), level: rata((u) => u.level) };
}

// ---------------------------------------------------------------------------
// Membuat battle
// ---------------------------------------------------------------------------

function buatUnit(k: Konten, su: SetupUnit, tim: Tim, idx: number, kesulitan: string): Unit {
  const w = k.wujud.get(su.wujud);
  if (!w) throw new Error(`Wujud tidak dikenal: ${su.wujud}`);
  const st = statPadaLevel(k, w, su.level);
  const lemah = tim === 'musuh' && kesulitan === 'cerita' ? k.aturan.ai.musuhCeritaStat : 1;
  const bos = !!w.bos && tim === 'musuh';
  const retakan: ElemenId[] | null = su.retakan ?? (bos ? [...w.bos!.retakan] : null);
  const hampa = !!su.hampa || bos || !!su.retakan;
  return {
    id: `${tim === 'pemain' ? 'p' : 'm'}${idx}`,
    tim,
    wujud: w.id,
    level: su.level,
    tahap: w.tahap,
    elemen: [...w.elemen],
    hpMaks: Math.round(st.hpMaks * lemah),
    kuat: Math.round(st.kuat * lemah),
    tahan: Math.round(st.tahan * lemah),
    fokus: Math.round(st.fokus * lemah),
    cepat: Math.round(st.cepat * lemah),
    hp: su.hpRasio === undefined ? Math.round(st.hpMaks * lemah) : Math.max(1, Math.min(Math.round(st.hpMaks * lemah), Math.round(st.hpMaks * lemah * su.hpRasio))),
    semangat: k.aturan.battle.semangatAwal,
    skill: su.skill ?? (bos ? w.skill.map((x) => x.id) : loadoutBawaan(w, su.level)),
    khas: bos ? null : khasTerbuka(w, su.level) ? w.khas : null,
    slot: idx < 3 ? idx : -1,
    pingsan: false,
    status: [],
    mod: [],
    perisai: 0,
    kebal: false,
    kuda: null,
    bertahan: 0,
    menyiapkan: null,
    retakan: hampa ? (retakan ? [...retakan] : null) : null,
    retakanAwal: hampa ? (retakan ? [...retakan] : null) : null,
    pecah: null,
    tipe: bos ? 'bos' : (su.tipe ?? 'biasa'),
    taktik: su.taktik ?? 'serang_habis',
    mundurBerikut: 0,
    utangGiliran: false,
    giliranKe: 0,
  };
}

/** Retakan bawaan untuk Gema Hampa: elemen yang unggul atasnya (2–4 ikon). */
export function retakanBawaan(k: Konten, wujudId: string, rng: Rng): ElemenId[] {
  const w = k.wujud.get(wujudId);
  if (!w) return [];
  const pengalah: ElemenId[] = [];
  for (const e of k.elemen.values()) if (e.unggul.includes(w.elemen[0]!)) pengalah.push(e.id);
  const hasil = [...pengalah];
  while (hasil.length < 2) hasil.push(rng.pick(pengalah.length ? pengalah : [...k.elemen.keys()]));
  if (hasil.length < 4 && rng.chance(0.5)) hasil.push(rng.pick(hasil));
  return hasil.slice(0, 4);
}

export function mulaiBattle(setup: SetupBattle, k: Konten = kontenBawaan()): HasilLangkah {
  if (setup.pemain.length === 0 || setup.musuh.length === 0) throw new Error('Tiap tim butuh minimal 1 Gema');
  const kesulitan = setup.kesulitan ?? 'normal';
  const s: BattleState = {
    versi: 1,
    seed: setup.seed >>> 0,
    rng: setup.seed >>> 0,
    putaran: 0,
    antrian: [],
    giliran: null,
    fase: 'perintah',
    pemenang: null,
    units: [
      ...setup.pemain.slice(0, 6).map((u, i) => buatUnit(k, u, 'pemain', i, kesulitan)),
      ...setup.musuh.slice(0, 6).map((u, i) => buatUnit(k, u, 'musuh', i, kesulitan)),
    ],
    resonansiPutaran: {},
    gelombangDipakai: { pemain: false, musuh: false },
    perintahPenjagaDipakai: false,
    nyalip: [],
    tas: { ...(setup.tas ?? {}) },
    kesulitan,
    statistik: { aksi: 0, resonansi: 0, gelombang: 0, pecah: 0 },
    sergap: setup.sergap ?? null,
    pingsanTerakhir: null,
  };
  s.hpAwal = Object.fromEntries(s.units.map((u) => [u.id, u.hp]));
  const c: Ctx = { s, rng: buatRng(s.rng), ev: [], k };
  c.ev.push({ t: 'mulai', putaran: 1 });
  lanjutkan(c);
  s.rng = c.rng.state;
  return { state: s, events: c.ev };
}

// ---------------------------------------------------------------------------
// Reducer utama
// ---------------------------------------------------------------------------

export function terapkan(state: BattleState, p: Perintah, k: Konten = kontenBawaan()): HasilLangkah {
  const alasan = periksaPerintah(state, p, k);
  if (alasan) return { state, events: [{ t: 'tolak', alasan }] };

  const s = structuredClone(state);
  const c: Ctx = { s, rng: buatRng(s.rng), ev: [], k };

  if (p.jenis === 'penjaga') {
    jalankanPerintahPenjaga(c, p);
    if (!cekSelesai(c)) {
      // Giliran Gema belum dipakai: tetap menunggu perintah untuk Gema yang sama.
      const u = cariUnit(s, s.giliran?.unit);
      if (u && !u.pingsan && u.slot >= 0) {
        c.ev.push({ t: 'menunggu', unit: u.id });
      } else {
        s.giliran = null;
        lanjutkan(c);
      }
    }
  } else {
    const u = cariUnit(s, s.giliran!.unit)!;
    jalankanAksi(c, u, p);
    akhiriGiliran(c);
    lanjutkan(c);
  }
  s.rng = c.rng.state;
  return { state: s, events: c.ev };
}

/** Kembalikan alasan penolakan, atau null jika perintah sah. */
export function periksaPerintah(s: BattleState, p: Perintah, k: Konten = kontenBawaan()): string | null {
  if (s.fase !== 'perintah' || !s.giliran) return 'battle_tidak_menunggu';
  const u = cariUnit(s, s.giliran.unit);
  if (!u || u.tim !== 'pemain') return 'bukan_giliran_pemain';

  if (p.jenis === 'penjaga') {
    if (s.perintahPenjagaDipakai) return 'perintah_penjaga_sudah_dipakai';
    if (p.aksi === 'semangati') {
      const t = cariUnit(s, p.target);
      if (!t || t.tim !== 'pemain' || t.pingsan || t.slot < 0) return 'target_tidak_sah';
      return null;
    }
    const it = k.item.get(p.item);
    if (!it) return 'item_tidak_dikenal';
    if ((s.tas[p.item] ?? 0) <= 0) return 'item_habis';
    if (it.target === 'teman') {
      const t = cariUnit(s, p.target);
      if (!t || t.tim !== 'pemain' || t.pingsan) return 'target_tidak_sah';
    }
    if (it.target === 'pingsan') {
      const t = cariUnit(s, p.target);
      if (!t || t.tim !== 'pemain' || !t.pingsan) return 'target_tidak_sah';
    }
    return null;
  }

  if (p.pelaku !== u.id) return 'bukan_giliran_unit_ini';
  if (p.jenis === 'bertahan') return null;
  if (p.jenis === 'tukar') {
    const cad = cariUnit(s, p.cadangan);
    if (!cad || cad.tim !== 'pemain' || cad.slot >= 0 || cad.pingsan) return 'cadangan_tidak_sah';
    return null;
  }
  // skill
  const dimiliki = p.skill === k.aturan.battle.seruduk || p.skill === 'bertahan' || p.skill === 'panggil_teman' || daftarSkillUnit(u).includes(p.skill);
  if (!dimiliki) return 'skill_tidak_dimiliki';
  const sk = k.skill.get(p.skill);
  if (!sk) return 'skill_tidak_dikenal';
  const hp = biayaHpPaksa(k, u, sk);
  if (hp > 0 && hp >= u.hp) return 'hp_tidak_cukup';
  if (sk.target === 'teman') {
    const t = cariUnit(s, p.target ?? u.id);
    if (!t || t.tim !== u.tim || t.pingsan || t.slot < 0) return 'target_tidak_sah';
  }
  if (p.skill === 'panggil_teman') {
    const cad = cariUnit(s, p.target);
    if (!cad || cad.tim !== 'pemain' || cad.slot >= 0 || cad.pingsan) return 'cadangan_tidak_sah';
  }
  return null;
}

// ---------------------------------------------------------------------------
// Alur putaran & giliran
// ---------------------------------------------------------------------------

function lanjutkan(c: Ctx): void {
  const { s } = c;
  let pengaman = 0;
  while (s.fase !== 'selesai') {
    if (pengaman++ > 5000) throw new Error('Battle macet (loop tak berujung)');
    if (cekSelesai(c)) return;

    if (!s.giliran) {
      if (s.antrian.length === 0) {
        akhiriPutaran(c);
        if (cekSelesai(c)) return;
        mulaiPutaran(c);
        if (s.antrian.length === 0) {
          // Tidak ada yang bisa bertindak (mis. semua utang giliran): lanjut putaran berikutnya.
          continue;
        }
      }
      const e = s.antrian.shift()!;
      const u = cariUnit(s, e.unit);
      if (!u || u.pingsan || u.slot < 0) continue;
      s.giliran = e;
      const bisa = mulaiGiliran(c, u, e);
      if (!bisa) {
        akhiriGiliran(c);
        isiSlotKosong(c);
        continue;
      }
      if (u.menyiapkan) {
        jalankanPamungkas(c, u);
        akhiriGiliran(c);
        continue;
      }
      if (u.tim === 'pemain') {
        c.ev.push({ t: 'menunggu', unit: u.id });
        return;
      }
      const aksi = pilihAksiOtomatis(c.k, s, u, { acak: tingkatAcak(c.k, s.kesulitan, u.tipe), rng: c.rng });
      if (aksi.telegraf) {
        telegrafkan(c, u, aksi.telegraf.skill, aksi.telegraf.target);
      } else {
        jalankanAksi(c, u, aksi.perintah);
      }
      akhiriGiliran(c);
    } else {
      // Ada giliran pemain yang belum dipakai (mis. setelah Perintah Penjaga).
      return;
    }
  }
}

function mulaiPutaran(c: Ctx): void {
  const { s } = c;
  s.putaran += 1;
  s.resonansiPutaran = {};
  s.gelombangDipakai = { pemain: false, musuh: false };
  s.perintahPenjagaDipakai = false;
  s.antrian = bangunAntrian(c.k, s, true);
  c.ev.push({ t: 'putaran', putaran: s.putaran });
  // Sergap dari belakang di peta dungeon: Gema tercepat tim itu dapat aksi Gelombang pertama.
  if (s.putaran === 1 && s.sergap) {
    const pertama = s.antrian.map((e) => cariUnit(s, e.unit)).find((u) => u?.tim === s.sergap);
    if (pertama) beriGelombang(c, s.sergap, pertama);
  }
}

function akhiriPutaran(c: Ctx): void {
  const { s } = c;
  for (const u of s.units) {
    if (u.pecah?.habisAkhirPutaran) {
      u.pecah = null;
      if (u.retakanAwal && !u.pingsan) {
        u.retakan = [...u.retakanAwal];
        c.ev.push({ t: 'pulihRetakan', target: u.id });
      }
    }
  }
  if (s.putaran >= c.k.aturan.battle.batasPutaran) selesai(c, 'seri');
}

/** Mulai giliran: buang kuda-kuda lama, isi Semangat, efek status. false = giliran hilang. */
function mulaiGiliran(c: Ctx, u: Unit, e: EntriGiliran): boolean {
  const b = c.k.aturan.battle;
  c.ev.push({ t: 'giliran', unit: u.id, gelombang: e.gelombang });
  u.kuda = null;
  u.bertahan = 0;
  u.mod = u.mod.filter((m) => m.sisa > 0);

  // Gema yang Pecah atau Kejut kehilangan aksi Gelombang-nya; hukuman giliran
  // normalnya tetap berlaku di giliran normal berikutnya.
  if (e.gelombang && (u.pecah?.lewati || u.status.some((st) => st.id === 'kejut'))) {
    c.ev.push({ t: 'lewatGiliran', unit: u.id, sebab: u.pecah?.lewati ? 'pecah' : 'kejut' });
    return false;
  }

  if (!e.gelombang) {
    u.giliranKe += 1;
    tambahSemangat(c, u, b.semangatRegen);

    for (const st of u.status) {
      if (st.id === 'terbakar' || st.id === 'racun') {
        const persen = st.id === 'terbakar' ? b.terbakarHp : b.racunHp;
        lukai(c, u, Math.max(1, Math.round(u.hpMaks * persen)), null, null, 'netral', 'status');
        if (u.pingsan) return false;
      }
    }
    const kejut = u.status.findIndex((st) => st.id === 'kejut');
    if (kejut >= 0) {
      u.status.splice(kejut, 1);
      c.ev.push({ t: 'status', target: u.id, status: 'kejut', aktif: false });
      batalkanPersiapan(c, u);
      c.ev.push({ t: 'lewatGiliran', unit: u.id, sebab: 'kejut' });
      return false;
    }
    if (u.pecah?.lewati) {
      u.pecah.lewati = false;
      u.pecah.habisAkhirPutaran = true;
      batalkanPersiapan(c, u);
      c.ev.push({ t: 'lewatGiliran', unit: u.id, sebab: 'pecah' });
      return false;
    }
  }
  return true;
}

function akhiriGiliran(c: Ctx): void {
  const { s } = c;
  const e = s.giliran;
  s.giliran = null;
  if (!e) return;
  const u = cariUnit(s, e.unit);
  if (!u || e.gelombang) return;
  // Durasi status & pengubah berkurang di akhir giliran normal pemiliknya.
  // Kejut tidak berkurang di sini: ia dipakai habis di awal giliran berikutnya.
  for (const st of u.status) if (st.id !== 'kejut') st.sisa -= 1;
  const habis = u.status.filter((st) => st.sisa <= 0);
  u.status = u.status.filter((st) => st.sisa > 0);
  for (const h of habis) c.ev.push({ t: 'status', target: u.id, status: h.id, aktif: false });
  for (const m of u.mod) if (m.sisa > 0) m.sisa -= 1;
  u.mod = u.mod.filter((m) => m.sisa > 0 || m.sumber.endsWith('#sampaiGiliran'));
}

function cekSelesai(c: Ctx): boolean {
  const { s } = c;
  if (s.fase === 'selesai') return true;
  const hidup = (t: Tim) => s.units.some((u) => u.tim === t && !u.pingsan);
  if (!hidup('pemain')) return selesai(c, 'musuh');
  if (!hidup('musuh')) return selesai(c, 'pemain');
  return false;
}

function selesai(c: Ctx, pemenang: Tim | 'seri'): true {
  c.s.fase = 'selesai';
  c.s.pemenang = pemenang;
  c.s.giliran = null;
  c.s.antrian = [];
  c.ev.push({ t: 'selesai', pemenang });
  return true;
}

// ---------------------------------------------------------------------------
// Aksi
// ---------------------------------------------------------------------------

function jalankanAksi(c: Ctx, u: Unit, p: Perintah): void {
  c.s.statistik.aksi += 1;
  if (p.jenis === 'bertahan') {
    pakaiSkill(c, u, skillData(c.k, 'bertahan'), undefined);
  } else if (p.jenis === 'tukar') {
    tukar(c, u, p.cadangan, false);
  } else if (p.jenis === 'skill') {
    pakaiSkill(c, u, skillData(c.k, p.skill), p.target);
  }
  isiSlotKosong(c);
}

function bayarBiaya(c: Ctx, u: Unit, sk: SkillData): void {
  const biaya = biayaSemangat(c.k, u, sk);
  if (biaya === 0) return;
  const hp = biayaHpPaksa(c.k, u, sk);
  const pakai = Math.min(u.semangat, biaya);
  u.semangat -= pakai;
  c.ev.push({ t: 'semangat', unit: u.id, jumlah: -pakai, nilai: u.semangat });
  if (hp > 0) {
    u.hp = Math.max(1, u.hp - hp);
    c.ev.push({ t: 'paksa', unit: u.id, hp: u.hp });
  }
}

function pakaiSkill(c: Ctx, u: Unit, sk: SkillData, targetId: string | undefined): void {
  bayarBiaya(c, u, sk);

  if (sk.id === 'panggil_teman') {
    c.ev.push({ t: 'skill', unit: u.id, skill: sk.id, target: targetId ? [targetId] : [] });
    tukar(c, u, targetId!, true);
    return;
  }
  if (sk.id === 'bertahan') {
    u.bertahan = sk.efek[0]?.tipe === 'bertahan' ? sk.efek[0].reduksi : 0.5;
    c.ev.push({ t: 'skill', unit: u.id, skill: sk.id, target: [u.id] });
    c.ev.push({ t: 'bertahan', unit: u.id });
    return;
  }

  if (sk.jenis === 'balas') {
    c.ev.push({ t: 'skill', unit: u.id, skill: sk.id, target: [u.id] });
    const kuda = sk.efek.find((e) => e.tipe === 'kuda');
    u.kuda = { skill: sk.id, reduksi: kuda?.tipe === 'kuda' ? kuda.reduksi : 0 };
    c.ev.push({ t: 'kuda', unit: u.id, skill: sk.id });
    for (const ef of sk.efek) terapkanEfek(c, ef, u, u, u);
    return;
  }

  if (sk.jenis === 'bantu') {
    const targets = targetBantu(c, u, sk, targetId);
    c.ev.push({ t: 'skill', unit: u.id, skill: sk.id, target: targets.map((t) => t.id) });
    for (const t of targets) for (const ef of sk.efek) if (efekKe(ef) !== 'diri') terapkanEfek(c, ef, u, t, u);
    for (const ef of sk.efek) if (efekKe(ef) === 'diri') terapkanEfek(c, ef, u, u, u);
    return;
  }

  // Serang & Sela
  const targets = sk.target === 'semua_musuh' ? aktifTim(c.s, lawanDari(u.tim)) : [arahkanTarget(c.s, u.tim, targetId)].filter((x): x is Unit => !!x);
  c.ev.push({ t: 'skill', unit: u.id, skill: sk.id, target: targets.map((t) => t.id) });
  serangBanyak(c, penyerangDari(u, c.k), sk, targets);
  if (sk.jenis === 'sela' && targets.length === 1) {
    const t = targets[0]!;
    if (!t.pingsan) {
      batalkanPersiapan(c, t);
      // Pelaku yang tumbang oleh Balas tidak menyalip (tidak meminjam giliran).
      if (!u.pingsan && terapkanNyalip(c.s, u, t)) c.ev.push({ t: 'nyalip', unit: u.id, target: t.id });
    }
  }
}

function efekKe(ef: Efek): string {
  return 'ke' in ef ? ef.ke : 'diri';
}

function targetBantu(c: Ctx, u: Unit, sk: SkillData, targetId: string | undefined): Unit[] {
  if (sk.target === 'tim') return aktifTim(c.s, u.tim);
  if (sk.target === 'diri') return [u];
  const t = cariUnit(c.s, targetId);
  if (t && t.tim === u.tim && !t.pingsan && t.slot >= 0) return [t];
  return [u];
}

/**
 * Jalankan satu serangan (bisa banyak target). Mengurus akurasi, Retakan,
 * Resonansi, damage, Balas, efek tambahan, Gelombang, dan Goyah.
 */
function serangBanyak(c: Ctx, p: Penyerang, sk: { id: string; kuasa: number | null; elemen: ElemenId | null; efek: Efek[] }, targets: Unit[]): void {
  let kenaKelemahan = false;
  let resonansiPicu = false;
  let kena = 0;
  let ditahan = 0;
  const abaikanPerisai = sk.efek.some((e) => e.tipe === 'abaikanPerisai');

  for (const t of targets) {
    if (t.pingsan) continue;
    const r = serangan(c, p, t, { kuasa: sk.kuasa ?? 0, elemen: sk.elemen, abaikanPerisai, bisaResonansi: true, jenis: p.unit ? 'serangan' : 'meriam' });
    if (!r.kena) continue;
    kena += 1;
    if (r.efektivitas === 'unggul') kenaKelemahan = true;
    if (r.efektivitas === 'kalah') ditahan += 1;
    if (r.resonansi) resonansiPicu = true;
    if (!t.pingsan) {
      for (const ef of sk.efek) if (efekKe(ef) === 'target') terapkanEfek(c, ef, p.unit, t, p.unit);
    }
    if (p.unit && !p.unit.pingsan && r.damage > 0) pemicuBalas(c, t, p.unit, r.damage);
    // Penyerang tumbang oleh Balas: sisa target tidak ikut terkena.
    if (p.unit?.pingsan) break;
  }
  if (p.unit && !p.unit.pingsan) {
    for (const ef of sk.efek) if (efekKe(ef) === 'diri') terapkanEfek(c, ef, p.unit, p.unit, p.unit);
  }

  // Tempo: Gelombang untuk kelemahan/Resonansi; Goyah kalau semua serangan ditahan.
  const pelaku = p.unit ?? cariUnit(c.s, c.s.giliran?.unit);
  if ((kenaKelemahan || resonansiPicu) && pelaku && !pelaku.pingsan) beriGelombang(c, p.tim, pelaku);
  if (p.unit && kena > 0 && ditahan === kena && !p.unit.pingsan) {
    terapkanGoyah(c.s, p.unit, c.k.aturan.battle.goyahLangkah);
    c.ev.push({ t: 'goyah', unit: p.unit.id });
  }
}

interface HasilSerangan {
  kena: boolean;
  damage: number;
  efektivitas: Efektivitas;
  resonansi: string | null;
}

function serangan(
  c: Ctx,
  p: Penyerang,
  t: Unit,
  o: { kuasa: number; elemen: ElemenId | null; abaikanPerisai: boolean; bisaResonansi: boolean; jenis: 'serangan' | 'balas' | 'resonansi' | 'meriam' },
): HasilSerangan {
  const b = c.k.aturan.battle;
  if (!c.rng.chance(peluangKena(c.k, p.unit))) {
    c.ev.push({ t: 'meleset', unit: p.unit?.id ?? null, target: t.id });
    return { kena: false, damage: 0, efektivitas: 'netral', resonansi: null };
  }
  const { pengali, efektivitas } = pengaliElemen(c.k, o.elemen, t.elemen);
  const sudahPecah = !!t.pecah;

  // Retakan (Hampa): elemen yang cocok memecah satu ikon.
  if (o.bisaResonansi && o.elemen && t.retakan && t.retakan.length > 0 && !t.pecah) {
    const i = t.retakan.indexOf(o.elemen);
    if (i >= 0) {
      t.retakan.splice(i, 1);
      c.ev.push({ t: 'retak', target: t.id, elemen: o.elemen, sisa: t.retakan.length });
      if (t.retakan.length === 0) {
        t.pecah = { lewati: true, habisAkhirPutaran: false };
        c.s.statistik.pecah += 1;
        c.ev.push({ t: 'pecah', target: t.id });
      }
    }
  }

  // Resonansi dicatat per target per tim per putaran.
  let resonansi: string | null = null;
  if (o.bisaResonansi && o.elemen) {
    const j = (c.s.resonansiPutaran[t.id] ??= { pemain: [], musuh: [], sudah: false });
    if (!j.sudah) {
      resonansi = cariResonansi(c.k, j[p.tim], o.elemen);
      if (resonansi) j.sudah = true;
    }
    if (!j[p.tim].includes(o.elemen)) j[p.tim].push(o.elemen);
  }
  const gerhana = resonansi === 'gerhana';

  let dmg = rumusDamage({
    kuasa: o.kuasa,
    kuat: p.kuat,
    tahan: gerhana ? 0 : statEfektif(c.k, t, 'tahan'),
    level: p.level,
    pengaliElemen: pengali,
    acak: c.rng.range(b.acakMin, b.acakMaks),
  });
  if (sudahPecah) dmg *= b.pecahPengali;
  if (gerhana) dmg *= b.gerhanaPengali;
  if (t.bertahan > 0) dmg *= 1 - t.bertahan;
  if (t.kuda?.reduksi) dmg *= 1 - t.kuda.reduksi;
  let jumlah = Math.max(1, Math.round(dmg));

  if (t.kebal) {
    t.kebal = false;
    c.ev.push({ t: 'kebal', target: t.id, aktif: false });
    jumlah = 0;
  }
  if (jumlah > 0) lukai(c, t, jumlah, p.unit?.id ?? null, o.elemen, efektivitas, o.jenis, o.abaikanPerisai);

  if (resonansi) {
    c.s.statistik.resonansi += 1;
    c.ev.push({ t: 'resonansi', id: resonansi, target: t.id, tim: p.tim });
    efekResonansi(c, resonansi, p, t);
  }
  return { kena: true, damage: jumlah, efektivitas, resonansi };
}

/** Kurangi HP (perisai menyerap dulu). */
function lukai(
  c: Ctx,
  t: Unit,
  jumlah: number,
  sumber: string | null,
  elemen: ElemenId | null,
  efektivitas: Efektivitas,
  jenis: Extract<BattleEvent, { t: 'damage' }>['jenis'],
  abaikanPerisai = false,
): void {
  let sisa = jumlah;
  let diserap = 0;
  if (t.perisai > 0 && !abaikanPerisai && jenis !== 'status' && jenis !== 'paksa') {
    diserap = Math.min(t.perisai, sisa);
    t.perisai -= diserap;
    sisa -= diserap;
  }
  t.hp = Math.max(0, t.hp - sisa);
  c.ev.push({ t: 'damage', sumber, target: t.id, jumlah: sisa, elemen, efektivitas, hp: t.hp, diserapPerisai: diserap, jenis });
  if (t.hp <= 0 && !t.pingsan) pingsankan(c, t);
}

function pingsankan(c: Ctx, t: Unit): void {
  t.pingsan = true;
  if (t.tim === 'musuh') c.s.pingsanTerakhir = t.id;
  t.hp = 0;
  t.kuda = null;
  t.menyiapkan = null;
  t.status = [];
  t.mod = [];
  t.perisai = 0;
  t.pecah = null;
  t.kebal = false;
  t.bertahan = 0;
  t.utangGiliran = false;
  t.mundurBerikut = 0;
  t.retakan = t.retakanAwal ? [...t.retakanAwal] : null;
  c.s.antrian = c.s.antrian.filter((e) => e.unit !== t.id);
  c.s.nyalip = c.s.nyalip.filter((n) => n.unit !== t.id);
  c.ev.push({ t: 'pingsan', unit: t.id });
}

/** Balas: serangan pertama yang mengenai Gema dengan kuda-kuda dibalas otomatis. */
function pemicuBalas(c: Ctx, pemilik: Unit, penyerang: Unit, damageDiterima: number): void {
  if (!pemilik.kuda || pemilik.pingsan || pemilik.tim === penyerang.tim) return;
  const sk = skillData(c.k, pemilik.kuda.skill);
  pemilik.kuda = null;
  c.ev.push({ t: 'balas', unit: pemilik.id, target: penyerang.id, skill: sk.id });
  if (sk.kuasa) {
    serangan(c, penyerangDari(pemilik, c.k), penyerang, { kuasa: sk.kuasa, elemen: sk.elemen, abaikanPerisai: false, bisaResonansi: false, jenis: 'balas' });
  }
  if (penyerang.pingsan) return;
  for (const ef of sk.efekBalas ?? []) {
    if (ef.tipe === 'pantul') {
      const jumlah = Math.max(1, Math.round(damageDiterima * ef.persen));
      lukai(c, penyerang, jumlah, pemilik.id, sk.elemen, 'netral', 'pantul');
    } else {
      terapkanEfek(c, ef, pemilik, penyerang, pemilik);
    }
    if (penyerang.pingsan) return;
  }
}

function beriGelombang(c: Ctx, tim: Tim, pelaku: Unit): void {
  if (c.s.gelombangDipakai[tim]) return;
  c.s.gelombangDipakai[tim] = true;
  c.s.statistik.gelombang += 1;
  c.s.antrian.unshift({ unit: pelaku.id, gelombang: true });
  c.ev.push({ t: 'gelombang', tim, unit: pelaku.id });
}

function efekResonansi(c: Ctx, id: string, p: Penyerang, t: Unit): void {
  const b = c.k.aturan.battle;
  const timSendiri = aktifTim(c.s, p.tim);
  switch (id) {
    case 'kejut':
      if (!t.pingsan && c.rng.chance(b.kejutPeluang)) beriStatus(c, t, 'kejut');
      break;
    case 'badai_api':
      for (const lain of aktifTim(c.s, t.tim)) {
        if (lain.id !== t.id) serangan(c, p, lain, { kuasa: b.resonansiKuasa, elemen: 'api', abaikanPerisai: false, bisaResonansi: false, jenis: 'resonansi' });
      }
      break;
    case 'kobaran':
      if (!t.pingsan) beriStatus(c, t, 'terbakar');
      break;
    case 'lumpur':
      if (!t.pingsan) beriStatus(c, t, 'lambat');
      break;
    case 'kaca':
      for (const u of timSendiri) beriMod(c, u, 'tahan', b.kacaTahan, b.durasiDefault, 'resonansi:kaca');
      break;
    case 'mekar':
      for (const u of timSendiri) sembuhkan(c, u, Math.round(u.hpMaks * b.mekarHeal));
      break;
    case 'topan_listrik': {
      const kandidat = aktifTim(c.s, t.tim);
      if (kandidat.length) serangan(c, p, c.rng.pick(kandidat), { kuasa: b.resonansiKuasa, elemen: 'petir', abaikanPerisai: false, bisaResonansi: false, jenis: 'resonansi' });
      break;
    }
    case 'gerhana':
      break; // sudah dihitung di damage (×2, abaikan Tahan)
    case 'fotosintesis':
      for (const u of timSendiri) tambahSemangat(c, u, b.fotosintesisSemangat);
      break;
    case 'badai_pasir':
      for (const u of aktifTim(c.s, t.tim)) beriMod(c, u, 'akurasi', b.badaiPasirAkurasi, b.durasiDefault, 'resonansi:badai_pasir');
      break;
    case 'suci': {
      const korban = timSendiri.find((u) => jumlahBuruk(u) > 0);
      if (korban) hapusBuruk(c, korban, 1);
      break;
    }
    case 'kutuk':
      if (!t.pingsan) curiBuff(c, t, p.unit);
      break;
  }
}

// ---------------------------------------------------------------------------
// Efek
// ---------------------------------------------------------------------------

function terapkanEfek(c: Ctx, ef: Efek, pelaku: Unit | null, target: Unit, diri: Unit | null): void {
  const b = c.k.aturan.battle;
  if (target.pingsan && ef.tipe !== 'hidupkan') return;
  switch (ef.tipe) {
    case 'status': {
      const peluang = Math.min(1, ef.peluang * (ef.peluang >= 1 ? 1 : faktorFokus(c.k, pelaku)));
      if (c.rng.chance(peluang)) beriStatus(c, target, ef.status);
      break;
    }
    case 'mod':
      beriMod(c, target, ef.stat, ef.nilai, ef.durasi, `${pelaku?.id ?? 'rover'}:${ef.stat}${ef.durasi === 0 ? '#sampaiGiliran' : ''}`);
      break;
    case 'heal':
      sembuhkan(c, target, Math.round(target.hpMaks * ef.persen * faktorFokus(c.k, pelaku)));
      break;
    case 'perisai': {
      const jumlah = Math.round(target.hpMaks * ef.persen * faktorFokus(c.k, pelaku));
      target.perisai = Math.max(target.perisai, jumlah);
      c.ev.push({ t: 'perisai', target: target.id, jumlah: target.perisai });
      break;
    }
    case 'kebal':
      target.kebal = true;
      c.ev.push({ t: 'kebal', target: target.id, aktif: true });
      break;
    case 'semangat':
      tambahSemangat(c, target, ef.jumlah);
      break;
    case 'hapusBuruk':
      hapusBuruk(c, target, ef.jumlah);
      break;
    case 'curiBuff':
      curiBuff(c, target, diri);
      break;
    case 'goyah':
      if (c.rng.chance(ef.peluang)) {
        terapkanGoyah(c.s, target, b.goyahLangkah);
        c.ev.push({ t: 'goyah', unit: target.id });
      }
      break;
    case 'hpDiri': {
      const jumlah = Math.round(target.hpMaks * Math.abs(ef.persen));
      if (ef.persen < 0) {
        target.hp = Math.max(1, target.hp - jumlah);
        c.ev.push({ t: 'damage', sumber: target.id, target: target.id, jumlah, elemen: null, efektivitas: 'netral', hp: target.hp, diserapPerisai: 0, jenis: 'paksa' });
      } else sembuhkan(c, target, jumlah);
      break;
    }
    case 'hidupkan':
      if (target.pingsan) {
        target.pingsan = false;
        target.hp = Math.max(1, Math.round(target.hpMaks * ef.persen));
        target.semangat = 0;
        c.ev.push({ t: 'hidup', unit: target.id, hp: target.hp });
        // Slot arena kosong? Gema yang bangun kembali ke arena.
        if (target.slot < 0) {
          const terpakai = new Set(c.s.units.filter((u) => u.tim === target.tim && u.slot >= 0 && !u.pingsan && u.id !== target.id).map((u) => u.slot));
          for (let sl = 0; sl < 3; sl++) {
            if (!terpakai.has(sl)) {
              const lama = c.s.units.find((u) => u.tim === target.tim && u.slot === sl && u.id !== target.id);
              if (lama) lama.slot = -1;
              target.slot = sl;
              c.ev.push({ t: 'masuk', unit: target.id, menggantikan: lama?.id ?? null, slot: sl });
              break;
            }
          }
        }
      }
      break;
    case 'kuda':
    case 'pantul':
    case 'abaikanPerisai':
    case 'bertahan':
    case 'panggilTeman':
      break; // ditangani langsung oleh pakaiSkill / pemicuBalas
  }
}

function beriStatus(c: Ctx, t: Unit, id: StatusId): void {
  const durasi = id === 'kejut' ? 1 : c.k.aturan.battle.durasiDefault;
  // Kena di gilirannya sendiri: tambah 1 supaya tetap berlaku penuh.
  const bonus = c.s.giliran?.unit === t.id && !c.s.giliran.gelombang && id !== 'kejut' ? 1 : 0;
  const ada = t.status.find((s) => s.id === id);
  if (ada) ada.sisa = Math.max(ada.sisa, durasi + bonus);
  else t.status.push({ id, sisa: durasi + bonus });
  c.ev.push({ t: 'status', target: t.id, status: id, aktif: true });
}

function beriMod(c: Ctx, t: Unit, stat: Unit['mod'][number]['stat'], nilai: number, durasi: number, sumber: string): void {
  const bonus = durasi > 0 && c.s.giliran?.unit === t.id && !c.s.giliran.gelombang ? 1 : 0;
  const ada = t.mod.find((m) => m.sumber === sumber && m.stat === stat);
  if (ada) {
    ada.sisa = Math.max(ada.sisa, durasi + bonus);
    ada.nilai = nilai;
  } else {
    t.mod.push({ stat, nilai, sisa: durasi + bonus, sumber });
  }
  c.ev.push({ t: 'mod', target: t.id, stat, nilai });
}

/** Pengali heal anti-buntu ("Senyap merayap"): 1 sampai putaran `senyapPutaran`, lalu turun ke 0. */
export function pengaliSenyap(k: Konten, putaran: number): number {
  const b = k.aturan.battle;
  return Math.max(0, 1 - Math.max(0, putaran - b.senyapPutaran) * b.senyapTurun);
}

function sembuhkan(c: Ctx, t: Unit, jumlah: number): void {
  if (t.pingsan) return;
  jumlah = Math.round(jumlah * pengaliSenyap(c.k, c.s.putaran));
  const sebelum = t.hp;
  t.hp = Math.min(t.hpMaks, t.hp + Math.max(0, jumlah));
  c.ev.push({ t: 'heal', target: t.id, jumlah: t.hp - sebelum, hp: t.hp });
}

function tambahSemangat(c: Ctx, u: Unit, jumlah: number): void {
  const maks = c.k.aturan.battle.semangatMaks;
  const sebelum = u.semangat;
  u.semangat = Math.max(0, Math.min(maks, u.semangat + jumlah));
  if (u.semangat !== sebelum) c.ev.push({ t: 'semangat', unit: u.id, jumlah: u.semangat - sebelum, nilai: u.semangat });
}

function hapusBuruk(c: Ctx, t: Unit, n: number): void {
  let sisa = n;
  let dihapus = 0;
  while (sisa > 0) {
    const i = t.status.findIndex((s) => STATUS_BURUK.includes(s.id));
    if (i >= 0) {
      const [st] = t.status.splice(i, 1);
      c.ev.push({ t: 'status', target: t.id, status: st!.id, aktif: false });
    } else {
      const j = t.mod.findIndex((m) => m.nilai < 0);
      if (j < 0) break;
      t.mod.splice(j, 1);
    }
    sisa -= 1;
    dihapus += 1;
  }
  if (dihapus > 0) c.ev.push({ t: 'hapusBuruk', target: t.id, jumlah: dihapus });
}

function curiBuff(c: Ctx, dari: Unit, ke: Unit | null): void {
  const i = dari.mod.findIndex((m) => m.nilai > 0);
  if (i < 0) return;
  const [m] = dari.mod.splice(i, 1);
  if (ke && !ke.pingsan) ke.mod.push({ ...m!, sumber: `curi:${m!.sumber}` });
  c.ev.push({ t: 'curiBuff', dari: dari.id, ke: ke?.id ?? null, stat: m!.stat });
}

function batalkanPersiapan(c: Ctx, u: Unit): void {
  if (!u.menyiapkan) return;
  c.ev.push({ t: 'batal', unit: u.id, skill: u.menyiapkan.skill });
  u.menyiapkan = null;
}

// ---------------------------------------------------------------------------
// Bos: telegraf jurus pamungkas
// ---------------------------------------------------------------------------

function telegrafkan(c: Ctx, u: Unit, skillId: string, target: string | null): void {
  const sk = skillData(c.k, skillId);
  u.menyiapkan = { skill: skillId, target };
  c.s.statistik.aksi += 1;
  c.ev.push({ t: 'telegraf', unit: u.id, skill: skillId, target, elemen: sk.elemen });
}

function jalankanPamungkas(c: Ctx, u: Unit): void {
  const m = u.menyiapkan!;
  u.menyiapkan = null;
  c.s.statistik.aksi += 1;
  pakaiSkill(c, u, skillData(c.k, m.skill), m.target ?? undefined);
  isiSlotKosong(c);
}

// ---------------------------------------------------------------------------
// Tukar, isi slot, Perintah Penjaga
// ---------------------------------------------------------------------------

function tukar(c: Ctx, u: Unit, cadanganId: string, langsung: boolean): void {
  const cad = cariUnit(c.s, cadanganId);
  if (!cad || cad.slot >= 0 || cad.pingsan) return;
  cad.slot = u.slot;
  u.slot = -1;
  u.kuda = null;
  u.bertahan = 0;
  c.s.antrian = c.s.antrian.filter((e) => e.unit !== u.id);
  c.ev.push({ t: 'masuk', unit: cad.id, menggantikan: u.id, slot: cad.slot });
  if (langsung) c.s.antrian.unshift({ unit: cad.id, gelombang: false });
}

/** Gema di arena yang pingsan langsung diganti cadangan pertama yang masih bisa bertarung. */
function isiSlotKosong(c: Ctx): void {
  for (const tim of ['pemain', 'musuh'] as const) {
    for (const u of c.s.units.filter((x) => x.tim === tim && x.slot >= 0 && x.pingsan)) {
      const cad = c.s.units.find((x) => x.tim === tim && x.slot < 0 && !x.pingsan);
      if (!cad) continue;
      cad.slot = u.slot;
      u.slot = -1;
      c.ev.push({ t: 'masuk', unit: cad.id, menggantikan: u.id, slot: cad.slot });
    }
  }
}

function jalankanPerintahPenjaga(c: Ctx, p: Extract<Perintah, { jenis: 'penjaga' }>): void {
  const { s, k } = c;
  s.perintahPenjagaDipakai = true;
  if (p.aksi === 'semangati') {
    const t = cariUnit(s, p.target)!;
    c.ev.push({ t: 'semangati', target: t.id, jumlah: k.aturan.battle.semangatiJumlah });
    tambahSemangat(c, t, k.aturan.battle.semangatiJumlah);
    return;
  }
  const it = k.item.get(p.item)!;
  s.tas[p.item] = (s.tas[p.item] ?? 0) - 1;
  if (it.jenis === 'meriam') {
    const t = arahkanTarget(s, 'pemain', p.target);
    c.ev.push({ t: 'item', item: it.id, target: t?.id ?? null });
    if (t) serangBanyak(c, penyerangRover(c), { id: it.id, kuasa: it.kuasa ?? 50, elemen: it.elemen ?? null, efek: it.efek }, [t]);
    isiSlotKosong(c);
    return;
  }
  const targets = it.target === 'tim' ? aktifTim(s, 'pemain') : [cariUnit(s, p.target)!];
  c.ev.push({ t: 'item', item: it.id, target: it.target === 'tim' ? null : (p.target ?? null) });
  for (const t of targets) for (const ef of it.efek) terapkanEfek(c, ef, null, t, null);
}

// ---------------------------------------------------------------------------
// Informasi untuk UI & AI
// ---------------------------------------------------------------------------

export interface OpsiSkill {
  id: string;
  biaya: number;
  biayaHp: number;
  bisa: boolean;
  alasan: string | null;
}

/** Opsi skill untuk unit yang sedang bergiliran (untuk panel perintah). */
export function opsiSkill(s: BattleState, k: Konten = kontenBawaan()): OpsiSkill[] {
  const u = cariUnit(s, s.giliran?.unit);
  if (!u) return [];
  return daftarSkillUnit(u).map((id) => {
    const sk = skillData(k, id);
    const biayaHp = biayaHpPaksa(k, u, sk);
    const bisa = !(biayaHp > 0 && biayaHp >= u.hp);
    return { id, biaya: biayaSemangat(k, u, sk), biayaHp, bisa, alasan: bisa ? null : 'hp_tidak_cukup' };
  });
}

/** Ringkas hasil battle: EXP dasar dari musuh yang dikalahkan. */
export function musuhUntukExp(s: BattleState): { level: number; elite: boolean; bos: boolean }[] {
  return s.units.filter((u) => u.tim === 'musuh' && u.pingsan).map((u) => ({ level: u.level, elite: u.tipe === 'elite', bos: u.tipe === 'bos' }));
}

export { unitAktif, aktifTim, arahkanTarget, biayaHpPaksa, biayaSemangat, cariUnit, daftarSkillUnit, jumlahBuruk, lawanDari, skillData };

/**
 * Aksi auto-battle untuk Gema pemain yang sedang bergiliran, sesuai taktiknya.
 * Mengembalikan null untuk taktik "Ikuti Perintah" (pemain memilih sendiri).
 * Tidak memakai keacakan, jadi aman dipanggil dari UI tanpa mengubah state.
 */
export function perintahOtomatis(s: BattleState, k: Konten = kontenBawaan()): Perintah | null {
  const u = cariUnit(s, s.giliran?.unit);
  if (!u || u.tim !== 'pemain' || s.fase !== 'perintah') return null;
  if (u.taktik === 'ikuti_perintah') return null;
  return pilihAksiOtomatis(k, s, u, { acak: 0, rng: buatRng(0) }).perintah;
}
