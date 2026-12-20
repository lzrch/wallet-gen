/**
 * Save manager: 3 slot, autosave, ekspor/impor file .json, dan migrasi versi.
 *
 * Penyimpanan utama IndexedDB (idb-keyval). Kalau tidak tersedia (mis. mode
 * privat atau iframe tersandbox), jatuh ke localStorage, lalu ke memori.
 * Setiap save dibungkus amplop berversi supaya save lama bisa dimigrasi.
 */
import * as v from 'valibot';
import { createStore, del, get, set } from 'idb-keyval';
import { PENGATURAN_BAWAAN, VERSI_STATE, type GameState } from '../core/state/store';

export const FORMAT = 'gema-save';
export type SlotId = 1 | 2 | 3 | 'auto';
export const SLOT_MANUAL: readonly SlotId[] = [1, 2, 3];

export interface Backend {
  nama: 'indexeddb' | 'localstorage' | 'memori';
  ambil(kunci: string): Promise<string | undefined>;
  taruh(kunci: string, nilai: string): Promise<void>;
  hapus(kunci: string): Promise<void>;
}

export function backendMemori(): Backend {
  const m = new Map<string, string>();
  return {
    nama: 'memori',
    ambil: async (k) => m.get(k),
    taruh: async (k, val) => void m.set(k, val),
    hapus: async (k) => void m.delete(k),
  };
}

function backendLocalStorage(): Backend {
  return {
    nama: 'localstorage',
    ambil: async (k) => localStorage.getItem(`gema:${k}`) ?? undefined,
    taruh: async (k, val) => localStorage.setItem(`gema:${k}`, val),
    hapus: async (k) => localStorage.removeItem(`gema:${k}`),
  };
}

function backendIdb(): Backend {
  const toko = createStore('gema', 'save');
  return {
    nama: 'indexeddb',
    ambil: (k) => get<string>(k, toko),
    taruh: (k, val) => set(k, val, toko),
    hapus: (k) => del(k, toko),
  };
}

/** Pilih backend terbaik yang benar-benar bisa menulis dan membaca. */
export async function pilihBackend(): Promise<Backend> {
  const uji = async (b: Backend) => {
    await b.taruh('__uji', '1');
    const ok = (await b.ambil('__uji')) === '1';
    await b.hapus('__uji');
    return ok;
  };
  const calon: (() => Backend)[] = [];
  if (typeof indexedDB !== 'undefined') calon.push(backendIdb);
  if (typeof localStorage !== 'undefined') calon.push(backendLocalStorage);
  for (const buat of calon) {
    try {
      const b = buat();
      const ok = await Promise.race([uji(b), new Promise<boolean>((r) => setTimeout(() => r(false), 1500))]);
      if (ok) return b;
    } catch {
      // lanjut ke backend berikutnya
    }
  }
  return backendMemori();
}

// ---------------------------------------------------------------------------
// Amplop & migrasi
// ---------------------------------------------------------------------------

const AmplopSchema = v.object({
  format: v.literal(FORMAT),
  versi: v.pipe(v.number(), v.integer(), v.minValue(0)),
  waktu: v.number(),
  ringkas: v.string(),
  data: v.record(v.string(), v.unknown()),
});

const BattleRingkasSchema = v.looseObject({
  versi: v.literal(1),
  units: v.array(v.looseObject({ id: v.string(), wujud: v.string(), hp: v.number() })),
  fase: v.picklist(['perintah', 'selesai']),
});

const GameStateSchema = v.looseObject({
  versi: v.literal(VERSI_STATE),
  dibuat: v.number(),
  diubah: v.number(),
  pengaturan: v.looseObject({ kecepatan: v.picklist([1, 2, 4]), kesulitan: v.picklist(['cerita', 'normal', 'tangguh']) }),
  uji: v.looseObject({ pemain: v.array(v.unknown()), musuh: v.array(v.unknown()) }),
  battle: v.nullable(BattleRingkasSchema),
  petualangan: v.nullable(
    v.looseObject({
      tim: v.array(v.looseObject({ uid: v.string(), wujud: v.string(), level: v.number(), hp: v.number() })),
      tas: v.record(v.string(), v.number()),
      koin: v.number(),
      ekspedisi: v.nullable(v.looseObject({ lapisan: v.number(), lantai: v.looseObject({ w: v.number(), h: v.number(), petak: v.array(v.number()) }) })),
    }),
  ),
  statistik: v.looseObject({ menang: v.number(), kalah: v.number() }),
});

type DataMentah = Record<string, unknown>;

/**
 * Migrasi berurutan: MIGRASI[n] mengubah data versi n menjadi versi n+1.
 * Versi 0 = format prototipe awal (tanpa statistik & beberapa pengaturan).
 */
export const MIGRASI: Record<number, (d: DataMentah) => DataMentah> = {
  0: (d) => ({
    ...d,
    versi: 1,
    pengaturan: { ...PENGATURAN_BAWAAN, ...((d.pengaturan as object) ?? {}) },
    statistik: (d.statistik as object) ?? { menang: 0, kalah: 0, battle: 0, detikMain: 0 },
    battle: d.battle ?? null,
  }),
  // Versi 2: petualangan dungeon (Fase 2).
  1: (d) => ({ ...d, versi: 2, petualangan: d.petualangan ?? null, pengaturan: { ...PENGATURAN_BAWAAN, ...((d.pengaturan as object) ?? {}) } }),
};

export function migrasi(data: DataMentah, dari: number): DataMentah {
  if (dari > VERSI_STATE) throw new Error(`save dari versi game yang lebih baru (${dari})`);
  let d = data;
  for (let n = dari; n < VERSI_STATE; n++) {
    const langkah = MIGRASI[n];
    if (!langkah) throw new Error(`tidak ada migrasi dari versi ${n}`);
    d = langkah(d);
  }
  return d;
}

export function ringkasState(s: GameState): string {
  const p = s.petualangan;
  if (p) {
    const pemimpin = p.tim[0];
    const tim = pemimpin ? ` · ${p.tim.length} Gema, Lv ${Math.max(...p.tim.map((g) => g.level))}` : '';
    if (p.ekspedisi) return `Layer ${p.ekspedisi.lapisan} · Floor ${p.ekspedisi.lantai.nomor}${tim}`;
    return `Markas${tim}`;
  }
  if (s.battle && s.battle.fase !== 'selesai') return `Battle berlangsung · putaran ${s.battle.putaran}`;
  return `Menang ${s.statistik.menang} · Kalah ${s.statistik.kalah}`;
}

export function bungkus(s: GameState, waktu: number): string {
  return JSON.stringify({ format: FORMAT, versi: VERSI_STATE, waktu, ringkas: ringkasState(s), data: s });
}

/** Buka amplop save (dari slot atau file): validasi, migrasi, validasi ulang. */
export function buka(teks: string): { state: GameState; waktu: number; ringkas: string } {
  let json: unknown;
  try {
    json = JSON.parse(teks);
  } catch {
    throw new Error('bukan file JSON');
  }
  const amplop = v.safeParse(AmplopSchema, json);
  if (!amplop.success) throw new Error('bukan file save GEMA');
  const data = migrasi(amplop.output.data, amplop.output.versi);
  const hasil = v.safeParse(GameStateSchema, data);
  if (!hasil.success) {
    const i = hasil.issues[0]!;
    throw new Error(`isi save rusak (${v.getDotPath(i) ?? 'root'}: ${i.message})`);
  }
  return { state: hasil.output as unknown as GameState, waktu: amplop.output.waktu, ringkas: amplop.output.ringkas };
}

// ---------------------------------------------------------------------------
// API save manager
// ---------------------------------------------------------------------------

export interface InfoSlot {
  slot: SlotId;
  waktu: number;
  ringkas: string;
}

export interface SaveManager {
  readonly backend: Backend['nama'];
  simpan(slot: SlotId, s: GameState): Promise<void>;
  muat(slot: SlotId): Promise<GameState | null>;
  hapus(slot: SlotId): Promise<void>;
  daftar(): Promise<(InfoSlot | null)[]>;
  /** Slot terakhir yang dipakai (untuk tombol "Lanjutkan"). */
  terakhir(): Promise<GameState | null>;
  ekspor(s: GameState): string;
  impor(teks: string): GameState;
}

const kunci = (slot: SlotId) => `slot:${slot}`;

export function buatSaveManager(b: Backend, jam: () => number = () => Date.now()): SaveManager {
  return {
    backend: b.nama,
    async simpan(slot, s) {
      await b.taruh(kunci(slot), bungkus(s, jam()));
      await b.taruh('terakhir', String(slot));
    },
    async muat(slot) {
      const teks = await b.ambil(kunci(slot));
      if (!teks) return null;
      return buka(teks).state;
    },
    async hapus(slot) {
      await b.hapus(kunci(slot));
    },
    async daftar() {
      const hasil: (InfoSlot | null)[] = [];
      for (const slot of ['auto', ...SLOT_MANUAL] as SlotId[]) {
        const teks = await b.ambil(kunci(slot));
        if (!teks) {
          hasil.push(null);
          continue;
        }
        try {
          const { waktu, ringkas } = buka(teks);
          hasil.push({ slot, waktu, ringkas });
        } catch {
          hasil.push(null);
        }
      }
      return hasil;
    },
    async terakhir() {
      const slot = await b.ambil('terakhir');
      const id: SlotId = slot === '1' || slot === '2' || slot === '3' ? (Number(slot) as SlotId) : 'auto';
      try {
        return (await this.muat(id)) ?? (await this.muat('auto'));
      } catch {
        return null;
      }
    },
    ekspor: (s) => bungkus(s, jam()),
    impor: (teks) => buka(teks).state,
  };
}
