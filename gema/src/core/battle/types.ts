/**
 * Tipe state battle, perintah, dan event. State battle 100% data biasa
 * (bisa di-JSON-kan), termasuk state RNG, sehingga battle bisa disimpan
 * dan dilanjutkan tepat di posisi terakhir.
 */
import type { ElemenId, StatMod, StatusId, Tahap } from '../../schemas';

export type Tim = 'pemain' | 'musuh';
export type Kesulitan = 'cerita' | 'normal' | 'tangguh';
export type Taktik = 'serang_habis' | 'hemat_semangat' | 'utamakan_heal' | 'ikuti_perintah';
export type TipeMusuh = 'biasa' | 'elite' | 'bos';
export type Efektivitas = 'unggul' | 'netral' | 'kalah';

export interface ModStat {
  stat: StatMod;
  nilai: number;
  /** Sisa giliran pemilik. 0 = hilang di awal giliran pemilik berikutnya. */
  sisa: number;
  sumber: string;
}

export interface StatusAktif {
  id: StatusId;
  sisa: number;
}

export interface Unit {
  id: string;
  tim: Tim;
  wujud: string;
  level: number;
  tahap: Tahap;
  elemen: ElemenId[];
  hpMaks: number;
  kuat: number;
  tahan: number;
  fokus: number;
  cepat: number;
  hp: number;
  semangat: number;
  skill: string[];
  khas: string | null;
  /** 0..2 = di arena, -1 = cadangan. */
  slot: number;
  pingsan: boolean;
  status: StatusAktif[];
  mod: ModStat[];
  perisai: number;
  kebal: boolean;
  /** Kuda-kuda Balas yang aktif sampai awal giliran berikutnya. */
  kuda: { skill: string; reduksi: number } | null;
  /** Reduksi damage dari Bertahan (0..1), sampai awal giliran berikutnya. */
  bertahan: number;
  /** Jurus pamungkas yang sudah ditelegrafkan (khusus bos). */
  menyiapkan: { skill: string; target: string | null } | null;
  /** Ikon Retakan tersisa (musuh Hampa). null = bukan Hampa. */
  retakan: ElemenId[] | null;
  retakanAwal: ElemenId[] | null;
  /** Pecah: kehilangan giliran berikutnya + damage diterima ×1,5. */
  pecah: { lewati: boolean; habisAkhirPutaran: boolean } | null;
  tipe: TipeMusuh;
  taktik: Taktik;
  /** Langkah mundur (Goyah) yang dibawa ke putaran berikutnya. */
  mundurBerikut: number;
  /** Sudah menyalip ke putaran ini, jadi melewatkan satu giliran di putaran berikutnya. */
  utangGiliran: boolean;
  /** Jumlah giliran normal yang sudah dijalani (untuk pola bos). */
  giliranKe: number;
}

export interface EntriGiliran {
  unit: string;
  /** Aksi cepat tambahan dari Gelombang. */
  gelombang: boolean;
}

export interface JejakResonansi {
  pemain: ElemenId[];
  musuh: ElemenId[];
  sudah: boolean;
}

export interface BattleState {
  versi: 1;
  seed: number;
  rng: number;
  putaran: number;
  antrian: EntriGiliran[];
  giliran: EntriGiliran | null;
  fase: 'perintah' | 'selesai';
  pemenang: Tim | 'seri' | null;
  units: Unit[];
  resonansiPutaran: Record<string, JejakResonansi>;
  gelombangDipakai: Record<Tim, boolean>;
  perintahPenjagaDipakai: boolean;
  /** Kewajiban "menyalip" untuk putaran berikutnya. */
  nyalip: { unit: string; sebelum: string }[];
  tas: Record<string, number>;
  kesulitan: Kesulitan;
  statistik: { aksi: number; resonansi: number; gelombang: number; pecah: number };
  /** Tim yang menyerang dari belakang di peta: dapat Gelombang di putaran pertama. */
  sergap?: Tim | null;
  /** HP tiap unit saat battle dibuat (HP dungeon terbawa), untuk memutar ulang pembuka. */
  hpAwal?: Record<string, number>;
  /** Musuh terakhir yang pingsan (calon rekrut setelah battle dungeon). */
  pingsanTerakhir?: string | null;
}

export interface SetupUnit {
  wujud: string;
  level: number;
  skill?: string[];
  hampa?: boolean;
  retakan?: ElemenId[];
  tipe?: TipeMusuh;
  taktik?: Taktik;
  /** HP awal sebagai rasio HP maksimal (HP yang terbawa di dungeon). Kosong = penuh. */
  hpRasio?: number;
}

export interface SetupBattle {
  seed: number;
  pemain: SetupUnit[];
  musuh: SetupUnit[];
  kesulitan?: Kesulitan;
  tas?: Record<string, number>;
  sergap?: Tim;
}

export type Perintah =
  | { jenis: 'skill'; pelaku: string; skill: string; target?: string }
  | { jenis: 'bertahan'; pelaku: string }
  | { jenis: 'tukar'; pelaku: string; cadangan: string }
  | { jenis: 'penjaga'; aksi: 'item'; item: string; target?: string }
  | { jenis: 'penjaga'; aksi: 'semangati'; target: string };

export type BattleEvent =
  | { t: 'mulai'; putaran: number }
  | { t: 'putaran'; putaran: number }
  | { t: 'giliran'; unit: string; gelombang: boolean }
  | { t: 'menunggu'; unit: string }
  | { t: 'semangat'; unit: string; jumlah: number; nilai: number }
  | { t: 'paksa'; unit: string; hp: number }
  | { t: 'skill'; unit: string; skill: string; target: string[] }
  | { t: 'item'; item: string; target: string | null }
  | { t: 'semangati'; target: string; jumlah: number }
  | { t: 'meleset'; unit: string | null; target: string }
  | {
      t: 'damage';
      sumber: string | null;
      target: string;
      jumlah: number;
      elemen: ElemenId | null;
      efektivitas: Efektivitas;
      hp: number;
      diserapPerisai: number;
      jenis: 'serangan' | 'balas' | 'resonansi' | 'status' | 'pantul' | 'paksa' | 'meriam';
    }
  /** aktif: true = Selubung dipasang, false = Selubung menahan satu serangan lalu habis. */
  | { t: 'kebal'; target: string; aktif: boolean }
  | { t: 'heal'; target: string; jumlah: number; hp: number }
  | { t: 'perisai'; target: string; jumlah: number }
  | { t: 'status'; target: string; status: StatusId; aktif: boolean }
  | { t: 'mod'; target: string; stat: StatMod; nilai: number }
  | { t: 'hapusBuruk'; target: string; jumlah: number }
  | { t: 'curiBuff'; dari: string; ke: string | null; stat: StatMod }
  | { t: 'kuda'; unit: string; skill: string }
  | { t: 'bertahan'; unit: string }
  | { t: 'balas'; unit: string; target: string; skill: string }
  | { t: 'resonansi'; id: string; target: string; tim: Tim }
  | { t: 'gelombang'; tim: Tim; unit: string }
  | { t: 'goyah'; unit: string }
  | { t: 'nyalip'; unit: string; target: string }
  | { t: 'retak'; target: string; elemen: ElemenId; sisa: number }
  | { t: 'pecah'; target: string }
  | { t: 'pulihRetakan'; target: string }
  | { t: 'lewatGiliran'; unit: string; sebab: 'kejut' | 'pecah' | 'utang' }
  | { t: 'telegraf'; unit: string; skill: string; target: string | null; elemen: ElemenId | null }
  | { t: 'batal'; unit: string; skill: string }
  | { t: 'pingsan'; unit: string }
  | { t: 'hidup'; unit: string; hp: number }
  | { t: 'masuk'; unit: string; menggantikan: string | null; slot: number }
  | { t: 'tolak'; alasan: string }
  | { t: 'selesai'; pemenang: Tim | 'seri' };

export interface HasilLangkah {
  state: BattleState;
  events: BattleEvent[];
}
