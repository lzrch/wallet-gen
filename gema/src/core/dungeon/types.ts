/**
 * Tipe dungeon & petualangan (Fase 2). Semua data biasa (bisa di-JSON-kan),
 * jadi seluruh petualangan ikut tersimpan di save dan bisa dilanjutkan persis.
 */
import type { JebakanId, ModulId } from '../../schemas';
import type { SetupUnit, Taktik, Tim } from '../battle/types';

export type Arah = 'atas' | 'bawah' | 'kiri' | 'kanan';
export const ARAH: readonly Arah[] = ['atas', 'bawah', 'kiri', 'kanan'];
export const DELTA: Record<Arah, readonly [number, number]> = {
  atas: [0, -1],
  bawah: [0, 1],
  kiri: [-1, 0],
  kanan: [1, 0],
};

/** Jenis petak. Objek (peti, musuh, jebakan) disimpan terpisah. */
export const PETAK = { DINDING: 0, LANTAI: 1, RETAK: 2, TANGGA: 3 } as const;
export type Petak = (typeof PETAK)[keyof typeof PETAK];

export interface Pos {
  x: number;
  y: number;
}

export interface Ruang {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MusuhPeta {
  id: string;
  x: number;
  y: number;
  arah: Arah;
  tim: SetupUnit[];
  /** Meter Akrab 0..100 = peluang rekrut setelah menang (persen). */
  akrab: number;
  elite: boolean;
  bos: boolean;
}

export type IsiPeti = { tipe: 'item'; item: string; jumlah: number } | { tipe: 'koin'; jumlah: number } | { tipe: 'telur'; wujud: string };

export interface PetiPeta {
  id: string;
  x: number;
  y: number;
  isi: IsiPeti;
  dibuka: boolean;
}

export interface JebakanPeta {
  id: string;
  x: number;
  y: number;
  jenis: JebakanId;
  terlihat: boolean;
}

export type JenisObjek = 'rawat' | 'toko' | 'pulang';

export interface ObjekPeta {
  id: string;
  x: number;
  y: number;
  jenis: JenisObjek;
}

export interface Lantai {
  lapisan: number;
  nomor: number;
  jenis: 'biasa' | 'rehat' | 'bos';
  w: number;
  h: number;
  petak: Petak[];
  ruang: Ruang[];
  mulai: Pos;
  tangga: Pos | null;
  musuh: MusuhPeta[];
  peti: PetiPeta[];
  jebakan: JebakanPeta[];
  objek: ObjekPeta[];
}

export interface Ekspedisi {
  lapisan: number;
  lantai: Lantai;
  pos: Pos;
  arah: Arah;
  /** 1 = petak sudah pernah terlihat (kabut perang), per indeks y*w+x. */
  kenal: number[];
  dipindai: boolean;
  langkah: number;
  /** Musuh diam selama sekian langkah (setelah battle / awal lantai). */
  tenang: number;
  rng: number;
  /** Kalah battle = kembali ke sini (GDD: kembali ke titik simpan terakhir di lantai itu). */
  titikSimpan: { lantai: Lantai; pos: Pos };
  /** Battle yang sedang berjalan berasal dari musuh ini. */
  battle: { musuh: string; sergap: Tim | null; /** uid Gema pemain sesuai urutan unit p0, p1, … */ peserta: string[] } | null;
}

export interface GemaMilik {
  uid: string;
  wujud: string;
  level: number;
  exp: number;
  /** HP sebagai rasio 0..1 (0 = pingsan), supaya naik level tidak merusak angka. */
  hp: number;
  taktik?: Taktik;
}

export interface Telur {
  uid: string;
  wujud: string;
  /** Battle tersisa sebelum menetas. */
  sisa: number;
}

export interface ProgresLapisan {
  tertinggi: number;
  rehat: boolean;
  bos: boolean;
}

export interface Petualangan {
  seed: number;
  /** Tim aktif + Ruang Kargo (urutan = urutan masuk battle; 3 pertama di arena). */
  tim: GemaMilik[];
  /** Gema yang dikirim ke Sarang karena Ruang Kargo penuh. */
  sarang: GemaMilik[];
  tas: Record<string, number>;
  koin: number;
  daya: number;
  modul: ModulId[];
  progres: Record<string, ProgresLapisan>;
  ekspedisi: Ekspedisi | null;
  tutorial: string[];
  telur: Telur[];
  /** Gema yang menawarkan diri bergabung setelah battle (menunggu jawaban pemain). */
  tawaran: GemaMilik | null;
  /** Penghitung untuk uid & variasi lantai per kunjungan. */
  nomor: number;
  statistik: { lantai: number; rekrut: number; peti: number };
}

export type PerintahDungeon =
  | { t: 'gerak'; arah: Arah }
  | { t: 'hadap'; arah: Arah }
  | { t: 'pindai' }
  | { t: 'bor' }
  | { t: 'hadiah'; item: string }
  | { t: 'pakai'; item: string; uid?: string }
  | { t: 'turun' }
  | { t: 'rawat' }
  | { t: 'beli'; item: string; jumlah: number }
  | { t: 'pulang'; darurat?: boolean }
  | { t: 'tawaran'; terima: boolean }
  | { t: 'tutorial'; id: string }
  | { t: 'tukarTim'; uid: string; dengan: string };

export type EventDungeon =
  | { t: 'gerak'; ke: Pos; arah: Arah }
  | { t: 'hadap'; arah: Arah }
  | { t: 'tabrak'; arah: Arah }
  | { t: 'musuhGerak'; id: string; ke: Pos; arah: Arah }
  | { t: 'battle'; musuh: string; sergap: Tim | null }
  | { t: 'peti'; id: string; isi: IsiPeti }
  | { t: 'jebakan'; id: string; jenis: JebakanId }
  | { t: 'tangga' }
  | { t: 'objek'; id: string; jenis: JenisObjek }
  | { t: 'pindai' }
  | { t: 'bor'; pos: Pos }
  | { t: 'akrab'; musuh: string; tambah: number; nilai: number; suka: boolean }
  | { t: 'hadiahMeleset' }
  | { t: 'pakai'; item: string; uid: string | null }
  | { t: 'lantai'; nomor: number; jenis: Lantai['jenis'] }
  | { t: 'modul'; modul: ModulId }
  | { t: 'rawat' }
  | { t: 'beli'; item: string; jumlah: number }
  | { t: 'pulang' }
  | { t: 'tolak'; alasan: string };
