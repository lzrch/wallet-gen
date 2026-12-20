/**
 * npm run sim:dungeon [-- --n=200 --seed=2026 --md]
 *
 * Simulasi satu run Lapisan 1 dari lantai 1 sampai bos memakai reducer dungeon
 * dan mesin battle yang asli. Bot = "pemain rata-rata":
 *  - melawan setiap grup musuh di lantai (auto-battle, taktik bawaan),
 *  - memberi Gift yang disukai (terlihat di info musuh) bila ada, kalau tidak Gift apa saja,
 *  - menghindari grup musuh yang pernah mengalahkannya (musuh terlihat di peta),
 *  - menaruh Gema yang sadar di depan dan menghidupkan yang pingsan dengan item,
 *  - selalu menerima Gema yang menawarkan diri,
 *  - memakai item penyembuh bila HP rata-rata tim < 50 %,
 *  - membuka semua peti, memulihkan diri & membeli Gift di Rest Point.
 * Teleport di sini hanya jalan pintas jalur; setiap aksi tetap lewat `jalankan`.
 *
 * Target (docs/balance.md · Dungeon): ≥ 90 % run tamat; kalah per battle di lantai biasa
 * setelah tutorial (4, 6–9) 3–15 %; boss 25–45 % per percobaan. Tidak boleh ada battle seri.
 */
import { konten } from '../src/core/konten';
import { buatRng } from '../src/core/rng';
import { runBot } from './lib/botDungeon';

const arg = (nama: string, bawaan: number) => {
  const a = process.argv.find((x) => x.startsWith(`--${nama}=`));
  return a ? Number(a.split('=')[1]) : bawaan;
};
const N = arg('n', 200);
const SEED = arg('seed', 2026);
const MD = process.argv.includes('--md');
const TIM_AWAL = arg('timawal', 1);

const k = konten();
const rng = buatRng(SEED);
const lapisan = k.dungeon.lapisan[0]!;
const TOTAL = lapisan.lantai.length;
const run = (starter: string) => runBot(k, rng, starter, { timAwal: TIM_AWAL });

const persen = (a: number, b: number) => (b === 0 ? '-' : `${((a / b) * 100).toFixed(1)}%`);
const rata = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const baris = (kolom: (string | number)[]) => (MD ? `| ${kolom.join(' | ')} |` : kolom.map((c, i) => String(c).padEnd(i === 0 ? 10 : 11)).join(''));

console.log(`Simulasi Lapisan 1 · ${N} run per starter · seed ${SEED}\n`);
console.log(baris(['Starter', 'Bos kalah', '≤3 kalah', 'Kalah/run', 'Seri/run', 'Battle/run', 'Lv di bos', 'Tim di bos', 'Rekrut', 'Koin']));
if (MD) console.log(baris(Array(10).fill('---')));
const perLantai: { b: number[]; k: number[] } = { b: Array(TOTAL + 1).fill(0), k: Array(TOTAL + 1).fill(0) };
let semuaSelesai = 0;
for (const starter of k.dungeon.awal.pilihan) {
  const hasil = Array.from({ length: N }, () => run(starter));
  for (const h of hasil)
    for (let i = 1; i <= TOTAL; i++) {
      perLantai.b[i]! += h.battlePerLantai[i]!;
      perLantai.k[i]! += h.kalahPerLantai[i]!;
    }
  const selesai = hasil.filter((h) => h.selesai);
  semuaSelesai += selesai.length;
  console.log(
    baris([
      starter,
      persen(selesai.length, N),
      persen(hasil.filter((h) => h.selesai && h.kalah <= 3).length, N),
      rata(hasil.map((h) => h.kalah)).toFixed(2),
      rata(hasil.map((h) => h.seri)).toFixed(1),
      rata(hasil.map((h) => h.battle)).toFixed(1),
      rata(selesai.map((h) => h.levelBos)).toFixed(1),
      rata(selesai.map((h) => h.timBos)).toFixed(1),
      rata(hasil.map((h) => h.rekrut)).toFixed(1),
      Math.round(rata(hasil.map((h) => h.koinAkhir))),
    ]),
  );
}
console.log('\nKalah per battle, per lantai:');
console.log(lapisan.lantai.map((d, i) => `F${i + 1}${d.jenis === 'biasa' ? '' : d.jenis === 'rehat' ? '(R)' : '(B)'} ${persen(perLantai.k[i + 1]!, perLantai.b[i + 1]!)}`).join(' · '));
console.log(`\nTotal menyelesaikan bos: ${persen(semuaSelesai, N * k.dungeon.awal.pilihan.length)}`);
