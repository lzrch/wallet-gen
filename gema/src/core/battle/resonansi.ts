/**
 * Resonansi: dua serangan berelemen berbeda dari satu tim mengenai target yang
 * sama dalam satu putaran. Satu target hanya bisa kena satu Resonansi per putaran.
 * Prioritas: pasangan spesifik > Suci (Cahaya + apa pun) > Kutuk (Bayang + apa pun).
 */
import type { ElemenId } from '../../schemas';
import type { Konten } from '../konten';

/** Cari Resonansi untuk elemen baru terhadap elemen-elemen yang sudah mengenai target. */
export function cariResonansi(k: Konten, sebelumnya: readonly ElemenId[], baru: ElemenId): string | null {
  const lain = sebelumnya.filter((e) => e !== baru);
  if (lain.length === 0) return null;

  // 1) Pasangan spesifik, urut sesuai tabel.
  for (const r of k.resonansi) {
    const [a, b] = r.pasangan;
    if (b === '*') continue;
    for (const e of lain) {
      if ((a === baru && b === e) || (b === baru && a === e)) return r.id;
    }
  }
  // 2) Pasangan wildcard (Suci, lalu Kutuk), urut sesuai tabel.
  const terlibat = new Set<ElemenId>([baru, ...lain]);
  for (const r of k.resonansi) {
    const [a, b] = r.pasangan;
    if (b !== '*') continue;
    if (terlibat.has(a)) return r.id;
  }
  return null;
}
