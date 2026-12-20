/**
 * Garis Giliran: urutan aksi per putaran, Goyah, menyalip (Sela), Gelombang,
 * dan pratinjau 8 aksi ke depan.
 *
 * Model: setiap putaran semua Gema aktif bertindak sekali, urut Cepat efektif.
 * Gelombang menyisipkan aksi cepat tambahan di depan antrian.
 */
import type { Konten } from '../konten';
import { statEfektif } from './damage';
import type { BattleState, EntriGiliran, Unit } from './types';

export function unitAktif(s: BattleState): Unit[] {
  return s.units.filter((u) => u.slot >= 0 && !u.pingsan);
}

/** Urutan dasar putaran: Cepat efektif menurun; seri → pemain dulu, lalu slot. */
export function urutCepat(k: Konten, units: readonly Unit[]): Unit[] {
  return [...units].sort((a, b) => {
    const d = statEfektif(k, b, 'cepat') - statEfektif(k, a, 'cepat');
    if (Math.abs(d) > 1e-9) return d;
    if (a.tim !== b.tim) return a.tim === 'pemain' ? -1 : 1;
    return a.slot - b.slot;
  });
}

function pindahMundur(antrian: EntriGiliran[], idx: number, langkah: number): number {
  const [e] = antrian.splice(idx, 1);
  const tujuan = Math.min(idx + langkah, antrian.length);
  antrian.splice(tujuan, 0, e!);
  return langkah - (tujuan - idx);
}

/**
 * Bangun antrian putaran baru dari state (tanpa mengubah unit kecuali `ubah`).
 * Dipakai oleh engine (ubah=true) dan oleh pratinjau (ubah=false, pada salinan).
 */
export function bangunAntrian(k: Konten, s: BattleState, ubah: boolean): EntriGiliran[] {
  const urut = urutCepat(k, unitAktif(s)).filter((u) => {
    if (u.utangGiliran) {
      if (ubah) u.utangGiliran = false;
      return false;
    }
    return true;
  });
  const antrian: EntriGiliran[] = urut.map((u) => ({ unit: u.id, gelombang: false }));

  // Goyah yang terbawa dari putaran sebelumnya.
  for (const u of urut) {
    if (u.mundurBerikut > 0) {
      const idx = antrian.findIndex((e) => e.unit === u.id);
      if (idx >= 0) pindahMundur(antrian, idx, u.mundurBerikut);
      if (ubah) u.mundurBerikut = 0;
    }
  }

  // Kewajiban menyalip: pelaku Sela bertindak tepat sebelum targetnya.
  for (const n of s.nyalip) {
    const iP = antrian.findIndex((e) => e.unit === n.unit);
    const iT = antrian.findIndex((e) => e.unit === n.sebelum);
    if (iP > iT && iT >= 0) {
      const [e] = antrian.splice(iP, 1);
      antrian.splice(iT, 0, e!);
    }
  }
  if (ubah) s.nyalip = [];
  return antrian;
}

/**
 * Goyah: mundur N langkah di Garis Giliran. Kalau unit sudah tidak punya
 * giliran di putaran ini (atau tidak cukup ruang), sisanya dibawa ke putaran berikutnya.
 */
export function terapkanGoyah(s: BattleState, u: Unit, langkah: number): void {
  const idx = s.antrian.findIndex((e) => e.unit === u.id && !e.gelombang);
  if (idx < 0) {
    u.mundurBerikut += langkah;
    return;
  }
  const sisa = pindahMundur(s.antrian, idx, langkah);
  if (sisa > 0) u.mundurBerikut += sisa;
}

/**
 * Menyalip (Sela): pelaku langsung mendapat giliran tepat sebelum giliran target berikutnya.
 * Giliran itu "dipinjam" dari putaran berikutnya, jadi jumlah aksi total tidak bertambah.
 */
export function terapkanNyalip(s: BattleState, pelaku: Unit, target: Unit): boolean {
  const iT = s.antrian.findIndex((e) => e.unit === target.id && !e.gelombang);
  if (iT < 0) {
    // Target sudah bertindak di putaran ini: pastikan pelaku mendahuluinya di putaran berikutnya.
    s.nyalip = s.nyalip.filter((n) => n.unit !== pelaku.id);
    s.nyalip.push({ unit: pelaku.id, sebelum: target.id });
    return true;
  }
  const iP = s.antrian.findIndex((e) => e.unit === pelaku.id && !e.gelombang);
  if (iP >= 0 && iP < iT) return false; // sudah lebih dulu
  if (iP >= 0) {
    s.antrian.splice(iP, 1);
  } else {
    if (pelaku.utangGiliran) return false; // satu pinjaman per putaran
    pelaku.utangGiliran = true;
  }
  const iT2 = s.antrian.findIndex((e) => e.unit === target.id && !e.gelombang);
  s.antrian.splice(iT2, 0, { unit: pelaku.id, gelombang: false });
  return true;
}

export interface SlotPratinjau {
  unit: string;
  gelombang: boolean;
  putaran: number;
  sekarang: boolean;
}

/** Pratinjau N aksi berikutnya (termasuk yang sedang bertindak) untuk Garis Giliran. */
export function pratinjauGiliran(k: Konten, s: BattleState, n: number): SlotPratinjau[] {
  const hasil: SlotPratinjau[] = [];
  if (s.fase === 'selesai') return hasil;
  if (s.giliran) hasil.push({ unit: s.giliran.unit, gelombang: s.giliran.gelombang, putaran: s.putaran, sekarang: true });
  const hidup = (id: string) => {
    const u = s.units.find((x) => x.id === id);
    return !!u && !u.pingsan && u.slot >= 0;
  };
  for (const e of s.antrian) {
    if (hasil.length >= n) return hasil;
    if (hidup(e.unit)) hasil.push({ unit: e.unit, gelombang: e.gelombang, putaran: s.putaran, sekarang: false });
  }
  // Simulasikan putaran-putaran berikutnya pada salinan ringan.
  const salinan: BattleState = structuredClone(s);
  let putaran = s.putaran;
  let pengaman = 0;
  while (hasil.length < n && pengaman++ < 10) {
    putaran += 1;
    const antrian = bangunAntrian(k, salinan, true);
    if (antrian.length === 0) break;
    for (const e of antrian) {
      if (hasil.length >= n) break;
      hasil.push({ unit: e.unit, gelombang: false, putaran, sekarang: false });
    }
  }
  return hasil;
}
