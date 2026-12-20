/**
 * npm run validate:data — validasi semua file di src/data dengan skema Valibot,
 * lalu periksa referensi silang (skill, teks bahasa, simetri elemen, dll.).
 */
import { bangunKonten, periksaKonten } from '../src/core/konten';
import * as v from 'valibot';
import { kamus } from '../src/core/teks';
import { LangSchema } from '../src/schemas';

try {
  const k = bangunKonten();
  const masalah = periksaKonten(k, v.parse(LangSchema, kamus()));
  if (masalah.length > 0) {
    console.error(`✗ ${masalah.length} masalah data:`);
    for (const m of masalah) console.error(`  - ${m}`);
    process.exit(1);
  }
  console.log(
    `✓ Data valid: ${k.elemen.size} elemen, ${k.resonansi.length} resonansi, ${k.skill.size} skill, ` +
      `${k.item.size} item, ${k.keluarga.size} keluarga, ${k.wujud.size} wujud.`,
  );
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}
