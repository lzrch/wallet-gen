/**
 * Satu sumber kebenaran: seluruh state game ada di satu store.
 * Menyimpan game = menyimpan isi store. Logika murni, tanpa DOM.
 */
import type { BattleState, Kesulitan, SetupUnit, Taktik, Tim } from '../battle/types';
import type { Petualangan } from '../dungeon/types';

export const VERSI_STATE = 2;

export interface Pengaturan {
  ukuranTeks: number;
  kecepatan: 1 | 2 | 4;
  skipAnimasi: boolean;
  kurangiEfek: boolean;
  fps30: boolean;
  volumeMusik: number;
  volumeEfek: number;
  getar: boolean;
  kesulitan: Kesulitan;
  taktikBawaan: Taktik;
  auto: boolean;
  /** D-pad virtual di layar dungeon (GDD: opsional, selain ketuk petak). */
  dpad: boolean;
}

export interface PilihanUji {
  pemain: SetupUnit[];
  musuh: SetupUnit[];
}

export interface GameState {
  versi: number;
  dibuat: number;
  diubah: number;
  pengaturan: Pengaturan;
  uji: PilihanUji;
  /** Battle yang sedang berjalan (bisa dilanjutkan setelah reload). */
  battle: BattleState | null;
  /** Petualangan dungeon (Fase 2). null = belum memulai petualangan. */
  petualangan: Petualangan | null;
  statistik: { menang: number; kalah: number; battle: number; detikMain: number };
}

export const PENGATURAN_BAWAAN: Pengaturan = {
  ukuranTeks: 1,
  kecepatan: 1,
  skipAnimasi: false,
  kurangiEfek: false,
  fps30: false,
  volumeMusik: 0.5,
  volumeEfek: 0.7,
  getar: true,
  kesulitan: 'normal',
  taktikBawaan: 'serang_habis',
  auto: false,
  dpad: false,
};

export function stateBaru(waktu: number): GameState {
  return {
    versi: VERSI_STATE,
    dibuat: waktu,
    diubah: waktu,
    pengaturan: { ...PENGATURAN_BAWAAN },
    uji: {
      pemain: [
        { wujud: 'kancilo', level: 10 },
        { wujud: 'pausi', level: 10 },
        { wujud: 'bemoni', level: 10 },
      ],
      musuh: [
        { wujud: 'lampito', level: 10 },
        { wujud: 'kafano', level: 10, hampa: true },
        { wujud: 'kunangi', level: 10 },
      ],
    },
    battle: null,
    petualangan: null,
    statistik: { menang: 0, kalah: 0, battle: 0, detikMain: 0 },
  };
}

export type Aksi =
  | { tipe: 'ganti'; state: GameState }
  | { tipe: 'pengaturan'; ubah: Partial<Pengaturan> }
  | { tipe: 'uji'; uji: PilihanUji }
  | { tipe: 'battle'; battle: BattleState | null }
  | { tipe: 'petualangan'; p: Petualangan | null }
  | { tipe: 'hasilBattle'; pemenang: Tim | 'seri' }
  | { tipe: 'waktuMain'; detik: number };

/** Reducer murni untuk store game. */
export function reduksi(s: GameState, a: Aksi, waktu: number): GameState {
  switch (a.tipe) {
    case 'ganti':
      return a.state;
    case 'pengaturan':
      return { ...s, diubah: waktu, pengaturan: { ...s.pengaturan, ...a.ubah } };
    case 'uji':
      return { ...s, diubah: waktu, uji: a.uji };
    case 'battle':
      return { ...s, diubah: waktu, battle: a.battle };
    case 'petualangan':
      return { ...s, diubah: waktu, petualangan: a.p };
    case 'hasilBattle':
      return {
        ...s,
        diubah: waktu,
        statistik: {
          ...s.statistik,
          battle: s.statistik.battle + 1,
          // Seri tidak dihitung menang maupun kalah (seri = battle − menang − kalah).
          menang: s.statistik.menang + (a.pemenang === 'pemain' ? 1 : 0),
          kalah: s.statistik.kalah + (a.pemenang === 'musuh' ? 1 : 0),
        },
      };
    case 'waktuMain':
      return { ...s, statistik: { ...s.statistik, detikMain: s.statistik.detikMain + a.detik } };
  }
}

export interface Store {
  get(): GameState;
  kirim(a: Aksi): void;
  dengar(fn: (s: GameState, a: Aksi) => void): () => void;
}

export function buatStore(awal: GameState, jam: () => number = () => Date.now()): Store {
  let state = awal;
  const pendengar = new Set<(s: GameState, a: Aksi) => void>();
  return {
    get: () => state,
    kirim(a) {
      state = reduksi(state, a, jam());
      for (const fn of pendengar) fn(state, a);
    },
    dengar(fn) {
      pendengar.add(fn);
      return () => pendengar.delete(fn);
    },
  };
}
