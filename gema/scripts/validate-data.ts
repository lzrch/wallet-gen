/**
 * npm run validate:data — validasi semua file di src/data dengan skema Valibot,
 * lalu periksa referensi silang (skill, teks bahasa, simetri elemen, dll.).
 */
import { bangunKonten, periksaKonten } from '../src/core/konten';
import * as v from 'valibot';
import { kamus } from '../src/core/teks';
import { LangSchema } from '../src/schemas';
import rasaMentah from '../src/data/rasa.json';
import { RasaSchema } from '../src/ui/battle/rasa';

try {
  const k = bangunKonten();
  const masalah = periksaKonten(k, v.parse(LangSchema, kamus()));
  // Battle Feel: kenop rasa.json harus lolos skema dan ambangnya berurutan.
  const rasa = v.parse(RasaSchema, rasaMentah);
  if (!(rasa.batasSedang < rasa.batasBerat)) masalah.push('rasa.json: batasSedang harus < batasBerat');
  for (const e of k.elemen.keys()) if (!(e in rasa.elemen)) masalah.push(`rasa.json: elemen "${e}" tidak punya faktor partikel`);
  if (masalah.length > 0) {
    console.error(`✗ ${masalah.length} masalah data:`);
    for (const m of masalah) console.error(`  - ${m}`);
    process.exit(1);
  }
  console.log(
    `✓ Data valid: ${k.elemen.size} elemen, ${k.resonansi.length} resonansi, ${k.skill.size} skill, ` +
      `${k.item.size} item, ${k.keluarga.size} keluarga, ${k.wujud.size} wujud, ` +
      `${k.dungeon.lapisan.length} lapisan (${k.dungeon.lapisan.reduce((a, l) => a + l.lantai.length, 0)} lantai), rasa.json OK.`,
  );
} catch (e) {
  console.error(`✗ ${(e as Error).message}`);
  process.exit(1);
}
