import { describe, expect, it } from 'vitest';
import { mulaiBattle, opsiSkill, perintahOtomatis, terapkan } from '../../src/core/battle/engine';
import { bangunAntrian, pratinjauGiliran, terapkanGoyah, terapkanNyalip } from '../../src/core/battle/giliran';
import { statEfektif } from '../../src/core/battle/damage';
import { buatRng } from '../../src/core/rng';
import type { BattleState, Perintah } from '../../src/core/battle/types';
import { ada, battle, jalan, k, paksaGiliran, setStat, setup, unit } from './helper';

/** Jalankan battle sampai selesai dengan auto-battle di kedua sisi. */
function mainkanSampaiSelesai(s: BattleState, maks = 2000): { state: BattleState; langkah: number } {
  let st = s;
  let langkah = 0;
  while (st.fase !== 'selesai' && langkah < maks) {
    const p = perintahOtomatis(st, k) ?? ({ jenis: 'skill', pelaku: st.giliran!.unit, skill: 'seruduk' } as Perintah);
    const r = terapkan(st, p, k);
    expect(ada(r.events, 'tolak')).toEqual([]);
    st = r.state;
    langkah += 1;
  }
  return { state: st, langkah };
}

describe('Reducer murni & determinisme', () => {
  it('state lama tidak berubah dan hasil sama untuk input sama', () => {
    const { state } = battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']);
    const snap = JSON.stringify(state);
    const p = perintahOtomatis(state, k)!;
    const r1 = jalan(state, p);
    expect(JSON.stringify(state)).toBe(snap);
    const r2 = jalan(state, p);
    expect(r2).toEqual(r1);
  });

  it('battle berhenti menunggu perintah pemain di awal', () => {
    const { state, events } = battle(['kancilo'], ['kafano']);
    expect(state.fase).toBe('perintah');
    expect(unit(state, state.giliran!.unit).tim).toBe('pemain');
    expect(ada(events, 'menunggu')).toHaveLength(1);
  });

  it('perintah untuk unit yang bukan gilirannya ditolak tanpa mengubah state', () => {
    const { state } = battle(['kancilo', 'lampito'], ['kafano']);
    const lain = state.units.find((u) => u.tim === 'pemain' && u.id !== state.giliran!.unit)!;
    const r = jalan(state, { jenis: 'bertahan', pelaku: lain.id });
    expect(r.state).toBe(state);
    expect(r.events[0]).toEqual({ t: 'tolak', alasan: 'bukan_giliran_unit_ini' });
  });

  it('save di tengah battle (JSON) lalu dilanjutkan memberi hasil identik', () => {
    let s = battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi'], { seed: 99 }).state;
    for (let i = 0; i < 5 && s.fase !== 'selesai'; i++) s = jalan(s, perintahOtomatis(s, k)!).state;
    const disimpan: BattleState = JSON.parse(JSON.stringify(s));
    const a = mainkanSampaiSelesai(s).state;
    const b = mainkanSampaiSelesai(disimpan).state;
    expect(b).toEqual(a);
  });
});

describe('Garis Giliran', () => {
  it('urutan putaran sesuai Cepat efektif (menurun)', () => {
    const { state } = battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']);
    const antrian = bangunAntrian(k, structuredClone(state), false);
    const cepat = antrian.map((e) => statEfektif(k, unit(state, e.unit), 'cepat'));
    for (let i = 1; i < cepat.length; i++) expect(cepat[i - 1]!).toBeGreaterThanOrEqual(cepat[i]!);
  });

  it('pratinjau menampilkan 8 aksi, dimulai dari yang sedang bertindak', () => {
    const { state } = battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']);
    const p = pratinjauGiliran(k, state, 8);
    expect(p).toHaveLength(8);
    expect(p[0]!.sekarang).toBe(true);
    expect(p[0]!.unit).toBe(state.giliran!.unit);
  });

  it('Lambat menurunkan posisi di putaran berikutnya', () => {
    let s = battle(['kancilo'], ['kafano']).state;
    const cepatAwal = statEfektif(k, unit(s, 'p0'), 'cepat');
    s = setStat(s, 'p0', { status: [{ id: 'lambat', sisa: 3 }] });
    expect(statEfektif(k, unit(s, 'p0'), 'cepat')).toBeCloseTo(cepatAwal * 0.7);
  });

  it('Goyah: mundur 2 langkah; sisa langkah dibawa ke putaran berikutnya', () => {
    const s = structuredClone(battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']).state);
    s.antrian = ['p0', 'p1', 'p2', 'm0'].map((unit) => ({ unit, gelombang: false }));
    terapkanGoyah(s, unit(s, 'p0'), 2);
    expect(s.antrian.map((e) => e.unit)).toEqual(['p1', 'p2', 'p0', 'm0']);
    terapkanGoyah(s, unit(s, 'p0'), 2);
    expect(s.antrian.map((e) => e.unit)).toEqual(['p1', 'p2', 'm0', 'p0']);
    expect(unit(s, 'p0').mundurBerikut).toBe(1);
    terapkanGoyah(s, unit(s, 'm1'), 2); // tidak punya giliran tersisa
    expect(unit(s, 'm1').mundurBerikut).toBe(2);
  });

  it('Sela: pelaku menyalip tepat sebelum giliran target berikutnya, dipinjam dari putaran depan', () => {
    const s = structuredClone(battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']).state);
    s.antrian = ['m0', 'p1', 'm1'].map((unit) => ({ unit, gelombang: false }));
    expect(terapkanNyalip(s, unit(s, 'p0'), unit(s, 'm1'))).toBe(true);
    expect(s.antrian.map((e) => e.unit)).toEqual(['m0', 'p1', 'p0', 'm1']);
    expect(unit(s, 'p0').utangGiliran).toBe(true);
    // Putaran berikutnya: p0 tidak mendapat giliran (sudah dipinjam).
    const berikut = bangunAntrian(k, s, true);
    expect(berikut.map((e) => e.unit)).not.toContain('p0');
    expect(unit(s, 'p0').utangGiliran).toBe(false);
  });

  it('Sela ke target yang sudah bertindak: pelaku mendahuluinya di putaran berikutnya', () => {
    const s = structuredClone(battle(['kancilo', 'lampito', 'pausi'], ['kafano', 'bemoni', 'kunangi']).state);
    s.antrian = [];
    // Buat m0 sangat cepat dan p2 sangat lambat.
    unit(s, 'm0').cepat = 999;
    unit(s, 'p2').cepat = 1;
    terapkanNyalip(s, unit(s, 'p2'), unit(s, 'm0'));
    const berikut = bangunAntrian(k, s, true).map((e) => e.unit);
    expect(berikut.indexOf('p2')).toBe(berikut.indexOf('m0') - 1);
  });
});

describe('Semangat', () => {
  it('awal giliran +3, maksimal 10', () => {
    let s = battle(['bemoni'], ['kafano']).state;
    const id = s.giliran!.unit;
    expect(unit(s, id).semangat).toBe(3);
    s = setStat(s, id, { semangat: 9 });
    for (let i = 0; i < 20; i++) {
      const r = jalan(s, { jenis: 'bertahan', pelaku: s.giliran!.unit });
      s = r.state;
      if (s.fase === 'selesai') break;
      if (s.giliran?.unit === id && !s.giliran.gelombang) break;
    }
    expect(unit(s, id).semangat).toBe(10);
  });

  it('Seruduk gratis dan memberi +1 Semangat', () => {
    let s = battle(['bemoni'], ['kafano']).state;
    s = setStat(s, 'p0', { semangat: 4 });
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    const ev = ada(r.events, 'semangat').filter((e) => e.unit === 'p0');
    expect(ev[0]).toMatchObject({ jumlah: 1, nilai: 5 });
  });

  it('Tunas mendapat diskon −1 Semangat untuk semua skill', () => {
    let s = battle(['lampito'], ['kafano']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 10 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'sembur_bara', target: 'm0' });
    expect(ada(r.events, 'semangat').find((e) => e.unit === 'p0')).toMatchObject({ jumlah: -4, nilai: 6 });
  });

  it('memaksakan diri: kekurangan Semangat dibayar 8% HP maks per poin', () => {
    let s = battle(['pausi', 'kancilo'], ['kafano']).state;
    const hpMaks = unit(s, 'p0').hpMaks;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 1 }), 'p0');
    const opsi = opsiSkill(s, k).find((o) => o.id === 'embun_segar')!;
    expect(opsi.biaya).toBe(3);
    expect(opsi.biayaHp).toBe(Math.ceil(2 * 0.08 * hpMaks));
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'embun_segar', target: 'p1' });
    expect(ada(r.events, 'paksa')[0]).toMatchObject({ unit: 'p0', hp: hpMaks - Math.ceil(2 * 0.08 * hpMaks) });
  });

  it('memaksakan diri ditolak kalau HP tidak cukup', () => {
    let s = battle(['pausi'], ['kafano']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 0, hp: 5 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'embun_segar', target: 'p0' });
    expect(r.events[0]).toEqual({ t: 'tolak', alasan: 'hp_tidak_cukup' });
  });
});

describe('Tempo: Gelombang & Goyah', () => {
  it('mengenai kelemahan memberi Gelombang: aksi tambahan langsung, tanpa isi Semangat', () => {
    let s = battle(['pausi', 'kancilo'], ['lampito', 'bemoni']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 5 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'cipratan', target: 'm0' });
    expect(ada(r.events, 'gelombang')).toEqual([{ t: 'gelombang', tim: 'pemain', unit: 'p0' }]);
    expect(r.state.giliran).toEqual({ unit: 'p0', gelombang: true });
    expect(unit(r.state, 'p0').semangat).toBe(4); // 5 − 1 (cipratan), tanpa +3
  });

  it('Gelombang maksimal 1 per tim per putaran', () => {
    let s = battle(['pausi', 'kancilo'], ['lampito', 'bemoni']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 5 }), 'p0');
    const r1 = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'cipratan', target: 'm0' });
    const r2 = jalan(r1.state, { jenis: 'skill', pelaku: 'p0', skill: 'cipratan', target: 'm0' });
    expect(ada(r2.events, 'gelombang').filter((e) => e.tim === 'pemain')).toHaveLength(0);
  });

  it('serangan yang ditahan membuat penyerang Goyah', () => {
    let s = battle(['lampito', 'kancilo'], ['pausi', 'bemoni']).state;
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'percik', target: 'm0' });
    expect(ada(r.events, 'goyah')).toContainEqual({ t: 'goyah', unit: 'p0' });
  });
});

describe('Resonansi lewat engine', () => {
  it('Air lalu Petir ke target yang sama dalam satu putaran memicu Kejut', () => {
    let s = battle(['bemoni', 'kancilo'], ['kafano', 'kunangi']).state;
    s = paksaGiliran(s, 'p0');
    s.resonansiPutaran = { m0: { pemain: ['air'], musuh: [], sudah: false } };
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'setrum', target: 'm0' });
    expect(ada(r.events, 'resonansi')[0]).toMatchObject({ id: 'kejut', target: 'm0', tim: 'pemain' });
    expect(ada(r.events, 'gelombang')).toHaveLength(1);
  });

  it('satu target hanya kena satu Resonansi per putaran', () => {
    let s = battle(['bemoni', 'kancilo'], ['kafano', 'kunangi']).state;
    s = paksaGiliran(s, 'p0');
    s.resonansiPutaran = { m0: { pemain: ['air'], musuh: [], sudah: true } };
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'setrum', target: 'm0' });
    // Hanya lihat aksi p0 (sebelum giliran berikutnya dimulai).
    const aksiP0 = r.events.slice(0, r.events.findIndex((e, i) => i > 0 && e.t === 'giliran'));
    expect(ada(aksiP0, 'resonansi')).toHaveLength(0);
  });

  it('elemen dari tim lawan tidak digabung', () => {
    let s = battle(['bemoni', 'kancilo'], ['kafano', 'kunangi']).state;
    s = paksaGiliran(s, 'p0');
    s.resonansiPutaran = { m0: { pemain: [], musuh: ['air'], sudah: false } };
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'setrum', target: 'm0' });
    // Hanya lihat aksi p0 (sebelum giliran berikutnya dimulai).
    const aksiP0 = r.events.slice(0, r.events.findIndex((e, i) => i > 0 && e.t === 'giliran'));
    expect(ada(aksiP0, 'resonansi')).toHaveLength(0);
  });

  it('Gerhana: damage ×2 dan mengabaikan Tahan', () => {
    let s = battle(['kafano', 'kancilo'], [{ wujud: 'bemoni', level: 30 }]).state;
    s = paksaGiliran(setStat(s, 'm0', { hp: 9999, hpMaks: 9999 }), 'p0');
    const biasa = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'cakar_gelap', target: 'm0' });
    const s2 = structuredClone(s);
    s2.resonansiPutaran = { m0: { pemain: ['cahaya'], musuh: [], sudah: false } };
    const gerhana = jalan(s2, { jenis: 'skill', pelaku: 'p0', skill: 'cakar_gelap', target: 'm0' });
    expect(ada(gerhana.events, 'resonansi')[0]?.id).toBe('gerhana');
    const d1 = ada(biasa.events, 'damage').find((e) => e.target === 'm0')!.jumlah;
    const d2 = ada(gerhana.events, 'damage').find((e) => e.target === 'm0')!.jumlah;
    expect(d2).toBeGreaterThan(d1 * 2);
  });

  it('Mekar memulihkan tim, Fotosintesis menambah Semangat tim', () => {
    let s = battle(['kancilo', 'pausi'], ['kafano', 'kunangi']).state;
    s = paksaGiliran(setStat(setStat(s, 'p1', { hp: 10 }), 'p0', { semangat: 5 }), 'p0');
    s.resonansiPutaran = { m0: { pemain: ['air'], musuh: [], sudah: false } };
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'cambuk_akar', target: 'm0' });
    expect(ada(r.events, 'resonansi')[0]?.id).toBe('mekar');
    expect(ada(r.events, 'heal').some((e) => e.target === 'p1' && e.jumlah > 0)).toBe(true);
  });
});

describe('Balas (kuda-kuda)', () => {
  it('serangan pertama dibalas otomatis + efek, kuda-kuda habis setelahnya', () => {
    let s = battle(['lampito', 'kancilo'], ['kancilo', 'pausi']).state;
    s = setStat(s, 'm0', { kuda: { skill: 'duri_semak', reduksi: 0 }, hp: 999, hpMaks: 999 });
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    expect(ada(r.events, 'balas')).toContainEqual({ t: 'balas', unit: 'm0', target: 'p0', skill: 'duri_semak' });
    expect(ada(r.events, 'status')).toContainEqual({ t: 'status', target: 'p0', status: 'racun', aktif: true });
    expect(ada(r.events, 'damage').some((e) => e.target === 'p0' && e.jenis === 'balas')).toBe(true);
  });

  it('Cermin Cahaya memantulkan 50% damage', () => {
    let s = battle(['lampito', 'kancilo'], ['kunangi', 'pausi']).state;
    s = setStat(s, 'm0', { kuda: { skill: 'cermin_cahaya', reduksi: 0 }, hp: 999, hpMaks: 999 });
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    const kena = ada(r.events, 'damage').find((e) => e.target === 'm0')!.jumlah;
    const pantul = ada(r.events, 'damage').find((e) => e.jenis === 'pantul')!;
    expect(pantul.target).toBe('p0');
    expect(pantul.jumlah).toBe(Math.max(1, Math.round(kena * 0.5)));
  });

  it('Pusaran Tameng mengurangi damage 30%', () => {
    let s = battle(['lampito', 'kancilo'], ['pausi']).state;
    s = setStat(s, 'm0', { hp: 999, hpMaks: 999 });
    s = paksaGiliran(s, 'p0');
    const biasa = ada(jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' }).events, 'damage')[0]!.jumlah;
    const dgnKuda = setStat(s, 'm0', { kuda: { skill: 'pusaran_tameng', reduksi: 0.3 } });
    const kurang = ada(jalan(dgnKuda, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' }).events, 'damage')[0]!.jumlah;
    expect(kurang).toBeLessThan(biasa);
    expect(kurang).toBeCloseTo(biasa * 0.7, -1);
  });
});

describe('Hampa: Retakan & Pecah', () => {
  it('elemen cocok memecah ikon; semua pecah → Pecah, kehilangan giliran, damage ×1,5, lalu pulih', () => {
    let s = battle(['pausi', 'kancilo'], [{ wujud: 'lampito', level: 10, hampa: true, retakan: ['air'] }]).state;
    s = setStat(s, 'm0', { hp: 999, hpMaks: 999 });
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'cipratan', target: 'm0' });
    expect(ada(r.events, 'retak')[0]).toMatchObject({ target: 'm0', elemen: 'air', sisa: 0 });
    expect(ada(r.events, 'pecah')).toHaveLength(1);
    // Mainkan terus sampai m0 kehilangan giliran karena Pecah.
    let st = r.state;
    const semua = [...r.events];
    for (let i = 0; i < 30 && st.fase !== 'selesai'; i++) {
      const rr = jalan(st, { jenis: 'bertahan', pelaku: st.giliran!.unit });
      semua.push(...rr.events);
      st = rr.state;
      if (semua.some((e) => e.t === 'pulihRetakan')) break;
    }
    expect(semua).toContainEqual({ t: 'lewatGiliran', unit: 'm0', sebab: 'pecah' });
    expect(semua).toContainEqual({ t: 'pulihRetakan', target: 'm0' });
    expect(unit(st, 'm0').retakan).toEqual(['air']);
  });
});

describe('Target, perisai, kebal, status', () => {
  it('target otomatis pindah kalau target awal sudah pingsan', () => {
    let s = battle(['kancilo'], ['kafano', 'bemoni', 'kunangi']).state;
    s = paksaGiliran(setStat(s, 'm1', { pingsan: true, hp: 0 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm1' });
    const t = ada(r.events, 'skill')[0]!.target[0];
    expect(['m0', 'm2']).toContain(t);
  });

  it('perisai menyerap damage lebih dulu', () => {
    let s = battle(['lampito'], ['bemoni']).state;
    s = paksaGiliran(setStat(s, 'm0', { perisai: 500, hp: 100 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    const d = ada(r.events, 'damage')[0]!;
    expect(d.jumlah).toBe(0);
    expect(d.diserapPerisai).toBeGreaterThan(0);
  });

  it('Selubung Malam: kebal satu serangan', () => {
    let s = battle(['lampito'], ['bemoni']).state;
    s = paksaGiliran(setStat(s, 'm0', { kebal: true }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    expect(ada(r.events, 'kebal')).toHaveLength(1);
    expect(ada(r.events, 'damage').filter((e) => e.target === 'm0')).toHaveLength(0);
    expect(unit(r.state, 'm0').kebal).toBe(false);
  });

  it('Racun: −10% HP maks di awal giliran pemiliknya', () => {
    let s = battle(['bemoni'], ['kafano']).state;
    const id = s.giliran!.unit;
    s = setStat(s, id, { status: [{ id: 'racun', sisa: 3 }], hp: 100, hpMaks: 200 });
    let ditemukan = false;
    for (let i = 0; i < 10 && !ditemukan; i++) {
      const r = jalan(s, { jenis: 'bertahan', pelaku: s.giliran!.unit });
      ditemukan = r.events.some((e) => e.t === 'damage' && e.target === id && e.jenis === 'status' && e.jumlah === 20);
      s = r.state;
    }
    expect(ditemukan).toBe(true);
  });

  it('buff ke diri sendiri berlaku penuh 3 giliran berikutnya', () => {
    let s = battle(['lampito', 'kancilo'], ['bemoni']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 10 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'api_unggun' });
    const m = unit(r.state, 'p0').mod.find((x) => x.stat === 'kuat');
    // Jika giliran p0 sudah berakhir, sisanya tepat 3.
    expect(m?.sisa).toBe(3);
  });
});

describe('Bos: telegraf jurus pamungkas', () => {
  it('pamungkas selalu diumumkan satu giliran sebelumnya', () => {
    let s = mulaiBattle(setup(['pausi', 'kancilo', 'bemoni'], [{ wujud: 'gerobak_hampa', level: 10 }], { seed: 5 }), k).state;
    const semua = [];
    for (let i = 0; i < 300 && s.fase !== 'selesai'; i++) {
      const r = jalan(s, { jenis: 'bertahan', pelaku: s.giliran!.unit });
      semua.push(...r.events);
      s = r.state;
    }
    const iTel = semua.findIndex((e) => e.t === 'telegraf');
    expect(iTel).toBeGreaterThanOrEqual(0);
    const iPakai = semua.findIndex((e, i) => i > iTel && e.t === 'skill' && e.skill === 'telan_kenangan');
    expect(iPakai).toBeGreaterThan(iTel);
    // Di antaranya ada giliran unit lain.
    expect(semua.slice(iTel, iPakai).some((e) => e.t === 'giliran' && e.unit !== 'm0')).toBe(true);
  });

  it('Sela membatalkan jurus yang sedang disiapkan', () => {
    let s = mulaiBattle(setup(['pausi', 'kancilo'], [{ wujud: 'gerobak_hampa', level: 10 }]), k).state;
    s = setStat(s, 'm0', { menyiapkan: { skill: 'telan_kenangan', target: null } });
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'tembak_rintik', target: 'm0' });
    expect(ada(r.events, 'batal')).toContainEqual({ t: 'batal', unit: 'm0', skill: 'telan_kenangan' });
    expect(ada(r.events, 'nyalip')).toHaveLength(1);
  });
});

describe('Perintah Penjaga, item, tukar', () => {
  it('Semangati: +2 Semangat, tidak memakai giliran, sekali per putaran', () => {
    let s = battle(['bemoni', 'kancilo'], ['kafano']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 2 }), 'p0');
    const r1 = jalan(s, { jenis: 'penjaga', aksi: 'semangati', target: 'p0' });
    expect(unit(r1.state, 'p0').semangat).toBe(4);
    expect(r1.state.giliran?.unit).toBe('p0');
    const r2 = jalan(r1.state, { jenis: 'penjaga', aksi: 'semangati', target: 'p0' });
    expect(r2.events[0]).toEqual({ t: 'tolak', alasan: 'perintah_penjaga_sudah_dipakai' });
  });

  it('item dari tas berkurang dan habis', () => {
    let s = battle(['bemoni'], ['kafano'], { tas: { kue_lapis: 1 } }).state;
    s = paksaGiliran(setStat(s, 'p0', { hp: 10 }), 'p0');
    const r = jalan(s, { jenis: 'penjaga', aksi: 'item', item: 'kue_lapis', target: 'p0' });
    expect(r.state.tas.kue_lapis).toBe(0);
    expect(ada(r.events, 'heal')[0]!.jumlah).toBeGreaterThan(0);
    const r2 = jalan({ ...r.state, perintahPenjagaDipakai: false }, { jenis: 'penjaga', aksi: 'item', item: 'kue_lapis', target: 'p0' });
    expect(r2.events[0]).toEqual({ t: 'tolak', alasan: 'item_habis' });
  });

  it('Peluru elemen dari Meriam Rover bisa memicu kelemahan & Gelombang', () => {
    let s = battle(['bemoni', 'kancilo'], ['lampito'], { tas: { peluru_air: 1 } }).state;
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'penjaga', aksi: 'item', item: 'peluru_air', target: 'm0' });
    expect(ada(r.events, 'damage')[0]).toMatchObject({ target: 'm0', efektivitas: 'unggul', jenis: 'meriam' });
    expect(ada(r.events, 'gelombang')).toHaveLength(1);
  });

  it('Bangkit menghidupkan Gema yang pingsan', () => {
    let s = battle(['bemoni', 'kancilo'], ['kafano'], { tas: { bangkit: 1 } }).state;
    s = paksaGiliran(setStat(s, 'p1', { pingsan: true, hp: 0 }), 'p0');
    const r = jalan(s, { jenis: 'penjaga', aksi: 'item', item: 'bangkit', target: 'p1' });
    expect(unit(r.state, 'p1').pingsan).toBe(false);
    expect(unit(r.state, 'p1').hp).toBe(Math.round(unit(s, 'p1').hpMaks * 0.3));
  });

  it('Tukar: cadangan masuk ke slot yang sama', () => {
    let s = battle(['bemoni', 'kancilo', 'pausi', 'kunangi'], ['kafano']).state;
    s = paksaGiliran(s, 'p0');
    const r = jalan(s, { jenis: 'tukar', pelaku: 'p0', cadangan: 'p3' });
    expect(unit(r.state, 'p3').slot).toBe(0);
    expect(unit(r.state, 'p0').slot).toBe(-1);
  });

  it('Panggil Teman: yang masuk langsung bertindak', () => {
    let s = battle(['bemoni', 'kancilo', 'pausi', 'kunangi'], ['kafano']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 5 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'panggil_teman', target: 'p3' });
    expect(r.state.giliran?.unit).toBe('p3');
  });

  it('Gema di arena yang pingsan langsung diganti cadangan', () => {
    let s = battle(['lampito', 'kancilo'], ['pausi', 'kafano', 'bemoni', 'kunangi']).state;
    s = paksaGiliran(setStat(s, 'm0', { hp: 1 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    expect(ada(r.events, 'masuk')).toContainEqual({ t: 'masuk', unit: 'm3', menggantikan: 'm0', slot: 0 });
  });
});

describe('Simulasi penuh', () => {
  const ids = ['kancilo', 'lampito', 'pausi', 'kunangi', 'kafano', 'bemoni'];
  it('300 battle acak selesai tanpa error dan dalam batas putaran', () => {
    const rng = buatRng(2026);
    let menangPemain = 0;
    for (let i = 0; i < 300; i++) {
      const tim = () => Array.from({ length: 3 }, () => ({ wujud: rng.pick(ids), level: rng.int(5, 15), hampa: rng.chance(0.2) }));
      const s = mulaiBattle({ seed: rng.int(0, 1e9), pemain: tim(), musuh: tim() }, k).state;
      const hasil = mainkanSampaiSelesai(s).state;
      expect(hasil.fase).toBe('selesai');
      expect(hasil.putaran).toBeLessThanOrEqual(k.aturan.battle.batasPutaran);
      if (hasil.pemenang === 'pemain') menangPemain += 1;
    }
    expect(menangPemain).toBeGreaterThan(0);
  });

  it('battle bos bisa diselesaikan', () => {
    const s = mulaiBattle(setup(['pausi', 'kancilo', 'bemoni'], [{ wujud: 'gerobak_hampa', level: 10 }], { seed: 77 }), k).state;
    expect(mainkanSampaiSelesai(s).state.fase).toBe('selesai');
  });
});

describe('Regresi hasil code review', () => {
  it('penyerang yang tumbang oleh Balas tidak lanjut mengenai target lain', () => {
    let s = battle([{ wujud: 'kunangi', level: 10, skill: ['puting_beliung'] }, 'pausi'], ['kancilo', 'pausi']).state;
    s = setStat(s, 'm0', { kuda: { skill: 'duri_semak', reduksi: 0 }, hp: 999, hpMaks: 999 });
    s = setStat(s, 'm1', { hp: 999, hpMaks: 999 });
    s = paksaGiliran(setStat(s, 'p0', { semangat: 10, hp: 1 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'puting_beliung' });
    expect(unit(r.state, 'p0').pingsan).toBe(true);
    const keM1 = ada(r.events, 'damage').filter((e) => e.target === 'm1' && e.sumber === 'p0');
    expect(keM1).toHaveLength(0);
  });

  it('Sela dari pelaku yang tumbang oleh Balas tidak menyalip; data giliran lama dibersihkan', () => {
    let s = battle(['lampito', 'kancilo'], ['kancilo', 'pausi']).state;
    s = setStat(s, 'm0', { kuda: { skill: 'duri_semak', reduksi: 0 }, hp: 999, hpMaks: 999 });
    s = paksaGiliran(setStat(s, 'p1', { semangat: 10, hp: 1, mundurBerikut: 2, kebal: false }), 'p1');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p1', skill: 'tunas_kilat', target: 'm0' });
    const p1 = unit(r.state, 'p1');
    expect(p1.pingsan).toBe(true);
    expect(ada(r.events, 'nyalip')).toHaveLength(0);
    expect(p1.utangGiliran).toBe(false);
    expect(p1.mundurBerikut).toBe(0);
    expect(r.state.nyalip.some((n) => n.unit === 'p1')).toBe(false);
  });

  it('Gema yang Pecah kehilangan aksi Gelombang, hukumannya tetap untuk giliran normal', () => {
    let s = battle(['lampito', 'kancilo'], ['bemoni', 'pausi']).state;
    s = paksaGiliran(s, 'p1');
    s = setStat(s, 'p0', { pecah: { lewati: true, habisAkhirPutaran: false } });
    s.antrian = [{ unit: 'p0', gelombang: true }, ...s.antrian.filter((e) => e.unit !== 'p0')];
    const r = jalan(s, { jenis: 'bertahan', pelaku: 'p1' });
    expect(ada(r.events, 'giliran')[0]).toEqual({ t: 'giliran', unit: 'p0', gelombang: true });
    expect(ada(r.events, 'lewatGiliran')[0]).toEqual({ t: 'lewatGiliran', unit: 'p0', sebab: 'pecah' });
    // Belum dipakai habis: giliran normal berikutnya tetap hilang.
    const p0 = unit(r.state, 'p0');
    expect(p0.pecah?.lewati || ada(r.events, 'lewatGiliran').filter((e) => e.unit === 'p0').length >= 2).toBe(true);
  });

  it('buff ke diri sendiri saat aksi Gelombang tidak mendapat bonus durasi', () => {
    let s = battle(['kancilo', 'pausi'], ['lampito', 'bemoni']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 10 }), 'p0');
    s.giliran = { unit: 'p0', gelombang: true };
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'langkah_kancil', target: 'm1' });
    const m = unit(r.state, 'p0').mod.find((x) => x.stat === 'cepat' && x.sumber.startsWith('p0'));
    expect(m?.sisa).toBe(2);
  });

  it('event Selubung membedakan dipasang (aktif) dan terpakai', () => {
    let s = battle(['kafano', 'kancilo'], ['bemoni']).state;
    s = paksaGiliran(setStat(s, 'p0', { semangat: 10 }), 'p0');
    const r = jalan(s, { jenis: 'skill', pelaku: 'p0', skill: 'selubung_malam', target: 'p1' });
    expect(ada(r.events, 'kebal')[0]).toEqual({ t: 'kebal', target: 'p1', aktif: true });
    let s2 = battle(['lampito'], ['bemoni']).state;
    s2 = paksaGiliran(setStat(s2, 'm0', { kebal: true }), 'p0');
    const r2 = jalan(s2, { jenis: 'skill', pelaku: 'p0', skill: 'seruduk', target: 'm0' });
    expect(ada(r2.events, 'kebal')[0]).toEqual({ t: 'kebal', target: 'm0', aktif: false });
  });
});

describe('Anti-buntu (Senyap merayap)', () => {
  it('heal penuh sampai putaran senyapPutaran, lalu melemah sampai nol', async () => {
    const { pengaliSenyap } = await import('../../src/core/battle/engine');
    const b = k.aturan.battle;
    expect(pengaliSenyap(k, 1)).toBe(1);
    expect(pengaliSenyap(k, b.senyapPutaran)).toBe(1);
    expect(pengaliSenyap(k, b.senyapPutaran + 1)).toBeCloseTo(1 - b.senyapTurun);
    expect(pengaliSenyap(k, b.senyapPutaran + Math.ceil(1 / b.senyapTurun))).toBe(0);
    expect(pengaliSenyap(k, b.batasPutaran)).toBe(0);
  });
  it('cermin dua penyembuh selesai jauh sebelum batas putaran', () => {
    let seri = 0;
    let putaran = 0;
    for (let i = 0; i < 40; i++) {
      let st = mulaiBattle({ seed: i + 1, pemain: [{ wujud: 'pausi', level: 5 }], musuh: [{ wujud: 'pausi', level: 5 }], kesulitan: 'normal' }, k).state;
      for (let j = 0; j < 4000 && st.fase !== 'selesai'; j++) st = terapkan(st, perintahOtomatis(st, k)!, k).state;
      if (st.pemenang === 'seri') seri += 1;
      putaran += st.putaran;
    }
    expect(seri).toBe(0);
    expect(putaran / 40).toBeLessThan(35);
  });
});
