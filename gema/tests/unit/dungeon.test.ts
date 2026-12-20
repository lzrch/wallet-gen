import { describe, expect, it } from 'vitest';
import { mulaiBattle, perintahOtomatis, terapkan } from '../../src/core/battle/engine';
import type { BattleState } from '../../src/core/battle/types';
import { buatLantai, idx, jarakDari, JARAK_AMAN_MUSUH, petakJalan } from '../../src/core/dungeon/generator';
import {
  jalankan,
  lantaiBolehMulai,
  mulaiBattleDungeon,
  mulaiEkspedisi,
  musuhPenghukum,
  petualanganBaru,
  selesaikanBattle,
} from '../../src/core/dungeon/petualangan';
import { PETAK, type Lantai, type MusuhPeta, type Petualangan } from '../../src/core/dungeon/types';
import { k } from './helper';

const OPSI = { seed: 7, kesulitan: 'normal' as const, taktikBawaan: 'serang_habis' as const };

/** Lantai kecil buatan tangan untuk tes gerak: # dinding, . lantai, > tangga, % retak. */
function lantaiTes(baris: string[]): Lantai {
  const w = baris[0]!.length;
  const h = baris.length;
  const l: Lantai = { lapisan: 1, nomor: 1, jenis: 'biasa', w, h, petak: [], ruang: [], mulai: { x: 1, y: 1 }, tangga: null, musuh: [], peti: [], jebakan: [], objek: [] };
  baris.forEach((b, y) =>
    [...b].forEach((c, x) => {
      l.petak[y * w + x] = c === '#' ? PETAK.DINDING : c === '%' ? PETAK.RETAK : c === '>' ? PETAK.TANGGA : PETAK.LANTAI;
      if (c === '>') l.tangga = { x, y };
    }),
  );
  return l;
}

/** Petualangan yang sedang berada di lantai tes, rover di (x, y). */
function diLantai(l: Lantai, x: number, y: number, ubah: (p: Petualangan) => void = () => undefined): Petualangan {
  const p = petualanganBaru(k, 'kancilo', 1);
  p.modul = ['meriam', 'pemindai', 'bor'];
  p.ekspedisi = {
    lapisan: 1,
    lantai: l,
    pos: { x, y },
    arah: 'kanan',
    kenal: new Array(l.w * l.h).fill(0),
    dipindai: false,
    langkah: 0,
    tenang: 0,
    rng: 1,
    titikSimpan: { lantai: structuredClone(l), pos: { x, y } },
    battle: null,
  };
  ubah(p);
  return p;
}

function musuh(id: string, x: number, y: number, arah: MusuhPeta['arah'], wujud = 'lampito', level = 3): MusuhPeta {
  return { id, x, y, arah, tim: [{ wujud, level }], akrab: 0, elite: false, bos: false };
}

function mainkan(s: BattleState): BattleState {
  let st = s;
  for (let i = 0; i < 3000 && st.fase !== 'selesai'; i++) st = terapkan(st, perintahOtomatis(st, k)!, k).state;
  expect(st.fase).toBe('selesai');
  return st;
}

describe('Generator lantai', () => {
  const lapisan = k.dungeon.lapisan[0]!;
  const biasa = lapisan.lantai.flatMap((d, i) => (d.jenis === 'biasa' ? [{ d, n: i + 1 }] : []));

  it('seed yang sama menghasilkan lantai yang sama', () => {
    expect(JSON.stringify(buatLantai(k, 42, 1, 3))).toBe(JSON.stringify(buatLantai(k, 42, 1, 3)));
    expect(JSON.stringify(buatLantai(k, 42, 1, 3))).not.toBe(JSON.stringify(buatLantai(k, 43, 1, 3)));
  });

  it('300 seed per lantai: jalan selalu terhubung tanpa melewati peti/jebakan, musuh jauh dari mulai', () => {
    let retakTotal = 0;
    let retakDiminta = 0;
    for (const { d, n } of biasa) {
      for (let seed = 1; seed <= 300; seed++) {
        const l = buatLantai(k, seed, 1, n);
        expect(l.tangga).not.toBeNull();
        const blok = new Set<number>();
        for (const p of l.peti) blok.add(idx(l, p.x, p.y));
        for (const j of l.jebakan) blok.add(idx(l, j.x, j.y));
        const jarak = jarakDari(l, l.mulai, (x, y) => blok.has(idx(l, x, y)));
        // Tangga terjangkau tanpa Bor (petak retak tidak bisa diinjak) dan tanpa menginjak jebakan.
        expect(jarak[idx(l, l.tangga!.x, l.tangga!.y)]).toBeGreaterThan(0);
        // Semua petak lantai di luar ceruk rahasia terjangkau.
        const cerukDibalikRetak = (i: number) => {
          const x = i % l.w;
          const y = (i - x) / l.w;
          return l.peti.some((p) => p.id.startsWith('c') && Math.abs(p.x - x) + Math.abs(p.y - y) <= 1);
        };
        for (let i = 0; i < l.petak.length; i++) {
          if (!petakJalan(l.petak[i]) || blok.has(i) || cerukDibalikRetak(i)) continue;
          expect(jarak[i], `lantai ${n} seed ${seed} petak ${i}`).toBeGreaterThanOrEqual(0);
        }
        // Musuh tidak dekat titik mulai, tidak bertumpuk dengan objek lain.
        const terpakai = new Set<number>([...blok, idx(l, l.mulai.x, l.mulai.y), idx(l, l.tangga!.x, l.tangga!.y)]);
        for (const m of l.musuh) {
          expect(jarak[idx(l, m.x, m.y)]).toBeGreaterThanOrEqual(JARAK_AMAN_MUSUH);
          expect(terpakai.has(idx(l, m.x, m.y))).toBe(false);
          terpakai.add(idx(l, m.x, m.y));
          expect(m.tim.length).toBeGreaterThanOrEqual(d.grup[0]);
          expect(m.tim.length).toBeLessThanOrEqual(d.grup[1]);
        }
        expect(l.musuh.length).toBeGreaterThanOrEqual(d.musuh[0] - 1);
        expect(l.musuh.filter((m) => m.elite)).toHaveLength(Math.min(d.elite, l.musuh.length));
        const retak = l.petak.filter((p) => p === PETAK.RETAK).length;
        retakTotal += retak;
        retakDiminta += d.retak;
        expect(retak).toBeLessThanOrEqual(d.retak);
      }
    }
    // Ceruk rahasia hampir selalu berhasil dibuat.
    expect(retakTotal / Math.max(1, retakDiminta)).toBeGreaterThan(0.9);
  });

  it('Titik Rehat dan lantai bos buatan tangan', () => {
    const rehat = buatLantai(k, 1, 1, 5);
    expect(rehat.jenis).toBe('rehat');
    expect(rehat.objek.map((o) => o.jenis).sort()).toEqual(['pulang', 'rawat', 'toko']);
    expect(rehat.musuh).toHaveLength(0);
    const bos = buatLantai(k, 1, 1, 10);
    expect(bos.jenis).toBe('bos');
    expect(bos.tangga).toBeNull();
    expect(bos.musuh).toHaveLength(1);
    expect(bos.musuh[0]!.bos).toBe(true);
    const jarak = jarakDari(bos, bos.mulai);
    expect(jarak[idx(bos, bos.musuh[0]!.x, bos.musuh[0]!.y)]).toBeGreaterThan(0);
  });
});

describe('Rover & peta', () => {
  it('dinding menahan rover tanpa membuat musuh bergerak', () => {
    const l = lantaiTes(['#####', '#...#', '#####']);
    l.musuh.push(musuh('m', 3, 1, 'kiri'));
    const p = diLantai(l, 1, 1);
    const { p: q, ev } = jalankan(k, p, { t: 'gerak', arah: 'atas' });
    expect(ev.map((e) => e.t)).toEqual(['hadap', 'tabrak']);
    expect(q.ekspedisi!.pos).toEqual({ x: 1, y: 1 });
    expect(q.ekspedisi!.lantai.musuh[0]).toMatchObject({ x: 3, y: 1 });
    expect(q.ekspedisi!.arah).toBe('atas');
  });

  it('menabrak musuh dari belakang memberi sergapan ke pemain; dari depan tidak', () => {
    const l = lantaiTes(['#####', '#...#', '#####']);
    l.musuh.push(musuh('m', 2, 1, 'kanan'));
    const dariBelakang = jalankan(k, diLantai(l, 1, 1), { t: 'gerak', arah: 'kanan' });
    expect(dariBelakang.ev).toContainEqual({ t: 'battle', musuh: 'm', sergap: 'pemain' });
    l.musuh[0]!.arah = 'kiri';
    const dariDepan = jalankan(k, diLantai(l, 1, 1), { t: 'gerak', arah: 'kanan' });
    expect(dariDepan.ev).toContainEqual({ t: 'battle', musuh: 'm', sergap: null });
  });

  it('musuh mengejar rover dan menyergap dari belakang', () => {
    const l = lantaiTes(['#######', '#.....#', '#######']);
    l.musuh.push(musuh('m', 1, 1, 'kanan'));
    // Rover di (3,1) menghadap kanan; musuh di belakangnya bergerak ke kanan.
    let p = diLantai(l, 3, 1);
    const r1 = jalankan(k, p, { t: 'gerak', arah: 'kanan' });
    expect(r1.ev).toContainEqual({ t: 'musuhGerak', id: 'm', ke: { x: 2, y: 1 }, arah: 'kanan' });
    p = r1.p;
    const r2 = jalankan(k, p, { t: 'gerak', arah: 'kanan' });
    expect(r2.ev.find((e) => e.t === 'musuhGerak')).toBeDefined();
    const r3 = jalankan(k, r2.p, { t: 'gerak', arah: 'kiri' });
    // Rover berbalik dan menabrak musuh yang menghadap kanan: dari depan, tanpa sergapan.
    expect(r3.ev).toContainEqual({ t: 'battle', musuh: 'm', sergap: null });
  });

  it('tangga memberi tahu, lalu turun ke lantai berikutnya; modul Pemindai didapat di lantai 2', () => {
    const l = lantaiTes(['####', '#.>#', '####']);
    const p = diLantai(l, 1, 1, (q) => (q.modul = ['meriam']));
    const r1 = jalankan(k, p, { t: 'gerak', arah: 'kanan' });
    expect(r1.ev.map((e) => e.t)).toContain('tangga');
    const r2 = jalankan(k, r1.p, { t: 'turun' });
    expect(r2.ev).toContainEqual({ t: 'lantai', nomor: 2, jenis: 'biasa' });
    expect(r2.ev).toContainEqual({ t: 'modul', modul: 'pemindai' });
    expect(r2.p.ekspedisi!.lantai.nomor).toBe(2);
    expect(r2.p.progres[1]!.tertinggi).toBe(2);
    expect(jalankan(k, r1.p, { t: 'turun' }).p).not.toBe(r1.p);
    expect(jalankan(k, p, { t: 'turun' }).ev).toEqual([{ t: 'tolak', alasan: 'bukanTangga' }]);
  });

  it('peti dibuka dengan menabraknya dan isinya masuk tas', () => {
    const l = lantaiTes(['####', '#..#', '####']);
    l.peti.push({ id: 'p', x: 2, y: 1, isi: { tipe: 'item', item: 'jamu_kuat', jumlah: 2 }, dibuka: false });
    const r = jalankan(k, diLantai(l, 1, 1), { t: 'gerak', arah: 'kanan' });
    expect(r.ev.map((e) => e.t)).toEqual(['hadap', 'peti']);
    expect(r.p.tas.jamu_kuat).toBe(2);
    // Peti terbuka bisa dilewati.
    expect(jalankan(k, r.p, { t: 'gerak', arah: 'kanan' }).p.ekspedisi!.pos).toEqual({ x: 2, y: 1 });
  });

  it('jebakan: listrik tidak pernah membuat pingsan, ranjau menguras Daya, kabut menghapus peta', () => {
    const l = lantaiTes(['######', '#....#', '######']);
    l.jebakan.push({ id: 'a', x: 2, y: 1, jenis: 'listrik', terlihat: false }, { id: 'b', x: 3, y: 1, jenis: 'ranjau', terlihat: false }, { id: 'c', x: 4, y: 1, jenis: 'kabut', terlihat: false });
    let p = diLantai(l, 1, 1, (q) => (q.tim[0]!.hp = 0.05));
    p = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    expect(p.tim[0]!.hp).toBeGreaterThan(0);
    const daya = p.daya;
    p = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    expect(p.daya).toBe(daya - k.dungeon.jebakan.ranjauDaya);
    p = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    expect(p.ekspedisi!.lantai.jebakan).toHaveLength(0);
    // Setelah kabut hanya sekitar rover yang dikenal lagi.
    expect(p.ekspedisi!.kenal[idx(l, 1, 1)]).toBe(1);
    expect(p.ekspedisi!.dipindai).toBe(false);
  });

  it('Pemindai membuka peta & jebakan sekali, memakai Daya', () => {
    const l = lantaiTes(['######', '#....#', '######']);
    l.jebakan.push({ id: 'a', x: 3, y: 1, jenis: 'listrik', terlihat: false });
    const p = diLantai(l, 1, 1);
    const r = jalankan(k, p, { t: 'pindai' });
    expect(r.p.daya).toBe(p.daya - k.dungeon.rover.biaya.pemindai);
    expect(r.p.ekspedisi!.kenal.every((x) => x === 1)).toBe(true);
    expect(r.p.ekspedisi!.lantai.jebakan[0]!.terlihat).toBe(true);
    expect(jalankan(k, r.p, { t: 'pindai' }).ev).toEqual([{ t: 'tolak', alasan: 'sudahDipindai' }]);
    expect(jalankan(k, diLantai(l, 1, 1, (q) => (q.daya = 0)), { t: 'pindai' }).ev).toEqual([{ t: 'tolak', alasan: 'dayaKurang' }]);
    expect(jalankan(k, diLantai(l, 1, 1, (q) => (q.modul = ['meriam'])), { t: 'pindai' }).ev).toEqual([{ t: 'tolak', alasan: 'modulBelumAda' }]);
  });

  it('Bor menghancurkan dinding retak di depan rover', () => {
    const l = lantaiTes(['#####', '#.%.#', '#####']);
    const p = diLantai(l, 1, 1);
    const r = jalankan(k, p, { t: 'bor' });
    expect(r.ev).toEqual([{ t: 'bor', pos: { x: 2, y: 1 } }]);
    expect(r.p.ekspedisi!.lantai.petak[idx(l, 2, 1)]).toBe(PETAK.LANTAI);
    expect(r.p.daya).toBe(p.daya - k.dungeon.rover.biaya.bor);
    expect(jalankan(k, diLantai(l, 1, 1, (q) => (q.ekspedisi!.arah = 'atas')), { t: 'bor' }).ev).toEqual([{ t: 'tolak', alasan: 'tidakAdaRetak' }]);
  });
});

describe('Hadiah & meter Akrab', () => {
  const l = lantaiTes(['#########', '#.......#', '#########']);

  it('hadiah kesukaan mengisi lebih banyak; meleset tidak memakai item', () => {
    // Lampito suka mainan.
    const lt = structuredClone(l);
    lt.musuh.push(musuh('m', 4, 1, 'kiri', 'lampito'));
    const p = diLantai(lt, 1, 1, (q) => (q.ekspedisi!.tenang = 9));
    const suka = jalankan(k, p, { t: 'hadiah', item: 'hadiah_mainan' });
    const a = k.dungeon.akrab;
    const tSuka = Math.round(a.dasar * a.suka);
    expect(suka.ev[0]).toEqual({ t: 'akrab', musuh: 'm', tambah: tSuka, nilai: tSuka, suka: true });
    expect(suka.p.tas.hadiah_mainan).toBe(0);
    const biasa = jalankan(k, p, { t: 'hadiah', item: 'hadiah_lagu' });
    expect(biasa.ev[0]).toMatchObject({ t: 'akrab', tambah: Math.round(a.dasar * a.tidakSuka), suka: false });
    const meleset = jalankan(k, diLantai(lt, 1, 1, (q) => (q.ekspedisi!.arah = 'kiri')), { t: 'hadiah', item: 'hadiah_mainan' });
    expect(meleset.ev).toEqual([{ t: 'hadiahMeleset' }]);
    expect(meleset.p.tas.hadiah_mainan).toBe(1);
  });

  it('jarak hadiah terbatas dan bos tidak bisa direkrut', () => {
    const jauh = structuredClone(l);
    jauh.musuh.push(musuh('m', 1 + k.dungeon.rover.jarakHadiah + 1, 1, 'kiri'));
    expect(jalankan(k, diLantai(jauh, 1, 1), { t: 'hadiah', item: 'hadiah_mainan' }).ev).toEqual([{ t: 'hadiahMeleset' }]);
    const bos = structuredClone(l);
    bos.musuh.push({ ...musuh('b', 3, 1, 'kiri', 'gerobak_hampa', 10), bos: true });
    expect(jalankan(k, diLantai(bos, 1, 1), { t: 'hadiah', item: 'hadiah_mainan' }).ev).toEqual([{ t: 'tolak', alasan: 'bosTidakMau' }]);
  });
});

describe('Battle dungeon', () => {
  function siapBattle(ubah: (p: Petualangan) => void = () => undefined, wujudMusuh = 'kafano', level = 2): Petualangan {
    const l = lantaiTes(['#####', '#...#', '#####']);
    l.musuh.push(musuh('m', 2, 1, 'kanan', wujudMusuh, level));
    l.peti.push({ id: 'x', x: 3, y: 1, isi: { tipe: 'koin', jumlah: 5 }, dibuka: false });
    let p = diLantai(l, 1, 1, (q) => (q.tim[0]!.level = 12));
    ubah(p);
    p = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    expect(p.ekspedisi!.battle).not.toBeNull();
    return p;
  }

  it('sergap dari belakang: Gema pemain tercepat dapat Gelombang di putaran pertama', () => {
    const p = siapBattle();
    const { battle } = mulaiBattleDungeon(k, p, OPSI);
    expect(battle.events).toContainEqual(expect.objectContaining({ t: 'gelombang', tim: 'pemain' }));
    expect(battle.state.sergap).toBe('pemain');
  });

  it('HP terbawa ke battle dan kembali dari battle', () => {
    const p = siapBattle((q) => (q.tim[0]!.hp = 0.5));
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    const u = battle.state.units.find((x) => x.id === 'p0')!;
    expect(u.hp).toBe(Math.round(u.hpMaks * 0.5));
    expect(q.ekspedisi!.battle!.peserta).toEqual([q.tim[0]!.uid]);
    const akhir = mainkan(battle.state);
    const { p: r, laporan } = selesaikanBattle(k, q, akhir);
    expect(laporan.hasil).toBe('menang');
    const ub = akhir.units.find((x) => x.id === 'p0')!;
    expect(r.tim[0]!.hp).toBeCloseTo(ub.hp / ub.hpMaks, 5);
    expect(r.ekspedisi!.lantai.musuh).toHaveLength(0);
    expect(laporan.koin).toBeGreaterThan(0);
    expect(r.koin).toBe(q.koin + laporan.koin);
    expect(laporan.exp[0]!.exp).toBeGreaterThan(0);
  });

  it('Akrab penuh: musuh yang pingsan terakhir menawarkan diri; penuh → Sarang', () => {
    const p = siapBattle((q) => (q.ekspedisi!.lantai.musuh[0]!.akrab = 100));
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    const { p: r, laporan } = selesaikanBattle(k, q, mainkan(battle.state));
    expect(laporan.peluangRekrut).toBe(100);
    expect(r.tawaran?.wujud).toBe('kafano');
    expect(jalankan(k, r, { t: 'gerak', arah: 'kanan' }).ev).toEqual([{ t: 'tolak', alasan: 'adaTawaran' }]);
    const terima = jalankan(k, r, { t: 'tawaran', terima: true }).p;
    expect(terima.tim.map((g) => g.wujud)).toEqual(['kancilo', 'kafano']);
    expect(terima.tawaran).toBeNull();
    const tolakTawaran = jalankan(k, r, { t: 'tawaran', terima: false }).p;
    expect(tolakTawaran.tim).toHaveLength(1);
    // Ruang Kargo penuh: Gema baru dikirim ke Sarang, tidak hilang.
    const penuh = structuredClone(r);
    while (penuh.tim.length < k.dungeon.rover.slotTim) penuh.tim.push({ ...penuh.tim[0]!, uid: `x${penuh.tim.length}` });
    const keSarang = jalankan(k, penuh, { t: 'tawaran', terima: true }).p;
    expect(keSarang.sarang.map((g) => g.wujud)).toEqual(['kafano']);
  });

  it('Akrab 0: tidak ada tawaran', () => {
    const { p: q, battle } = mulaiBattleDungeon(k, siapBattle(), OPSI);
    expect(selesaikanBattle(k, q, mainkan(battle.state)).p.tawaran).toBeNull();
  });

  it('kalah: kembali ke titik simpan dengan peti tetap terbuka dan tim pulih', () => {
    const p = siapBattle((q) => {
      q.tim[0]!.level = 1;
      q.ekspedisi!.lantai.musuh[0]!.tim = [{ wujud: 'lampito', level: 30 }, { wujud: 'bemoni', level: 30 }];
      // Peti sudah dibuka sebelum kalah.
      q.ekspedisi!.lantai.peti[0]!.dibuka = true;
    });
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    const { p: r, laporan } = selesaikanBattle(k, q, mainkan(battle.state));
    expect(laporan.hasil).toBe('kalah');
    expect(r.ekspedisi!.pos).toEqual({ x: 1, y: 1 });
    expect(r.ekspedisi!.lantai.peti[0]!.dibuka).toBe(true);
    expect(r.tim.every((g) => g.hp === 1)).toBe(true);
    expect(r.ekspedisi!.battle).toBeNull();
  });

  it('item yang dipakai di battle berkurang di tas; item peta tidak dibawa ke battle', () => {
    const p = siapBattle((q) => (q.tas = { kue_lapis: 2, hadiah_mainan: 3, aki_kancil: 1 }));
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    expect(battle.state.tas).toEqual({ kue_lapis: 2 });
    const st = structuredClone(battle.state);
    st.tas.kue_lapis = 1;
    const { p: r } = selesaikanBattle(k, q, mainkan(st));
    expect(r.tas).toEqual({ kue_lapis: 1, hadiah_mainan: 3, aki_kancil: 1 });
  });

  it('telur menetas setelah beberapa kemenangan, di level rata-rata tim', () => {
    let p = siapBattle((q) => q.telur.push({ uid: 't', wujud: 'pausi', sisa: 1 }));
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    const { p: r, laporan } = selesaikanBattle(k, q, mainkan(battle.state));
    expect(laporan.menetas).toHaveLength(1);
    expect(r.tim.map((g) => g.wujud)).toEqual(['kancilo', 'pausi']);
    expect(r.tim[1]!.level).toBe(r.tim[0]!.level);
    expect(r.telur).toHaveLength(0);
    p = r;
  });

  it('battle bos yang dimenangkan membuka portal pulang dan menandai Lapisan selesai', () => {
    const l = lantaiTes(['#####', '#...#', '#####']);
    l.jenis = 'bos';
    l.musuh.push({ ...musuh('bos', 2, 1, 'kiri', 'gerobak_hampa', 1), bos: true });
    let p = diLantai(l, 1, 1, (q) => (q.tim[0]!.level = 30));
    p = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    const { p: q, battle } = mulaiBattleDungeon(k, p, OPSI);
    const { p: r, laporan } = selesaikanBattle(k, q, mainkan(battle.state));
    expect(laporan.bos).toBe(true);
    expect(r.progres[1]!.bos).toBe(true);
    expect(r.ekspedisi!.lantai.objek).toContainEqual({ id: 'pulang', x: 2, y: 1, jenis: 'pulang' });
    const pulang = jalankan(k, r, { t: 'pulang' });
    expect(pulang.p.ekspedisi).toBeNull();
  });

  it('pulang tanpa portal ditolak, kecuali darurat dari menu (progres lantai tetap)', () => {
    const l = lantaiTes(['#####', '#...#', '#####']);
    const p = diLantai(l, 1, 1, (q) => (q.koin = 77));
    expect(jalankan(k, p, { t: 'pulang' }).ev).toEqual([{ t: 'tolak', alasan: 'tidakAdaPortal' }]);
    const { p: q, ev } = jalankan(k, p, { t: 'pulang', darurat: true });
    expect(ev).toEqual([{ t: 'pulang' }]);
    expect(q.ekspedisi).toBeNull();
    expect(q.koin).toBe(77);
    expect(q.progres).toEqual(p.progres);
  });
});

describe('Petualangan', () => {
  it('mulai dengan starter pilihan dan isi tas awal', () => {
    const p = petualanganBaru(k, 'pausi', 9);
    expect(p.tim).toEqual([{ uid: 'g1', wujud: 'pausi', level: k.dungeon.awal.level, exp: 0, hp: 1 }]);
    expect(p.tas).toEqual(k.dungeon.awal.tas);
    expect(() => petualanganBaru(k, 'gerobak_hampa', 9)).toThrow();
  });

  it('lantai yang boleh dipilih dari Markas: 1, Titik Rehat setelah dicapai, semua setelah bos', () => {
    const p = petualanganBaru(k, 'pausi', 9);
    expect(lantaiBolehMulai(k, p, 1)).toEqual([1]);
    p.progres[1] = { tertinggi: 7, rehat: true, bos: false };
    expect(lantaiBolehMulai(k, p, 1)).toEqual([1, 5]);
    p.progres[1] = { tertinggi: 10, rehat: true, bos: true };
    expect(lantaiBolehMulai(k, p, 1)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(mulaiEkspedisi(k, petualanganBaru(k, 'pausi', 9), 1, 5).ev).toEqual([{ t: 'tolak', alasan: 'lantaiTerkunci' }]);
  });

  it('ekspedisi baru: tim pulih, Meriam langsung tersedia, Titik Rehat menyembuhkan & menyimpan', () => {
    const p = petualanganBaru(k, 'pausi', 9);
    p.tim[0]!.hp = 0.2;
    const r = mulaiEkspedisi(k, p, 1, 1);
    expect(r.p.tim[0]!.hp).toBe(1);
    expect(r.p.modul).toEqual(['meriam']);
    expect(r.p.ekspedisi!.lantai.nomor).toBe(1);
    const rehat = mulaiEkspedisi(k, { ...r.p, ekspedisi: null, progres: { 1: { tertinggi: 5, rehat: true, bos: false } } }, 1, 5).p;
    expect(rehat.modul).toEqual(['meriam', 'pemindai']);
    rehat.tim[0]!.hp = 0.3;
    rehat.daya = 10;
    rehat.koin = 500;
    const rawat = jalankan(k, rehat, { t: 'rawat' }).p;
    expect(rawat.tim[0]!.hp).toBe(1);
    expect(rawat.daya).toBe(k.dungeon.rover.dayaMaks);
    const beli = jalankan(k, rawat, { t: 'beli', item: 'jamu_kuat', jumlah: 2 });
    expect(beli.p.tas.jamu_kuat).toBe(2);
    expect(beli.p.koin).toBe(rawat.koin - 300);
    expect(jalankan(k, rawat, { t: 'beli', item: 'jamu_kuat', jumlah: 99 }).ev).toEqual([{ t: 'tolak', alasan: 'koinKurang' }]);
    expect(jalankan(k, rawat, { t: 'beli', item: 'peluru_bayang', jumlah: 1 }).ev).toEqual([{ t: 'tolak', alasan: 'tidakDijual' }]);
  });

  it('item di peta: heal, hidupkan, Aki Kancil; peluru hanya di battle', () => {
    const p = petualanganBaru(k, 'pausi', 9);
    p.tas = { kue_lapis: 1, bangkit: 1, aki_kancil: 1, peluru_api: 1 };
    p.tim[0]!.hp = 0.5;
    const uid = p.tim[0]!.uid;
    const heal = jalankan(k, p, { t: 'pakai', item: 'kue_lapis', uid });
    expect(heal.p.tim[0]!.hp).toBeCloseTo(0.8);
    expect(heal.p.tas.kue_lapis).toBe(0);
    expect(jalankan(k, heal.p, { t: 'pakai', item: 'kue_lapis', uid }).ev).toEqual([{ t: 'tolak', alasan: 'itemHabis' }]);
    expect(jalankan(k, p, { t: 'pakai', item: 'bangkit', uid }).ev).toEqual([{ t: 'tolak', alasan: 'sasaranTidakPingsan' }]);
    const pingsan = structuredClone(p);
    pingsan.tim[0]!.hp = 0;
    expect(jalankan(k, pingsan, { t: 'pakai', item: 'bangkit', uid }).p.tim[0]!.hp).toBeCloseTo(0.3);
    expect(jalankan(k, pingsan, { t: 'pakai', item: 'kue_lapis', uid }).ev).toEqual([{ t: 'tolak', alasan: 'sasaranPingsan' }]);
    expect(jalankan(k, p, { t: 'pakai', item: 'aki_kancil' }).ev).toEqual([{ t: 'tolak', alasan: 'dayaPenuh' }]);
    const lemah = { ...p, daya: 10 };
    expect(jalankan(k, lemah, { t: 'pakai', item: 'aki_kancil' }).p.daya).toBe(60);
    expect(jalankan(k, p, { t: 'pakai', item: 'peluru_api' }).ev).toEqual([{ t: 'tolak', alasan: 'hanyaDiBattle' }]);
  });

  it('reducer murni: state lama tidak berubah', () => {
    const p = mulaiEkspedisi(k, petualanganBaru(k, 'kancilo', 3), 1, 1).p;
    const snap = JSON.stringify(p);
    jalankan(k, p, { t: 'gerak', arah: 'kanan' });
    jalankan(k, p, { t: 'pindai' });
    expect(JSON.stringify(p)).toBe(snap);
  });
});

describe('Mesin battle: dukungan dungeon', () => {
  it('hpRasio dan sergap musuh', () => {
    const { state } = mulaiBattle({ seed: 3, pemain: [{ wujud: 'kancilo', level: 5, hpRasio: 0.25 }], musuh: [{ wujud: 'lampito', level: 5 }] }, k);
    const p0 = state.units.find((u) => u.id === 'p0')!;
    expect(p0.hp).toBe(Math.round(p0.hpMaks * 0.25));
    const { events } = mulaiBattle({ seed: 3, pemain: [{ wujud: 'kancilo', level: 20 }], musuh: [{ wujud: 'lampito', level: 5 }], sergap: 'musuh' }, k);
    expect(events).toContainEqual(expect.objectContaining({ t: 'gelombang', tim: 'musuh' }));
  });
});

describe('Tutorial aman, regen langkah, mata air bos', () => {
  it('lantai aman tidak memunculkan musuh yang unggul atas tim; lantai lain tidak disaring', () => {
    const tim = [{ uid: 'g1', wujud: 'kancilo', level: 5, exp: 0, hp: 1 }];
    const hindari = musuhPenghukum(k, tim);
    expect(hindari).toContain('lampito');
    expect(hindari).not.toContain('kancilo');
    const aman = k.dungeon.lapisan[0]!.lantai.flatMap((d, i) => (d.jenis === 'biasa' && d.aman ? [i + 1] : []));
    expect(aman.length).toBeGreaterThan(0);
    for (const n of aman)
      for (let seed = 1; seed <= 60; seed++)
        for (const m of buatLantai(k, seed, 1, n, { hindari }).musuh) for (const u of m.tim) expect(hindari, `lantai ${n} seed ${seed}`).not.toContain(u.wujud);
    const bebas = k.dungeon.lapisan[0]!.lantai.findIndex((d) => d.jenis === 'biasa' && !d.aman) + 1;
    const muncul = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) for (const m of buatLantai(k, seed, 1, bebas, { hindari }).musuh) for (const u of m.tim) muncul.add(u.wujud);
    expect([...muncul].some((w) => hindari.includes(w))).toBe(true);
  });

  it('HP pulih tiap langkah untuk yang sadar; yang pingsan tetap pingsan', () => {
    const l = lantaiTes(['######', '#....#', '######']);
    const p = diLantai(l, 1, 1, (q) => {
      q.tim[0]!.hp = 0.5;
      q.tim.push({ uid: 'g9', wujud: 'pausi', level: 5, exp: 0, hp: 0 });
    });
    const q = jalankan(k, p, { t: 'gerak', arah: 'kanan' }).p;
    expect(q.tim[0]!.hp).toBeCloseTo(0.5 + k.dungeon.rover.regenLangkah);
    expect(q.tim[1]!.hp).toBe(0);
  });

  it('lantai bos punya mata air: pulih penuh dan jadi titik simpan', () => {
    const l = buatLantai(k, 1, 1, k.dungeon.lapisan[0]!.lantai.length);
    expect(l.objek.map((o) => o.jenis)).toEqual(['rawat']);
    const p = diLantai(l, l.mulai.x, l.mulai.y, (q) => (q.tim[0]!.hp = 0.2));
    const r = jalankan(k, p, { t: 'rawat' });
    expect(r.ev).toEqual([{ t: 'rawat' }]);
    expect(r.p.tim[0]!.hp).toBe(1);
    expect(jalankan(k, diLantai(lantaiTes(['###', '#.#', '###']), 1, 1), { t: 'rawat' }).ev[0]).toEqual({ t: 'tolak', alasan: 'bukanRehat' });
  });
});

describe('Gate Fase 2: Lapisan 1 bisa dimainkan dari awal sampai bos', () => {
  it('bot pemain rata-rata (auto-battle) menamatkan bos dengan setiap starter', async () => {
    const { runBot } = await import('../../scripts/lib/botDungeon');
    const { buatRng } = await import('../../src/core/rng');
    const rng = buatRng(2026);
    const N = 12;
    for (const starter of k.dungeon.awal.pilihan) {
      const hasil = Array.from({ length: N }, () => runBot(k, rng, starter));
      const tamat = hasil.filter((h) => h.selesai).length;
      // Ambang longgar untuk N kecil; angka lengkap ada di `npm run sim:dungeon`.
      expect(tamat / N, `${starter}: ${tamat}/${N} tamat`).toBeGreaterThanOrEqual(0.75);
      for (const h of hasil) expect(h.seri, 'battle tidak boleh buntu').toBe(0);
    }
  }, 60_000);
});
