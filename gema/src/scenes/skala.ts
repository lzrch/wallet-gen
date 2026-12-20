/**
 * Skala piksel bulat (murni, tanpa Phaser/DOM): resolusi internal rendah dan
 * setiap piksel game memakai jumlah piksel layar fisik yang bulat.
 */

/** Lebar & tinggi internal minimum yang diincar (piksel game). Landscape lebih lega. */
const MIN_PORTRAIT = { w: 220, h: 124 };
const MIN_LANDSCAPE = { w: 300, h: 168 };
/** Peta dungeon: piksel lebih besar supaya petak 16 px enak diketuk di HP (±11 petak melintang). */
const MIN_PETA_PORTRAIT = { w: 176, h: 140 };
const MIN_PETA_LANDSCAPE = { w: 288, h: 160 };

export type ProfilSkala = 'arena' | 'peta';

export interface UkuranPanggung {
  w: number;
  h: number;
  zoom: number;
  /** Piksel layar fisik per piksel game. */
  skala: number;
}

/** Hitung resolusi internal + zoom agar skala piksel selalu bilangan bulat. */
export function hitungUkuran(cssW: number, cssH: number, dpr: number, profil: ProfilSkala = 'arena'): UkuranPanggung {
  const devW = Math.max(1, Math.floor(cssW * dpr));
  const devH = Math.max(1, Math.floor(cssH * dpr));
  const lebar = cssW / Math.max(1, cssH) >= 1.25;
  const min = profil === 'peta' ? (lebar ? MIN_PETA_LANDSCAPE : MIN_PETA_PORTRAIT) : lebar ? MIN_LANDSCAPE : MIN_PORTRAIT;
  const skala = Math.max(1, Math.floor(Math.min(devW / min.w, devH / min.h)));
  return { w: Math.max(1, Math.floor(devW / skala)), h: Math.max(1, Math.floor(devH / skala)), zoom: skala / dpr, skala };
}
