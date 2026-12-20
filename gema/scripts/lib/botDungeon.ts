/**
 * Bot dungeon untuk simulasi balance (dipakai scripts/sim-dungeon.ts dan tes gate Fase 2).
 * Semua aksi lewat reducer `jalankan` dan mesin battle asli; teleport hanya jalan pintas jalur.
 */
import { perintahOtomatis, terapkan } from '../../src/core/battle/engine';
import type { BattleState } from '../../src/core/battle/types';
import type { Konten } from '../../src/core/konten';
import type { Rng } from '../../src/core/rng';
import { ARAH, DELTA, PETAK, type Arah, type Petualangan, type Pos } from '../../src/core/dungeon/types';
import { jalankan, levelRata, mulaiBattleDungeon, mulaiEkspedisi, petualanganBaru, selesaikanBattle } from '../../src/core/dungeon/petualangan';
import { idx, jarakDari } from '../../src/core/dungeon/generator';

function main(k: Konten, s0: BattleState): BattleState {
  let s = s0;
  for (let i = 0; i < 5000 && s.fase !== 'selesai'; i++) s = terapkan(s, perintahOtomatis(s, k)!, k).state;
  return s;
}

/** Pindahkan rover ke petak lantai di samping `t`, menghadap `t`. */
function sebelah(k: Konten, p: Petualangan, t: Pos): Arah | null {
  const e = p.ekspedisi!;
  const l = e.lantai;
  for (const a of ARAH) {
    const [dx, dy] = DELTA[a];
    const x = t.x - dx;
    const y = t.y - dy;
    if (x < 0 || y < 0 || x >= l.w || y >= l.h) continue;
    const pt = l.petak[idx(l, x, y)];
    if (pt !== PETAK.LANTAI && pt !== PETAK.TANGGA) continue;
    if (l.musuh.some((m) => m.x === x && m.y === y) || l.peti.some((c) => c.x === x && c.y === y)) continue;
    // Teleport = jalan pintas; HP tetap pulih sejauh langkah yang sebenarnya ditempuh.
    const jarak = jarakDari(l, e.pos)[idx(l, x, y)] ?? 0;
    for (const g of p.tim) if (g.hp > 0) g.hp = Math.min(1, g.hp + k.dungeon.rover.regenLangkah * Math.max(0, jarak));
    e.pos = { x, y };
    e.arah = a;
    return a;
  }
  return null;
}

export interface Statistik {
  selesai: boolean;
  kalah: number;
  battle: number;
  kalahPerLantai: number[];
  battlePerLantai: number[];
  levelBos: number;
  timBos: number;
  rekrut: number;
  seri: number;
  koinAkhir: number;
}

export interface OpsiBot {
  maksKalah?: number;
  /** Eksperimen: jumlah starter di tim awal (1 = normal). */
  timAwal?: number;
}

/** Satu run Lapisan 1 oleh bot "pemain rata-rata" (lihat scripts/sim-dungeon.ts). */
export function runBot(k: Konten, rng: Rng, starter: string, opsi: OpsiBot = {}): Statistik {
  const MAKS_KALAH = opsi.maksKalah ?? 12;
  const TIM_AWAL = opsi.timAwal ?? 1;
  const TOTAL = k.dungeon.lapisan[0]!.lantai.length;
  const lapisan = k.dungeon.lapisan[0]!;
  let p = petualanganBaru(k, starter, rng.int(1, 2 ** 30));
  // Eksperimen: --timawal=3 memberi dua starter lain sebagai teman sejak awal.
  for (const lain of k.dungeon.awal.pilihan.filter((x) => x !== starter).slice(0, TIM_AWAL - 1)) p.tim.push({ uid: `x${lain}`, wujud: lain, level: k.dungeon.awal.level, exp: 0, hp: 1 });
  p = mulaiEkspedisi(k, p, 1, 1).p;
  const st: Statistik = { selesai: false, kalah: 0, battle: 0, kalahPerLantai: Array(TOTAL + 1).fill(0), battlePerLantai: Array(TOTAL + 1).fill(0), levelBos: 0, timBos: 0, rekrut: 0, seri: 0, koinAkhir: 0 };
  const dihindari = new Set<string>();
  const jalan = (cmd: Parameters<typeof jalankan>[2]) => {
    const h = jalankan(k, p, cmd);
    p = h.p;
    return h.ev;
  };

  for (let langkah = 0; langkah < 400; langkah++) {
    const e = p.ekspedisi;
    if (!e) break;
    const l = e.lantai;
    const nomor = l.nomor;

    if (l.objek.some((o) => o.jenis === 'rawat') && p.tim.some((g) => g.hp < 1)) jalan({ t: 'rawat' });
    if (l.jenis === 'rehat') {
      const d = lapisan.lantai[nomor - 1]!;
      if (d.jenis === 'rehat')
        for (const id of d.toko)
          if (k.item.get(id)?.jenis === 'hadiah' && p.koin >= 200) jalan({ t: 'beli', item: id, jumlah: 1 });
      if (p.tas.kue_lapis !== undefined && p.tas.kue_lapis < 3 && p.koin >= 120) jalan({ t: 'beli', item: 'kue_lapis', jumlah: 1 });
    }

    // Sembuhkan bila perlu.
    const hpRata = p.tim.slice(0, 3).reduce((a, g) => a + g.hp, 0) / Math.min(3, p.tim.length);
    if (hpRata < 0.5) {
      for (const g of [...p.tim].sort((a, b) => a.hp - b.hp).slice(0, 2)) {
        const obat = Object.keys(p.tas).find((id) => (p.tas[id] ?? 0) > 0 && k.item.get(id)?.jenis === (g.hp <= 0 ? 'hidupkan' : 'pulihkan'));
        if (obat) jalan({ t: 'pakai', item: obat, uid: g.uid });
      }
    }

    // Yang pingsan: hidupkan bila ada item, lalu Gema sadar ke depan.
    for (const g of p.tim.filter((x) => x.hp <= 0)) {
      const obat = Object.keys(p.tas).find((id) => (p.tas[id] ?? 0) > 0 && k.item.get(id)?.jenis === 'hidupkan');
      if (obat) jalan({ t: 'pakai', item: obat, uid: g.uid });
    }
    for (let i = 0; i < Math.min(3, p.tim.length); i++) {
      if (p.tim[i]!.hp > 0) continue;
      const sadar = p.tim.slice(i + 1).find((x) => x.hp > 0);
      if (sadar) jalan({ t: 'tukarTim', uid: p.tim[i]!.uid, dengan: sadar.uid });
    }

    // Peti dulu.
    const peti = l.peti.find((c) => !c.dibuka);
    if (peti) {
      const a = sebelah(k, p, peti);
      if (a) jalan({ t: 'gerak', arah: a });
      if (!p.ekspedisi!.lantai.peti.find((c) => c.id === peti.id)?.dibuka) p.ekspedisi!.lantai.peti = p.ekspedisi!.lantai.peti.filter((c) => c.id !== peti.id);
      continue;
    }

    const m = l.musuh.find((x) => x.bos || !dihindari.has(x.id));
    if (m) {
      const a = sebelah(k, p, m);
      if (!a) {
        l.musuh.shift();
        continue;
      }
      const selera = k.wujud.get(m.tim[0]!.wujud)?.selera ?? [];
      const punya = Object.keys(p.tas).filter((id) => (p.tas[id] ?? 0) > 0 && k.item.get(id)?.jenis === 'hadiah');
      const gift = punya.find((id) => selera.includes(k.item.get(id)!.selera!)) ?? punya[0];
      if (gift && !m.bos && m.akrab < 50) jalan({ t: 'hadiah', item: gift });
      p.ekspedisi!.tenang = 0;
      const ev = jalan({ t: 'gerak', arah: a });
      if (!ev.some((x) => x.t === 'battle')) {
        // Musuh sempat bergerak; coba lagi lain kali.
        continue;
      }
      const { p: q, battle } = mulaiBattleDungeon(k, p, { seed: rng.int(1, 2 ** 30), kesulitan: 'normal', taktikBawaan: 'serang_habis' });
      if (m.bos) {
        st.levelBos = levelRata(q.tim.slice(0, 3));
        st.timBos = q.tim.length;
      }
      const akhir = main(k, battle.state);
      const { p: r, laporan } = selesaikanBattle(k, q, akhir);
      p = r;
      st.battle += 1;
      st.battlePerLantai[nomor]! += 1;
      if (laporan.hasil === 'seri') st.seri += 1;
      if (laporan.hasil !== 'menang') dihindari.add(m.id);
      if (laporan.hasil === 'kalah') {
        if (process.env.DEBUG_KALAH && nomor <= 4) console.log(`F${nomor}`, q.tim.slice(0, 3).map((g) => `${g.wujud}${g.level}@${g.hp.toFixed(2)}`).join(','), 'vs', m.tim.map((u) => `${u.wujud}${u.level}`).join(','));
        st.kalah += 1;
        st.kalahPerLantai[nomor]! += 1;
        if (st.kalah >= MAKS_KALAH) break;
      }
      if (laporan.tawaran) {
        jalan({ t: 'tawaran', terima: true });
        st.rekrut += 1;
      }
      if (laporan.bos && laporan.hasil === 'menang') {
        st.selesai = true;
        break;
      }
      continue;
    }

    // Lantai bersih: turun.
    if (l.tangga) {
      p.ekspedisi!.pos = { ...l.tangga };
      jalan({ t: 'turun' });
    } else break;
  }
  st.koinAkhir = p.koin;
  if (process.env.DEBUG_SIM) console.log('akhir', starter, p.ekspedisi?.lantai.nomor, p.ekspedisi?.lantai.musuh.length, p.ekspedisi?.lantai.peti.filter((c) => !c.dibuka).length, st.kalah, st.battle, p.tim.map((g) => `${g.wujud}${g.level}:${g.hp.toFixed(2)}`).join(','));
  return st;
}

