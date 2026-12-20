/**
 * Memuat semua file data, memvalidasinya dengan skema Valibot, lalu
 * menyediakan peta pencarian cepat. Tidak ada import Phaser/DOM di sini.
 */
import * as v from 'valibot';
import elemenJson from '../data/elemen.json';
import resonansiJson from '../data/resonansi.json';
import skillJson from '../data/skill.json';
import itemJson from '../data/item.json';
import gemaJson from '../data/gema.json';
import aturanJson from '../data/aturan.json';
import dungeonJson from '../data/dungeon.json';
import {
  AturanFileSchema,
  DungeonFileSchema,
  MODUL,
  ElemenFileSchema,
  GemaFileSchema,
  ItemFileSchema,
  ResonansiFileSchema,
  SkillFileSchema,
  ELEMEN,
  type AturanData,
  type DungeonData,
  type ElemenData,
  type ElemenFile,
  type ElemenId,
  type ItemData,
  type KeluargaData,
  type ResonansiData,
  type SkillData,
  type WujudData,
} from '../schemas';

export interface Konten {
  elemen: Map<ElemenId, ElemenData>;
  pengaliElemen: ElemenFile['pengali'];
  resonansi: ResonansiData[];
  skill: Map<string, SkillData>;
  item: Map<string, ItemData>;
  keluarga: Map<string, KeluargaData>;
  wujud: Map<string, WujudData>;
  aturan: AturanData;
  dungeon: DungeonData;
}

export interface MentahKonten {
  elemen: unknown;
  resonansi: unknown;
  skill: unknown;
  item: unknown;
  gema: unknown;
  aturan: unknown;
  dungeon: unknown;
}

export const MENTAH: MentahKonten = {
  elemen: elemenJson,
  resonansi: resonansiJson,
  skill: skillJson,
  item: itemJson,
  gema: gemaJson,
  aturan: aturanJson,
  dungeon: dungeonJson,
};

/** Validasi skema + bangun peta. Melempar error dengan pesan jelas bila data rusak. */
export function bangunKonten(m: MentahKonten = MENTAH): Konten {
  const parse = <T>(schema: v.GenericSchema<unknown, T>, data: unknown, nama: string): T => {
    const r = v.safeParse(schema, data);
    if (!r.success) {
      const detail = r.issues
        .slice(0, 5)
        .map((i) => `${v.getDotPath(i) ?? '(root)'}: ${i.message}`)
        .join('; ');
      throw new Error(`Data ${nama} tidak valid: ${detail}`);
    }
    return r.output;
  };
  const elemen = parse(ElemenFileSchema, m.elemen, 'elemen.json');
  const resonansi = parse(ResonansiFileSchema, m.resonansi, 'resonansi.json');
  const skill = parse(SkillFileSchema, m.skill, 'skill.json');
  const item = parse(ItemFileSchema, m.item, 'item.json');
  const gema = parse(GemaFileSchema, m.gema, 'gema.json');
  const aturan = parse(AturanFileSchema, m.aturan, 'aturan.json');
  const dungeon = parse(DungeonFileSchema, m.dungeon, 'dungeon.json');

  return {
    elemen: new Map(elemen.elemen.map((e) => [e.id, e])),
    pengaliElemen: elemen.pengali,
    resonansi: resonansi.resonansi,
    skill: new Map(skill.skill.map((s) => [s.id, s])),
    item: new Map(item.item.map((i) => [i.id, i])),
    keluarga: new Map(gema.keluarga.map((k) => [k.id, k])),
    wujud: new Map(gema.wujud.map((w) => [w.id, w])),
    aturan,
    dungeon,
  };
}

/**
 * Pemeriksaan silang antar-file (referensi skill, teks bahasa, simetri elemen).
 * Mengembalikan daftar masalah; kosong berarti semua aman.
 */
export function periksaKonten(k: Konten, lang: Record<string, string>): string[] {
  const masalah: string[] = [];
  const butuhTeks = (key: string) => {
    if (!lang[key]) masalah.push(`Teks bahasa hilang: ${key}`);
  };

  // Elemen: unggul/lemah harus konsisten (A unggul atas B <=> B lemah terhadap A).
  for (const e of k.elemen.values()) {
    butuhTeks(`elemen.${e.id}`);
    for (const u of e.unggul) {
      const lawan = k.elemen.get(u);
      if (!lawan?.lemah.includes(e.id)) masalah.push(`Elemen tidak simetris: ${e.id} unggul atas ${u}, tapi ${u} tidak lemah terhadap ${e.id}`);
    }
    for (const l of e.lemah) {
      const lawan = k.elemen.get(l);
      if (!lawan?.unggul.includes(e.id)) masalah.push(`Elemen tidak simetris: ${e.id} lemah terhadap ${l}, tapi ${l} tidak unggul atas ${e.id}`);
    }
  }
  for (const id of ELEMEN) if (!k.elemen.has(id)) masalah.push(`Elemen hilang: ${id}`);

  // Resonansi: tiap pasangan spesifik unik.
  const pasanganTerlihat = new Set<string>();
  for (const r of k.resonansi) {
    butuhTeks(`resonansi.${r.id}`);
    butuhTeks(`resonansi.${r.id}.desk`);
    const key = [...r.pasangan].sort().join('+');
    if (pasanganTerlihat.has(key)) masalah.push(`Resonansi ganda untuk ${key}`);
    pasanganTerlihat.add(key);
  }

  for (const s of k.skill.values()) {
    butuhTeks(`skill.${s.id}`);
    butuhTeks(`skill.${s.id}.desk`);
    if (s.jenis === 'balas' && s.target !== 'diri') masalah.push(`Skill Balas ${s.id} harus bertarget diri`);
    if (s.jenis !== 'bantu' && s.jenis !== 'balas' && s.kuasa === null) masalah.push(`Skill ${s.id} (${s.jenis}) butuh Kuasa`);
    if (s.efekBalas && s.jenis !== 'balas') masalah.push(`Skill ${s.id} punya efekBalas tapi bukan Balas`);
  }

  for (const it of k.item.values()) {
    butuhTeks(`item.${it.id}`);
    butuhTeks(`item.${it.id}.desk`);
    if (it.jenis === 'meriam' && (!it.elemen || !it.kuasa)) masalah.push(`Peluru ${it.id} butuh elemen dan kuasa`);
  }

  for (const kel of k.keluarga.values()) butuhTeks(`keluarga.${kel.id}`);

  for (const w of k.wujud.values()) {
    butuhTeks(`gema.${w.id}`);
    butuhTeks(`gema.${w.id}.desk`);
    if (!k.keluarga.has(w.keluarga)) masalah.push(`Wujud ${w.id}: keluarga ${w.keluarga} tidak ada`);
    for (const s of w.skill) if (!k.skill.has(s.id)) masalah.push(`Wujud ${w.id}: skill ${s.id} tidak ada`);
    if (!k.skill.has(w.khas)) masalah.push(`Wujud ${w.id}: skill khas ${w.khas} tidak ada`);
    if (w.bos && !k.skill.has(w.bos.pamungkas)) masalah.push(`Wujud ${w.id}: pamungkas ${w.bos.pamungkas} tidak ada`);
    const geser = Object.values(w.geser).reduce((a, b) => a + (b ?? 0), 0);
    if (geser !== 0) masalah.push(`Wujud ${w.id}: total geser stat harus 0 (sekarang ${geser})`);
    for (const g of Object.values(w.geser)) if (Math.abs(g ?? 0) > 5) masalah.push(`Wujud ${w.id}: geser stat maksimal 5 poin persen`);
  }

  for (const [nama, p] of Object.entries(k.aturan.peran)) {
    const total = p.kuat + p.tahan + p.fokus + p.cepat;
    if (total !== 100) masalah.push(`Peran ${nama}: pembagian anggaran harus 100% (sekarang ${total}%)`);
  }

  for (const id of Object.keys(k.aturan.tasUji)) if (!k.item.has(id)) masalah.push(`tasUji: item tidak dikenal ${id}`);
  for (const it of k.item.values()) {
    if (it.jenis === 'hadiah' && !it.selera) masalah.push(`Hadiah ${it.id} butuh selera`);
    if (it.jenis === 'rover' && !it.daya) masalah.push(`Item rover ${it.id} butuh daya`);
  }

  // Dungeon: semua referensi wujud/item ada, dan teks tutorial & modul tersedia.
  const d = k.dungeon;
  const cekWujud = (id: string, di: string) => {
    if (!k.wujud.has(id)) masalah.push(`${di}: wujud tidak dikenal ${id}`);
  };
  const cekItem = (id: string, di: string) => {
    if (!k.item.has(id)) masalah.push(`${di}: item tidak dikenal ${id}`);
  };
  for (const id of d.awal.pilihan) {
    cekWujud(id, 'dungeon.awal.pilihan');
    if (k.wujud.get(id)?.hanyaMusuh) masalah.push(`dungeon.awal.pilihan: ${id} khusus musuh`);
  }
  for (const id of Object.keys(d.awal.tas)) cekItem(id, 'dungeon.awal.tas');
  for (const p of d.peti) if (p.tipe === 'item') cekItem(p.item, 'dungeon.peti');
  for (const m of MODUL) butuhTeks(`modul.${m}`), butuhTeks(`modul.${m}.desk`);
  for (const lp of d.lapisan) {
    butuhTeks(`lapisan.${lp.id}`);
    for (const m of lp.musuh) {
      cekWujud(m.wujud, `lapisan ${lp.id}`);
      if (k.wujud.get(m.wujud)?.bos) masalah.push(`lapisan ${lp.id}: bos ${m.wujud} tidak boleh muncul sebagai musuh biasa`);
    }
    if (!lp.lantai.some((x) => x.jenis === 'bos')) masalah.push(`lapisan ${lp.id}: tidak ada lantai bos`);
    if (lp.lantai[lp.lantai.length - 1]?.jenis !== 'bos') masalah.push(`lapisan ${lp.id}: lantai terakhir harus bos`);
    lp.lantai.forEach((x, i) => {
      const di = `lapisan ${lp.id} lantai ${i + 1}`;
      if (x.jenis === 'rehat') for (const id of x.toko) cekItem(id, di);
      if (x.jenis === 'bos') for (const u of x.tim) cekWujud(u.wujud, di);
      if (x.jenis === 'biasa') {
        if (x.tutorial) butuhTeks(`tutorial.${x.tutorial}`), butuhTeks(`tutorial.${x.tutorial}.desk`);
        if (x.ruang[0] < 2) masalah.push(`${di}: minimal 2 ruangan (mulai dan tangga)`);
        if (x.grup[1] > 3) masalah.push(`${di}: grup musuh maksimal 3`);
      }
    });
  }

  return masalah;
}

let cache: Konten | null = null;
/** Konten bawaan game (divalidasi sekali, lalu di-cache). */
export function konten(): Konten {
  cache ??= bangunKonten();
  return cache;
}
