/**
 * Registri navigasi antarlayar (diisi di main.ts) agar modul layar tidak
 * saling import secara melingkar.
 */
import type { BattleEvent } from '../core/battle/types';

export interface Nav {
  judul(): void;
  uji(): void;
  /** Buka layar battle; `awal` = event pembuka yang perlu diputar. */
  battle(awal?: BattleEvent[]): void;
  simpanMuat(): void;
  pengaturan(): void;
  /** Petualangan: pilih Gema pertama, Markas, dan peta dungeon. */
  starter(): void;
  markas(): void;
  dungeon(): void;
  /** Lanjutkan permainan terakhir (battle, dungeon, Markas, atau Battle Test). */
  lanjutkan(): void;
}

export const nav: Nav = {
  judul: () => undefined,
  uji: () => undefined,
  battle: () => undefined,
  simpanMuat: () => undefined,
  pengaturan: () => undefined,
  starter: () => undefined,
  markas: () => undefined,
  dungeon: () => undefined,
  lanjutkan: () => undefined,
};
