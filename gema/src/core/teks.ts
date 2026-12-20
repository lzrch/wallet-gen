/**
 * Teks yang dilihat pemain. Semua string ada di src/data/lang/<bahasa>.json,
 * tidak ditulis langsung di kode. Bahasa Inggris nanti cukup menambah en.json.
 */
import id from '../data/lang/id.json';

export type Bahasa = 'id';
const KAMUS: Record<Bahasa, Record<string, string>> = { id };
let aktif: Bahasa = 'id';

export function aturBahasa(b: Bahasa): void {
  aktif = b;
}

export function kamus(): Record<string, string> {
  return KAMUS[aktif];
}

/** Ambil teks; {nama} diganti nilai dari params. Kunci yang hilang tampil apa adanya. */
export function t(key: string, params?: Record<string, string | number>): string {
  const mentah = KAMUS[aktif][key] ?? key;
  if (!params) return mentah;
  return mentah.replace(/\{(\w+)\}/g, (_, k: string) => (k in params ? String(params[k]) : `{${k}}`));
}

/** Nama Gema/skill/item/elemen dengan aman. */
export const namaGema = (id: string) => t(`gema.${id}`);
export const namaSkill = (id: string) => t(`skill.${id}`);
export const namaItem = (id: string) => t(`item.${id}`);
export const namaElemen = (id: string | null) => t(`elemen.${id ?? 'netral'}`);
