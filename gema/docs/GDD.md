# Game Design Document: game monster-tamer baru

21 Des 2026 · @Zikri

## Ringkasan konsep

**GEMA: Penjaga Lapisan** adalah RPG monster-tamer 2D. Pemain merawat tim berisi 3 monster, menjelajah dungeon berlapis di bawah jaringan kota masa depan, lalu menyelamatkan ingatan sebuah kota yang mulai dihapus. Gameplay intinya terinspirasi Digimon World 2 (tim 3 monster, dungeon berlantai, evolusi bercabang, fusi dua monster). Dunia, cerita, karakter, monster, dan desain visualnya 100% orisinal. Game ini bisa dimainkan di browser HP dan laptop, dan bisa di-install sebagai aplikasi.

**Premis satu kalimat:** Di Nusa Raya tahun 2089, ingatan warga bocor ke jaringan kota dan hidup sebagai makhluk bernama **Gema**. Kamu, Penjaga paling baru, harus turun ke Lapisan terdalam sebelum kekuatan bernama **Senyap** menghapus semuanya.

### Pilar desain

1. **Ikatan, bukan kepatuhan.** Monster makin hebat karena makin dekat denganmu. Mereka tidak pernah membangkang tanpa alasan.
2. **Setiap pilihan membentuk wujud.** Evolusi dan fusi ditentukan oleh cara bermain, dan semua syaratnya bisa dilihat. Tidak ada grinding buta.
3. **Sekali duduk, satu kemajuan.** Satu lantai dungeon selesai dalam 3–5 menit, lalu game otomatis menyimpan. Cocok dimainkan sambil menunggu di HP, tapi tetap dalam saat dimainkan lama di laptop.
4. **Nusantara masa depan.** Folklor, kota, alam, dan mesin Indonesia diolah jadi makhluk dan tempat yang terasa segar.
5. **Mudah dimulai, dalam untuk dikuasai.** Pemain baru bisa pakai auto-battle. Pemain hardcore mengejar kombo elemen, resep fusi, dan mode tantangan.

### Target

| Aspek | Keputusan |
| --- | --- |
| Genre | RPG monster-tamer, dungeon crawler, turn-based |
| Pemain | Usia 13+, penggemar Digimon, Pokemon, dan Cassette Beasts, serta pemain kasual HP |
| Platform | Browser HP (Android/iOS) dan laptop; bisa di-install (PWA); opsi Play Store lewat Capacitor |
| Kontrol | Sentuh, keyboard, gamepad |
| Durasi | Cerita utama sekitar 25–35 jam; post-game tanpa batas |
| Bahasa | Indonesia (utama), Inggris (menyusul) |
| Harga | Gratis untuk versi awal; model monetisasi diputuskan setelah MVP |

## Pelajaran dari Digimon World 2

Digimon World 2 (Bandai, PS1, 2001 di AS) punya kerangka yang kuat tapi eksekusi yang melelahkan. Metacritic memberinya 42 dan IGN 4/10, dengan keluhan utama animasi lambat, grinding, dan dungeon yang monoton. GEMA mengambil kerangkanya dan memperbaiki titik-titik sakitnya. Semua aset, nama, dan cerita dibuat baru. Yang diadaptasi hanya mekanik dan genrenya.

### Yang diambil dan dikembangkan

| Mekanik DW2 | Versi GEMA |
| --- | --- |
| Kota hub dengan tim penjaga dan markas | Kota Simpul dengan 3 faksi yang memengaruhi cerita dan bonus |
| Pilihan tim di awal menentukan starter dan aturan | Faksi menentukan bonus dan cabang cerita Babak 3. Gema pertama dipilih bebas, tanpa larangan rekrut |
| Dungeon berlantai banyak dengan portal dan bos | Lapisan bertema dengan lantai prosedural plus ruangan buatan tangan |
| Tank Digi-Beetle: energi, part, meriam item | Rover Kancil-07: Daya untuk kemampuan, modul yang bisa dirakit, meriam item yang tidak memakan giliran |
| Musuh terlihat di peta dan bergerak setiap kamu melangkah | Dipertahankan. Ditambah: musuh bisa dihindari, diserang duluan, atau diajak damai |
| Battle 3 lawan 3 dengan tipe skill Serang / Sela / Balas / Bantu | Dipertahankan sebagai inti, ditambah urutan giliran yang terlihat dan Resonansi elemen |
| Segitiga atribut | Lingkaran 8 elemen |
| Fusi DNA: dua jadi satu, skill diwariskan | Fusi Selaras: dua jadi satu, tanpa reset level yang menyiksa, hasil bisa dilihat sebelum fusi |
| DP menentukan cabang evolusi | Jejak: cabang ditentukan cara bermain dan bisa dilihat |
| Rekrut lewat hadiah dengan meter peluang | Rekrut lewat hadiah dan Ikatan, peluangnya terlihat, tidak ada rekrut yang hilang |
| Dungeon bonus 99 lantai | Sumur Senyap: lantai tanpa batas dengan modifier mingguan |
| Twist: dunia digital adalah eksperimen | Twist baru: Senyap lahir dari kenangan yang dihapus perusahaan |

### Yang diperbaiki

| Masalah di DW2 | Solusi di GEMA |
| --- | --- |
| Animasi serangan 5–10 detik, tidak bisa di-skip | Kecepatan 1× / 2× / 4×, skip animasi, auto-battle dengan taktik |
| Siklus fusi berulang puluhan kali untuk naik batas level | Tidak ada batas level per fusi. Fusi memberi bonus, bukan syarat |
| DP tersembunyi dan hanya dari fusi | Jejak dicatat otomatis dan terlihat |
| Serangan sia-sia kalau target sudah mati duluan | Target otomatis berpindah ke musuh terdekat |
| Jebakan butuh item spesifik, bisa memaksa keluar dungeon | Jebakan selalu bisa dilewati, item hanya membuatnya lebih mudah |
| Return Bug memulangkan tim, rekrut hilang saat penyimpanan penuh | Tidak ada kehilangan kemajuan. Rekrut berlebih langsung ke Sarang |
| Grinding uang untuk upgrade tank | Material dan uang mengalir dari misi. Upgrade rover juga lewat cerita |
| Labirin monoton dipakai ulang di banyak misi | Tiap Lapisan punya tema, mekanik, dan musik sendiri. Misi memakai lantai berbeda |
| Cutscene dan dialog berulang | Semua cutscene bisa di-skip. Dialog rutin dipersingkat setelah sekali |
| AI musuh curang (abaikan MP) | AI mengikuti aturan yang sama dengan pemain |
| Ruangan sempit, pertarungan sulit dihindari | Lorong lebih lebar, musuh bisa dihindari dengan modul rover |

Sumber: [Wikipedia](https://en.wikipedia.org/wiki/Digimon_World_2), [StrategyWiki: Digivolving](https://strategywiki.org/wiki/Digimon_World_2/Digivolving), [StrategyWiki: Guard Teams](https://strategywiki.org/wiki/Digimon_World_2/Guard_Teams), [Sprites and Dice](https://spritesanddice.com/features/finish-damn-game-digimon-world-2/), [retrospektif ETO](https://etointeract.blogspot.com/2018/06/digimon-world-2-retrospective-review.html).

## Dunia dan setting

Cerita berlangsung di dua lapis dunia yang saling terhubung: **Nusa Raya**, megakota kepulauan tahun 2089, dan **Sela**, ruang di dalam jaringan kota tempat ingatan warga hidup sebagai makhluk.

### Lore inti

- **Jala** adalah jaringan saraf kota. Setiap rumah, kendaraan, dan perangkat warga terhubung ke sana, termasuk alat bantu ingatan yang dipakai hampir semua orang.
- Ingatan yang paling kuat (cerita nenek, suara pasar, lagu masa kecil, rasa takut pada hantu) meninggalkan jejak di Jala. Jejak itu menggumpal jadi **Gema**: makhluk yang bentuknya lahir dari ingatan kolektif.
- Gema hidup di **Sela**, dunia yang tersusun dari **Lapisan**. Makin dalam Lapisan-nya, makin tua dan makin kuat ingatan yang disimpan.
- **Penjaga** adalah warga yang bisa “menyelaraskan” diri dengan Gema lewat gelang **Simpul**. Penjaga merawat Gema dan menjaga Lapisan dari kerusakan.
- **Senyap** adalah kehampaan yang mulai merayap dari dasar Sela. Gema yang tersentuh Senyap berubah jadi **Hampa**: agresif, retak, dan perlahan lupa siapa dirinya. Warga yang ingatannya terhubung ke Gema itu ikut kehilangan kenangan.

### Wilayah

| Wilayah | Isi dan suasana | Peran dalam game |
| --- | --- | --- |
| **Kota Simpul** | Alun-alun melayang di permukaan Sela, berupa pasar, kuil, dan bengkel bercahaya neon batik | Hub utama: toko, fusi, misi, rawat Gema |
| **Lapisan 1: Pasar Kenangan** | Pasar tradisional yang tumpang tindih dengan mal digital, lampion, dan gerobak | Tutorial, Gema dari keluarga Kota |
| **Lapisan 2: Rimba Akar** | Hutan hujan dengan kabel sebagai akar dan bunga yang memancarkan sinyal | Gema Alam dan Rimba, teka-teki tanaman |
| **Lapisan 3: Teluk Gerimis** | Kampung nelayan terendam, hujan abadi, mercusuar rusak | Gema Air, mekanik pasang-surut |
| **Lapisan 4: Gardu Halilintar** | Pusat listrik kota yang membeku dalam badai petir | Gema Mesin dan Petir, jalur listrik |
| **Lapisan 5: Panggung Wayang** | Teater bayangan raksasa, tokoh-tokoh kulit bergerak sendiri | Gema Mitos, cerita yang bisa diubah |
| **Lapisan 6: Kawah Bara** | Gunung api dari ingatan bencana dan api unggun | Gema Api dan Tanah, lantai yang runtuh |
| **Lapisan 7: Arsip Bulan** | Perpustakaan tanpa ujung di bawah langit gerhana | Gema Cahaya dan Bayang, rahasia lore |
| **Lapisan 8: Dasar Senyap** | Ruang putih yang sunyi, potongan kota yang terhapus | Klimaks cerita |
| **Sumur Senyap** | Lantai prosedural tanpa batas | Post-game |

### Faksi Penjaga

Di awal game pemain memilih satu dari tiga faksi. Pilihan ini menentukan bonus gameplay, beberapa misi, dan satu cabang cerita di Babak 3. Gema pertama dipilih terpisah dan bebas dipadukan dengan faksi mana pun.

| Faksi | Filosofi | Bonus gameplay |
| --- | --- | --- |
| **Arus** | Jelajahi, temukan, bergerak cepat | Rover lebih hemat Daya, peta lantai lebih cepat terungkap |
| **Akar** | Lindungi, rawat, bertahan | Ikatan naik lebih cepat, bonus pertahanan tim |
| **Bayang** | Retas, adaptasi, ambil risiko | Bisa merekrut Gema Hampa yang sudah dipulihkan, peluang item langka lebih tinggi |

## Alur cerita

Cerita dibagi lima babak, dengan satu twist besar di tengah dan tiga ending. Tema utamanya: apakah kita lebih baik melupakan rasa sakit, atau belajar hidup bersamanya?

### Babak 1: Penjaga Baru (Lapisan 1–2)

- Kamu lulus ujian Penjaga di Kota Simpul dan memilih faksi. Gema pertamamu menetas dari ingatan masa kecilmu sendiri.
- Misi rutin di Pasar Kenangan berubah kacau saat Gema Hampa pertama muncul. Separuh pasar memutih, dan warga di permukaan lupa nama jalan tempat mereka tinggal.
- Kamu bertemu **Bima**, Penjaga muda yang sombong dari faksi lain, dan **Mbah Ningsih**, penjaga arsip tua yang tahu lebih banyak dari yang ia katakan.
- Bos Babak 1: **Gerobak Hampa**, gerobak makanan raksasa yang memakan kenangan.

### Babak 2: Retakan Menyebar (Lapisan 3–4)

- Kasus Hampa makin banyak. Dewan Penjaga menugaskanmu menelusuri sumbernya.
- Di Teluk Gerimis kamu menyelamatkan **Laras**, insinyur jaringan dari perusahaan **Sentra Lumina** yang terjebak di Sela.
- Laras menunjukkan bahwa Hampa selalu muncul di sekitar kabel milik Sentra Lumina. Di Gardu Halilintar, Gema partner Bima tersentuh Senyap di depan matanya.
- Bos Babak 2: **Menara Petir Hampa**, yang ternyata Gema yang menjaga ingatan seluruh distrik listrik.

### Babak 3: Layanan Lupa (Lapisan 5), twist

- Kebenarannya terungkap: Sentra Lumina menjual layanan bernama **Lega**, yang menghapus kenangan menyakitkan warga. Kenangan yang dihapus tidak hilang. Semuanya dibuang ke dasar Sela, menumpuk, lalu lahir sebagai **Senyap**.
- Pendiri Lega adalah **Dr. Ratri Halim**, ilmuwan yang kehilangan anaknya. Ia tidak jahat. Ia percaya dunia tanpa duka adalah dunia yang lebih baik.
- Cabang faksi: Arus mengejar bukti ke server Sentra Lumina, Akar mengevakuasi warga distrik yang memutih, Bayang menyusup sebagai pegawai Lega. Ketiganya berakhir di Panggung Wayang.
- Bima marah dan bergabung dengan Ratri, berharap bisa menghapus rasa bersalahnya.

### Babak 4: Kawah dan Arsip (Lapisan 6–7)

- Kamu memburu **Kenangan Asal**: tujuh pecahan ingatan tertua kota, satu di tiap Lapisan, yang bisa menahan Senyap.
- Di Arsip Bulan, Mbah Ningsih mengaku dulu ikut membangun Jala dan memilih diam. Ia memberimu kunci menuju Dasar Senyap.
- Duel melawan Bima. Jika Ikatan timmu cukup tinggi, Bima bisa disadarkan dan bergabung lagi.

### Babak 5: Dasar Senyap (Lapisan 8)

- Ratri berencana menyalakan Lega ke seluruh kota sekaligus. Senyap sudah terlalu besar untuk dikendalikan siapa pun, termasuk dirinya.
- Bos final dua tahap: **Ratri** bersama Gema ciptaannya, lalu **Senyap** itu sendiri, yang berwujud ruang kosong berisi suara-suara yang terlupakan.

### Tiga ending

| Ending | Syarat | Isi |
| --- | --- | --- |
| **Hapus** | Pilih mengunci Senyap selamanya | Kota selamat, tapi semua kenangan yang dihapus hilang permanen. Pahit dan sunyi. |
| **Kembali** | Pilih mengembalikan kenangan ke pemiliknya | Warga mendapatkan lagi duka mereka. Kota menangis, lalu pulih. Ratri menyerahkan diri. |
| **Selaras** (ending sejati) | Ketujuh Kenangan Asal terkumpul, Bima disadarkan, Ikatan dengan Gema pertama maksimal | Senyap dipeluk, bukan dikalahkan: ia lahir kembali sebagai Gema baru, penjaga kenangan yang hilang. Membuka post-game penuh. |

### Post-game

**Sumur Senyap** terbuka setelah tamat: lantai prosedural tanpa batas yang berisi Gema Legenda, bos dari cerita versi lebih kuat, dan potongan lore tentang Penjaga pertama.

## Tokoh manusia

Tujuh tokoh utama menggerakkan cerita. Setiap tokoh punya motivasi yang masuk akal, termasuk antagonisnya.

| Tokoh | Peran | Kepribadian dan motivasi | Gema partner |
| --- | --- | --- | --- |
| **Protagonis** (nama bebas, pilih tampilan) | Penjaga baru, umur 19 | Tidak banyak bicara. Pilihan dialog menentukan nada: hangat, tegas, atau jenaka | Tergantung pilihan awal (lihat di bawah) |
| **Bima Arkana** | Rival, lalu sekutu atau lawan | Juara angkatan yang takut gagal. Rasa bersalah atas Gema partnernya mendorongnya ke pihak Ratri | Garudito, yang kemudian jadi Hampa |
| **Laras Wibisono** | Insinyur Sentra Lumina, sekutu | Logis dan jujur. Menemukan bukti kejahatan perusahaannya sendiri dan memilih bersuara | Chipiko |
| **Mbah Ningsih** | Penjaga arsip, mentor | Hangat, suka berteka-teki. Menyimpan rasa bersalah karena ikut membangun Jala | Kunangi tua yang sudah Agung |
| **Dr. Ratri Halim** | Antagonis utama, pendiri layanan Lega | Tenang dan meyakinkan. Kehilangan anaknya dan ingin tak ada lagi orang yang berduka | Gema buatan bernama Lega-01 |
| **Pak Darsa** | Mekanik Bengkel Kancil | Cerewet, sayang pada rover. Sumber humor dan upgrade rover | Bemoni |
| **Kirana** | Ketua Dewan Penjaga | Pemimpin yang berhati-hati dan terlalu lambat mengambil keputusan, lalu belajar berani | Satpambot |

### Gema pertama

Pemain memilih satu dari tiga **Tunas** awal, masing-masing mewakili satu asal:

- **Kancilo** (Rimba, Mitos): lincah dan cerdik, cocok untuk pemain yang suka menyerang dulu.
- **Lampito** (Api, Kota): hangat dan nekat, serangan kuat tapi pertahanan tipis.
- **Pausi** (Air, Alam): sabar dan tangguh, penyembuh dan penahan serangan.

Gema pertama punya alur cerita pribadi: di setiap babak ia mengingat satu potongan kenangan masa kecil protagonis, yang membuka wujud evolusi khusus.

### NPC pendukung

- **Pedagang Kota Simpul**: Mak Inah (toko makanan Gema), Ko Han (alat dan item), Teh Sari (kosmetik dan aksesori).
- **Penjaga faksi**: masing-masing faksi punya 3 senior yang memberi misi dan ujian rank.
- **Warga Nusa Raya**: muncul di misi sampingan sebagai pemilik kenangan yang hilang. Menyelesaikan misi mereka mengembalikan kenangan dan membuka Gema langka.

## Roster monster (Gema)

Versi rilis penuh menargetkan **208 Gema**: 24 keluarga × 8 wujud = 192, ditambah 16 Gema Legenda yang hanya bisa didapat lewat fusi. Setiap Gema juga punya varian **Hampa** (musuh) dan varian **Corak** (warna dan pola langka dari fusi sesama keluarga), sehingga ada lebih dari 400 tampilan berbeda. MVP cukup memakai 6 keluarga (48 Gema).

### Elemen

Ada 8 elemen. Lingkaran keunggulannya sederhana, dan kombinasi dua elemen dalam satu giliran memicu **Resonansi** (lihat Sistem battle).

| Elemen | Unggul atas | Lemah terhadap | Gaya umum |
| --- | --- | --- | --- |
| Api | Rimba, Angin | Air, Tanah | Serangan besar, efek terbakar |
| Air | Api, Tanah | Petir, Rimba | Penyembuhan, perlambatan |
| Angin | Rimba, Petir | Api, Tanah | Cepat, serangan beruntun |
| Tanah | Petir, Api | Air, Angin | Tahan banting, perisai |
| Petir | Air, Angin | Tanah, Rimba | Kejut, menggeser urutan giliran |
| Rimba | Air, Petir | Api, Angin | Racun, regenerasi |
| Cahaya | Bayang | Bayang | Penyuci status, buff tim |
| Bayang | Cahaya | Cahaya | Kutukan, mencuri buff |

Cahaya dan Bayang saling unggul satu sama lain. Hampa adalah status, bukan elemen: musuh Hampa punya **Retakan** yang harus dipecah dulu (lihat Sistem battle).

### Tahap wujud

| Tahap | Level umum | Keterangan |
| --- | --- | --- |
| Tunas | 1–15 | Wujud awal, hasil menetas atau rekrut |
| Remaja | 12+ | 2 cabang per keluarga |
| Dewasa | 28+ | 3 cabang: A dan B dari tiap Remaja, C cabang silang dengan syarat khusus |
| Agung | 45+ | 2 wujud puncak per keluarga |
| Legenda | 60+ | Hanya dari fusi, 16 total |

### Peran

**Penyerang** (damage tinggi), **Penjaga** (menahan serangan), **Pendukung** (heal dan buff), **Pengacau** (status dan debuff). Wujud yang berbeda dalam satu keluarga bisa punya peran berbeda, jadi evolusi juga berarti memilih gaya main.

### 24 keluarga

Format kolom: Tunas → Remaja (A / B) → Dewasa (A / B / C) → Agung (A / B).

| # | Asal | Elemen utama | Tunas | Remaja A / B | Dewasa A / B / C | Agung A / B | Konsep |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Mitos | Rimba | Kancilo | Kancilyu / Lumbukancil | Kijang Bayu / Sima Rimba / Kancil Cermin | Sang Kancil Agung / Kidang Kencana | Kancil cerdik, penipu yang lincah |
| 2 | Mitos | Angin | Garudito | Garula / Rajawali Petir | Garuda Bayu / Elang Halilintar / Garuda Senja | Garudhaya / Wilmana | Burung mitos penjaga langit |
| 3 | Mitos | Api | Barongil | Barongsa / Singabarang | Barong Bara / Singa Ketu / Barong Lahar | Barong Agung / Singa Surya | Singa-topeng pelindung desa |
| 4 | Mitos | Air | Nagalit | Nagaru / Ular Arus | Naga Ombak / Naga Pusaran / Naga Karang | Naga Samudera / Anantaraga | Naga laut penjaga arus |
| 5 | Mitos | Bayang | Kafano | Kafantom / Lentera Kafan | Hantu Bulan / Penjaga Kubur / Kafan Kelana | Raja Lelembut / Ratu Lampor | Hantu lucu yang ingin ditemani |
| 6 | Mitos | Tanah | Lembuseno | Lembura / Banteng Batu | Banteng Gunung / Lembu Gempa / Lembu Akar | Lembu Purnama / Banteng Purba | Lembu suci, kuat dan setia |
| 7 | Kota | Petir | Bemoni | Bemoto / Rodaliar | Kilatroda / Gandeng Baja / Bemo Gaib | Raja Jalanan / Komuterra | Kendaraan umum tua yang hidup |
| 8 | Kota | Api | Lampito | Lampiyon / Obor Kecil | Mercu Api / Lentera Pasar / Kembang Api | Mercusuar Agung / Surya Pasar | Lampu pasar malam |
| 9 | Kota | Petir | Kabelito | Kabeluka / Tiang Gondrong | Monyet Gardu / Raja Kusut / Sinyal Liar | Gardura / Menara Petir | Monyet kabel kusut di tiang listrik |
| 10 | Kota | Api | Gerobi | Gerobak Bakar / Kuah Kelana | Satemon / Baksora / Warung Berjalan | Juru Masak Agung / Pasar Malam | Gerobak jajanan keliling |
| 11 | Kota | Air | Payungo | Ojek Payung / Payung Badai | Payung Topan / Penjaga Gerimis / Payung Bulan | Dewi Hujan / Kanopi Raya | Payung yang menunggu hujan |
| 12 | Kota | Cahaya | Muralis | Coretan / Stensil | Mural Hidup / Neon Liar / Galeri Malam | Maestro Tembok / Kota Lukis | Grafiti dinding yang bergerak |
| 13 | Alam | Api | Komodiko | Komolah / Biawak Batu | Komodo Lava / Komodo Taring / Komodo Fajar | Komodraka / Raja Pulau | Kadal purba berdarah panas |
| 14 | Alam | Rimba | Anggrebi | Anggrekia / Kantong Semar | Rafflesio / Anggrek Bulan / Bunga Bangkai | Dewi Rimba / Rafflesia Raya | Bunga langka hutan hujan |
| 15 | Alam | Air | Pausi | Pausora / Pesut | Paus Samudra / Pesut Mahakam / Lumba Cahaya | Leviathara / Penguasa Palung | Anak paus yang ramah |
| 16 | Alam | Cahaya | Kunangi | Kunangra / Laron | Kunang Bintang / Ngengat Purnama / Laron Badai | Ratu Kunang / Atlas Agung | Kunang-kunang penerang malam |
| 17 | Alam | Bayang | Tarsiko | Tarsilu / Kukang | Tarsius Malam / Kukang Kabut / Mata Gerhana | Penjaga Gerhana / Raja Malam | Primata kecil bermata besar |
| 18 | Alam | Angin | Jalakito | Jalak Bali / Cendrawa | Cendrawasih Badai / Jalak Petir / Kicau Pelangi | Paradisa / Raja Udara | Burung kicau dan burung surga |
| 19 | Mesin | Angin | Dronit | Dronara / Baling Kecil | Dronbuas / Skyrig / Swarmi | Armada Langit / Induk Sarang | Drone pengantar yang bebas |
| 20 | Mesin | Tanah | Satpambot | Satpamo / Gerbang Besi | Benteng Berjalan / Satpam Plasma / Kunci Gaib | Benteng Raya / Penjaga Gerbang | Robot satpam kompleks |
| 21 | Mesin | Petir | Chipiko | Chipra / Prosesa | Kuantum / Overclock / Glitcha | Superkomputa / Singularis | Makhluk mikrochip |
| 22 | Mesin | Cahaya | Gongi | Gongora / Bonangbot | Gong Gempita / Saron Sakti / Gending Malam | Maestro Gending / Orkestra Raya | Robot gamelan |
| 23 | Mesin | Air | Kincio | Turbina / Kincir Air | Pembangkit Badai / Bendungan / Pusaran Hijau | Reaktora / Bendungan Agung | Kincir angin dan air |
| 24 | Mesin | Cahaya | Holomeo | Holomeong / Pixelkat | Kucing Prisma / Kucing Glitch / Kucing Bayang | Prismalion / Kucing Kuantum | Kucing hologram iklan kota |

Wujud dalam satu keluarga boleh berganti elemen. Contohnya Rajawali Petir (Petir) dari keluarga Angin, atau Kucing Bayang (Bayang) dari keluarga Cahaya. Ini memberi alasan memilih cabang tertentu.

### 16 Gema Legenda (khusus fusi)

| Legenda | Elemen | Resep fusi (Agung + Agung, atau syarat lain) |
| --- | --- | --- |
| Nusantara | Cahaya | Garudhaya + Naga Samudera |
| Gending Semesta | Cahaya | Orkestra Raya + Raja Lelembut |
| Kala Gerhana | Bayang | Penjaga Gerhana + Kucing Kuantum |
| Ratu Palung | Air | Leviathara + Dewi Hujan |
| Bayu Purba | Angin | Raja Udara + Armada Langit |
| Gunung Bara | Api | Komodraka + Barong Agung |
| Rimba Purba | Rimba | Rafflesia Raya + Sang Kancil Agung |
| Petir Jagat | Petir | Singularis + Menara Petir |
| Bumi Pertiwi | Tanah | Banteng Purba + Benteng Raya |
| Kota Abadi | Cahaya | Kota Lukis + Pasar Malam + Komuterra (fusi tiga) |
| Lentera Arwah | Bayang | Ratu Lampor + Mercusuar Agung |
| Kunang Semesta | Cahaya | Ratu Kunang + Prismalion |
| Payung Langit | Air | Kanopi Raya + Bendungan Agung |
| Naga Waktu | Petir | Anantaraga + Superkomputa |
| Gema Asal | Semua | Didapat dari ending Selaras |
| Senyap Lahir | Bayang | Bos tersembunyi lantai 100 Sumur Senyap, bisa direkrut |

## Sistem evolusi bercabang

Evolusi ditentukan oleh **level + satu Jejak** (cara kamu membesarkan Gema). Semua syarat bisa dilihat di layar evolusi, dan wujud yang sudah terbuka tidak pernah hilang. Ini menjawab dua keluhan terbesar game lama: syarat evolusi yang tersembunyi, dan siklus turun-naik wujud yang membuang waktu.

### Cara kerja

1. Setiap Gema mengumpulkan **Jejak** dari cara ia dipakai. Jejak dicatat otomatis dan bisa dilihat di profil Gema.
2. Saat level dan satu Jejak terpenuhi, muncul tanda **Siap Berubah**. Pemain memilih kapan berevolusi. Jika ada dua cabang yang siap, pemain memilih salah satunya.
3. Wujud yang pernah dicapai tersimpan di **Pohon Wujud** Gema itu. Di Kota Simpul, pemain bisa memindahkan Gema ke wujud mana pun yang sudah terbuka, tanpa biaya, kapan saja di luar dungeon.
4. Skill yang dipelajari di satu wujud bisa dibawa ke wujud lain (maksimal 4 skill aktif + 1 skill khas wujud).

### Jenis Jejak

| Jejak | Cara mendapatkan | Contoh cabang yang dibuka |
| --- | --- | --- |
| **Gaya bertarung** | Sering menyerang, bertahan, mendukung, atau mengacau | Penyerang → cabang A; Penjaga → cabang B |
| **Stat dominan** | Stat tertinggi Gema (Kuat, Tahan, Cepat, Fokus) | Cepat tertinggi → Kijang Bayu |
| **Ikatan** | Level Ikatan dengan pemain | Ikatan 7+ membuka cabang Dewasa C |
| **Elemen dominan** | Jenis skill yang paling sering dipakai | Banyak skill Petir → Rajawali Petir |
| **Kenangan** | Item cerita yang ditemukan di dungeon | Kenangan Senja → Garuda Senja |
| **Tempat dan waktu** | Berevolusi di Lapisan tertentu atau saat jam tertentu (waktu nyata perangkat) | Malam hari → Ngengat Purnama |
| **Rekan** | Bertarung bersama Gema tertentu di tim | Bersama Gema Bayang → Kucing Bayang |

### Aturan penting

- **Tidak ada evolusi gagal.** Kalau syarat tidak terpenuhi, Gema tetap naik level dan stat-nya tetap tumbuh.
- **Siluet dan petunjuk.** Cabang yang belum terbuka tampil sebagai siluet dengan satu petunjuk samar. Setelah ditemukan sekali (oleh Gema mana pun), syarat lengkapnya tercatat di Arsip.
- **Turun wujud tidak menurunkan level.** Kembali ke wujud lebih rendah menukar stat dasar, bukan menghapus kemajuan. Gema wujud rendah mendapat bonus pengalaman 20% supaya tetap menarik dipakai.
- **Evolusi Kenangan khusus Gema pertama.** Gema pertama pemain punya 3 wujud tambahan yang terbuka lewat cerita.

### Contoh: keluarga Kancilo

Kancilo (Tunas) bisa menjadi **Kancilyu** (Jejak: Cepat dominan) atau **Lumbukancil** (Jejak: sering bertahan). Kancilyu lanjut ke **Kijang Bayu**, Lumbukancil ke **Sima Rimba**. Cabang silang **Kancil Cermin** butuh Ikatan 7 dan minimal 30 kali memakai skill Bayang. Di tahap Agung, **Sang Kancil Agung** terbuka dari Kijang Bayu atau Kancil Cermin di level 45, sedangkan **Kidang Kencana** butuh Kenangan Fajar dari Lapisan 7. Pohonnya digambar di bagian akhir bagian ini.

*Diagram: Kancilo bercabang jadi 7 wujud, cabang silang butuh Ikatan 7 (pohon wujud keluarga Kancilo · 8 wujud, 1 cabang silang)*

Setiap keluarga Gema memakai pola yang sama: 1 Tunas, 2 Remaja, 3 Dewasa, dan 2 Agung, dengan satu cabang silang yang disorot.

## Sistem fusi dan kombinasi

Fusi hadir dalam dua bentuk. **Selaras** adalah fusi permanen di Kota Simpul untuk progresi jangka panjang. **Padu** adalah fusi sementara di tengah battle sebagai jurus pamungkas. Keduanya selalu menampilkan hasilnya sebelum dikonfirmasi, jadi tidak ada fusi yang disesali.

### Selaras (fusi permanen)

1. Pilih dua Gema di **Kuil Selaras**. Keduanya minimal level 15. Tidak perlu level maksimal.
2. Layar pratinjau menampilkan hasil: wujud, elemen, stat, skill yang bisa diwariskan, dan Bakat yang dibawa.
3. Pemain memilih **2 skill warisan** dari kedua induk dan **1 Bakat** (pasif) untuk dibawa.
4. Hasil fusi lahir di **level rata-rata tim**, bukan di level 1. Tidak ada grinding ulang.
5. Kedua induk tercatat di **Arsip**. Gema yang tercatat bisa dipanggil ulang dengan Koin Jala, jadi Gema favorit tidak pernah benar-benar hilang.

### Aturan hasil fusi

| Kombinasi induk | Hasil |
| --- | --- |
| Dua Gema dari keluarga berbeda | Wujud cabang A dari keluarga induk pertama, di tahap yang sama dengan induk terendah, dengan elemen kedua dari induk kedua (Gema dua elemen) |
| Dua Gema dari keluarga sama | Wujud setingkat lebih tinggi dari induk terendah (Agung + Agung tetap Agung), ditambah varian **Corak** (warna dan pola langka, bonus stat 5%) |
| Kombinasi resep khusus | Wujud tertentu yang tidak bisa didapat lewat evolusi, misalnya cabang Dewasa C tanpa syarat Ikatan |
| Dua Agung sesuai resep | Gema Legenda (16 resep, lihat Roster) |
| Tiga Gema (Kuil level maks) | Hanya untuk resep Legenda tertentu |

### Warisan

- **Stat:** anak mendapat bonus permanen sebesar 5% dari total stat kedua induk, maksimal +25% setelah beberapa generasi. Fusi berulang tetap bermanfaat, tapi tidak wajib.
- **Bakat:** setiap Gema punya 1 Bakat bawaan dan bisa membawa sampai 3 Bakat hasil warisan. Contoh: *Kulit Batu* (kebal kritikal pertama), *Anak Pasar* (Koin Jala +10%), *Penunggu Malam* (Cepat +15% di malam hari).
- **Generasi:** jumlah generasi fusi tercatat sebagai bintang di kartu Gema, sebagai kebanggaan dan syarat beberapa resep Legenda.

### Padu (fusi sementara di battle)

- Saat **Meter Ikatan Tim** penuh, dua Gema aktif yang Ikatannya minimal 5 bisa menyatu selama 3 giliran.
- Wujud Padu dirakit dari bagian tubuh kedua Gema (kepala, badan, kaki, ekor, efek), memakai sistem sprite modular. Hasilnya, setiap pasangan punya tampilan unik tanpa menggambar ratusan sprite baru.
- Wujud Padu memakai stat gabungan, kedua elemen, dan satu **Jurus Padu** khusus pasangan elemen itu (28 kombinasi elemen, 28 jurus).
- Sekitar 10% pasangan punya **Padu Khas**: sprite buatan tangan dan nama sendiri, sebagai hadiah penemuan.
- Slot ketiga tetap bertarung sendiri, jadi tim tetap berisi 2 aktor selama Padu berlangsung.

### Pencegah frustrasi

- Gema pertama dan Gema yang dikunci (ikon gembok) tidak bisa dipakai sebagai bahan fusi.
- Fusi bisa dibatalkan dalam 1 menit setelah dilakukan, selama belum keluar dari Kuil.
- Buku Resep di Arsip mencatat setiap kombinasi yang pernah dicoba.

## Sistem battle

Battle memakai 3 lawan 3, turn-based, dengan urutan giliran yang terlihat. Kedalamannya datang dari tempo dan kombinasi elemen, bukan dari angka yang makin besar. Battle biasa ditargetkan selesai dalam 60–90 detik di kecepatan 1×.

### Stat

| Stat | Fungsi |
| --- | --- |
| HP | Nyawa. Habis berarti pingsan |
| Kuat | Kekuatan serangan |
| Tahan | Mengurangi damage yang diterima |
| Fokus | Kekuatan heal, buff, dan peluang status |
| Cepat | Posisi di urutan giliran |
| Semangat | Energi untuk skill (lihat di bawah) |

### Alur satu giliran

1. **Garis Giliran** di atas layar menampilkan urutan 8 aksi berikutnya, untuk kedua tim. Pemain bisa merencanakan.
2. Saat giliran Gema-mu tiba, pilih satu dari: Skill, Bertahan, Tukar (dengan cadangan di rover), atau **Perintah Penjaga** (lihat di bawah).
3. Setiap Gema memulihkan 3 Semangat di awal gilirannya, maksimal 10. Serangan dasar gratis dan memberi +1 Semangat.
4. **Memaksakan diri:** skill boleh dipakai walau Semangat kurang. Kekurangannya dibayar dengan HP (8% HP maks per poin).

### Empat jenis skill

Kerangka ini diadaptasi dari game lama dan dibuat lebih terbaca.

| Jenis | Cara kerja | Ikon |
| --- | --- | --- |
| **Serang** | Serangan biasa, mengikuti urutan Cepat | Pedang |
| **Sela** | Langsung menyalip giliran target berikutnya. Lebih lemah tapi bisa membatalkan jurus musuh yang sedang disiapkan | Petir kecil |
| **Balas** | Pasang kuda-kuda. Serangan pertama yang mengenai Gema ini dibalas otomatis | Perisai berduri |
| **Bantu** | Heal, buff, debuff, perisai | Tangan |

### Tempo: Gelombang dan Goyah

- Mengenai **kelemahan** musuh atau memicu **Resonansi** memberi tim **Gelombang**: satu aksi cepat tambahan yang langsung disisipkan di Garis Giliran. Maksimal 1 Gelombang per tim per putaran.
- Serangan yang **ditahan** (elemen yang kalah) membuat Gema penyerang **Goyah**: mundur 2 langkah di Garis Giliran.
- Musuh memakai aturan yang sama. Battle menjadi duel tempo, bukan adu angka.

### Resonansi elemen

Resonansi terjadi saat dua serangan dengan elemen berbeda mengenai target yang sama dalam satu putaran. Tabel kecil Resonansi selalu tampil di pojok layar battle, jadi pemain tidak perlu menghafal.

| Kombinasi | Resonansi | Efek |
| --- | --- | --- |
| Air + Petir | Kejut | Target kehilangan giliran berikutnya (peluang 50%) |
| Api + Angin | Badai Api | Damage menyebar ke semua musuh |
| Api + Rimba | Kobaran | Terbakar 3 giliran |
| Air + Tanah | Lumpur | Cepat target -30% selama 3 giliran |
| Tanah + Api | Kaca | Tahan tim pemain +20% (perisai kaca) |
| Rimba + Air | Mekar | Heal tim 15% HP |
| Angin + Petir | Topan Listrik | Mengenai ulang target acak |
| Cahaya + Bayang | Gerhana | Damage ×2, mengabaikan Tahan |
| Rimba + Petir | Fotosintesis | Semangat tim +2 |
| Tanah + Angin | Badai Pasir | Akurasi musuh -20% |
| Cahaya + apa pun | Suci | Menghapus satu status buruk dari tim |
| Bayang + apa pun | Kutuk | Mencuri satu buff dari target |

**Aturan prioritas:** setiap target hanya bisa terkena satu Resonansi per putaran. Jika lebih dari satu cocok, kombinasi dua elemen spesifik (misalnya Cahaya + Bayang = Gerhana) menang atas Suci dan Kutuk. Suci dan Kutuk hanya aktif jika tidak ada kombinasi spesifik yang cocok.

### Rumus damage

```latex
\text{Damage} = \text{Kuasa} \times \frac{\text{Kuat}}{\text{Kuat} + \text{Tahan}} \times \left(1 + \frac{\text{Level}}{20}\right) \times \text{Elemen} \times \text{Acak}
```

Kuasa adalah kekuatan dasar skill (20–150). Elemen bernilai 1,5 (unggul), 1,0 (netral), atau 0,6 (kalah). Acak bernilai 0,92–1,08. Tidak ada kritikal acak. Kritikal hanya terjadi lewat efek skill dan Bakat, supaya battle bisa direncanakan.

### Hampa dan Retakan

- Musuh Hampa punya **Retakan**: perisai dengan 2–4 ikon elemen yang menunjukkan kelemahannya.
- Setiap serangan dengan elemen yang cocok memecah satu ikon. Saat semua pecah, musuh **Pecah**: kehilangan giliran dan menerima damage 50% lebih besar selama satu putaran.
- Gema Hampa yang dikalahkan dalam keadaan Pecah bisa **dipulihkan** dan direkrut (khusus faksi Bayang, atau semua faksi setelah Babak 4).

### Fitur Penjaga dan rover

- **Perintah Penjaga:** satu per putaran, tidak memakai giliran Gema. Isinya item dari Meriam Rover (heal, buff, peluru elemen) atau aksi Penjaga (Semangati: +2 Semangat ke satu Gema).
- **Inisiatif:** Gema dengan Ikatan 4+ kadang bertindak sendiri secara menguntungkan, misalnya melindungi teman yang sekarat atau menghabisi musuh yang tinggal sedikit HP-nya. Gema tidak pernah membangkang.
- **Telegraf bos:** jurus pamungkas bos selalu diumumkan satu giliran sebelumnya, lengkap dengan target dan elemennya. Tidak ada one-shot mendadak.

### Kenyamanan

- Kecepatan battle 1× / 2× / 4×, dan skip animasi per jurus.
- **Auto-battle** dengan taktik per Gema: Serang Habis, Hemat Semangat, Utamakan Heal, Ikuti Perintah.
- **Sapu Bersih:** musuh yang jauh lebih lemah dan sudah pernah dikalahkan bisa dimenangkan langsung tanpa battle.
- Target otomatis berpindah kalau target awal sudah pingsan.
- Kalah battle tidak menghapus kemajuan: kembali ke titik simpan terakhir di lantai itu dengan semua item yang sudah ditemukan.

## Skill dan item

Katalog dasar berisi **48 skill elemen** (6 per elemen) ditambah skill umum dan 1 skill khas per wujud. Setiap elemen punya pola yang sama: serangan ringan, serangan berat, Sela, Balas, Bantu, dan pamungkas khusus Agung. Pola ini memudahkan balancing dan memudahkan pemain belajar.

### Cara belajar skill

- Setiap wujud punya daftar 6–8 skill yang terbuka saat naik level, diambil dari elemennya, plus 1 **skill khas** wujud itu.
- **Kitab Skill** (item) mengajarkan skill apa pun dari elemen yang sama dengan Gema.
- Fusi Selaras mewariskan 2 skill pilihan, termasuk dari elemen lain.
- Gema membawa maksimal **4 skill aktif + 1 skill khas**. Skill lain tersimpan dan bisa ditukar di luar battle.

### Katalog skill elemen

Kolom: Kuasa (kekuatan dasar), SM (biaya Semangat). Kuasa “-” berarti skill tanpa damage.

| Elemen | Skill | Jenis | Kuasa | SM | Efek tambahan |
| --- | --- | --- | --- | --- | --- |
| Api | Percik | Serang | 40 | 2 | 10% terbakar |
| Api | Sembur Bara | Serang | 90 | 5 | 30% terbakar |
| Api | Sulut Kilat | Sela | 30 | 2 | - |
| Api | Kulit Bara | Balas | 60 | 3 | Penyerang terbakar |
| Api | Api Unggun | Bantu | - | 4 | Kuat tim +20% selama 3 giliran |
| Api | Letusan Agung | Serang | 140 | 8 | Semua musuh. Khusus Agung |
| Air | Cipratan | Serang | 40 | 2 | - |
| Air | Gelombang Pasang | Serang | 85 | 5 | Cepat target −20% |
| Air | Tembak Rintik | Sela | 30 | 2 | - |
| Air | Pusaran Tameng | Balas | 55 | 3 | Damage diterima −30% |
| Air | Embun Segar | Bantu | - | 4 | Heal 30% HP satu teman |
| Air | Banjir Bandang | Serang | 140 | 8 | Semua musuh. Khusus Agung |
| Angin | Tebas Bayu | Serang | 40 | 2 | - |
| Angin | Puting Beliung | Serang | 75 | 5 | Semua musuh |
| Angin | Sambar Kilas | Sela | 35 | 2 | - |
| Angin | Arus Berbalik | Balas | 50 | 3 | Membuang 1 debuff dari diri |
| Angin | Angin Buritan | Bantu | - | 4 | Cepat tim +20% selama 3 giliran |
| Angin | Badai Raya | Serang | 140 | 8 | Semua musuh. Khusus Agung |
| Tanah | Lempar Batu | Serang | 45 | 2 | - |
| Tanah | Gempa Kecil | Serang | 80 | 5 | Semua musuh, 20% Goyah |
| Tanah | Duri Bumi | Sela | 30 | 2 | - |
| Tanah | Benteng Batu | Balas | 60 | 3 | Tahan +30% sampai giliran berikutnya |
| Tanah | Perisai Tanah | Bantu | - | 4 | Perisai 25% HP maks pada satu teman |
| Tanah | Longsor Agung | Serang | 150 | 8 | Satu musuh. Khusus Agung |
| Petir | Setrum | Serang | 40 | 2 | 10% Kejut |
| Petir | Sambaran | Serang | 90 | 5 | - |
| Petir | Kilat Kilas | Sela | 35 | 1 | Sela termurah di game |
| Petir | Medan Listrik | Balas | 55 | 3 | 30% Kejut ke penyerang |
| Petir | Isi Daya | Bantu | - | 3 | Semangat satu teman +3 |
| Petir | Halilintar Agung | Serang | 140 | 8 | Semua musuh. Khusus Agung |
| Rimba | Cambuk Akar | Serang | 40 | 2 | - |
| Rimba | Spora Racun | Serang | 60 | 4 | Racun 3 giliran |
| Rimba | Tunas Kilat | Sela | 30 | 2 | - |
| Rimba | Duri Semak | Balas | 55 | 3 | Racun ke penyerang |
| Rimba | Sari Bunga | Bantu | - | 5 | Heal tim 15% HP |
| Rimba | Murka Hutan | Serang | 135 | 8 | Semua musuh, heal diri 10%. Khusus Agung |
| Cahaya | Sinar | Serang | 40 | 2 | - |
| Cahaya | Pancar Terang | Serang | 85 | 5 | Akurasi target −15% |
| Cahaya | Kilau Kilas | Sela | 30 | 2 | - |
| Cahaya | Cermin Cahaya | Balas | - | 4 | Memantulkan 50% damage yang diterima |
| Cahaya | Lentera Harapan | Bantu | - | 5 | Hapus status buruk tim + heal 10% |
| Cahaya | Fajar Agung | Serang | 140 | 8 | Satu musuh, abaikan perisai. Khusus Agung |
| Bayang | Cakar Gelap | Serang | 40 | 2 | - |
| Bayang | Kabut Kutuk | Serang | 60 | 4 | Kuat target −20% |
| Bayang | Tikam Bayang | Sela | 35 | 2 | - |
| Bayang | Jebak Bayang | Balas | 55 | 3 | Mencuri 1 buff penyerang |
| Bayang | Selubung Malam | Bantu | - | 5 | Satu teman kebal 1 serangan |
| Bayang | Malam Abadi | Serang | 140 | 8 | Semua musuh. Khusus Agung |

### Skill umum

| Skill | Jenis | Kuasa | SM | Efek |
| --- | --- | --- | --- | --- |
| Seruduk | Serang | 30 | 0 | Semangat +1. Serangan dasar semua Gema |
| Bertahan | Bantu | - | 0 | Damage diterima −50% sampai giliran berikutnya |
| Panggil Teman | Bantu | - | 2 | Tukar dengan Gema cadangan tanpa kehilangan giliran tim berikutnya |

### Status

| Status | Efek | Durasi |
| --- | --- | --- |
| Terbakar | Kehilangan 8% HP per giliran, Kuat −10% | 3 giliran |
| Racun | Kehilangan 10% HP per giliran | 3 giliran |
| Kejut | Kehilangan 1 giliran | 1 giliran |
| Lambat | Cepat −30% | 3 giliran |
| Goyah | Mundur 2 langkah di Garis Giliran | Sekali |
| Pecah (khusus Hampa) | Kehilangan giliran, damage diterima +50% | 1 putaran |

### Item

| Item | Jenis | Efek | Harga (Koin Jala) |
| --- | --- | --- | --- |
| Kue Lapis | Heal | 30% HP satu Gema | 50 |
| Jamu Kuat | Heal | 60% HP satu Gema | 150 |
| Nasi Tumpeng | Heal | 40% HP seluruh tim | 400 |
| Wedang Jahe | Semangat | Semangat +5 satu Gema | 120 |
| Penawar | Status | Hapus semua status buruk satu Gema | 80 |
| Bangkit | Hidupkan | Gema pingsan bangun dengan 30% HP | 300 |
| Peluru Elemen (8 jenis) | Meriam | Damage elemen 50 Kuasa, bisa memicu Resonansi | 100 |
| Hadiah: makanan, mainan, lagu | Rekrut | Mengisi meter Akrab sesuai selera Gema | 60–500 |
| Aki Kancil | Rover | Daya rover +50% | 150 |
| Kitab Skill | Belajar | Mengajarkan satu skill elemen | Hadiah misi dan peti |
| Kenangan | Kunci | Evolusi khusus dan lore | Tidak dijual |
| Serpihan (8 jenis) | Bahan | Upgrade rover, menempa item | Drop musuh |

Harga di atas titik awal balancing dan akan disesuaikan lewat simulator.

## Stat, level, dan AI musuh

Angka di bagian ini adalah titik awal balancing. Targetnya: battle biasa selesai dalam 4–6 putaran, dan satu Lapisan membawa tim naik sekitar 8–10 level. Semua angka disimpan di file data, jadi bisa disetel tanpa mengubah kode.

### Stat dasar per tahap

Setiap Gema punya **stat dasar**: HP dasar ditambah anggaran poin yang dibagi ke Kuat, Tahan, Fokus, dan Cepat sesuai perannya.

| Tahap | HP dasar | Anggaran Kuat + Tahan + Fokus + Cepat |
| --- | --- | --- |
| Tunas | 40 | 160 |
| Remaja | 50 | 200 |
| Dewasa | 60 | 240 |
| Agung | 70 | 280 |
| Legenda | 80 | 320 |

Pembagian per peran (dari anggaran):

| Peran | Kuat | Tahan | Fokus | Cepat |
| --- | --- | --- | --- | --- |
| Penyerang | 35% | 20% | 15% | 30% |
| Penjaga | 20% | 40% | 20% | 20% |
| Pendukung | 15% | 25% | 40% | 20% |
| Pengacau | 20% | 20% | 30% | 30% |

Setiap wujud boleh menggeser pembagian itu sampai 5 poin persen supaya terasa unik.

### Rumus stat

```latex
\text{HP}(L) = \text{HP dasar} \times \left(3 + \frac{L}{5}\right) \times (1 + W)
```

```latex
\text{Stat}(L) = \text{Stat dasar} \times \left(1 + \frac{L}{20}\right) \times (1 + W)
```

L adalah level. W adalah bonus warisan dari fusi (0 sampai 0,25). Bakat dan Corak menambah persentase di atasnya.

### Kurva pengalaman

```latex
\text{EXP ke level berikutnya} = 20 \times L^{1{,}6}
```

```latex
\text{EXP dari battle} = \sum (\text{level musuh} \times 8) \times \text{pengali}
```

Pengali: Elite ×1,5, bos ×3, cadangan di rover ×0,6. **Kejar ketinggalan:** Gema yang levelnya 5 atau lebih di bawah rata-rata tim mendapat EXP ×1,5. Dengan angka ini, naik dari level 1 ke 10 butuh sekitar 20–25 battle.

### AI musuh

AI memakai aturan yang sama dengan pemain: biaya Semangat, Goyah, dan Resonansi.

| Tipe musuh | Cara berpikir |
| --- | --- |
| Biasa | Memberi skor setiap skill (peluang menghabisi target, kelemahan elemen, biaya), lalu memilih skor tertinggi. 25% aksi acak supaya tidak terlalu cerdas |
| Elite | Menghindari elemen yang kalah, mengejar Resonansi bersama temannya, fokus pada Gema dengan HP terendah |
| Bos | Pola per fase berdasarkan HP (100–70%, 70–40%, di bawah 40%). Jurus pamungkas selalu diumumkan satu giliran sebelumnya. Memakai Sela untuk membatalkan jurus pemain yang sedang disiapkan |
| Tim Penjaga (Arena, rival) | Seperti Elite, ditambah memakai item dan Tukar Gema secara masuk akal |

Pengaruh tingkat kesulitan: mode Cerita menaikkan aksi acak jadi 40%, mode Tangguh menurunkannya jadi 0% dan membuat AI menebak target yang paling mungkin dipilih pemain.

## Eksplorasi dan dungeon

Setiap Lapisan berisi 10–15 lantai yang dibangun dari kombinasi ruangan buatan tangan dan susunan prosedural. Satu lantai selesai dalam 3–5 menit. Pemain menjelajah dengan rover **Kancil-07** dalam tampilan top-down berbasis petak.

### Struktur Lapisan

| Lantai | Isi |
| --- | --- |
| 1–4 | Lantai prosedural dengan 1 ruangan cerita |
| 5 | **Titik Rehat**: simpan permanen, toko kecil, warp pulang ke Kota Simpul |
| 6–9 | Lantai prosedural lebih sulit, muncul musuh Elite |
| 10 | Bos Lapisan (desain tangan) |
| 11–15 | Lantai rahasia opsional: Gema langka dan Kenangan |

Setelah bos dikalahkan, pemain bisa langsung warp ke lantai mana pun yang sudah dicapai.

### Isi lantai

- **Musuh terlihat** bergerak satu langkah setiap pemain melangkah. Menyentuh musuh memulai battle. Menyerang dari belakang memberi Gelombang di giliran pertama.
- **Peti** berisi item, material, dan kadang **telur Gema**.
- **Jebakan:** lantai listrik, ranjau data, kabut pengacau peta. Semuanya terlihat lewat Pemindai dan selalu bisa dilewati atau dihindari.
- **Teka-teki ringan** khas Lapisan, misalnya menyalakan lampion sesuai urutan lagu di Pasar Kenangan, atau mengatur pasang-surut di Teluk Gerimis.
- **Warga tersesat** yang perlu dibawa ke portal. Menyelamatkan mereka memberi hadiah dan Kenangan.
- **Ruang Pilihan** di lantai tertentu: pemain memilih satu dari 2–3 pintu (battle Elite, toko, telur, event, atau ruang istirahat), mirip game roguelite.

### Rover Kancil-07

Rover tidak memakai energi per langkah. **Daya** hanya dipakai untuk kemampuan modul, dan terisi ulang di Titik Rehat atau dengan item.

| Modul | Fungsi | Didapat |
| --- | --- | --- |
| Bor | Menghancurkan dinding retak, membuka jalan pintas | Babak 1 |
| Pemindai | Mengungkap seluruh peta lantai dan jebakan | Babak 1 |
| Meriam Item | Menembakkan item di battle tanpa memakai giliran Gema | Awal game |
| Pancing Sinyal | Menarik Gema tertentu agar muncul | Babak 2 |
| Pelompat | Melompati jurang dan air | Babak 2 |
| Selubung | Musuh tidak bergerak selama 10 langkah | Babak 3 |
| Ruang Kargo | Menambah slot Gema cadangan (3 → 6) | Upgrade bertahap |

Modul dipasang di **slot** terbatas (3 di awal, 6 di akhir), sehingga pemain memilih loadout sesuai Lapisan. Rover juga bisa dihias (warna, stiker, klakson) di Bengkel Kancil.

### Merekrut Gema

1. **Lewat hadiah:** saat musuh terlihat di peta, pemain bisa menembakkan hadiah (makanan, mainan, lagu) dari rover. Setiap Gema punya selera. Meter **Akrab** menunjukkan peluang rekrut secara jelas.
2. **Setelah battle:** jika meter Akrab sudah terisi, Gema yang kalah terakhir akan menawarkan diri bergabung. Pemain boleh menolak.
3. **Telur:** ditemukan di peti atau Ruang Pilihan. Telur menetas setelah beberapa battle, dan Gema yang menetas langsung berada di level rata-rata tim.
4. **Misi warga:** mengembalikan kenangan warga membuka Gema langka.

Gema yang direkrut saat Ruang Kargo penuh langsung dikirim ke Sarang di Kota Simpul. Tidak ada rekrut yang hilang.

### Variasi agar tidak monoton

- Setiap Lapisan punya palet warna, musik, musuh, jebakan, dan teka-teki sendiri.
- **Cuaca Lapisan** berganti setiap hari nyata (hujan, badai petir, kabut), mengubah Gema yang muncul dan efek elemen.
- Misi sampingan memakai lantai dengan **modifier**, misalnya “gelap total”, “musuh dua kali lebih banyak, hadiah dua kali lipat”, atau “hanya Gema Tunas”.

## Ikatan dan perawatan

Ikatan naik terutama dari bermain bersama, bukan dari tugas terpisah. Perawatan di Sarang bersifat opsional, singkat (di bawah 30 detik per interaksi), dan memberi bonus kecil, tidak wajib.

### Sumber Ikatan

| Aktivitas | Ikatan |
| --- | --- |
| Ikut battle dan menang | Kecil, setiap battle |
| Memicu Resonansi atau Padu bersama | Sedang |
| Menyelesaikan satu Lapisan di tim | Besar |
| Diberi makanan favorit | Kecil, maksimal 3 kali sehari |
| Main mini-game di Sarang | Kecil, maksimal 3 kali sehari |
| Pingsan karena melindungi teman | Sedang |

### Hadiah per level Ikatan (1–10)

| Level | Membuka |
| --- | --- |
| 2 | Gema menyapa dengan dialog pendek di Sarang |
| 4 | **Inisiatif** di battle |
| 5 | Bisa ikut **Padu** |
| 7 | Cabang evolusi Dewasa C |
| 8 | Kemampuan lapangan khusus (misalnya Kancilo menemukan jalan rahasia) |
| 10 | **Jurus Ikatan**: skill pamungkas pribadi, dan kartu Gema berbingkai emas |

### Sarang

Sarang adalah rumah Gema di Kota Simpul. Gema yang tidak dibawa tetap berguna di sini.

- **Latihan pasif:** Gema di Sarang mendapat pengalaman pelan-pelan saat pemain menjelajah, maksimal sampai level rata-rata tim dikurangi 3.
- **Kerja:** setiap Gema punya satu bakat kerja (Masak, Rakit, Cari, Jaga, Rawat). Gema yang ditugaskan menghasilkan bahan, item, atau Koin Jala secara pelan.
- **Habitat:** Sarang punya peringkat habitat. Melepas Gema berlebih atau menugaskan Gema beragam elemen menaikkan peringkat, dan peringkat tinggi membuat telur yang ditemukan lebih langka.
- **Mini-game singkat:** lempar bola, cari benda, ritme gamelan sederhana. Semuanya bisa dilewati.

### Wujud kecil tetap berguna

Untuk mencegah wujud rendah terasa sia-sia:

- Wujud Tunas dan Remaja memakai Semangat lebih sedikit (−1 untuk semua skill).
- Beberapa kemampuan lapangan hanya bisa dipakai wujud kecil, misalnya menyelinap ke lubang sempit.
- Wujud rendah mendapat bonus pengalaman 20%.

## Kota Simpul, ekonomi, dan misi

Kota Simpul adalah hub yang kompak: semua fasilitas bisa dicapai dalam 10 detik berjalan, atau langsung lewat menu cepat di HP.

### Fasilitas

| Fasilitas | Fungsi | NPC |
| --- | --- | --- |
| Markas Faksi | Ambil misi cerita, ujian rank | Senior faksi |
| Papan Misi | Misi sampingan dan misi harian | - |
| Kuil Selaras | Fusi permanen, Buku Resep | Juru Selaras |
| Bengkel Kancil | Modul, upgrade, dan hiasan rover | Pak Darsa |
| Pasar Data | Item, makanan Gema, hadiah rekrut | Mak Inah, Ko Han |
| Butik Teh Sari | Aksesori dan pakaian Penjaga (kosmetik) | Teh Sari |
| Sarang | Rawat, latih, tugaskan Gema | - |
| Arsip | Ensiklopedia Gema, lore, panggil ulang Gema | Mbah Ningsih |
| Arena | Turnamen melawan tim NPC, naik rank | Pembawa acara |
| Gerbang Lapisan | Masuk dungeon, warp ke lantai yang sudah dicapai | - |

### Mata uang dan bahan

| Sumber daya | Didapat dari | Dipakai untuk |
| --- | --- | --- |
| **Koin Jala** | Battle, misi, kerja Gema, jual item | Item, makanan, panggil ulang dari Arsip |
| **Serpihan** (8 jenis, per elemen) | Musuh dan peti sesuai elemen | Upgrade rover, menempa item, resep fusi |
| **Kenangan** | Ruangan rahasia, misi warga | Evolusi khusus, lore, Legenda |
| **Lencana Faksi** | Misi faksi dan Arena | Modul eksklusif, kosmetik faksi |

Tidak ada mata uang premium dan tidak ada sistem stamina di versi awal.

### Jenis misi

| Jenis | Contoh | Hadiah |
| --- | --- | --- |
| Cerita | Menyelidiki pasar yang memutih | Kemajuan cerita, modul rover |
| Faksi | Mengawal warga, menyusup ke kantor Lega | Lencana, rank faksi |
| Warga | Mencari kenangan lagu ulang tahun seorang nenek | Gema langka, Kenangan |
| Buruan | Mengalahkan Gema Hampa Elite tertentu | Serpihan langka |
| Harian | 3 tugas singkat, masing-masing sekitar 5 menit | Koin Jala, makanan Gema |

### Rank Penjaga

Rank naik dari **Perunggu → Perak → Emas → Permata → Bintang**. Ujian rank dilakukan di Arena: 3 battle beruntun melawan tim NPC dengan aturan tertentu. Rank membuka Lapisan baru, modul rover, dan resep fusi. Ujian bisa diulang tanpa penalti.

## Progresi, endgame, dan replayability

Progresi dirancang supaya pemain selalu punya tujuan jangka pendek (lantai berikutnya), menengah (evolusi atau fusi berikutnya), dan panjang (Legenda, ending sejati).

### Kurva level

| Titik cerita | Level tim yang diharapkan |
| --- | --- |
| Akhir Lapisan 1 | 10 |
| Akhir Lapisan 2 | 18 |
| Akhir Lapisan 4 | 32 |
| Akhir Lapisan 6 | 45 |
| Bos final | 55 |
| Batas level | 99 |

**Pengalaman dibagi rata** ke seluruh tim aktif dan cadangan di rover (cadangan 60%), sehingga bergonta-ganti Gema tidak menghukum pemain. Gema baru dan hasil fusi masuk di level rata-rata tim.

### Tingkat kesulitan

| Mode | Isi |
| --- | --- |
| **Cerita** | Musuh lebih lemah, kalah battle tanpa penalti, cocok untuk pemain santai |
| **Normal** | Pengalaman standar yang dirancang |
| **Tangguh** | AI lebih pintar, musuh punya Bakat tambahan, hadiah Serpihan lebih banyak |
| **Aturan tambahan** (opsional) | *Sunyi*: Gema yang pingsan tidak bisa dipakai lagi. *Satu Asal*: hanya Gema dari satu asal. *Tanpa Item*. Setiap aturan yang aktif menambah hadiah lencana khusus |

Kesulitan bisa diganti kapan saja, kecuali aturan tambahan yang dipasang sejak awal.

### Endgame

- **Sumur Senyap:** lantai prosedural tanpa batas. Setiap 10 lantai ada bos acak. Lantai 100 berisi bos tersembunyi Senyap Lahir.
- **Modifier mingguan:** setiap minggu Sumur Senyap mendapat aturan baru (misalnya “semua Resonansi ×2”) dan papan skor lokal.
- **Berburu Legenda:** 16 resep fusi Legenda, sebagian petunjuknya tersebar di lore Arsip.
- **Melengkapi Arsip:** 208 Gema plus semua varian Corak. Hadiahnya kosmetik dan gelar.
- **Turnamen Arena Puncak:** melawan tim versi kuat dari semua tokoh cerita.

### Replayability

- 3 faksi dengan cabang Babak 3 yang berbeda.
- 3 Gema pertama dengan cerita pribadi berbeda.
- 3 ending.
- **Penjaga+ (New Game+):** mulai ulang membawa Arsip, kosmetik, dan satu Gema pilihan.

### Fitur sosial (setelah rilis awal)

- **Kode Tim:** tim bisa dibagikan sebagai kode teks dan dilawan oleh pemain lain sebagai tim AI (asinkron, tanpa server).
- Battle langsung antar-pemain dan tukar Gema dipertimbangkan nanti, karena butuh server.

## UI/UX untuk HP dan laptop

Satu set UI melayani dua orientasi: **portrait di HP** (main satu tangan) dan **landscape di laptop** (keyboard atau gamepad). Layout berganti otomatis sesuai orientasi layar.

### Tata letak

| Layar | HP portrait | Laptop landscape |
| --- | --- | --- |
| Peta dungeon | Peta di atas, tombol aksi di bawah dalam jangkauan jempol | Peta di tengah, panel tim di kanan |
| Battle | Arena di atas, Garis Giliran di atasnya, panel perintah besar di bawah | Arena di kiri, panel perintah dan info di kanan |
| Menu | Layar penuh, tab di bawah | Panel samping, tab di atas |

### Kontrol

| Aksi | Sentuh | Keyboard | Gamepad |
| --- | --- | --- | --- |
| Bergerak | Ketuk petak tujuan, atau D-pad virtual (opsional) | WASD / panah | Stik kiri / D-pad |
| Konfirmasi | Ketuk | Spasi / Enter | A |
| Batal | Tombol kembali | Esc | B |
| Skill 1–4 | Tombol besar | 1–4 | Tombol wajah |
| Info detail | Tekan lama | Tab | Y |
| Kecepatan battle | Tombol ×2 | F | R1 |

Semua input lewat satu **lapisan aksi** (konfirmasi, batal, menu, gerak) sehingga ketiga jenis kontrol selalu setara. Tidak ada aksi yang hanya bisa lewat hover.

### Aturan desain

- Area sentuh minimal 48 px. Tombol perintah battle minimal 64 px tinggi di HP.
- Area aman layar (notch) dihormati.
- Teks minimal 14 px, ditambah slider ukuran teks.
- Ikon elemen memakai **bentuk + warna** (aman untuk buta warna), dan selalu ada label teks.
- Setiap angka penting (peluang rekrut, efektivitas elemen, syarat evolusi) tampil langsung di layar, tidak tersembunyi di menu.

### Sesi singkat

- **Auto-save** setelah setiap battle, setiap lantai, dan setiap kali aplikasi diminimalkan.
- Bisa berhenti kapan saja dan lanjut tepat di posisi terakhir, termasuk di tengah battle.
- Layar judul menampilkan “Lanjutkan” sebagai tombol utama.

### Onboarding

- Lapisan 1 adalah tutorial yang mengajarkan satu sistem per lantai: gerak, battle, elemen, rekrut, Resonansi.
- Sistem besar (fusi, Padu, rover modul) dibuka bertahap sampai Babak 2, dan tidak ada sistem baru setelah Babak 3.
- Setiap sistem baru punya tutorial 1 layar yang bisa dibuka lagi dari Arsip.

### Aksesibilitas

- Kecepatan teks, auto-advance dialog, dan skip cutscene.
- Mode kurangi efek (tanpa getaran layar dan kilatan).
- Mode 30 fps untuk HP murah.
- Volume musik, efek, dan suara terpisah.
- Getar HP (haptic) opsional.

## Arah visual dan audio

Gaya visualnya **“Nusantara-punk”**: pixel art modern dengan motif batik, wayang, dan ukiran yang berubah jadi sirkuit dan cahaya neon. Hangat dan berwarna seperti pasar malam, bukan dunia digital dingin berwarna biru.

### Pixel art

| Aset | Ukuran | Catatan |
| --- | --- | --- |
| Gema Tunas / Remaja | 32×32 px | Siluet bulat, mata besar, mudah dikenali di layar kecil |
| Gema Dewasa / Agung | 48×48 atau 64×64 px | Lebih detail, satu ciri visual kuat per wujud |
| Gema Legenda | 96×96 px | Animasi penuh |
| Rig Padu | 5 bagian per Gema (kepala, badan, kaki, ekor, efek) | Titik sambung standar; 4 arketipe bentuk kepala supaya hasil gabungan tidak monoton |
| Petak dungeon | 16×16 px | Satu tileset per Lapisan |
| Tokoh manusia | 24×32 px di peta, potret 128 px di dialog | Potret dengan 4 ekspresi |

Resolusi internal rendah dengan skala bilangan bulat, supaya pixel tetap tajam di semua layar.

### Palet per Lapisan

| Lapisan | Warna dominan |
| --- | --- |
| Pasar Kenangan | Jingga lampion, merah bata, kuning hangat |
| Rimba Akar | Hijau zamrud, ungu anggrek, kabel tembaga |
| Teluk Gerimis | Biru abu, toska, putih mercusuar |
| Gardu Halilintar | Kuning listrik, hitam, magenta |
| Panggung Wayang | Cokelat kulit, emas, hitam bayangan |
| Kawah Bara | Merah lava, oranye, abu vulkanik |
| Arsip Bulan | Biru tua, perak, putih gading |
| Dasar Senyap | Putih pucat dengan bercak warna yang memudar |

### Efek Hampa

Gema Hampa digambar dengan **palet yang tercuci** (warna jadi abu), retakan putih, dan glitch yang berkedip. Saat dipulihkan, warnanya kembali dengan animasi “cat menyebar”. Ini satu shader untuk semua Gema, bukan sprite terpisah.

### Audio

- **Musik:** perpaduan gamelan dan synthwave. Setiap Lapisan punya satu tema yang bertambah lapisan instrumennya saat bos muncul.
- **Battle:** tempo cepat dengan kendang elektronik. Resonansi memicu stinger musik pendek.
- **Suara Gema:** setiap keluarga punya 1 suara dasar yang di-pitch berbeda per wujud.
- **Efek UI:** bunyi bonang kecil untuk konfirmasi, gong pelan untuk naik level.

### Sumber aset

- Untuk prototipe: aset CC0 seperti paket Kenney dan Tiny Creatures (OpenGameArt) sebagai placeholder.
- Untuk rilis: gambar Gema dibuat atau disunting manusia. Hasil AI murni berisiko tidak bisa dimiliki hak ciptanya menurut [laporan US Copyright Office 2025](https://copyright.gov/newsnet/2025/1060.html).
- Semua lisensi aset dicatat di `CREDITS.md`.

## Strategi aset

Gambar, bukan kode, adalah hambatan terbesar proyek ini. Claude Code bisa menulis seluruh sistem, tapi tidak bisa menghasilkan pixel art berkualitas untuk 208 Gema. Karena itu aset diproduksi bertahap, dan game harus tetap bisa dimainkan di setiap tahap.

### Tahapan aset

| Tahap | Aset | Sumber |
| --- | --- | --- |
| Fase 0–2 | Gema berupa bentuk sederhana berwarna elemen, dibuat otomatis oleh kode | Kode |
| Fase 0–2 | Petak dungeon, UI, ikon | Paket CC0 (Kenney, OpenGameArt) |
| Fase 3 (MVP) | 48 Gema dari 6 keluarga MVP, potret tokoh utama | Digambar atau dipesan |
| Fase 4 | 160 Gema sisanya, tileset per Lapisan | Bertahap per Lapisan |
| Fase 5 | Animasi tambahan, efek, poles akhir | Sesuai anggaran |

Urutan prioritas gambar: 3 Gema pertama, bos, 6 keluarga MVP, lalu keluarga lain sesuai Lapisan tempat mereka muncul.

### Cara menekan jumlah kerja

- **Animasi minimal:** diam 2 frame, serang 3 frame, terkena 1 frame. Gerakan battle sisanya dibuat dengan tween (geser, goyang, kilat) di kode.
- **Varian lewat shader:** Corak (warna langka) dan Hampa (warna tercuci + retakan) memakai efek warna dari satu sprite. Tidak ada sprite terpisah.
- **Efek elemen dipakai bersama:** 8 set efek (satu per elemen) dipakai semua skill, dengan variasi ukuran dan warna.
- **Siluet keluarga:** wujud dalam satu keluarga berbagi ciri dasar, sehingga menggambar wujud baru lebih cepat daripada mulai dari nol.
- **Rig Padu** sudah dirancang modular (lihat Sistem fusi), sehingga kombinasi fusi tidak butuh gambar tambahan.

### Pilihan sumber gambar

| Pilihan | Kelebihan | Kekurangan |
| --- | --- | --- |
| Gambar sendiri (Aseprite berbayar; LibreSprite atau Pixelorama gratis) | Gratis, gaya konsisten, hak cipta jelas | Butuh waktu belajar |
| Pesan ke pixel artist | Kualitas tinggi, cepat | Butuh biaya, harga per sprite bervariasi |
| AI sebagai sketsa, lalu digambar ulang atau disunting manual | Cepat menemukan ide bentuk | Hasil AI murni berisiko tidak bisa dimiliki hak ciptanya, dan beberapa toko mewajibkan pengungkapan penggunaan AI |

Rekomendasi: pakai AI atau sketsa tangan untuk eksplorasi ide, lalu buat versi final di editor pixel secara manual. Untuk rilis komersial, pertimbangkan bekerja sama dengan satu pixel artist agar gaya seragam.

### Panduan gaya (dibuat sebelum produksi massal)

- Satu palet terbatas sekitar 32 warna untuk seluruh game, misalnya dari koleksi palet Lospec.
- Cahaya selalu dari kiri atas, garis tepi gelap satu pixel, tanpa anti-aliasing.
- Gambar 3 Gema contoh (satu Tunas, satu Dewasa, satu Agung) dan uji di layar HP sebelum menggambar sisanya.

### Alur file

- File sumber `.aseprite` di `assets-src/`, nama file `gema_<keluarga>_<wujud>.aseprite`.
- Skrip ekspor otomatis menjadi atlas sprite + JSON di `public/assets/`.
- Setiap aset pihak ketiga dicatat lisensinya di `CREDITS.md`.

## Teknologi dan arsitektur

Game dibangun sebagai **web app yang bisa di-install (PWA)** memakai **Phaser 4 + TypeScript + Vite**. Phaser menggambar peta, dungeon, dan animasi battle. Menu yang banyak teks (tim, Arsip, fusi, dialog) dibuat sebagai lapisan HTML/CSS di atas canvas. Pilihan ini paling cocok untuk pengembangan bersama Claude Code: semuanya berupa kode teks, mudah dites otomatis, dan Phaser menyediakan file skill khusus agen AI di repositorinya ([Phaser](https://github.com/phaserjs/phaser/discussions/7274)).

### Pilihan teknologi

| Bagian | Pilihan | Alasan |
| --- | --- | --- |
| Engine | Phaser 4 (versi 4.3.x, Desember 2026) | Versi terbaru, cocok untuk 2D, ukuran sekitar 345 KB gzip ([rilis 4.3.0](https://newreleases.io/project/npm/phaser/release/4.3.0)) |
| Bahasa dan build | TypeScript + Vite | Cepat, aman tipe, template resmi tersedia |
| UI menu | HTML/CSS di atas canvas (vanilla TS atau Preact) | Teks tajam, mudah dibuat responsif |
| Install dan offline | `vite-plugin-pwa` | Bisa di-install dari browser HP dan laptop, main tanpa internet |
| Simpan data | IndexedDB lewat `idb-keyval` | Kapasitas besar. Plus ekspor/impor save sebagai file atau kode |
| Validasi data | Valibot | Ringan, setiap file JSON Gema dicek otomatis |
| Tes | Vitest (logika) + Playwright (simulasi HP dan desktop) | Battle dan fusi bisa dites tanpa membuka game |
| Deploy | GitHub Pages atau Netlify, plus itch.io | Gratis. Netlify memberi link preview per perubahan untuk dites di HP |
| Aplikasi toko (nanti) | Capacitor | Membungkus game jadi aplikasi Android/iOS tanpa menulis ulang |

Godot juga dipertimbangkan. Ekspor web-nya sekarang lebih stabil, tapi ukuran engine-nya sekitar 5–6 MB sebelum aset, dan cara kerjanya berbasis editor visual, sehingga kurang cocok untuk dikerjakan oleh agen AI ([dokumentasi Godot](https://docs.godotengine.org/fr/4.5/_sources/tutorials/export/exporting_for_web.rst.txt)).

### Empat aturan arsitektur

1. **Mesin battle adalah logika murni.** Fungsi `(state, perintah, rng) → (state baru, daftar event)`. Tampilan Phaser hanya memutar ulang event. Akibatnya battle bisa dites ribuan kali secara otomatis untuk menyeimbangkan angka.
2. **Satu sumber kebenaran.** Seluruh state game ada di satu store. Menyimpan game sama dengan menyimpan store.
3. **Semua acak memakai seed.** Dungeon, musuh, dan drop dihasilkan dari seed dunia + nomor lantai, sehingga file save tetap kecil.
4. **Konten adalah data.** Gema, skill, resep fusi, dan syarat evolusi baru cukup ditambahkan sebagai entri JSON plus sprite, tanpa kode baru.

### Struktur folder

```
/src
  main.ts
  /core            logika murni, tanpa Phaser
    rng.ts
    /battle        engine.ts, damage.ts, elemen.ts, resonansi.ts, ai.ts
    /gema          stat.ts, evolusi.ts, fusi.ts, ikatan.ts
    /dungeon       generate.ts
    /state         store.ts, actions.ts
  /data            gema.json, skill.json, elemen.json, evolusi.json, fusi.json, lapisan.json, misi.json
  /schemas         skema Valibot
  /save            saveManager.ts (slot, autosave, migrasi versi, ekspor/impor)
  /input           peta aksi: sentuh, keyboard, gamepad
  /audio
  /scenes          Boot, Preload, Judul, Kota, Dungeon, Battle, Cutscene
  /ui              menu HTML: tim, Arsip, fusi, dialog, pengaturan
  /platform        pwa.ts, capacitor.ts
/assets-src        file .aseprite, audio mentah
/public/assets     atlas sprite, tilemap, audio terkompres
/scripts           ekspor-aseprite, validasi-data, simulasi-balance
/tests             unit, e2e
/docs              GDD ini, kamus data, CREDITS.md
```

### Catatan platform

- **Audio di HP** baru bisa diputar setelah sentuhan pertama, jadi layar judul memakai “Ketuk untuk mulai”.
- **Safari iOS** bisa menghapus data situs setelah 7 hari tidak dibuka ([web.dev](https://web.dev/articles/storage-for-the-web)), jadi fitur ekspor save wajib ada sejak MVP.
- **HP murah:** atlas sprite sedikit, tanpa mesin fisika, opsi 30 fps, render berhenti saat aplikasi tidak aktif. Uji di HP Android murah sungguhan sejak awal.

**Teks siap terjemahan:** semua teks yang dilihat pemain (dialog, nama Gema, deskripsi skill, menu) disimpan di file bahasa `src/data/lang/id.json`, tidak ditulis langsung di kode. Versi Inggris nanti cukup menambah `en.json`.

## Roadmap pengembangan

Pengembangan dibagi 6 fase. Setiap fase diakhiri **gerbang**: versi yang bisa dimainkan di HP dan laptop sebelum lanjut ke fase berikutnya. **MVP** adalah akhir Fase 3: Babak 1 lengkap, 2 Lapisan, dan 6 keluarga Gema (48 Gema).

### Fase 0: Fondasi

- [ ] Proyek Phaser 4 + TypeScript + Vite, PWA aktif
- [ ] Lapisan input (sentuh, keyboard, gamepad)
- [ ] Save manager: autosave, 3 slot, ekspor/impor
- [ ] Skema data, skrip validasi, dan file teks bahasa
- [ ] Deploy otomatis ke Netlify atau GitHub Pages

Gerbang: layar judul terbuka di HP dan laptop, bisa di-install, data tersimpan setelah reload.

### Fase 1: Battle

- [ ] Mesin battle murni: Garis Giliran, Semangat, 4 jenis skill
- [ ] Elemen, Gelombang, Goyah, Resonansi, Retakan
- [ ] 6 Tunas dengan placeholder sprite, skill dari katalog GDD
- [ ] UI battle responsif, kecepatan 1×/2×/4×, auto-battle
- [ ] Simulator balance: 1.000 battle otomatis

Gerbang: battle 3 lawan 3 terasa seru di HP dan laptop, semua tes logika lulus.

### Fase 2: Dungeon

- [x] Generator lantai dengan seed
- [x] Rover bergerak per petak, musuh terlihat, peti, jebakan
- [x] Modul Bor, Pemindai, Meriam Item
- [x] Rekrut lewat hadiah dan meter Akrab
- [x] Lapisan 1 lengkap (10 lantai + bos). Paralel: panduan gaya dan 3 Gema contoh mulai digambar

Gerbang: satu Lapisan bisa dimainkan dari awal sampai bos.

Status: **selesai**. Gate dicek oleh simulasi bot di unit test dan `npm run sim:dungeon` (lihat docs/keputusan.md · Dungeon). Sprite tetap prosedural; panduan gaya gambar tangan belum dibuat.

### Fase 3: Kota dan progresi (MVP)

- [ ] Kota Simpul: Markas, Pasar, Bengkel, Sarang, Arsip, Kuil Selaras
- [ ] Evolusi lewat Jejak dan Pohon Wujud
- [ ] Fusi Selaras dengan pratinjau
- [ ] Ikatan level 1–10
- [ ] 6 keluarga Gema (48 wujud, sprite final), Lapisan 1–2, cerita Babak 1

Gerbang: MVP dibagikan ke 5–10 teman untuk dites dan diberi masukan.

### Fase 4: Konten penuh

- [ ] Lapisan 3–8 dengan mekanik masing-masing
- [ ] 24 keluarga Gema dan 16 Legenda
- [ ] Cerita Babak 2–5, 3 cabang faksi, 3 ending
- [ ] Padu dengan sprite modular
- [ ] Misi warga, faksi, buruan, harian

Gerbang: game bisa ditamatkan dari awal sampai ending.

### Fase 5: Poles dan rilis

- [ ] Pixel art final dan musik
- [ ] Balancing dengan simulator dan hasil playtest
- [ ] Aksesibilitas dan mode kesulitan
- [ ] Rilis di itch.io dan situs sendiri
- [ ] (Opsional) Aplikasi Android lewat Capacitor

### Fase 6: Pasca-rilis

- [ ] Sumur Senyap dan modifier mingguan
- [ ] Penjaga+ (New Game+)
- [ ] Kode Tim untuk battle asinkron
- [ ] Bahasa Inggris

## Prompt awal untuk Claude Code

Prompt di bawah memulai Fase 0 dan Fase 1. Sebelum memakainya, ekspor dokumen ini ke Markdown lalu simpan sebagai `docs/GDD.md` di folder proyek, supaya Claude Code bisa membacanya.

### Langkah persiapan

1. Install [Claude Code](https://docs.anthropic.com/en/docs/claude-code/overview) dan Node.js versi terbaru.
2. Buat folder kosong `gema`, buka terminal di folder itu, lalu jalankan `claude`.
3. Taruh file `docs/GDD.md` di dalamnya.
4. Tempel prompt di bawah.

### Prompt

```markdown
Kamu akan membangun game GEMA: Penjaga Lapisan, RPG monster-tamer 2D orisinal.
Dokumen desain lengkapnya ada di docs/GDD.md. Baca seluruhnya sebelum menulis kode.

TUJUAN SESI INI: selesaikan Fase 0 (Fondasi) dan Fase 1 (Battle) dari roadmap di GDD.

TEKNOLOGI (wajib):
- Phaser 4 (versi stabil terbaru) + TypeScript + Vite. Cek versi terbaru di npm dulu.
- Pakai skill Phaser resmi dari folder skills/ di repo phaserjs/phaser bila tersedia.
- PWA dengan vite-plugin-pwa, save di IndexedDB (idb-keyval), validasi data dengan Valibot.
- Tes: Vitest untuk logika, Playwright untuk smoke test di viewport HP (Pixel 7, iPhone 14) dan desktop.

ARSITEKTUR (wajib):
1. src/core berisi logika murni tanpa import Phaser atau DOM.
2. Mesin battle adalah reducer: (state, perintah, rng) -> { state, events[] }.
   Scene Phaser hanya memutar ulang events, tidak pernah menentukan hasil.
3. Semua keacakan lewat RNG ber-seed di src/core/rng.ts.
4. Semua konten (Gema, skill, elemen, resonansi) ada di src/data/*.json dan divalidasi skema.
5. Satu store untuk seluruh state. Save = serialize store, dengan nomor versi dan fungsi migrasi.

FASE 0:
- Setup proyek, PWA bisa di-install, layar judul "Ketuk untuk mulai" (membuka audio).
- Lapisan input: aksi konfirmasi/batal/menu/gerak/skill1-4 dari sentuh, keyboard, gamepad.
- Layout responsif: portrait HP dan landscape laptop, resolusi internal rendah, skala bilangan bulat, pixelArt aktif.
- Save manager: autosave, 3 slot, ekspor ke file .json dan impor kembali.
- Script npm: dev, build, test, test:e2e, validate:data. Semua teks pemain di src/data/lang/id.json, tidak ditulis langsung di kode.

FASE 1:
- Implementasi sistem battle sesuai bagian "Sistem battle" di GDD:
  Garis Giliran (8 aksi ke depan), Semangat (regen 3, maks 10, memaksakan diri bayar 8% HP per poin),
  skill Serang/Sela/Balas/Bantu, 8 elemen, Gelombang, Goyah, 12 Resonansi, Retakan Hampa,
  rumus damage sesuai GDD, target otomatis pindah, telegraf jurus bos.
- Data awal: 6 Tunas dari keluarga Kancilo, Lampito, Pausi, Kunangi, Kafano, Bemoni.
  Skill dari katalog di bagian "Skill dan item". Stat, EXP, dan AI musuh sesuai bagian "Stat, level, dan AI musuh". Pakai placeholder sprite berupa bentuk + warna elemen.
- UI battle: Garis Giliran di atas, panel perintah besar di bawah (HP) atau di kanan (laptop),
  tabel Resonansi kecil selalu terlihat, kecepatan 1x/2x/4x, auto-battle dengan 4 taktik.
- Mode uji: layar pilih 3 Gema vs 3 Gema musuh untuk mencoba battle.
- scripts/balance-sim.ts: jalankan 1.000 battle acak, laporkan rasio menang per Gema dan durasi rata-rata.

CARA KERJA:
- Mulai dengan rencana singkat per fase, lalu kerjakan langkah demi langkah.
- Tulis tes untuk setiap aturan battle sebelum atau bersamaan dengan kodenya.
- Jalankan build dan semua tes di akhir setiap fase, lalu perbaiki sampai lulus.
- Jangan memakai nama, gambar, suara, atau aset dari game lain mana pun. Semua harus orisinal.
- Bila ada keputusan desain yang tidak dijelaskan GDD, pilih opsi paling sederhana,
  catat di docs/keputusan.md, lalu lanjutkan.
- Di akhir sesi: ringkas apa yang selesai, cara menjalankan game di HP (lewat link lokal/preview),
  dan daftar langkah untuk Fase 2.
```

### Sesi berikutnya

Untuk Fase 2 dan seterusnya, cukup minta: “Baca docs/GDD.md dan docs/keputusan.md, lalu kerjakan Fase 2 sesuai roadmap.” Setiap selesai satu fase, mainkan di HP dulu, lalu catat masukan sebelum lanjut.
