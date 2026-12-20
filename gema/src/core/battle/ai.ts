/**
 * AI musuh dan auto-battle pemain. Memakai aturan yang sama dengan pemain
 * (biaya Semangat, memaksakan diri, Goyah, Resonansi) — tidak ada curang.
 *
 * - Biasa: skor tiap aksi, ambil skor tertinggi; sebagian aksi acak.
 * - Elite: hindari elemen yang kalah, kejar Resonansi, fokus HP terendah.
 * - Bos: pola fase berdasarkan HP, jurus pamungkas ditelegrafkan dulu.
 * - Auto-battle pemain: sama seperti Elite, dengan bobot sesuai taktik.
 */
import type { Konten } from '../konten';
import type { Rng } from '../rng';
import type { SkillData } from '../../schemas';
import { rumusDamage, statEfektif } from './damage';
import { pengaliElemen } from './elemen';
import { cariResonansi } from './resonansi';
import {
  aktifTim,
  biayaHpPaksa,
  biayaSemangat,
  daftarSkillUnit,
  jumlahBuruk,
  lawanDari,
  skillData,
} from './util';
import type { BattleState, Kesulitan, Perintah, Taktik, TipeMusuh, Unit } from './types';

export interface PilihanAI {
  perintah: Perintah;
  telegraf?: { skill: string; target: string | null };
  skor?: number;
}

interface Profil {
  damage: number;
  biaya: number;
  heal: number;
  ambangHeal: number;
  pintar: boolean;
  bolehPaksa: boolean;
  hemat: boolean;
}

function profil(u: Unit, taktik: Taktik | null): Profil {
  const pintar = u.tim === 'pemain' || u.tipe !== 'biasa';
  const dasar: Profil = { damage: 1, biaya: 2, heal: 1, ambangHeal: 0.5, pintar, bolehPaksa: true, hemat: false };
  switch (taktik) {
    case 'serang_habis':
      return { ...dasar, damage: 1.3, biaya: 0.5, heal: 0.6, ambangHeal: 0.35 };
    case 'hemat_semangat':
      return { ...dasar, biaya: 6, bolehPaksa: false, hemat: true };
    case 'utamakan_heal':
      return { ...dasar, heal: 2.2, ambangHeal: 0.75, damage: 0.8 };
    default:
      return dasar;
  }
}

/** Tingkat aksi acak per tingkat kesulitan (Cerita 40%, Normal 25%, Tangguh 0%). */
export function tingkatAcak(k: Konten, kesulitan: Kesulitan, tipe: TipeMusuh): number {
  const a = k.aturan.ai;
  const dasar = kesulitan === 'cerita' ? a.acakCerita : kesulitan === 'tangguh' ? a.acakTangguh : a.acakBiasa;
  return tipe === 'biasa' ? dasar : dasar / 2;
}

function perkiraanDamage(k: Konten, u: Unit, sk: SkillData, t: Unit): number {
  if (!sk.kuasa) return 0;
  const { pengali } = pengaliElemen(k, sk.elemen, t.elemen);
  let d = rumusDamage({ kuasa: sk.kuasa, kuat: statEfektif(k, u, 'kuat'), tahan: statEfektif(k, t, 'tahan'), level: u.level, pengaliElemen: pengali, acak: 1 });
  if (t.pecah) d *= k.aturan.battle.pecahPengali;
  if (t.bertahan) d *= 1 - t.bertahan;
  if (t.kuda?.reduksi) d *= 1 - t.kuda.reduksi;
  if (t.kebal) d = 0;
  return d;
}

function skorSerang(k: Konten, s: BattleState, u: Unit, sk: SkillData, t: Unit, p: Profil): number {
  const d = perkiraanDamage(k, u, sk, t);
  const efektif = Math.min(d, t.hp + t.perisai);
  let skor = (efektif / t.hpMaks) * 100 * p.damage;
  if (d >= t.hp + t.perisai) skor += 40;
  const { efektivitas } = pengaliElemen(k, sk.elemen, t.elemen);
  if (efektivitas === 'unggul') skor += p.pintar ? 14 : 6;
  if (efektivitas === 'kalah') skor -= p.pintar ? 35 : 10;
  if (sk.elemen && t.retakan?.includes(sk.elemen) && !t.pecah) skor += 12;
  if (p.pintar) {
    skor += (1 - t.hp / t.hpMaks) * 15;
    if (t.kuda && sk.jenis !== 'bantu') skor -= 15;
    const j = s.resonansiPutaran[t.id];
    if (sk.elemen && j && !j.sudah && cariResonansi(k, j[u.tim], sk.elemen)) skor += 25;
  }
  if (sk.jenis === 'sela' && t.menyiapkan) skor += 60;
  for (const ef of sk.efek) {
    if (ef.tipe === 'status') skor += ef.peluang * 12;
    if (ef.tipe === 'mod' && ef.ke === 'target' && ef.nilai < 0) skor += 6;
    if (ef.tipe === 'goyah') skor += ef.peluang * 10;
  }
  return skor;
}

function skorBantu(u: Unit, sk: SkillData, targets: Unit[], p: Profil): number {
  let skor = 0;
  for (const t of targets) {
    const rasio = t.hp / t.hpMaks;
    for (const ef of sk.efek) {
      switch (ef.tipe) {
        case 'heal': {
          const nilai = (Math.min(ef.persen * t.hpMaks, t.hpMaks - t.hp) / t.hpMaks) * 100 * p.heal;
          skor += rasio < p.ambangHeal ? nilai * 1.6 : nilai * 0.25;
          break;
        }
        case 'mod':
          if (ef.nilai > 0 && !t.mod.some((m) => m.stat === ef.stat && m.nilai > 0)) skor += 14;
          break;
        case 'perisai':
          skor += rasio < 0.6 && t.perisai === 0 ? 30 : 3;
          break;
        case 'kebal':
          skor += rasio < 0.5 && !t.kebal ? 28 : 2;
          break;
        case 'semangat':
          skor += t.semangat <= 3 && t.id !== u.id ? 18 : t.semangat <= 3 ? 8 : 3;
          break;
        case 'hapusBuruk':
          skor += 22 * Math.min(ef.jumlah, jumlahBuruk(t));
          break;
        default:
          break;
      }
    }
  }
  return skor;
}

/**
 * Pilih aksi untuk satu Gema (musuh, atau pemain saat auto-battle).
 * Mengonsumsi RNG secara deterministik.
 */
export function pilihAksiOtomatis(
  k: Konten,
  s: BattleState,
  u: Unit,
  o: { acak: number; rng: Rng; taktik?: Taktik | null },
): PilihanAI {
  const taktik = o.taktik ?? (u.tim === 'pemain' ? u.taktik : null);
  const p = profil(u, taktik === 'ikuti_perintah' ? 'serang_habis' : taktik);
  const lawan = aktifTim(s, lawanDari(u.tim));
  const kawan = aktifTim(s, u.tim);

  // Bos: telegraf jurus pamungkas sesuai fase HP.
  const w = k.wujud.get(u.wujud);
  if (u.tipe === 'bos' && w?.bos && !u.menyiapkan && lawan.length > 0) {
    const rasio = u.hp / u.hpMaks;
    const [f1, f2] = k.aturan.ai.bosFase;
    const setiap = rasio > (f1 ?? 0.7) ? 4 : rasio > (f2 ?? 0.4) ? 3 : 2;
    if (u.giliranKe % setiap === 0) {
      const sk = skillData(k, w.bos.pamungkas);
      const target = sk.target === 'semua_musuh' ? null : [...lawan].sort((a, b) => a.hp - b.hp)[0]!.id;
      return { perintah: { jenis: 'bertahan', pelaku: u.id }, telegraf: { skill: sk.id, target } };
    }
  }

  const kandidat: PilihanAI[] = [];
  const tambah = (perintah: Perintah, skor: number) => kandidat.push({ perintah, skor });
  const semuaSkill = [...daftarSkillUnit(u), k.aturan.battle.seruduk];

  for (const id of semuaSkill) {
    const sk = skillData(k, id);
    if (sk.pamungkas) continue;
    const biaya = biayaSemangat(k, u, sk);
    const hpPaksa = biayaHpPaksa(k, u, sk);
    if (hpPaksa > 0 && (!p.bolehPaksa || u.hp - hpPaksa < u.hpMaks * 0.5)) continue;
    const pajak = biaya * p.biaya + (hpPaksa / u.hpMaks) * 100;
    const bonusDasar = sk.sm === 0 ? (u.semangat < 3 ? 8 : 0) + (p.hemat ? 15 : 0) : 0;

    if (sk.jenis === 'serang' || sk.jenis === 'sela') {
      if (sk.target === 'semua_musuh') {
        const skor = lawan.reduce((a, t) => a + skorSerang(k, s, u, sk, t, p), 0) * 0.9;
        tambah({ jenis: 'skill', pelaku: u.id, skill: id }, skor - pajak + bonusDasar);
      } else {
        for (const t of lawan) tambah({ jenis: 'skill', pelaku: u.id, skill: id, target: t.id }, skorSerang(k, s, u, sk, t, p) - pajak + bonusDasar);
      }
    } else if (sk.jenis === 'bantu') {
      if (sk.target === 'teman') {
        for (const t of kawan) tambah({ jenis: 'skill', pelaku: u.id, skill: id, target: t.id }, skorBantu(u, sk, [t], p) - pajak);
      } else {
        const targets = sk.target === 'tim' ? kawan : [u];
        tambah({ jenis: 'skill', pelaku: u.id, skill: id }, skorBantu(u, sk, targets, p) - pajak);
      }
    } else if (sk.jenis === 'balas') {
      const skor = u.hp / u.hpMaks > 0.4 && lawan.length > 0 ? 14 + (sk.efek.some((e) => e.tipe === 'kuda') ? 5 : 0) : 2;
      tambah({ jenis: 'skill', pelaku: u.id, skill: id }, skor - pajak);
    }
  }
  tambah({ jenis: 'bertahan', pelaku: u.id }, 4 + (u.hp / u.hpMaks < 0.3 ? 14 : 0) + (p.hemat ? 4 : 0));

  if (kandidat.length > 1 && o.rng.chance(o.acak)) {
    return o.rng.pick(kandidat);
  }
  let terbaik = kandidat[0]!;
  for (const c of kandidat) if ((c.skor ?? 0) > (terbaik.skor ?? 0)) terbaik = c;
  return terbaik;
}
