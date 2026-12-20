import { konten } from '../../src/core/konten';
import { mulaiBattle, terapkan } from '../../src/core/battle/engine';
import type { BattleEvent, BattleState, Perintah, SetupBattle, SetupUnit, Unit } from '../../src/core/battle/types';

export const k = konten();

export function setup(pemain: (string | SetupUnit)[], musuh: (string | SetupUnit)[], extra: Partial<SetupBattle> = {}): SetupBattle {
  // Untuk tes: Gema dari string memakai semua skill wujudnya (bukan hanya loadout 4 skill).
  const semua = (w: string) => k.wujud.get(w)!.skill.map((s) => s.id).filter((id) => id !== k.wujud.get(w)!.khas);
  const ke = (x: string | SetupUnit): SetupUnit => (typeof x === 'string' ? { wujud: x, level: 10, skill: semua(x) } : x);
  return { seed: 1234, pemain: pemain.map(ke), musuh: musuh.map(ke), ...extra };
}

export function battle(pemain: (string | SetupUnit)[], musuh: (string | SetupUnit)[], extra: Partial<SetupBattle> = {}) {
  return mulaiBattle(setup(pemain, musuh, extra), k);
}

export function unit(s: BattleState, id: string): Unit {
  const u = s.units.find((x) => x.id === id);
  if (!u) throw new Error(`unit ${id} tidak ada`);
  return u;
}

/** Paksa state agar menunggu perintah untuk unit tertentu (untuk tes terarah). */
export function paksaGiliran(s: BattleState, id: string): BattleState {
  const c = structuredClone(s);
  c.fase = 'perintah';
  c.pemenang = null;
  c.giliran = { unit: id, gelombang: false };
  c.antrian = c.antrian.filter((e) => e.unit !== id);
  return c;
}

/** Jalankan perintah dan kembalikan state + events. */
export function jalan(s: BattleState, p: Perintah) {
  return terapkan(s, p, k);
}

export function ada<T extends BattleEvent['t']>(ev: BattleEvent[], t: T): Extract<BattleEvent, { t: T }>[] {
  return ev.filter((e): e is Extract<BattleEvent, { t: T }> => e.t === t);
}

/** Buat semua Gema tidak pernah meleset & acak damage tetap, dengan menyetel ulang unit. */
export function setStat(s: BattleState, id: string, patch: Partial<Unit>): BattleState {
  const c = structuredClone(s);
  Object.assign(unit(c, id), patch);
  return c;
}
