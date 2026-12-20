/**
 * Battle Feel (design/gdd/battle-feel.md): logika murni yang mengubah event
 * battle menjadi tingkat intensitas, durasi, hit-stop, partikel, dan kamera.
 * Tanpa Phaser/DOM, jadi bisa dites langsung. Angka tuning ada di
 * src/data/rasa.json.
 */
import * as v from 'valibot';
import data from '../../data/rasa.json';
import type { BattleEvent, Efektivitas } from '../../core/battle/types';
import type { ElemenId } from '../../schemas';

export type Tingkat = 'ringan' | 'sedang' | 'berat' | 'sinematik';
export type Kecepatan = 1 | 2 | 4;

const Angka = v.pipe(v.number(), v.minValue(0));
const PerTingkat = v.object({ ringan: Angka, sedang: Angka, berat: Angka, sinematik: Angka });
export const RasaSchema = v.object({
  batasSedang: Angka,
  batasBerat: Angka,
  durasi: v.object({ ringan: Angka, sedang: Angka, berat: Angka }),
  durasiMin: Angka,
  hitstop: PerTingkat,
  sinematik: v.object({ dasar: Angka, pangkas: v.pipe(Angka, v.maxValue(1)), zoom: Angka, zoomLembut: Angka }),
  partikel: PerTingkat,
  partikelMaks: Angka,
  kamera: v.object({
    ringan: v.object({ getar: Angka, ms: Angka }),
    sedang: v.object({ getar: Angka, ms: Angka }),
    berat: v.object({ getar: Angka, ms: Angka }),
    sinematik: v.object({ getar: Angka, ms: Angka }),
  }),
  elemen: v.record(v.string(), Angka),
  getar: v.object({ berat: v.array(Angka), resonansi: v.array(Angka), pecah: v.array(Angka), ko: v.array(Angka) }),
  fpsRendah: v.object({ ambangMs: Angka, jendelaMs: Angka }),
});
export type RasaData = v.InferOutput<typeof RasaSchema>;
export const RASA: RasaData = v.parse(RasaSchema, data);

const URUT: Tingkat[] = ['ringan', 'sedang', 'berat', 'sinematik'];
export const lebihTinggi = (a: Tingkat, b: Tingkat): Tingkat => (URUT.indexOf(a) >= URUT.indexOf(b) ? a : b);

/** Kecepatan dari pengaturan; nilai lain (mis. save rusak) dianggap 1. */
export function kecepatanSah(n: number): Kecepatan {
  return n === 2 || n === 4 ? n : 1;
}

/** Formula tingkat_damage. */
export function tingkatDamage(jumlah: number, hpMaks: number, ef: Efektivitas, r: RasaData = RASA): Tingkat {
  let t: Tingkat;
  if (!(hpMaks > 0)) t = 'berat';
  else {
    const p = Math.max(0, jumlah) / hpMaks;
    t = p >= r.batasBerat ? 'berat' : p >= r.batasSedang ? 'sedang' : 'ringan';
  }
  if (ef === 'unggul' && t === 'ringan') t = 'sedang';
  if (ef === 'kalah' && t === 'berat') t = 'sedang';
  return t;
}

/** Formula durasi (ms) untuk ringan/sedang/berat. Sinematik memakai durasiSinematik. */
export function durasi(t: Tingkat, kec: number, r: RasaData = RASA): number {
  if (t === 'sinematik') return durasiSinematik(kec, r);
  return Math.max(r.durasiMin, r.durasi[t] / kecepatanSah(kec));
}

/** Formula hitstop (ms): dibagi akar kecepatan supaya tetap terasa di 4×. */
export function hitstop(t: Tingkat, kec: number, r: RasaData = RASA): number {
  return r.hitstop[t] / Math.sqrt(kecepatanSah(kec));
}

/** Formula durasi_sinematik (ms). */
export function durasiSinematik(kec: number, r: RasaData = RASA): number {
  return r.sinematik.dasar / (1 + r.sinematik.pangkas * (kecepatanSah(kec) - 1));
}

/** Formula partikel. */
export function jumlahPartikel(t: Tingkat, elemen: ElemenId | null, fpsRendah: boolean, r: RasaData = RASA): number {
  const f = r.elemen[elemen ?? 'netral'] ?? 1;
  return Math.min(r.partikelMaks, Math.round(r.partikel[t] * f * (fpsRendah ? 0.5 : 1)));
}

export interface Kamera {
  getar: number;
  ms: number;
  zoom: number;
  kilat: boolean;
}

/** Tabel kamera; kurangi efek mematikan getar dan kilat, zoom dilunakkan. */
export function kamera(t: Tingkat, kec: number, kurangiEfek: boolean, r: RasaData = RASA): Kamera {
  const k = r.kamera[t];
  const sin = t === 'sinematik';
  return {
    getar: kurangiEfek ? 0 : k.getar,
    ms: k.ms / kecepatanSah(kec),
    zoom: sin ? (kurangiEfek ? r.sinematik.zoomLembut : r.sinematik.zoom) : 1,
    kilat: sin && !kurangiEfek,
  };
}

/** Tingkat dasar per event, sebelum aturan sinematik. */
function tingkatDasar(ev: BattleEvent, hpMaks: (id: string) => number): Tingkat {
  switch (ev.t) {
    case 'damage':
      if (ev.jenis === 'status' || ev.jenis === 'paksa') return 'ringan';
      return tingkatDamage(ev.jumlah, hpMaks(ev.target), ev.efektivitas);
    case 'status':
      return ev.aktif ? 'sedang' : 'ringan';
    case 'gelombang':
    case 'goyah':
    case 'retak':
      return 'sedang';
    case 'pingsan':
    case 'telegraf':
      return 'berat';
    default:
      return 'ringan';
  }
}

/** Prioritas kandidat sinematik dalam satu aksi (lebih besar menang). */
type Kandidat = { i: number; prioritas: number; bebasAnggaran: boolean };

/**
 * Penilai stateful untuk satu battle: ingat anggaran sinematik per round,
 * Resonance yang sudah tampil, dan Ultimate yang sudah ditelegrafkan.
 */
export interface Penilai {
  nilai(events: BattleEvent[], hpMaks: (id: string) => number): Tingkat[];
  reset(): void;
}

export function buatPenilai(): Penilai {
  let anggaranRound = true;
  const resonansiTampil = new Set<string>();
  const telegraf = new Set<string>();

  function nilai(events: BattleEvent[], hpMaks: (id: string) => number): Tingkat[] {
    const hasil = events.map((ev) => tingkatDasar(ev, hpMaks));
    const iSelesai = events.findIndex((e) => e.t === 'selesai' && e.pemenang !== 'seri');
    let iKoTerakhir = -1;
    if (iSelesai >= 0) for (let i = iSelesai - 1; i >= 0; i--) if (events[i]!.t === 'pingsan') { iKoTerakhir = i; break; }

    // Satu aksi = potongan di antara event 'giliran' (dan 'putaran').
    let kandidat: Kandidat[] = [];
    const tuntaskanAksi = () => {
      if (kandidat.length === 0) return;
      kandidat.sort((a, b) => b.prioritas - a.prioritas);
      let menang: Kandidat | null = null;
      for (const c of kandidat) {
        if (!menang && (c.bebasAnggaran || anggaranRound)) {
          menang = c;
          if (!c.bebasAnggaran) anggaranRound = false;
        } else hasil[c.i] = 'berat';
      }
      if (menang) hasil[menang.i] = 'sinematik';
      kandidat = [];
    };

    events.forEach((ev, i) => {
      if (ev.t === 'giliran' || ev.t === 'putaran') tuntaskanAksi();
      if (ev.t === 'putaran' || ev.t === 'mulai') anggaranRound = true;
      if (ev.t === 'telegraf') telegraf.add(`${ev.unit}|${ev.skill}`);
      if (ev.t === 'skill' && telegraf.delete(`${ev.unit}|${ev.skill}`)) kandidat.push({ i, prioritas: 2, bebasAnggaran: true });
      if (ev.t === 'batal') {
        telegraf.delete(`${ev.unit}|${ev.skill}`);
        kandidat.push({ i, prioritas: 3, bebasAnggaran: false });
      }
      if (ev.t === 'pecah') kandidat.push({ i, prioritas: 2, bebasAnggaran: true });
      if (ev.t === 'resonansi') {
        if (resonansiTampil.has(ev.id)) hasil[i] = 'berat';
        else {
          resonansiTampil.add(ev.id);
          kandidat.push({ i, prioritas: 1, bebasAnggaran: false });
        }
      }
      if (i === iKoTerakhir) kandidat.push({ i, prioritas: 4, bebasAnggaran: true });
    });
    tuntaskanAksi();
    return hasil;
  }

  return {
    nilai,
    reset() {
      anggaranRound = true;
      resonansiTampil.clear();
      telegraf.clear();
    },
  };
}
