/** Lingkaran 8 elemen: pengali dan efektivitas. */
import type { ElemenId } from '../../schemas';
import type { Konten } from '../konten';
import type { Efektivitas } from './types';

/**
 * Efektivitas satu elemen serangan terhadap satu elemen bertahan.
 * Unggul dicek dulu, jadi Cahaya ↔ Bayang saling unggul (sesuai GDD).
 */
export function efektivitasTunggal(k: Konten, serang: ElemenId, bertahan: ElemenId): Efektivitas {
  const e = k.elemen.get(serang);
  if (!e) return 'netral';
  if (e.unggul.includes(bertahan)) return 'unggul';
  const lawan = k.elemen.get(bertahan);
  if (lawan?.unggul.includes(serang)) return 'kalah';
  return 'netral';
}

/**
 * Pengali elemen terhadap Gema (bisa dua elemen hasil fusi): dikalikan per elemen.
 * Serangan tanpa elemen (Seruduk) selalu netral.
 */
export function pengaliElemen(
  k: Konten,
  serang: ElemenId | null,
  bertahan: readonly ElemenId[],
): { pengali: number; efektivitas: Efektivitas } {
  if (!serang) return { pengali: k.pengaliElemen.netral, efektivitas: 'netral' };
  let pengali = 1;
  for (const b of bertahan) pengali *= k.pengaliElemen[efektivitasTunggal(k, serang, b)];
  const efektivitas: Efektivitas = pengali > 1.001 ? 'unggul' : pengali < 0.999 ? 'kalah' : 'netral';
  return { pengali, efektivitas };
}
