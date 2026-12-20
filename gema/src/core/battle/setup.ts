/**
 * Menyusun SetupBattle dari pilihan Mode Uji. Logika murni (bisa dites).
 */
import type { Konten } from '../konten';
import { buatRng, gabungSeed } from '../rng';
import { retakanBawaan } from './engine';
import type { Kesulitan, SetupBattle, SetupUnit, Taktik } from './types';

export const MAKS_PEMAIN = 6;
export const MAKS_MUSUH = 3;

export interface OpsiSetup {
  seed: number;
  kesulitan: Kesulitan;
  taktikBawaan: Taktik;
}

/** Lengkapi Retakan untuk musuh Hampa, taktik bawaan, dan isi tas Mode Uji. */
export function setupDariUji(k: Konten, pemain: readonly SetupUnit[], musuh: readonly SetupUnit[], o: OpsiSetup): SetupBattle {
  if (pemain.length === 0 || musuh.length === 0) throw new Error('Tiap tim butuh minimal 1 Gema');
  const rng = buatRng(gabungSeed(o.seed, 0x5e7));
  return {
    seed: o.seed,
    kesulitan: o.kesulitan,
    tas: { ...k.aturan.tasUji },
    pemain: pemain.slice(0, MAKS_PEMAIN).map((u) => ({ ...u, taktik: u.taktik ?? o.taktikBawaan })),
    musuh: musuh.slice(0, MAKS_MUSUH).map((u) => {
      const w = k.wujud.get(u.wujud);
      const bos = !!w?.bos;
      const hasil: SetupUnit = { ...u, tipe: bos ? 'bos' : (u.tipe ?? 'biasa') };
      if (u.hampa && !bos && !u.retakan) hasil.retakan = retakanBawaan(k, u.wujud, rng);
      return hasil;
    }),
  };
}

/** Tim musuh acak dari Gema yang bisa dipilih (deterministik per seed). */
export function musuhAcak(k: Konten, seed: number, level: number): SetupUnit[] {
  const rng = buatRng(seed);
  const pilihan = [...k.wujud.values()].filter((w) => !w.bos).map((w) => w.id);
  const n = rng.int(2, 3);
  const hasil: SetupUnit[] = [];
  for (let i = 0; i < n; i++) hasil.push({ wujud: rng.pick(pilihan), level, hampa: rng.chance(0.35) });
  return hasil;
}
