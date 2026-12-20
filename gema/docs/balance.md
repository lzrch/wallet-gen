# Laporan balance

Dibuat dengan `npm run balance -- --md`. Target GDD: battle biasa 4–6 putaran (round).

Hasil (1000 battle/skenario, level 10, seed 2026)

### A. Cermin AI vs AI (Tangguh): rasio menang per Gema

| Gema | Ikut | Menang | Rasio |
| --- | --- | --- | --- |
| kancilo | 860 | 510 | 59.3% |
| lampito | 847 | 496 | 58.6% |
| bemoni | 895 | 485 | 54.2% |
| kafano | 845 | 402 | 47.6% |
| kunangi | 788 | 341 | 43.3% |
| pausi | 811 | 345 | 42.5% |

Rata-rata putaran (A): 4.58

### B. Auto-battle pemain vs AI Normal
Rasio menang pemain: 72.3% · seri: 0 · rata-rata putaran: 4.61 · rata-rata aksi: 19.8
Battle dalam target 4–6 putaran: 54.9% (≤3: 33.3%, ≥7: 11.8%)

### C. Tim acak vs bos Gerobak Hampa (200 battle)
Rasio menang pemain: 82.0% · rata-rata putaran: 10.16
