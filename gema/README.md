# GEMA: Penjaga Lapisan

RPG monster-tamer 2D orisinal untuk browser HP dan laptop. Phaser 4 + TypeScript + Vite, bisa dipasang sebagai aplikasi (PWA) dan dimainkan offline.

Status: **Fase 0 (fondasi), Fase 1 (battle), dan Fase 2 (dungeon) selesai.** Yang bisa dimainkan sekarang:

- **Petualangan Baru**: pilih Gema pertama, jelajahi **Layer 1: Pasar Kenangan** (10 lantai acak dari seed, Rest Point di lantai 5, boss Hollow Cart di lantai 10), rekrut Gema dengan Gift, kumpulkan peti dan Egg, lalu pulang ke Markas.
- **Battle Test**: pilih tim 3 lawan 3 dari 6 Gema tahap Sprout (plus boss Hollow Cart).

- Rancangan game: [docs/GDD.md](docs/GDD.md)
- Keputusan desain dan teknis (serta daftar istilah Inggris): [docs/keputusan.md](docs/keputusan.md)
- Laporan balance: [docs/balance.md](docs/balance.md)
- Kredit aset: [CREDITS.md](CREDITS.md)

## Menjalankan

Butuh Node.js 22 atau lebih baru.

```bash
cd gema
npm install
npm run dev
```

Buka alamat yang muncul (mis. `http://localhost:5173`).

### Di HP

**Cara cepat (satu Wi-Fi dengan laptop):**

1. Jalankan `npm run dev` di laptop. Vite menampilkan alamat **Network**, mis. `http://192.168.1.10:5173`.
2. Buka alamat itu di browser HP.

Mode ini cocok untuk mencoba. Untuk memasang sebagai aplikasi dan main offline, browser butuh HTTPS:

**Pasang sebagai aplikasi (PWA):**

1. Deploy ke GitHub Pages (lihat di bawah), atau unggah isi folder `dist/` hasil `npm run build` ke hosting HTTPS mana pun (itch.io, Netlify, dsb.).
2. Buka alamatnya di HP.
   - **Android (Chrome):** menu ⋮ → *Install app*, atau tombol **Install game** di layar judul.
   - **iPhone/iPad (Safari):** tombol Bagikan → *Add to Home Screen*.
3. Setelah dibuka sekali, game bisa dimainkan tanpa internet.

Catatan iPhone: Safari bisa menghapus data situs yang tidak dibuka 7 hari jika game tidak dipasang ke Layar Utama. Pakai **Simpan & Muat → Ekspor ke file** untuk cadangan.

## Kontrol

| | Sentuh | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Pilih | Ketuk | Enter / Spasi | A |
| Batal / kembali | Tombol kembali | Esc / Backspace | B |
| Pindah pilihan | — | Panah / WASD | D-pad |
| Skill 1–4 | Ketuk | 1–4 | — |
| Info Gema/skill | Tekan lama | Tab | Y |
| Kecepatan 1×/2×/4× | Tombol di arena | F | R1 |
| Menu | ☰ | M | Start |
| Percepat animasi | Ketuk arena | Enter | A |

Di dungeon:

| | Sentuh | Keyboard |
| --- | --- | --- |
| Jalan | Ketuk petak tujuan (jalan otomatis), atau D-pad (aktifkan di Pengaturan) | Panah / WASD |
| Turun tangga | Berdiri di tangga, ketuk tangga | Enter |
| Scan / Drill / Gift / Bag | Tombol aksi | 1 / 2 / 3 / 4 |
| Tim | Tombol Tim atau ketuk kartu Gema | Tab |
| Info musuh | Tekan lama musuh di peta | — |
| Menu (simpan, pengaturan, kembali ke Markas) | ☰ | Esc / M |

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan (bisa dibuka dari HP di jaringan yang sama) |
| `npm run build` | Cek data + cek tipe + build produksi ke `dist/` |
| `npm run preview` | Menyajikan hasil build |
| `npm test` | Unit test (Vitest) |
| `npm run test:e2e` | E2E Playwright: Pixel 7, iPhone 14, desktop |
| `npm run validate:data` | Validasi semua JSON di `src/data/` |
| `npm run balance` | Simulasi ribuan battle (`-- --md` untuk tabel Markdown, `-- --n=5000 --seed=1`) |
| `npm run sim:dungeon` | Simulasi run Layer 1 dari lantai 1 sampai boss per starter (`-- --n=300 --md`) |
| `npm run icons` | Membuat ulang ikon PWA |

## Deploy

Workflow [`.github/workflows/gema.yml`](../.github/workflows/gema.yml) menjalankan cek data, cek tipe, unit test, build, dan E2E setiap ada perubahan di `gema/`.

Untuk deploy ke GitHub Pages:

1. Di GitHub: **Settings → Pages → Source: GitHub Actions** (sekali saja).
2. **Actions → GEMA → Run workflow** (opsi *deploy* dicentang).

Game memakai path relatif, jadi bisa dibuka dari subfolder mana pun.

## Struktur

```text
src/
  core/        logika murni tanpa Phaser/DOM: RNG, konten, stat, mesin battle, AI, dungeon, store
  data/        konten game (JSON, divalidasi Valibot) dan teks pemain (lang/id.json)
  schemas/     skema Valibot untuk data dan save
  save/        save manager: 3 slot + autosave, ekspor/impor, migrasi versi
  input/       sentuh, keyboard, dan gamepad → satu set aksi
  audio/       musik dan efek suara Web Audio
  grafis/      sprite pixel art prosedural
  scenes/      scene Phaser: hanya menggambar dan memutar ulang event battle
  ui/          layar HTML: judul, Battle Test, battle, simpan & muat, pengaturan
scripts/       validate-data, balance-sim, buat-ikon
tests/         unit (Vitest) dan e2e (Playwright)
```

Aturan arsitektur: mesin battle adalah fungsi murni `terapkan(state, perintah) → { state, events }` dengan RNG ber-seed. Scene hanya memutar ulang `events`, jadi battle bisa dites, disimulasikan, dan dilanjutkan persis setelah reload.
