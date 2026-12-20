import { describe, expect, it } from 'vitest';
import { buatRng, gabungSeed } from '../../src/core/rng';
import { bangunKonten, MENTAH, periksaKonten } from '../../src/core/konten';
import { kamus, t } from '../../src/core/teks';
import { expBattle, expKeLevelBerikut, expUntukGema, loadoutBawaan, statDasar, statPadaLevel, tambahExp } from '../../src/core/gema/stat';
import { rumusDamage } from '../../src/core/battle/damage';
import { efektivitasTunggal, pengaliElemen } from '../../src/core/battle/elemen';
import { cariResonansi } from '../../src/core/battle/resonansi';
import { ELEMEN, type ElemenId } from '../../src/schemas';
import { k } from './helper';

describe('RNG ber-seed', () => {
  it('seed sama menghasilkan urutan sama', () => {
    const a = buatRng(42);
    const b = buatRng(42);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it('state bisa dilanjutkan', () => {
    const a = buatRng(7);
    a.next();
    a.next();
    const b = buatRng(a.state);
    expect(b.next()).toBe(a.next());
  });
  it('int() inklusif dan dalam batas', () => {
    const r = buatRng(1);
    const lihat = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const x = r.int(1, 6);
      expect(x).toBeGreaterThanOrEqual(1);
      expect(x).toBeLessThanOrEqual(6);
      lihat.add(x);
    }
    expect(lihat.size).toBe(6);
  });
  it('chance(0) dan chance(1) tidak memakai angka acak', () => {
    const r = buatRng(9);
    const s0 = r.state;
    expect(r.chance(0)).toBe(false);
    expect(r.chance(1)).toBe(true);
    expect(r.state).toBe(s0);
  });
  it('gabungSeed deterministik dan berbeda per lantai', () => {
    expect(gabungSeed(10, 1)).toBe(gabungSeed(10, 1));
    expect(gabungSeed(10, 1)).not.toBe(gabungSeed(10, 2));
  });
});

describe('Data & skema', () => {
  it('semua data lolos skema dan pemeriksaan silang', () => {
    expect(periksaKonten(bangunKonten(), kamus())).toEqual([]);
  });
  it('data rusak ditolak dengan pesan jelas', () => {
    const rusak = structuredClone(MENTAH) as { skill: { skill: { sm: number }[] } } & typeof MENTAH;
    rusak.skill.skill[0]!.sm = 99;
    expect(() => bangunKonten(rusak)).toThrow(/skill\.json/);
  });
  it('lingkaran 6 elemen dasar seimbang: tiap elemen unggul atas 2 dan kalah dari 2', () => {
    const dasar = ELEMEN.filter((e) => e !== 'cahaya' && e !== 'bayang');
    for (const e of dasar) {
      const unggul = dasar.filter((x) => efektivitasTunggal(k, e, x) === 'unggul');
      const kalah = dasar.filter((x) => efektivitasTunggal(k, e, x) === 'kalah');
      expect(unggul, e).toHaveLength(2);
      expect(kalah, e).toHaveLength(2);
    }
  });
  it('teks bahasa memakai parameter', () => {
    expect(t('log.damage', { target: 'Pausi', jumlah: 12 })).toBe('Pausi kena 12 damage.');
    expect(t('kunci.tidak.ada')).toBe('kunci.tidak.ada');
  });
});

describe('Elemen', () => {
  it('pengali 1,5 / 1,0 / 0,6', () => {
    expect(pengaliElemen(k, 'air', ['api']).pengali).toBe(1.5);
    expect(pengaliElemen(k, 'api', ['air']).pengali).toBe(0.6);
    expect(pengaliElemen(k, 'api', ['petir']).pengali).toBe(1);
  });
  it('Cahaya dan Bayang saling unggul', () => {
    expect(pengaliElemen(k, 'cahaya', ['bayang']).efektivitas).toBe('unggul');
    expect(pengaliElemen(k, 'bayang', ['cahaya']).efektivitas).toBe('unggul');
  });
  it('serangan tanpa elemen (Seruduk) selalu netral', () => {
    expect(pengaliElemen(k, null, ['api'])).toEqual({ pengali: 1, efektivitas: 'netral' });
  });
  it('Gema dua elemen: pengali dikalikan', () => {
    expect(pengaliElemen(k, 'air', ['api', 'tanah']).pengali).toBeCloseTo(2.25);
    expect(pengaliElemen(k, 'air', ['api', 'rimba']).pengali).toBeCloseTo(0.9);
  });
});

describe('Rumus damage', () => {
  it('sesuai GDD: Kuasa × Kuat/(Kuat+Tahan) × (1+L/20) × Elemen × Acak', () => {
    const d = rumusDamage({ kuasa: 40, kuat: 70, tahan: 40, level: 5, pengaliElemen: 1.5, acak: 1 });
    expect(d).toBeCloseTo(40 * (70 / 110) * 1.25 * 1.5);
  });
  it('Tahan 0 (Gerhana) memberi rasio penuh', () => {
    expect(rumusDamage({ kuasa: 100, kuat: 50, tahan: 0, level: 0, pengaliElemen: 1, acak: 1 })).toBe(100);
  });
});

describe('Resonansi', () => {
  const kasus: [ElemenId, ElemenId, string][] = [
    ['air', 'petir', 'kejut'],
    ['api', 'angin', 'badai_api'],
    ['api', 'rimba', 'kobaran'],
    ['air', 'tanah', 'lumpur'],
    ['tanah', 'api', 'kaca'],
    ['rimba', 'air', 'mekar'],
    ['angin', 'petir', 'topan_listrik'],
    ['cahaya', 'bayang', 'gerhana'],
    ['rimba', 'petir', 'fotosintesis'],
    ['tanah', 'angin', 'badai_pasir'],
    ['cahaya', 'api', 'suci'],
    ['bayang', 'air', 'kutuk'],
  ];
  it.each(kasus)('%s + %s = %s (dua arah)', (a, b, hasil) => {
    expect(cariResonansi(k, [a], b)).toBe(hasil);
    expect(cariResonansi(k, [b], a)).toBe(hasil);
  });
  it('elemen yang sama tidak memicu Resonansi', () => {
    expect(cariResonansi(k, ['api'], 'api')).toBeNull();
    expect(cariResonansi(k, [], 'api')).toBeNull();
  });
  it('pasangan tanpa Resonansi', () => {
    expect(cariResonansi(k, ['api'], 'air')).toBeNull();
  });
  it('prioritas: pasangan spesifik menang atas Suci/Kutuk', () => {
    expect(cariResonansi(k, ['cahaya', 'petir'], 'air')).toBe('kejut');
    expect(cariResonansi(k, ['bayang'], 'cahaya')).toBe('gerhana');
  });
  it('Suci menang atas Kutuk bila keduanya cocok tanpa pasangan spesifik', () => {
    // Cahaya + Bayang adalah Gerhana, jadi uji Suci vs Kutuk lewat dua wildcard terpisah.
    expect(cariResonansi(k, ['api'], 'cahaya')).toBe('suci');
    expect(cariResonansi(k, ['api'], 'bayang')).toBe('kutuk');
  });
});

describe('Stat, level, EXP', () => {
  const kancilo = k.wujud.get('kancilo')!;
  it('stat dasar Tunas: HP 40, anggaran 160 dibagi per peran + geser', () => {
    const d = statDasar(k, kancilo);
    expect(d.hpMaks).toBe(40);
    expect(d.kuat + d.tahan + d.fokus + d.cepat).toBeCloseTo(160);
    expect(d.cepat).toBeCloseTo((160 * 33) / 100);
  });
  it('HP(L) = HP dasar × (3 + L/5); Stat(L) = dasar × (1 + L/20)', () => {
    const l10 = statPadaLevel(k, kancilo, 10);
    expect(l10.hpMaks).toBe(Math.round(40 * 5));
    expect(l10.cepat).toBe(Math.round(((160 * 33) / 100) * 1.5));
    const w = statPadaLevel(k, kancilo, 10, 0.25);
    expect(w.hpMaks).toBe(Math.round(40 * 5 * 1.25));
  });
  it('EXP ke level berikutnya = 20 × L^1,6', () => {
    expect(expKeLevelBerikut(k, 1)).toBe(20);
    expect(expKeLevelBerikut(k, 10)).toBe(Math.round(20 * Math.pow(10, 1.6)));
  });
  it('EXP battle: level musuh × 8, Elite ×1,5, bos ×3', () => {
    expect(expBattle(k, [{ level: 5 }, { level: 5, elite: true }, { level: 10, bos: true }])).toBe(40 + 60 + 240);
  });
  it('cadangan ×0,6 dan kejar ketinggalan ×1,5', () => {
    expect(expUntukGema(k, 100, { level: 10, rataTim: 10, cadangan: true })).toBe(60);
    expect(expUntukGema(k, 100, { level: 5, rataTim: 10, cadangan: false })).toBe(150);
  });
  it('naik level 1 → 10 butuh sekitar 20–25 battle setara', () => {
    let lv = 1;
    let exp = 0;
    let battle = 0;
    while (lv < 10) {
      // Lawan 3 musuh selevel tim; tiap Gema aktif menerima EXP penuh.
      const r = tambahExp(k, lv, exp, expBattle(k, [{ level: lv }, { level: lv }, { level: lv }]));
      lv = r.level;
      exp = r.exp;
      battle += 1;
    }
    expect(battle).toBeGreaterThanOrEqual(18);
    expect(battle).toBeLessThanOrEqual(27);
  });
  it('loadout bawaan = 4 skill paling baru (khas terpisah)', () => {
    expect(loadoutBawaan(kancilo, 10)).toEqual(['tunas_kilat', 'sari_bunga', 'duri_semak', 'spora_racun']);
    expect(loadoutBawaan(kancilo, 1)).toEqual(['cambuk_akar']);
  });
});
