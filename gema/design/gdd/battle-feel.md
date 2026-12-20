# Battle Feel

> **Status**: Implemented (diuji otomatis; belum dicoba di HP fisik)
> **Creative Director Review (CD-GDD-ALIGN)**: NOT ASSESSED 2026-12-20 — dilewati di mode Lean
> **Author**: pemilik proyek + Claude (skill design-system)
> **Last Updated**: 2026-12-20
> **Last Verified**: 2026-12-20
> **Implements Pillar**: #5 Mudah dimulai, dalam untuk dikuasai · #3 Sekali duduk, satu kemajuan · #4 Nusantara masa depan

## Summary

Battle Feel mengubah setiap event battle menjadi umpan balik yang terbaca sekali lihat: pukulan ringan yang renyah sampai momen sinematik (zoom, hit-stop, kilat warna elemen, judul besar, stinger) untuk Resonance, Break, Ultimate bos, dan KO terakhir. Setiap elemen punya partikel, gerak, dan suara sendiri. Sistem ini hanya membaca event, menghormati kecepatan 1/2/4×, lewati, kurangi efek, dan getar HP, dan ada supaya aturan battle yang dalam terasa memuaskan tanpa memperlambat sesi singkat.

> **Quick reference** — Layer: `Feature` · Priority: `MVP` · Key deps: `Mesin battle (event), ArenaScene, Audio, Pengaturan`
> Category: Gameplay (inferred dari docs/GDD.md — belum ada systems index)

## Overview

**Battle Feel** membuat setiap battle GEMA terasa seperti pertunjukan pasar malam yang meledak-ledak. Semua event dari mesin battle diubah menjadi umpan balik bertingkat: dari pukulan ringan yang renyah sampai **momen sinematik** untuk jurus besar (Ultimate bos, Resonance, Break, KO terakhir) dengan kamera zoom, *hit-stop* sesaat, kilat warna elemen, partikel tebal, dan stinger musik. Setiap elemen punya identitas visual dan suara sendiri: Fire menyembur bara, Water memercik, Thunder menyambar zig-zag, Shadow meninggalkan asap ungu.

**Lapisan data:** sistem ini hanya *membaca* event battle dan tidak pernah mengubah state. Setiap event dipetakan ke satu "resep umpan balik" dengan tingkat intensitas (ringan, sedang, berat, sinematik).

**Dampak ke pemain:** pemain merasakannya secara pasif. Kecepatan 1/2/4×, lewati, kurangi efek, dan getar HP selalu dihormati: di 4× momen sinematik dipersingkat, di mode kurangi efek kilatan dan getaran dimatikan.

**Kenapa ada:** aturan battle yang dalam (unggul/ditahan, Resonance, Cracks, Surge) harus terbaca dalam sekali lihat, dan momen hebat (Resonance pertama, membatalkan Ultimate bos, memecah Cracks) harus terasa seperti hadiah, bukan baris di log.

## Detailed Design

### Core Rules

1. **Masukan:** daftar event berurutan dari satu perintah engine. Battle Feel hanya membaca; state battle tidak berubah. Setelah semua event diputar, tampilan disamakan penuh dengan state engine.
2. **Resep per event:** setiap event dipetakan ke satu resep: tingkat intensitas, gerak pelaku, reaksi target, partikel, kamera, angka melayang, SFX, getar, dan durasi dasar.
3. **Empat tingkat** — ringan, sedang, berat, sinematik:
   - Damage: dihitung dari porsi HP yang hilang dan efektivitas (lihat Formulas).
   - Miss, heal kecil, buff → ringan.
   - Surge, Stagger, status baru → sedang.
   - Pingsan (bukan KO terakhir), telegraf Ultimate bos → berat.
   - Resonance, Break, Ultimate bos dijalankan, Interrupt yang membatalkan Ultimate, KO terakhir battle → sinematik.
4. **Anggaran sinematik:** maksimal 1 momen sinematik per round; kelebihannya turun ke berat. Resonance jenis yang sama yang muncul lagi dalam battle yang sama turun ke berat. Ultimate bos, Break, dan KO terakhir selalu sinematik dan tidak memakai anggaran.
5. **Hit-stop** hanya untuk berat (singkat) dan sinematik (lebih panjang). Ringan dan sedang tanpa jeda.
6. **Isi momen sinematik:** zoom kamera pelan ke target, hit-stop, kilat warna elemen, vinyet gelap di tepi, partikel ×2, stinger musik, dan judul besar (mis. "ECLIPSE!", "BREAK!") yang menghentak lalu memudar.
7. **Identitas elemen:** setiap elemen punya bentuk partikel, gerak, warna, dan SFX sendiri (lihat Visual/Audio). Serangan tanpa elemen (Rush) memakai percikan putih netral.
8. **Urutan dalam satu aksi:** ancang-ancang pelaku → benturan (hit-stop) → reaksi target dan angka → efek ikutan (status, Cracks, Surge). Serangan banyak target mengenai semua target bersamaan.
9. **Angka melayang:** ukuran mengikuti tingkat; warna mengikuti efektivitas (oranye-kuning "Super effective!", abu "Resisted", hijau untuk heal); meletup lalu memantul. Bar HP turun saat benturan, bukan sebelumnya.
10. **Pengaturan selalu menang:**
    - Kecepatan 2×/4× membagi semua durasi; di 4× sinematik dipersingkat.
    - Lewati menyelesaikan sisa event tanpa animasi.
    - Kurangi efek mematikan getar layar, kilat, dan vinyet berkedip; zoom dan hit-stop tetap ada tapi lebih lembut.
    - Getar HP nonaktif berarti tidak ada getaran.
    - Mode 30 fps mengurangi partikel.
11. **Getar HP:** untuk pukulan berat ke timmu, Break, Resonance, dan KO. Pola pendek; tidak ada apa-apa di perangkat yang tidak mendukung.
12. **Batas waktu:** ada batas durasi total per aksi biasa dan per momen sinematik (lihat Formulas), supaya battle tidak terasa lambat.

### States and Transitions

| State | Masuk saat | Keluar ke |
| --- | --- | --- |
| Siaga | Menunggu perintah (sprite bernapas) | Memutar (event datang) |
| Memutar | Ada event untuk diputar | Hit-stop · Sinematik · Dilewati · Selesai |
| Hit-stop | Benturan berat/sinematik | Memutar (setelah durasi hit-stop) |
| Sinematik | Event sinematik yang lolos anggaran | Memutar (setelah durasi sinematik) · Dilewati |
| Dilewati | Ketuk arena / Enter, atau opsi lewati aktif | Selesai (instan) |
| Selesai | Event habis | Siaga (setelah tampilan disamakan dengan engine) |

### Interactions with Other Systems

| Sistem | Arah | Data | Pemilik kontrak |
| --- | --- | --- | --- |
| Mesin battle | masuk | `BattleEvent[]` per perintah | engine (`src/core/battle/types.ts`) |
| Model tampilan / HUD | keluar | kapan bar HP, SP, chip status diperbarui (di titik benturan) | Battle Feel |
| ArenaScene | keluar | resep: tween, partikel, kamera, hit-stop | Battle Feel |
| Audio | keluar | SFX per elemen, stinger, *duck* musik saat sinematik | Audio (daftar SFX) |
| Pengaturan | masuk | kecepatan, lewati, kurangi efek, getar, 30 fps | Pengaturan |
| Controller battle | dua arah | mulai putar, lewati sisa → sinyal selesai | Controller battle |

## Formulas

Ambang intensitas diukur dari 300 auto-battle level 10 (porsi HP per pukulan): netral median 0,23 (p80 0,33, p95 0,41); unggul median 0,37 (p80 0,45); ditahan median 0,13. Resonance + Break rata-rata 0,63 per round.

### tingkat_damage

The tingkat_damage formula is defined as:

`P = jumlah / hpMaks_target` → ringan jika P < batas_sedang, sedang jika P < batas_berat, berat jika P ≥ batas_berat; lalu unggul ⇒ minimal sedang, ditahan ⇒ maksimal sedang.

**Variables:**
| Variable | Type | Range | Source | Description |
|----------|------|-------|--------|-------------|
| jumlah | int | 0–9999 | event `damage` | damage setelah Shield |
| hpMaks_target | int | ≥ 1 | state engine | HP maksimal target |
| batas_sedang | float | 0,15 | data file | ambang ringan → sedang |
| batas_berat | float | 0,35 | data file | ambang sedang → berat |
| efektivitas | enum | unggul/netral/ditahan | event `damage` | dari engine |

**Output Range:** ringan/sedang/berat. Netral ≈ 30% ringan, 53% sedang, 17% berat; unggul ≈ 50% sedang, 50% berat; total berat ≈ 25% pukulan. jumlah = 0 (diserap Shield) → ringan; P > 1 (overkill) → berat; hpMaks 0 (data rusak) → berat, tanpa pembagian dengan nol.
**Example:** 70 damage ke HP maks 200 → P = 0,35 → berat. Damage sama tapi Resisted → sedang.

### durasi

The durasi formula is defined as:

`durasi = max(40, dasar[tingkat] / v)`

**Variables:**
| Variable | Type | Range | Source | Description |
|----------|------|-------|--------|-------------|
| dasar | int ms | ringan 260 · sedang 380 · berat 520 | data file | durasi resep di 1× |
| v | int | 1, 2, 4 | Pengaturan | kecepatan battle (nilai lain dianggap 1) |

**Output Range:** 65–520 ms; minimum 40 ms supaya animasi di 4× tidak hilang.
**Example:** pukulan berat di 2× = 260 ms.

### hitstop

The hitstop formula is defined as:

`hitstop = dasar_hs[tingkat] / √v`

**Variables:**
| Variable | Type | Range | Source | Description |
|----------|------|-------|--------|-------------|
| dasar_hs | int ms | berat 70 · sinematik 160 · lainnya 0 | data file | lama beku di 1× |
| v | int | 1, 2, 4 | Pengaturan | kecepatan |

**Output Range:** 0–160 ms. Dibagi akar kecepatan supaya di 4× pukulan masih terasa (35 ms / 80 ms) tanpa memperlambat.
**Example:** sinematik di 4× = 80 ms.

### durasi_sinematik

The durasi_sinematik formula is defined as:

`durasi_sin = dasar_sin / (1 + pangkas × (v − 1))`

**Variables:**
| Variable | Type | Range | Source | Description |
|----------|------|-------|--------|-------------|
| dasar_sin | int ms | 1100 | data file | durasi momen sinematik di 1× |
| pangkas | float | 0–1 (0,6) | data file | seberapa kuat kecepatan memangkas sinematik |
| v | int | 1, 2, 4 | Pengaturan | kecepatan |

**Output Range:** 1× 1100 ms · 2× 688 ms · 4× 393 ms. Batas total satu aksi di 1×: 1400 ms (biasa), 2200 ms (sinematik); jika resep lebih panjang, jeda antarlangkah dipadatkan.
**Example:** Resonance di 2× → 688 ms.

### partikel

The partikel formula is defined as:

`n = min(60, round(dasar_p[tingkat] × f_elemen × f_fps))`

**Variables:**
| Variable | Type | Range | Source | Description |
|----------|------|-------|--------|-------------|
| dasar_p | int | ringan 6 · sedang 10 · berat 16 · sinematik 32 | data file | partikel per ledakan |
| f_elemen | float | 0,8–1,3 | data file | mis. Fire 1,3 (bara banyak), Earth 0,8 (bongkahan besar) |
| f_fps | float | 1 atau 0,5 | Pengaturan | mode 30 fps memotong separuh |

**Output Range:** 2–42; batas 60 adalah pengaman untuk tuning.
**Example:** pukulan berat Fire di 60 fps = round(16 × 1,3) = 21.

### kamera

| Tingkat | Getar (intensitas, lama) | Zoom |
|---------|--------------------------|------|
| Ringan | 0 | 1,0 |
| Sedang | 0,003 · 120 ms / v | 1,0 |
| Berat | 0,007 · 160 ms / v | 1,0 |
| Sinematik | 0,012 · 220 ms / v | 1,12 (1,05 saat kurangi efek) |

Saat kurangi efek: semua getar 0 dan tanpa kilat.

**Feedback loop:** tidak ada — sistem hanya membaca event dan tidak memengaruhi hasil battle.

## Edge Cases

> `systems-designer` tidak dikonsultasikan — mode Lean. Tinjau manual sebelum produksi.

- **If pemain menekan lewati di tengah momen sinematik**: semua animasi yang menunggu langsung selesai, zoom kembali ke 1,0, hit-stop dibatalkan, judul besar hilang, volume musik pulih.
- **If dua kandidat sinematik muncul di aksi yang sama**: prioritas KO terakhir > Interrupt yang membatalkan Ultimate > Break > Resonance; yang kalah turun ke berat.
- **If serangan banyak target menghasilkan tingkat berbeda**: kamera dan hit-stop dijalankan sekali dengan tingkat tertinggi; partikel dan angka tiap target memakai tingkatnya sendiri.
- **If banyak angka muncul di satu target dalam satu aksi** (damage + Burn + Counter): angka ditumpuk naik dengan jarak tetap, tidak saling menutupi.
- **If target sudah pingsan saat event damage-nya diputar**: reaksi tubuh dilewati, angka tetap tampil.
- **If damage = 0 karena Veil atau Shield**: tampil "Veil" / "Shield {n}", tingkat ringan, tanpa hit-stop.
- **If Counter memicu damage balik**: dihitung sebagai pukulan terpisah dengan tingkatnya sendiri, tanpa memakai anggaran sinematik.
- **If kecepatan diganti saat pemutaran**: berlaku mulai event berikutnya.
- **If tab disembunyikan saat pemutaran**: sisa event langsung dilewati tanpa suara, sehingga tampilan sudah cocok dengan engine saat kembali.
- **If halaman dimuat ulang di tengah pemutaran**: event lama tidak diputar ulang; arena langsung menampilkan state terakhir.
- **If perangkat hanya mendukung renderer Canvas**: filter dimatikan, vinyet diganti persegi gradasi; zoom, getar, dan partikel tetap jalan.
- **If audio belum aktif**: visual tetap jalan, suara tidak diantre.
- **If `navigator.vibrate` tidak ada** (iPhone): getar diabaikan; opsi Getar HP diberi keterangan "tidak didukung perangkat ini".
- **If Resonance jenis yang sama terjadi lagi di battle yang sama**: turun ke berat; hitungan diulang tiap battle baru.
- **If round baru dimulai (event `putaran`)**: anggaran sinematik round diisi ulang.
- **If kurangi efek aktif saat sinematik**: zoom 1,05, tanpa kilat dan getar; judul besar dan stinger tetap ada.
- **If frame rate rata-rata < 20 fps selama 2 detik**: `f_fps` otomatis turun ke 0,5 untuk sisa battle.

## Dependencies

| Sistem | Arah | Jenis | Antarmuka |
| --- | --- | --- | --- |
| Mesin battle | upstream | keras | `BattleEvent[]` dari `terapkan()` / `mulaiBattle()`; `hpMaks` target dari state untuk `tingkat_damage` |
| ArenaScene (Phaser) | downstream (eksekutor) | keras | resep: tween, partikel, kamera, hit-stop, judul besar |
| Pengaturan | upstream | keras | kecepatan, lewati, kurangi efek, getar, 30 fps |
| Model tampilan / HUD | downstream | keras | titik benturan → bar HP, SP, chip status, angka melayang |
| Audio | downstream | lunak | SFX per elemen + stinger; tanpa audio visual tetap lengkap |
| Data elemen (`elemen.json`) | upstream | lunak | warna dan bentuk per elemen; parameter resep per elemen |
| Controller battle | dua arah | keras | mulai putar / lewati sisa ↔ sinyal selesai |

Semua kontrak **provisional**: belum ada GDD terpisah untuk sistem-sistem ini; kontrak diambil dari kode dan `docs/GDD.md`. GDD mereka nanti harus mencantumkan "dipakai oleh Battle Feel".

## Visual/Audio Requirements

> Tidak ada art bible (`design/art/art-bible.md`) — arah diambil dari pilar #4 dan bagian "Arah visual dan audio" di `docs/GDD.md`: Nusantara-punk, hangat seperti pasar malam, pixel art tajam tanpa anti-alias.

**Identitas elemen**

| Elemen | Partikel | Gerak | Warna | f_elemen | SFX |
| --- | --- | --- | --- | --- | --- |
| Fire | bara kecil bulat | menyembur kerucut lalu naik seperti asap | oranye → merah | 1,3 | desis "fwoosh" + dentum rendah |
| Water | tetes | memercik melengkung, jatuh (gravitasi) | biru muda → putih | 1,0 | percik (noise tinggi) + blip |
| Wind | garis tipis | menyapu mendatar sambil berputar | hijau mint | 1,0 | sapuan naik-turun |
| Earth | bongkah persegi | terlempar lalu jatuh berat, debu | cokelat tanah | 0,8 | dentum berat |
| Thunder | serpih zig-zag | menyambar dari atas, percik cepat | kuning listrik | 1,1 | kretek (square + noise) |
| Nature | daun | melayang berputar pelan | hijau daun | 1,0 | gemeresik + petik |
| Light | bintang kecil | memancar radial | putih-kuning | 1,1 | denting tinggi |
| Shadow | gumpal asap | mengembang pelan, memudar | ungu gelap | 0,9 | sapuan rendah terbalik |
| Netral | percik persegi | menyebar | putih hangat | 1,0 | pukul biasa |

**Event → umpan balik**

| Event | Visual | Audio |
| --- | --- | --- |
| Serangan (pelaku) | ancang-ancang mundur, menerjang ke target, partikel elemen di titik benturan | SFX elemen |
| Damage (target) | kedip putih, squash, terdorong; angka melayang | pukul / unggul / ditahan |
| Miss | target menghindar ke samping, teks "Miss" | desis pendek |
| Heal / buff | kilau naik dari bawah, angka hijau | heal |
| Status baru | ikon status meletup di atas plat | — |
| Surge | kilau mint melingkar + lompatan kecil | gelombang |
| Stagger | goyang kiri-kanan, tanda pusing | ditahan |
| Cracks pecah satu | serpih putih kecil | retak |
| Break | sinematik: retakan putih meledak, judul "BREAK!" | pecah + stinger |
| Resonance | sinematik: dua warna elemen berputar, judul nama Resonance | resonansi + stinger |
| Telegraf Ultimate | aura merah berdenyut di bos, tanda bahaya | telegraf |
| Ultimate dijalankan | sinematik: layar gelap sesaat, kilat warna elemen | stinger berat |
| Interrupt membatalkan | sinematik: bos tersentak, judul "BATAL!"/"CANCELLED!" | batal + stinger |
| Pingsan | jatuh miring memudar | pingsan |
| KO terakhir | sinematik: slow-motion, zoom, judul "MENANG!"/"KALAH" | menang / kalah |

**Batasan gaya:** partikel berupa piksel persegi atau bentuk ≤ 4×4 piksel internal, warna penuh tanpa transparansi setengah (kecuali memudar), garis tepi gelap untuk judul besar, tidak ada blur pada sprite.

> 📌 **Asset Spec** — Visual/Audio requirements are defined. After the art bible is approved, run `/asset-spec system:battle-feel` to produce per-asset visual descriptions, dimensions, and generation prompts from this section.

## Game Feel

- **Antisipasi → benturan → lanjutan:** pelaku mundur 2 piksel (60 ms/v) sebelum menerjang; benturan memakai hit-stop sesuai tingkat; target terdorong lalu kembali dengan ease-out.
- **Respons input:** ketukan tombol perintah berbunyi dan berubah tampilan dalam 1 frame; gerak pertama pelaku dimulai ≤ 100 ms setelah perintah.
- **Lewati terasa instan:** ketuk arena / Enter menyelesaikan sisa animasi dalam ≤ 1 frame.
- **Bobot:** pukulan berat terasa lebih berat lewat hit-stop + getar kamera + angka lebih besar, bukan lewat animasi lebih lama.
- **Ritme:** aksi biasa ≤ 1,4 s di 1×; battle 4–6 round tetap selesai dalam 2–3 menit di 1× dan < 1 menit di 4× dengan auto-battle.
- **Bernapas:** Gema yang menunggu tetap bergerak naik-turun pelan (sudah ada), berhenti saat hit-stop.

## UI Requirements

- **Angka melayang** (DOM di atas kanvas): ukuran ringan 1,0× · sedang 1,2× · berat 1,5× · sinematik 1,8× dari ukuran dasar; warna oranye-kuning (unggul), abu (Resisted), putih (netral), hijau (heal); muncul dengan letupan skala lalu memantul naik.
- **Judul sinematik:** teks besar di tengah arena, huruf tebal bergaris tepi gelap, warna elemen; menghentak (skala 1,6 → 1,0) lalu memudar; tetap muncul saat kurangi efek; ditulis lewat `id.json`.
- **Pengaturan:** opsi Getar HP menampilkan "tidak didukung perangkat ini" bila `navigator.vibrate` tidak ada.
- Tidak ada layar baru.

> **📌 UX Flag — Battle Feel**: This system has UI requirements. In Phase 4 (Pre-Production), run `/ux-design` to create a UX spec for each screen or HUD element this system contributes to **before** writing epics. Stories that reference UI should cite `design/ux/[screen].md`, not the GDD directly.

## Cross-References

| Dokumen | Bagian | Yang dirujuk |
| --- | --- | --- |
| `docs/GDD.md` | Sistem battle → Kenyamanan | kecepatan 1/2/4×, skip animasi |
| `docs/GDD.md` | UI/UX → Aksesibilitas | mode kurangi efek, 30 fps, getar HP |
| `docs/GDD.md` | Arah visual dan audio | Nusantara-punk, efek Hollow, stinger Resonance |
| `docs/keputusan.md` | Bahasa | nama istilah di judul sinematik (Resonance, Break) |

Belum ada GDD sistem lain di `design/gdd/` yang bisa dirujuk.

## Acceptance Criteria

Otomatis (unit test pada modul resep murni):

1. **GIVEN** target HP maks 200, **WHEN** damage netral 29, **THEN** tingkat = ringan; 30 → sedang; 69 → sedang; 70 → berat.
2. **GIVEN** damage unggul 10 ke HP maks 200, **WHEN** tingkat dihitung, **THEN** sedang (minimal sedang).
3. **GIVEN** damage Resisted 150 ke HP maks 200, **WHEN** tingkat dihitung, **THEN** sedang (maksimal sedang).
4. **GIVEN** damage 0 atau hpMaks 0, **WHEN** tingkat dihitung, **THEN** ringan untuk 0 damage, berat untuk hpMaks 0, tanpa NaN.
5. **GIVEN** kecepatan 1/2/4, **WHEN** durasi berat dihitung, **THEN** 520/260/130 ms; ringan di 4× = 65 ms; tidak pernah < 40 ms.
6. **GIVEN** kecepatan 1/2/4, **WHEN** hit-stop sinematik dihitung, **THEN** 160/113/80 ms; ringan dan sedang = 0.
7. **GIVEN** kecepatan 1/2/4, **WHEN** durasi sinematik dihitung, **THEN** 1100/688/393 ms (±1).
8. **GIVEN** pukulan berat Fire, mode 60 fps lalu 30 fps, **WHEN** partikel dihitung, **THEN** 21 lalu 10; tidak pernah > 60.
9. **GIVEN** satu round dengan dua Resonance berbeda, **WHEN** resep disusun, **THEN** yang pertama sinematik, yang kedua berat.
10. **GIVEN** Resonance jenis sama di round berbeda pada battle yang sama, **WHEN** muncul kedua kali, **THEN** berat.
11. **GIVEN** Break dan Resonance di round yang sama, **WHEN** resep disusun, **THEN** Break tetap sinematik (tidak memakai anggaran) dan Resonance sinematik bila anggaran masih ada.
12. **GIVEN** event `menang`/`kalah`, **WHEN** resep disusun, **THEN** KO terakhir sinematik.
13. **GIVEN** kurangi efek aktif, **WHEN** resep sinematik disusun, **THEN** getar 0, kilat mati, zoom 1,05, judul tetap ada.
14. **GIVEN** 40 auto-battle, **WHEN** semua event diputar ke penyusun resep, **THEN** tidak ada error dan setiap event mendapat tingkat.

E2E / tangkapan layar:

15. **GIVEN** battle berjalan di 4×, **WHEN** auto-battle sampai selesai, **THEN** layar hasil muncul ≤ 60 s dan tidak ada error halaman.
16. **GIVEN** animasi sinematik sedang diputar, **WHEN** arena diketuk, **THEN** panel perintah muncul ≤ 200 ms dan zoom kamera kembali 1,0.
17. **GIVEN** tab disembunyikan saat pemutaran, **WHEN** kembali, **THEN** HP di plat sama dengan state engine.

Playtest (tidak otomatis): pukulan unggul terasa lebih kuat dari netral; momen sinematik tidak terasa berulang dalam satu battle.

> `qa-lead` lens diterapkan: setiap aturan inti (1–12) dan setiap rumus punya kriteria; kriteria interaksi lintas sistem: 14, 16, 17.

## Open Questions

| Pertanyaan | Pemilik | Target |
| --- | --- | --- |
| Perlu art bible sebelum sprite final? Partikel sekarang prosedural. | pemilik proyek | sebelum Fase 5 |
| Stinger musik: disintesis Web Audio atau rekaman gamelan? | pemilik proyek | Fase 5 |
| Suara dasar per keluarga Gema (GDD: di-pitch per wujud) belum ada. | Claude | Fase 3 |
| Efek "cat menyebar" saat Gema Hollow dipulihkan menunggu fitur rekrut (Fase 2). | Claude | Fase 2 |
