/**
 * RNG ber-seed (mulberry32). Seluruh keacakan game lewat sini supaya
 * battle, dungeon, dan drop bisa diulang persis dari seed yang sama.
 *
 * State RNG hanya satu bilangan 32-bit, jadi bisa disimpan di save file
 * dan di dalam state battle (battle bisa dilanjutkan tepat di posisi terakhir).
 */
export interface Rng {
  /** Bilangan acak [0, 1). */
  next(): number;
  /** Bilangan bulat acak di [min, max] (inklusif). */
  int(min: number, max: number): number;
  /** Float acak di [min, max). */
  range(min: number, max: number): number;
  /** true dengan peluang p (0..1). */
  chance(p: number): boolean;
  /** Ambil satu elemen acak dari array tidak kosong. */
  pick<T>(items: readonly T[]): T;
  /** State internal saat ini (untuk disimpan). */
  readonly state: number;
}

export function buatRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    range(min, max) {
      return min + next() * (max - min);
    },
    chance(p) {
      if (p <= 0) return false;
      if (p >= 1) return true;
      return next() < p;
    },
    pick(items) {
      if (items.length === 0) throw new Error('pick() dari array kosong');
      return items[Math.floor(next() * items.length)]!;
    },
    get state() {
      return s;
    },
  };
}

/** Gabungkan beberapa angka jadi satu seed (mis. seed dunia + nomor lantai). */
export function gabungSeed(...parts: number[]): number {
  let h = 0x811c9dc5;
  for (const p of parts) {
    h ^= p >>> 0;
    h = Math.imul(h, 0x01000193) >>> 0;
    h ^= h >>> 13;
  }
  return h >>> 0;
}

/** Seed baru dari waktu + Math.random — hanya dipakai saat membuat dunia/battle baru. */
export function seedBaru(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
