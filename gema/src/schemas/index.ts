/**
 * Skema Valibot untuk semua file data di src/data.
 * Tipe TypeScript konten game diturunkan dari skema ini, jadi data dan kode
 * tidak bisa berbeda pendapat soal bentuk data.
 */
import * as v from 'valibot';

export const ELEMEN = ['api', 'air', 'angin', 'tanah', 'petir', 'rimba', 'cahaya', 'bayang'] as const;
export const TAHAP = ['tunas', 'remaja', 'dewasa', 'agung', 'legenda'] as const;
export const PERAN = ['penyerang', 'penjaga', 'pendukung', 'pengacau'] as const;
export const JENIS_SKILL = ['serang', 'sela', 'balas', 'bantu'] as const;
export const TARGET_SKILL = ['musuh', 'semua_musuh', 'teman', 'tim', 'diri'] as const;
export const STATUS = ['terbakar', 'racun', 'kejut', 'lambat'] as const;
export const STAT_MOD = ['kuat', 'tahan', 'fokus', 'cepat', 'akurasi'] as const;
export const BENTUK = ['segitiga', 'tetes', 'belah', 'kotak', 'kilat', 'daun', 'bintang', 'sabit'] as const;
export const ASAL = ['mitos', 'kota', 'alam', 'mesin'] as const;

const Elemen = v.picklist(ELEMEN);
const Persen = v.pipe(v.number(), v.minValue(-1), v.maxValue(1));
const Peluang = v.pipe(v.number(), v.minValue(0), v.maxValue(1));
const KeEfek = v.picklist(['target', 'diri', 'tim', 'penyerang']);
const WarnaHex = v.pipe(v.string(), v.regex(/^#[0-9a-f]{6}$/i));

// ---------- Elemen & resonansi ----------
export const ElemenSchema = v.object({
  id: Elemen,
  warna: WarnaHex,
  bentuk: v.picklist(BENTUK),
  unggul: v.array(Elemen),
  lemah: v.array(Elemen),
});

export const ElemenFileSchema = v.object({
  elemen: v.pipe(v.array(ElemenSchema), v.length(8)),
  pengali: v.object({ unggul: v.number(), netral: v.number(), kalah: v.number() }),
});

export const ResonansiSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z_]+$/)),
  pasangan: v.tuple([Elemen, v.union([Elemen, v.literal('*')])]),
});

export const ResonansiFileSchema = v.object({
  resonansi: v.pipe(v.array(ResonansiSchema), v.length(12)),
});

// ---------- Efek skill & item ----------
export const EfekSchema = v.variant('tipe', [
  v.object({ tipe: v.literal('status'), status: v.picklist(STATUS), peluang: Peluang, ke: KeEfek }),
  v.object({
    tipe: v.literal('mod'),
    stat: v.picklist(STAT_MOD),
    nilai: Persen,
    /** Jumlah giliran pemilik efek. 0 = sampai awal giliran berikutnya. */
    durasi: v.pipe(v.number(), v.integer(), v.minValue(0)),
    ke: KeEfek,
  }),
  v.object({ tipe: v.literal('heal'), persen: Peluang, ke: KeEfek }),
  v.object({ tipe: v.literal('perisai'), persen: Peluang, ke: KeEfek }),
  v.object({ tipe: v.literal('kebal'), ke: KeEfek }),
  v.object({ tipe: v.literal('semangat'), jumlah: v.pipe(v.number(), v.integer()), ke: KeEfek }),
  v.object({ tipe: v.literal('hapusBuruk'), jumlah: v.pipe(v.number(), v.integer(), v.minValue(1)), ke: KeEfek }),
  v.object({ tipe: v.literal('curiBuff'), ke: KeEfek }),
  v.object({ tipe: v.literal('goyah'), peluang: Peluang, ke: KeEfek }),
  v.object({ tipe: v.literal('kuda'), reduksi: Peluang }),
  v.object({ tipe: v.literal('pantul'), persen: Peluang }),
  v.object({ tipe: v.literal('abaikanPerisai') }),
  v.object({ tipe: v.literal('hpDiri'), persen: Persen }),
  v.object({ tipe: v.literal('bertahan'), reduksi: Peluang }),
  v.object({ tipe: v.literal('panggilTeman') }),
  v.object({ tipe: v.literal('hidupkan'), persen: Peluang }),
]);

export const SkillSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z_]+$/)),
  elemen: v.nullable(Elemen),
  jenis: v.picklist(JENIS_SKILL),
  kuasa: v.nullable(v.pipe(v.number(), v.minValue(1), v.maxValue(200))),
  sm: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(10)),
  target: v.picklist(TARGET_SKILL),
  efek: v.array(EfekSchema),
  efekBalas: v.optional(v.array(EfekSchema)),
  tahapMin: v.optional(v.picklist(TAHAP)),
  umum: v.optional(v.boolean()),
  khas: v.optional(v.boolean()),
  pamungkas: v.optional(v.boolean()),
});

export const SkillFileSchema = v.object({ skill: v.array(SkillSchema) });

export const ItemSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z_]+$/)),
  jenis: v.picklist(['heal', 'semangat', 'status', 'hidupkan', 'meriam']),
  harga: v.pipe(v.number(), v.integer(), v.minValue(0)),
  target: v.picklist(['teman', 'tim', 'musuh', 'pingsan']),
  elemen: v.optional(Elemen),
  kuasa: v.optional(v.number()),
  efek: v.array(EfekSchema),
});

export const ItemFileSchema = v.object({ item: v.array(ItemSchema) });

// ---------- Gema ----------
const GeserStat = v.object({
  kuat: v.optional(v.number()),
  tahan: v.optional(v.number()),
  fokus: v.optional(v.number()),
  cepat: v.optional(v.number()),
});

export const WujudSchema = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z_]+$/)),
  keluarga: v.string(),
  tahap: v.picklist(TAHAP),
  elemen: v.pipe(v.array(Elemen), v.minLength(1), v.maxLength(2)),
  peran: v.picklist(PERAN),
  geser: GeserStat,
  skill: v.array(v.object({ id: v.string(), level: v.pipe(v.number(), v.integer(), v.minValue(1)) })),
  khas: v.string(),
  selera: v.array(v.picklist(['makanan', 'mainan', 'lagu'])),
  bos: v.optional(
    v.object({
      hpKali: v.pipe(v.number(), v.minValue(1)),
      retakan: v.pipe(v.array(Elemen), v.minLength(2), v.maxLength(4)),
      pamungkas: v.string(),
    }),
  ),
  hanyaMusuh: v.optional(v.boolean()),
});

export const KeluargaSchema = v.object({
  id: v.string(),
  asal: v.picklist(ASAL),
  elemenUtama: Elemen,
});

export const GemaFileSchema = v.object({
  keluarga: v.array(KeluargaSchema),
  wujud: v.array(WujudSchema),
});

// ---------- Aturan & angka balancing ----------
const Tahap = v.object({
  hpDasar: v.number(),
  anggaran: v.number(),
  levelUmum: v.number(),
  diskonSemangat: v.number(),
});
const Peran = v.object({ kuat: v.number(), tahan: v.number(), fokus: v.number(), cepat: v.number() });

export const AturanFileSchema = v.object({
  tahap: v.object({ tunas: Tahap, remaja: Tahap, dewasa: Tahap, agung: Tahap, legenda: Tahap }),
  peran: v.object({ penyerang: Peran, penjaga: Peran, pendukung: Peran, pengacau: Peran }),
  battle: v.object({
    semangatAwal: v.number(),
    semangatRegen: v.number(),
    semangatMaks: v.number(),
    seruduk: v.string(),
    paksaHpPerPoin: v.number(),
    acakMin: v.number(),
    acakMaks: v.number(),
    goyahLangkah: v.number(),
    pecahPengali: v.number(),
    gerhanaPengali: v.number(),
    durasiDefault: v.number(),
    akurasiMin: v.number(),
    fokusDasar: v.number(),
    fokusPembagi: v.number(),
    fokusMaks: v.number(),
    resonansiKuasa: v.number(),
    kejutPeluang: v.number(),
    kacaTahan: v.number(),
    mekarHeal: v.number(),
    fotosintesisSemangat: v.number(),
    badaiPasirAkurasi: v.number(),
    semangatiJumlah: v.number(),
    terbakarHp: v.number(),
    terbakarKuat: v.number(),
    racunHp: v.number(),
    lambatCepat: v.number(),
    garisGiliran: v.number(),
    batasPutaran: v.number(),
  }),
  ai: v.object({
    acakBiasa: v.number(),
    acakCerita: v.number(),
    acakTangguh: v.number(),
    musuhCeritaStat: v.number(),
    bosFase: v.array(v.number()),
  }),
  exp: v.object({
    dasar: v.number(),
    pangkat: v.number(),
    perLevelMusuh: v.number(),
    pengaliElite: v.number(),
    pengaliBos: v.number(),
    pengaliCadangan: v.number(),
    kejarSelisih: v.number(),
    kejarPengali: v.number(),
    levelMaks: v.number(),
  }),
  /** Isi tas bawaan untuk Mode Uji Battle. */
  tasUji: v.record(v.string(), v.pipe(v.number(), v.integer(), v.minValue(0))),
});

export const LangSchema = v.record(v.string(), v.string());

export type ElemenId = (typeof ELEMEN)[number];
export type Tahap = (typeof TAHAP)[number];
export type Peran = (typeof PERAN)[number];
export type JenisSkill = (typeof JENIS_SKILL)[number];
export type StatusId = (typeof STATUS)[number];
export type StatMod = (typeof STAT_MOD)[number];
export type ElemenData = v.InferOutput<typeof ElemenSchema>;
export type ElemenFile = v.InferOutput<typeof ElemenFileSchema>;
export type ResonansiData = v.InferOutput<typeof ResonansiSchema>;
export type Efek = v.InferOutput<typeof EfekSchema>;
export type SkillData = v.InferOutput<typeof SkillSchema>;
export type ItemData = v.InferOutput<typeof ItemSchema>;
export type WujudData = v.InferOutput<typeof WujudSchema>;
export type KeluargaData = v.InferOutput<typeof KeluargaSchema>;
export type AturanData = v.InferOutput<typeof AturanFileSchema>;
