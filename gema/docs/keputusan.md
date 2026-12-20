# Catatan keputusan

Keputusan yang tidak dijelaskan di [GDD.md](GDD.md), atau yang menafsirkan GDD.
Aturan kerja: pilih opsi paling sederhana, lalu catat di sini. Urut per topik, bukan per tanggal.

## Teknologi dan struktur

| Keputusan | Alasan |
| --- | --- |
| Phaser 4.3.0, TypeScript, Vite 8, vite-plugin-pwa 2, Valibot, idb-keyval, Vitest, Playwright | Sesuai GDD. Versi dikunci di `package.json`. |
| Kode game di folder `gema/` dalam repo yang sudah ada | Repo berisi proyek lain; folder terpisah supaya tidak tercampur. |
| UI menu dan panel battle dibuat dengan HTML/CSS di atas kanvas Phaser | Teks tajam di semua ukuran layar, tombol sentuh besar, aksesibilitas (fokus, ukuran teks) gratis dari browser. Kanvas hanya untuk arena dan latar. |
| Mesin battle `terapkan(state, perintah) → { state, events }` tanpa Phaser/DOM | Sesuai aturan GDD. Scene hanya memutar ulang `events`. Bisa dites dan disimulasikan di Node. |
| Model tampilan (`src/ui/battle/model.ts`) diperbarui per event, lalu disamakan penuh dengan state engine setelah semua event diputar | HP/SM/status di layar bergerak seiring animasi, tetapi kebenaran tetap di engine. Tes memastikan hasil akhir model selalu sama dengan engine. |
| RNG ber-seed (mulberry32) yang state-nya disimpan di `BattleState` | Battle bisa diulang persis; reload di tengah battle melanjutkan dengan hasil yang sama. |
| Satu store dengan reducer murni; save = isi store dalam amplop `{ versi, dibuat, data }` | Sesuai GDD. `MIGRASI[n]` mengubah versi n ke n+1; versi 0 = format prototipe. |
| Penyimpanan: IndexedDB → localStorage → memori | Mode privat/iframe tersandbox tetap bisa main. Layar judul memberi peringatan kalau hanya memori. |
| Autosave setiap aksi battle (debounce 400 ms), saat tab disembunyikan, dan saat `pagehide` | Menutup aplikasi di HP kapan pun tidak kehilangan progres. |
| Slot: `auto` + 3 slot manual; ekspor `gema-save-YYYY-MM-DD.json`, impor divalidasi Valibot + konfirmasi | Sesuai GDD. File rusak ditolak tanpa mengubah save yang ada. |
| Di iOS ditampilkan saran ekspor berkala | Safari bisa menghapus penyimpanan situs yang tidak dibuka 7 hari (kecuali dipasang ke Layar Utama). |
| `base: './'` di Vite | Build bisa dibuka dari subfolder mana pun (GitHub Pages, itch.io, pratinjau). |
| Semua teks pemain di `src/data/lang/id.json`, diakses lewat `t('kunci', {param})` | Sesuai GDD. Tes memastikan semua kunci yang dipakai kode ada. |

## Bahasa: istilah game dalam bahasa Inggris

Atas permintaan pemilik proyek, **nama skill, item, Resonance, status, stat, dan semua istilah battle memakai bahasa Inggris**. Kalimat menu, penjelasan, cerita, dan nama Gema tetap bahasa Indonesia. Semua teks tetap di `src/data/lang/id.json`; ID internal di kode dan data tidak berubah (mis. skill `percik` tampil sebagai "Cinder Flick"), jadi save lama tetap terbaca.

Nama yang kebetulan sama persis dengan jurus/item terkenal di game lain diganti (mis. bukan "Ember", "Tackle", "Revive", "Sandstorm", "Hex").

| Istilah GDD | Di game |
| --- | --- |
| Api, Air, Angin, Tanah, Petir, Rimba, Cahaya, Bayang | Fire, Water, Wind, Earth, Thunder, Nature, Light, Shadow |
| Kuat, Tahan, Fokus, Cepat, Akurasi | Attack, Defense, Focus, Speed, Accuracy |
| Semangat (SM) | Spirit (SP) |
| Serang, Sela, Balas, Bantu | Strike, Interrupt, Counter, Assist |
| Kuasa | Power |
| Gelombang, Goyah, menyalip | Surge, Stagger, cut in |
| Resonansi | Resonance (Shock, Firestorm, Blaze, Mudslide, Glass Shield, Bloom, Thunderstorm, Eclipse, Photosynthesis, Dust Storm, Purify, Jinx) |
| Hampa, Retakan, Pecah | Hollow, Cracks, Break |
| Terbakar, Racun, Kejut, Lambat | Burn, Poison, Shock, Slow |
| Kuda-kuda, Bertahan, Perisai, Selubung (kebal) | Counter Stance, Guard, Shield, Veil |
| Memaksakan diri | Overdrive |
| Garis Giliran, Putaran | Turn Line, Round |
| Perintah Penjaga, Semangati, Tukar, Cadangan, Tas | Keeper Command, Cheer, Swap, Reserve, Bag |
| Tunas, Remaja, Dewasa, Agung, Legenda | Sprout, Young, Adult, Grand, Legend |
| Penyerang, Penjaga, Pendukung, Pengacau | Attacker, Tank, Support, Disruptor |
| Taktik: Serang Habis, Hemat Semangat, Utamakan Heal, Ikuti Perintah | Tactics: All-Out, Save Spirit, Heal First, Follow Orders |
| Kesulitan: Cerita, Normal, Tangguh | Difficulty: Story, Normal, Hard |
| Mode Uji | Battle Test |
| Jurus pamungkas, skill khas | Ultimate, Signature |
| Gerobak Hampa (bos) | Hollow Cart |
| Lapisan, Lantai, Titik Rehat | Layer, Floor, Rest Point |
| Daya rover | Energy |
| Bor, Pemindai, Meriam Item | Drill, Scanner (tombol: Scan), Item Cannon |
| Akrab, Hadiah | Affinity, Gift |
| Telur, Kargo rover, Sarang | Egg, Cargo Bay, Den |
| Item hadiah & rover | Treat Basket, Spinning Top, Gamelan Disc, Rover Battery |

Nama tempat ("Pasar Kenangan", "Markas", "Mata Air Kenangan") tetap bahasa Indonesia.

## Layar dan input

| Keputusan | Alasan |
| --- | --- |
| Resolusi internal rendah, skala bilangan bulat dihitung sendiri (Scale NONE + `setZoom`) | Mode FIT Phaser memberi skala pecahan yang membuat piksel tidak rata. Ukuran internal minimal 220×124 (potret) atau 300×168 (lanskap, rasio ≥ 1,25); sisa ruang ditambahkan ke area gambar, bukan diberi bingkai hitam. Skala memperhitungkan `devicePixelRatio`, jadi satu piksel game = N piksel fisik. |
| Lanskap: arena kiri, panel perintah kanan (lebar 290–430 px); potret: arena atas, panel bawah (tinggi tetap ≈ 47% layar) | Sesuai GDD. Tinggi panel tetap supaya arena tidak meloncat saat panel berganti isi. |
| Formasi menyamping (pemain kiri-bawah, musuh kanan-atas) hanya kalau arena ≥ 760 px CSS; selain itu dua baris | Di HP lanskap dan layar sempit formasi menyamping membuat sprite bertumpuk. |
| Tombol minimal 48 px, tombol skill 64 px | Pedoman target sentuh. |
| Peta gamepad (standard mapping): A = pilih, B = batal, Y = info, R1 = kecepatan, Start = menu, D-pad = arah | GDD tidak merinci. Keyboard: Enter/Spasi, Esc/Backspace, panah/WASD, 1–4 skill, Tab info, F kecepatan, M menu. |
| Tekan lama (atau klik kanan) pada Gema/skill = info | Pola umum di HP; tidak butuh tombol tambahan. |
| Mode 30 fps berlaku setelah game dibuka ulang | Batas fps Phaser diatur saat game dibuat. Opsi paling sederhana daripada membuat ulang game. |
| Ketuk arena atau Enter saat animasi = lewati sisa animasi | Pemain cepat tidak perlu menunggu; opsi "lewati animasi" juga ada di Pengaturan. |

## Aturan battle (tafsiran GDD)

| Keputusan | Alasan |
| --- | --- |
| **Tabel elemen Angin diperbaiki:** Angin unggul atas Rimba dan **Tanah**, lemah terhadap Api dan **Petir** | Di GDD, Angin unggul atas Petir padahal Petir juga unggul atas Angin, dan Angin lemah terhadap Tanah padahal Tanah lemah terhadap Angin. Perbaikan ini membuat setiap pasangan konsisten (tidak ada dua elemen yang saling unggul selain Cahaya–Bayang). Tes memeriksa konsistensinya. |
| **Model putaran:** setiap putaran semua Gema aktif bertindak sekali, urut Cepat efektif (seri → pemain dulu, lalu slot) | Paling sederhana yang tetap memberi Garis Giliran yang bisa dibaca. |
| **Sela** menyalip: pelaku mendapat giliran tepat sebelum giliran target berikutnya; giliran itu dipinjam dari putaran berikutnya (`utangGiliran`), jadi jumlah aksi total tidak bertambah | "Langsung menyalip giliran target berikutnya" ditafsirkan tanpa memberi aksi gratis. Sela yang mengenai target yang sedang menyiapkan jurus membatalkan jurus itu. |
| **Gelombang:** aksi tambahan disisipkan di depan antrian untuk Gema yang memicunya; maksimal 1 per tim per putaran | Sesuai GDD. Gema yang sedang Pecah atau Kejut kehilangan aksi Gelombang (hukumannya tetap berlaku untuk giliran normal). |
| Buff/status ke diri sendiri berlaku penuh untuk N giliran berikutnya (durasi +1 karena giliran saat ini langsung terhitung); bonus ini tidak diberikan pada aksi Gelombang | Supaya "3 giliran" benar-benar terasa 3 giliran, tanpa celah memperpanjang lewat Gelombang. |
| **Goyah:** mundur 2 langkah; kalau tidak cukup ruang, sisanya dibawa ke putaran berikutnya | Sesuai GDD; sisa langkah tidak hilang. |
| **Balas (kuda-kuda):** bertahan sampai giliran pemilik berikutnya, membalas serangan pertama yang mengenainya | Paling sederhana. Penyerang yang tumbang oleh balasan berhenti (serangan banyak target tidak dilanjutkan, Sela tidak menyalip). |
| **Resonansi** dihitung per target per putaran, dari dua elemen berbeda milik satu tim; Peluru Elemen ikut dihitung | Sesuai GDD. Prioritas: pasangan spesifik > Suci > Kutuk. |
| Topan Listrik = satu serangan ulang Kuasa 40 ke target acak | GDD hanya menulis "mengenai ulang target acak". |
| Badai Pasir = Akurasi −20% ke semua musuh selama 3 giliran; Lumpur = status Lambat (Cepat −30%) | Tafsiran paling langsung dari tabel. |
| **Fokus** = faktor 0,8 + Fokus/240, dibatasi 0,8–1,6, mengalikan heal, perisai, dan peluang status | GDD menyebut Fokus mengatur heal/buff/status tanpa rumus. |
| Memaksakan diri: kekurangan Semangat dibayar 8% HP maksimal per poin | GDD tidak memberi angka. |
| Tidak ada kritikal acak; akurasi minimal 30% | Sesuai GDD ("battle bisa direncanakan"). |
| **Retakan:** musuh Hampa (bukan bos) mendapat 2–4 ikon dari kelemahannya, diacak dengan seed battle; bos Hampa memakai daftar tetap dari data | Sesuai GDD. Pecah = kehilangan giliran berikutnya + damage ×1,5 sampai akhir putaran berikutnya. |
| **Telegraf bos** memakai satu aksi bos; jurus berjalan di giliran berikutnya | Sesuai GDD ("diumumkan satu giliran sebelumnya"). Sela, Kejut, atau Pecah membatalkannya. |
| **Perintah Penjaga** sekali per putaran, kapan saja selama giliran Gema pemain | Sesuai GDD. |
| Gema pemain yang pingsan langsung diganti cadangan pertama yang masih bisa bertarung | Opsi paling sederhana; pemain tetap bisa Tukar manual. Pingsan menghapus Selubung, kuda-kuda, utang giliran, sisa Goyah, dan memulihkan Retakan awal. |
| Battle berakhir **seri** di putaran 60; seri tidak dihitung kalah | Mencegah battle tak berujung (mis. dua tim penyembuh). |
| Inisiatif, Padu, dan Ikatan ditunda | Butuh sistem Ikatan (Fase 3). Engine sudah punya tempat untuk menambahkannya. |

## Konten dan aset

| Keputusan | Alasan |
| --- | --- |
| 6 Tunas Fase 1: Kancilo, Lampito, Pausi, Kunangi, Kafano, Bemoni, plus bos Gerobak Hampa | Nama dan desain orisinal, tidak meniru game lain. |
| Sprite pixel art digambar prosedural di kode (`src/grafis/piksel.ts`), 32×32 (bos 48×48), cahaya dari kiri atas, garis tepi gelap 1 px, tanpa anti-alias | Placeholder sesuai GDD, tanpa aset pihak ketiga. Varian Hampa: warna pudar + retakan putih. |
| Suara dibuat dengan Web Audio (osilator), tanpa file audio | Tanpa aset pihak ketiga; aktif setelah ketukan pertama (aturan autoplay browser). |
| Tanpa font web; memakai font sistem | Lebih ringan dan offline; tidak ada lisensi font. |
| Ikon PWA dibuat dari sprite Kancilo oleh `npm run icons` (encoder PNG sendiri) | Tanpa dependensi gambar. |
| Mode Uji: tas berisi item uji tetap (`aturan.json → tasUji`) | Supaya Perintah Penjaga bisa dicoba sebelum ada ekonomi (Fase 3). |

## Battle Feel (rasa battle)

Desain lengkap ada di `design/gdd/battle-feel.md`. Semua angka yang bisa disetel ada di `src/data/rasa.json`, dan `npm run validate:data` memeriksanya.

| Keputusan | Alasan |
| --- | --- |
| Empat tingkat intensitas: ringan, sedang, berat, sinematik. Tingkat damage dihitung dari porsi HP maks (ambang 0.15 dan 0.35) lalu naik satu tingkat kalau Super effective | Ambang diambil dari sebaran 300 battle simulasi: damage netral median 0.23, unggul median 0.37. Jadi pukulan biasa terasa ringan atau sedang, dan pukulan unggul sering terasa berat. |
| Paling banyak 1 momen sinematik per putaran. Break, Ultimate, dan KO terakhir boleh melewati batas ini. Kalau satu aksi punya beberapa kandidat, urutannya: KO terakhir, lalu Cancel, lalu Break/Ultimate, lalu Resonance. Resonance yang sama di battle yang sama turun ke berat | Resonance dan Break terjadi sekitar 0.63 kali per putaran. Tanpa batas, setiap giliran berubah jadi film pendek. |
| Hit-stop hanya untuk tingkat berat (70 ms) dan sinematik (160 ms), dibagi √kecepatan | Hit-stop di setiap pukulan terasa macet. |
| Getar HP hanya untuk momen penting: pukulan berat ke tim pemain, Resonance, Break, KO. Mengikuti pengaturan "Getar HP", dan pengaturan itu memberi tahu kalau perangkat tidak mendukung getar | Getar di setiap pukulan cepat mengganggu dan menguras baterai. |
| Partikel per elemen dari tekstur putih yang diwarnai. Jumlahnya dibatasi 60 dan dipotong setengah kalau FPS turun (frame > 50 ms selama 2 detik) | Ringan di HP murah, tanpa aset gambar baru. |
| Serangan ke banyak target diputar bersamaan, dengan satu guncangan kamera di tingkat tertinggi | Tidak perlu menunggu tiga animasi berurutan. |
| Tab disembunyikan saat animasi jalan: sisa animasi dilewati tanpa suara | Supaya tidak ada antrean animasi saat pemain kembali. |
| Label efektivitas pindah ke baris kecil di bawah angka, dan angka dijepit di dalam arena | Angka berat (1.5×) dan sinematik (1.8×) sempat keluar dari layar HP. |
| CD-GDD-ALIGN berstatus NOT ASSESSED | Mode review Lean, dan proyek ini belum punya pillar dokumen yang bisa dicek otomatis. Perlu dicek manual sebelum desain ini dianggap final. |

## Dungeon (Fase 2)

Logika ada di `src/core/dungeon/` (murni, tanpa Phaser/DOM): `generator.ts` membuat lantai dari seed, `petualangan.ts` berisi reducer `jalankan(k, p, perintah) → { p, ev }`. Layar memutar event lewat `DungeonScene`. Semua angka ada di `src/data/dungeon.json`.

| Keputusan | Alasan |
| --- | --- |
| Lantai biasa: ruang acak + koridor pohon rentang minimum + 1 jalur ekstra. Start di ruang pertama, tangga di ruang terjauh. Musuh minimal 6 petak dari start | Bisa ditebak dari seed, selalu terhubung, dan pemain tidak langsung disergap |
| Lantai 5 (Rest Point) dan 10 (Boss) digambar tangan | Momen penting harus konsisten |
| Jebakan tersembunyi sampai Scan, dan generator menjamin setiap jebakan bisa dihindari (peta tetap terhubung tanpa petak itu). Listrik −10% HP (tidak pernah membuat pingsan), ranjau −20 Energy, kabut menghapus ingatan peta | Jebakan menghukum ringan, tidak pernah membuat buntu |
| Drill memecah dinding retak. Mulai lantai 6 ada lemari rahasia berisi peti | Modul punya alasan dipakai |
| Modul didapat saat mencapai lantai: Item Cannon lantai 1, Scanner lantai 2, Drill lantai 6 | Satu sistem baru per tahap, sesuai onboarding GDD |
| Musuh bergerak satu langkah tiap kamu melangkah: mengejar dalam 5 petak (BFS), selain itu jalan acak. Setelah battle ada 2–3 langkah "tenang" | Musuh terlihat dan bisa dihindari |
| Serangan dari belakang: siapa yang menabrak searah hadap lawannya mendapat Surge di putaran 1 | Memberi alasan memperhatikan arah musuh |
| HP terbawa antar-battle sebagai rasio 0..1. Gema yang sadar pulih 1% per langkah; yang pingsan tetap pingsan | Sim balance: tanpa regen, kerugian menumpuk dan Lapisan hanya tamat 5% |
| Kalah: kembali ke titik simpan (awal lantai atau mata air), tim pulih, peti yang sudah dibuka tetap milikmu | Kalah memakan waktu, tidak menghapus hasil |
| Rekrut: meter Affinity = peluang ikut (%) setelah grup kalah. Dasar 35, Gift yang disukai ×2, lainnya ×0,6. Kandidat = musuh terakhir yang pingsan. Kargo penuh (6) → ke Den di Markas. Boss tidak menerima Gift | Peluang ditampilkan jujur. Sim: rata-rata 6–7 rekrut per run |
| Lantai 1–3 `aman`: musuh yang elemennya unggul atas tim tidak muncul | Duel 1 lawan 1 di awal hampir selalu ditentukan elemen (sim: Kancilo vs Lampito kalah 100%) |
| Lantai boss punya mata air: pulih penuh + titik simpan | Percobaan pertama melawan boss adil; per percobaan kalah ±25–45% |
| Egg dari peti menetas setelah 5 kemenangan, di level rata-rata tim | Hadiah jangka panjang tanpa sistem baru |
| Menu dungeon punya "Kembali ke Markas" (darurat, tanpa portal). Lantai yang sudah dicapai tetap terbuka | Pemain tidak pernah terjebak |
| Markas sementara jadi pengganti Kota Simpul: pulih penuh, pilih lantai (1, Rest Point bila sudah dicapai, semua lantai setelah boss kalah), atur tim, Den | Kota lengkap baru di Fase 3 |
| Peta dungeon memakai skala piksel lebih besar (±11 petak melintang di HP portrait) | Petak 16 px terlalu kecil diketuk dengan skala battle |
| Anti-buntu di battle ("Senyap merayap"): mulai putaran 12, heal melemah 10% per putaran sampai nol | Cermin dua penyembuh (Pausi vs Pausi) dulu buntu 59 putaran lalu seri. Sekarang selalu ada pemenang. Aturan ini juga berlaku di Battle Test |

Balance Lapisan 1 dicek dengan `npm run sim:dungeon` (bot "pemain rata-rata" memakai reducer dan mesin battle asli). Hasil ada di [balance.md](balance.md). Gate Fase 2 di unit test: bot harus menamatkan boss dengan setiap starter (≥ 75% dari 12 run). Gate ini sudah dilihat gagal saat level boss dinaikkan ke 16 (7/12).

## Pengujian, build, dan rilis

| Keputusan | Alasan |
| --- | --- |
| E2E Playwright dengan profil Pixel 7, iPhone 14, dan desktop 1366×768, semuanya di Chromium | WebKit tidak tersedia di lingkungan pengembangan. Profil iPhone tetap menguji ukuran layar, sentuh, dan rasio piksel. Uji di Safari asli tetap perlu dilakukan manual. |
| `npm audit`: 4 peringatan sedang di dependensi build workbox (lewat vite-plugin-pwa) | Hanya dipakai saat build, tidak ikut ke bundel pemain. Diperiksa ulang saat vite-plugin-pwa diperbarui. |
| Chunk Phaser dipisah (≈ 410 KB gzip) dan di-cache service worker | Kunjungan kedua dan mode offline langsung jalan. |
| CI di `.github/workflows/gema.yml`: cek data, tipe, unit test, build, E2E untuk setiap perubahan di `gema/`; deploy ke GitHub Pages hanya lewat tombol manual (`workflow_dispatch`) | Repo berisi proyek lain dan Pages belum tentu aktif; deploy otomatis ke cabang utama bisa diaktifkan nanti dengan mengubah pemicunya. |
