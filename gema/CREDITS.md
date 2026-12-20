# Kredit

**GEMA: Penjaga Lapisan** adalah karya orisinal. Nama makhluk, skill, item, dunia, dan cerita dibuat khusus untuk game ini.

## Aset

| Aset | Sumber |
| --- | --- |
| Sprite Gema dan bos (pixel art placeholder) | Digambar prosedural oleh kode di `src/grafis/piksel.ts` |
| Latar Pasar Senja | Digambar prosedural oleh `src/scenes/latar.ts` |
| Ikon aplikasi | Dibuat dari sprite Kancilo oleh `scripts/buat-ikon.ts` |
| Musik dan efek suara | Disintesis langsung dengan Web Audio di `src/audio/suara.ts` (tanpa file audio) |
| Font | Font sistem perangkat (tanpa font web) |

Tidak ada gambar, suara, atau font pihak ketiga di dalam game.

## Perangkat lunak (lisensi masing-masing)

- [Phaser 4](https://phaser.io) — MIT
- [Vite](https://vite.dev) dan [vite-plugin-pwa](https://vite-pwa-org.netlify.app) (Workbox) — MIT
- [Valibot](https://valibot.dev) — MIT
- [idb-keyval](https://github.com/jakearchibald/idb-keyval) — Apache-2.0
- [Vitest](https://vitest.dev), [Playwright](https://playwright.dev), [tsx](https://tsx.is), [TypeScript](https://www.typescriptlang.org) — alat pengembangan
- Skill agen Phaser resmi (dari paket npm `phaser`) dipakai sebagai rujukan API saat pengembangan, tidak ikut ke build.
