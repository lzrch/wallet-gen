/**
 * Stat, level, EXP, dan daftar skill Gema — sesuai bagian
 * "Stat, level, dan AI musuh" di GDD. Logika murni.
 */
import type { Konten } from '../konten';
import type { WujudData } from '../../schemas';

export interface StatDasar {
  hpMaks: number;
  kuat: number;
  tahan: number;
  fokus: number;
  cepat: number;
}

const STAT4 = ['kuat', 'tahan', 'fokus', 'cepat'] as const;

/** Stat dasar per wujud: HP dasar + anggaran yang dibagi sesuai peran (+ geser wujud). */
export function statDasar(k: Konten, w: WujudData): StatDasar {
  const tahap = k.aturan.tahap[w.tahap];
  const peran = k.aturan.peran[w.peran];
  const hasil: StatDasar = { hpMaks: tahap.hpDasar, kuat: 0, tahan: 0, fokus: 0, cepat: 0 };
  for (const s of STAT4) {
    const persen = peran[s] + (w.geser[s] ?? 0);
    hasil[s] = (tahap.anggaran * persen) / 100;
  }
  return hasil;
}

/**
 * HP(L) = HP dasar × (3 + L/5) × (1 + W)
 * Stat(L) = Stat dasar × (1 + L/20) × (1 + W)
 */
export function statPadaLevel(k: Konten, w: WujudData, level: number, warisan = 0): StatDasar {
  const d = statDasar(k, w);
  const kaliHp = (3 + level / 5) * (1 + warisan);
  const kali = (1 + level / 20) * (1 + warisan);
  const bosHp = w.bos?.hpKali ?? 1;
  return {
    hpMaks: Math.round(d.hpMaks * kaliHp * bosHp),
    kuat: Math.round(d.kuat * kali),
    tahan: Math.round(d.tahan * kali),
    fokus: Math.round(d.fokus * kali),
    cepat: Math.round(d.cepat * kali),
  };
}

/** EXP ke level berikutnya = 20 × L^1,6 (dibulatkan). */
export function expKeLevelBerikut(k: Konten, level: number): number {
  return Math.round(k.aturan.exp.dasar * Math.pow(level, k.aturan.exp.pangkat));
}

export interface MusuhExp {
  level: number;
  elite?: boolean;
  bos?: boolean;
}

/** EXP dasar dari battle = Σ(level musuh × 8) dengan pengali Elite/bos. */
export function expBattle(k: Konten, musuh: readonly MusuhExp[]): number {
  const e = k.aturan.exp;
  return Math.round(
    musuh.reduce((total, m) => {
      const pengali = m.bos ? e.pengaliBos : m.elite ? e.pengaliElite : 1;
      return total + m.level * e.perLevelMusuh * pengali;
    }, 0),
  );
}

/** EXP yang diterima satu Gema: cadangan ×0,6, kejar ketinggalan ×1,5. */
export function expUntukGema(
  k: Konten,
  dasar: number,
  opsi: { level: number; rataTim: number; cadangan: boolean },
): number {
  const e = k.aturan.exp;
  let x = dasar;
  if (opsi.cadangan) x *= e.pengaliCadangan;
  if (opsi.rataTim - opsi.level >= e.kejarSelisih) x *= e.kejarPengali;
  return Math.round(x);
}

/** Tambah EXP ke Gema; kembalikan level & sisa EXP baru, plus jumlah naik level. */
export function tambahExp(
  k: Konten,
  level: number,
  exp: number,
  tambah: number,
): { level: number; exp: number; naik: number } {
  let l = level;
  let x = exp + tambah;
  let naik = 0;
  while (l < k.aturan.exp.levelMaks && x >= expKeLevelBerikut(k, l)) {
    x -= expKeLevelBerikut(k, l);
    l += 1;
    naik += 1;
  }
  if (l >= k.aturan.exp.levelMaks) x = 0;
  return { level: l, exp: x, naik };
}

/** Skill elemen (bukan khas) yang sudah terbuka di level ini, urut level naik. */
export function skillTerbuka(w: WujudData, level: number): string[] {
  return w.skill.filter((s) => s.level <= level && s.id !== w.khas).map((s) => s.id);
}

/** Skill khas terbuka kalau entri skill-nya sudah dicapai (atau tidak tercantum = selalu). */
export function khasTerbuka(w: WujudData, level: number): boolean {
  const entri = w.skill.find((s) => s.id === w.khas);
  return !entri || entri.level <= level;
}

/** Loadout bawaan: 4 skill aktif yang paling baru dipelajari. */
export function loadoutBawaan(w: WujudData, level: number): string[] {
  return skillTerbuka(w, level).slice(-4);
}
