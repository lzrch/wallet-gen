# Laporan balance

Dibuat dengan `npm run balance -- --md`. Target GDD: battle biasa 4–6 putaran (round). Angka di bawah sudah memakai aturan anti-buntu (heal melemah mulai putaran 12).

Hasil (1000 battle/skenario, level 10, seed 2026)

### A. Cermin AI vs AI (Tangguh): rasio menang per Gema

| Gema | Ikut | Menang | Rasio |
| --- | --- | --- | --- |
| kancilo | 860 | 508 | 59.1% |
| lampito | 847 | 499 | 58.9% |
| bemoni | 895 | 485 | 54.2% |
| kafano | 845 | 403 | 47.7% |
| kunangi | 788 | 341 | 43.3% |
| pausi | 811 | 345 | 42.5% |

Rata-rata putaran (A): 4.54

### B. Auto-battle pemain vs AI Normal
Rasio menang pemain: 72.4% · seri: 0 · rata-rata putaran: 4.58 · rata-rata aksi: 19.8
Battle dalam target 4–6 putaran: 54.9% (≤3: 33.3%, ≥7: 11.8%)

### C. Tim acak vs bos Gerobak Hampa (200 battle)
Rasio menang pemain: 82.0% · rata-rata putaran: 10.16

## Dungeon: Layer 1 dari awal sampai boss

Dibuat dengan `npm run sim:dungeon -- --n=300 --md`. Bot "pemain rata-rata" memakai auto-battle (taktik All-Out, musuh Normal), memberi Gift yang disukai, menghindari grup yang pernah mengalahkannya, membuka semua peti, dan memulihkan diri di mata air. Kolom *Bos kalah* = run yang mengalahkan boss (bot menyerah setelah 12 kali kalah).

Target: kalah per battle di lantai biasa setelah tutorial (4, 6–9) 3–15% (lantai tutorial 1–3 hampir 0%), boss 25–45% per percobaan, ≥ 90% run tamat.

| Starter | Bos kalah | ≤3 kalah | Kalah/run | Seri/run | Battle/run | Lv di bos | Tim di bos | Rekrut | Koin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| kancilo | 91.3% | 68.0% | 3.50 | 0.0 | 39.3 | 9.4 | 5.9 | 6.8 | 1925 |
| lampito | 94.3% | 79.0% | 2.71 | 0.0 | 39.2 | 9.5 | 5.9 | 7.0 | 1976 |
| pausi | 95.0% | 73.3% | 3.10 | 0.0 | 38.2 | 9.3 | 5.9 | 6.2 | 1852 |

Kalah per battle, per lantai:
F1 0.3% · F2 0.8% · F3 1.4% · F4 11.4% · F5(R) - · F6 5.0% · F7 6.1% · F8 7.9% · F9 12.1% · F10(B) 42.3%

Total menyelesaikan bos: 93.6%

Catatan: bot jauh lebih pasif dari pemain sungguhan (tidak menukar Gema di tengah battle dan tidak memakai Item Cannon), jadi angka ini batas bawah. Level tim di boss sekitar 9–10 (naik ±5 level dari start Lv5). GDD menargetkan naik 8–10 level per Lapisan; Layer 1 sengaja lebih pendek karena berfungsi sebagai tutorial.
