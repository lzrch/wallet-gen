/**
 * npm run balance [-- --n=1000 --seed=2026 --level=10 --md]
 *
 * Menjalankan ribuan battle otomatis memakai mesin battle murni, lalu melaporkan:
 *  A. Cermin (AI pintar vs AI pintar, kesulitan Tangguh): rasio menang per Gema.
 *  B. Auto-battle pemain vs AI musuh Normal: rasio menang pemain & durasi.
 *  C. Tim acak vs bos Gerobak Hampa.
 * Target GDD: battle biasa selesai dalam 4–6 putaran.
 */
import { konten } from '../src/core/konten';
import { mulaiBattle, perintahOtomatis, terapkan } from '../src/core/battle/engine';
import { buatRng } from '../src/core/rng';
import type { BattleState, Kesulitan, Perintah, SetupUnit } from '../src/core/battle/types';

const arg = (nama: string, bawaan: number) => {
  const a = process.argv.find((x) => x.startsWith(`--${nama}=`));
  return a ? Number(a.split('=')[1]) : bawaan;
};
const N = arg('n', 1000);
const SEED = arg('seed', 2026);
const LEVEL = arg('level', 10);
const MD = process.argv.includes('--md');

const k = konten();
const TUNAS = [...k.wujud.values()].filter((w) => w.tahap === 'tunas' && !w.hanyaMusuh).map((w) => w.id);
const rng = buatRng(SEED);

interface Hasil {
  state: BattleState;
  aksi: number;
}

function main(pemain: SetupUnit[], musuh: SetupUnit[], kesulitan: Kesulitan): Hasil {
  let s = mulaiBattle({ seed: rng.int(0, 2 ** 31), pemain, musuh, kesulitan }, k).state;
  let aksi = 0;
  while (s.fase !== 'selesai' && aksi < 5000) {
    const p: Perintah = perintahOtomatis(s, k) ?? { jenis: 'skill', pelaku: s.giliran!.unit, skill: 'seruduk' };
    s = terapkan(s, p, k).state;
    aksi += 1;
  }
  return { state: s, aksi: s.statistik.aksi };
}

const timAcak = (): SetupUnit[] => Array.from({ length: 3 }, () => ({ wujud: rng.pick(TUNAS), level: LEVEL }));
const persen = (a: number, b: number) => (b === 0 ? '-' : `${((a / b) * 100).toFixed(1)}%`);
const rata = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

function baris(kolom: (string | number)[]): string {
  return MD ? `| ${kolom.join(' | ')} |` : kolom.map((c, i) => String(c).padEnd(i === 0 ? 14 : 12)).join('');
}

// ---- A. Cermin per Gema ----
const ikut = new Map<string, number>();
const menang = new Map<string, number>();
const putaranA: number[] = [];
for (let i = 0; i < N; i++) {
  const a = timAcak();
  const b = timAcak();
  const h = main(a, b, 'tangguh');
  putaranA.push(h.state.putaran);
  const catat = (tim: SetupUnit[], win: boolean) => {
    for (const w of new Set(tim.map((x) => x.wujud))) {
      ikut.set(w, (ikut.get(w) ?? 0) + 1);
      if (win) menang.set(w, (menang.get(w) ?? 0) + 1);
    }
  };
  catat(a, h.state.pemenang === 'pemain');
  catat(b, h.state.pemenang === 'musuh');
}

// ---- B. Pemain vs AI Normal ----
const putaranB: number[] = [];
const aksiB: number[] = [];
let menangB = 0;
let seriB = 0;
for (let i = 0; i < N; i++) {
  const h = main(timAcak(), timAcak(), 'normal');
  putaranB.push(h.state.putaran);
  aksiB.push(h.aksi);
  if (h.state.pemenang === 'pemain') menangB += 1;
  if (h.state.pemenang === 'seri') seriB += 1;
}

// ---- C. vs Bos ----
const nBos = Math.max(50, Math.round(N / 5));
let menangC = 0;
const putaranC: number[] = [];
for (let i = 0; i < nBos; i++) {
  const h = main(timAcak(), [{ wujud: 'gerobak_hampa', level: LEVEL }], 'normal');
  putaranC.push(h.state.putaran);
  if (h.state.pemenang === 'pemain') menangC += 1;
}

const keluar: string[] = [];
keluar.push(MD ? `## Laporan balance (${N} battle/skenario, level ${LEVEL}, seed ${SEED})\n` : `Laporan balance — ${N} battle per skenario, level ${LEVEL}, seed ${SEED}\n`);
keluar.push(MD ? '### A. Cermin AI vs AI (Tangguh): rasio menang per Gema\n' : 'A. Cermin AI vs AI (Tangguh): rasio menang per Gema');
keluar.push(baris(['Gema', 'Ikut', 'Menang', 'Rasio']));
if (MD) keluar.push('| --- | --- | --- | --- |');
for (const w of [...TUNAS].sort((x, y) => (menang.get(y) ?? 0) / (ikut.get(y) ?? 1) - (menang.get(x) ?? 0) / (ikut.get(x) ?? 1))) {
  keluar.push(baris([w, ikut.get(w) ?? 0, menang.get(w) ?? 0, persen(menang.get(w) ?? 0, ikut.get(w) ?? 0)]));
}
keluar.push(`\nRata-rata putaran (A): ${rata(putaranA).toFixed(2)}`);
keluar.push(`\n${MD ? '### ' : ''}B. Auto-battle pemain vs AI Normal`);
keluar.push(`Rasio menang pemain: ${persen(menangB, N)} · seri: ${seriB} · rata-rata putaran: ${rata(putaranB).toFixed(2)} · rata-rata aksi: ${rata(aksiB).toFixed(1)}`);
const dalamTarget = putaranB.filter((p) => p >= 4 && p <= 6).length;
keluar.push(`Battle dalam target 4–6 putaran: ${persen(dalamTarget, N)} (≤3: ${persen(putaranB.filter((p) => p <= 3).length, N)}, ≥7: ${persen(putaranB.filter((p) => p >= 7).length, N)})`);
keluar.push(`\n${MD ? '### ' : ''}C. Tim acak vs bos Gerobak Hampa (${nBos} battle)`);
keluar.push(`Rasio menang pemain: ${persen(menangC, nBos)} · rata-rata putaran: ${rata(putaranC).toFixed(2)}`);
console.log(keluar.join('\n'));
