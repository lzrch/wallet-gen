/**
 * Rumus damage dan stat efektif.
 *
 * Damage = Kuasa × Kuat/(Kuat+Tahan) × (1 + Level/20) × Elemen × Acak
 *
 * Tidak ada kritikal acak (GDD): kritikal hanya dari efek skill/Bakat.
 */
import type { StatMod } from '../../schemas';
import type { Konten } from '../konten';
import type { Unit } from './types';

export interface InputDamage {
  kuasa: number;
  kuat: number;
  tahan: number;
  level: number;
  pengaliElemen: number;
  acak: number;
}

export function rumusDamage(i: InputDamage): number {
  const rasio = i.kuat + i.tahan <= 0 ? 1 : i.kuat / (i.kuat + i.tahan);
  return i.kuasa * rasio * (1 + i.level / 20) * i.pengaliElemen * i.acak;
}

/** Total pengubah persen untuk satu stat (buff, debuff, dan status). */
export function totalMod(k: Konten, u: Unit, stat: StatMod): number {
  let total = 0;
  for (const m of u.mod) if (m.stat === stat) total += m.nilai;
  const b = k.aturan.battle;
  if (stat === 'kuat' && u.status.some((s) => s.id === 'terbakar')) total += b.terbakarKuat;
  if (stat === 'cepat' && u.status.some((s) => s.id === 'lambat')) total += b.lambatCepat;
  return total;
}

/** Stat efektif setelah semua pengubah. Pengali minimal 0,2 supaya stat tidak pernah nol. */
export function statEfektif(k: Konten, u: Unit, stat: Exclude<StatMod, 'akurasi'>): number {
  return u[stat] * Math.max(0.2, 1 + totalMod(k, u, stat));
}

/** Peluang kena: 100% dikurangi debuff akurasi, minimal 30%. */
export function peluangKena(k: Konten, u: Unit | null): number {
  if (!u) return 1;
  return Math.min(1, Math.max(k.aturan.battle.akurasiMin, 1 + totalMod(k, u, 'akurasi')));
}

/**
 * Faktor Fokus untuk heal, perisai, dan peluang status.
 * 0,8 + Fokus/240, dibatasi 0,8–1,6 (lihat docs/keputusan.md).
 */
export function faktorFokus(k: Konten, u: Unit | null): number {
  if (!u) return 1;
  const b = k.aturan.battle;
  const f = b.fokusDasar + statEfektif(k, u, 'fokus') / b.fokusPembagi;
  return Math.min(b.fokusMaks, Math.max(b.fokusDasar, f));
}
