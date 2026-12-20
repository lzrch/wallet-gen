/** Kriteria penerimaan Battle Feel (design/gdd/battle-feel.md, AC 1–14). */
import { describe, expect, it } from 'vitest';
import { mulaiBattle, perintahOtomatis, terapkan } from '../../src/core/battle/engine';
import type { BattleEvent } from '../../src/core/battle/types';
import { RASA, buatPenilai, durasi, durasiSinematik, hitstop, jumlahPartikel, kamera, tingkatDamage } from '../../src/ui/battle/rasa';
import { k } from './helper';

const dmg = (target: string, jumlah: number, efektivitas: 'unggul' | 'netral' | 'kalah' = 'netral'): BattleEvent => ({
  t: 'damage', sumber: 'p0', target, jumlah, elemen: 'api', efektivitas, hp: 0, diserapPerisai: 0, jenis: 'serangan',
});
const hp200 = () => 200;

describe('Battle Feel: rumus', () => {
  it('AC1 ambang tingkat damage netral', () => {
    expect([29, 30, 69, 70].map((n) => tingkatDamage(n, 200, 'netral'))).toEqual(['ringan', 'sedang', 'sedang', 'berat']);
  });
  it('AC2 unggul minimal sedang', () => expect(tingkatDamage(10, 200, 'unggul')).toBe('sedang'));
  it('AC3 Resisted maksimal sedang', () => expect(tingkatDamage(150, 200, 'kalah')).toBe('sedang'));
  it('AC4 batas nol tanpa NaN', () => {
    expect(tingkatDamage(0, 200, 'netral')).toBe('ringan');
    expect(tingkatDamage(50, 0, 'netral')).toBe('berat');
  });
  it('AC5 durasi per kecepatan, minimum 40 ms', () => {
    expect([1, 2, 4].map((v) => durasi('berat', v))).toEqual([520, 260, 130]);
    expect(durasi('ringan', 4)).toBe(65);
    expect(durasi('ringan', 99)).toBe(260); // kecepatan tidak sah → 1×
    expect(durasi('ringan', 4, { ...RASA, durasi: { ringan: 100, sedang: 1, berat: 1 } })).toBe(40);
  });
  it('AC6 hit-stop dibagi akar kecepatan', () => {
    expect([1, 2, 4].map((v) => Math.round(hitstop('sinematik', v)))).toEqual([160, 113, 80]);
    expect(hitstop('ringan', 1) + hitstop('sedang', 1)).toBe(0);
  });
  it('AC7 durasi sinematik', () => {
    expect([1, 2, 4].map((v) => Math.round(durasiSinematik(v)))).toEqual([1100, 688, 393]);
  });
  it('AC8 partikel dan batas 60', () => {
    expect(jumlahPartikel('berat', 'api', false)).toBe(21);
    expect(jumlahPartikel('berat', 'api', true)).toBe(10);
    expect(jumlahPartikel('sinematik', 'api', false, { ...RASA, partikel: { ringan: 1, sedang: 1, berat: 1, sinematik: 500 } })).toBe(60);
  });
  it('AC13 kurangi efek: tanpa getar & kilat, zoom lembut', () => {
    expect(kamera('sinematik', 1, true)).toMatchObject({ getar: 0, kilat: false, zoom: 1.05 });
    expect(kamera('sinematik', 1, false)).toMatchObject({ kilat: true, zoom: 1.12 });
    expect(kamera('berat', 2, false).ms).toBe(80);
  });
});

describe('Battle Feel: aturan sinematik', () => {
  it('AC9 dua Resonance berbeda dalam satu round: pertama sinematik, kedua berat', () => {
    const p = buatPenilai();
    const ev: BattleEvent[] = [
      { t: 'putaran', putaran: 1 },
      { t: 'giliran', unit: 'p0', gelombang: false },
      { t: 'resonansi', id: 'kobaran', target: 'm0', tim: 'pemain' },
      { t: 'giliran', unit: 'p1', gelombang: false },
      { t: 'resonansi', id: 'mekar', target: 'm1', tim: 'pemain' },
    ];
    const r = p.nilai(ev, hp200);
    expect([r[2], r[4]]).toEqual(['sinematik', 'berat']);
  });
  it('AC10 Resonance sama di round lain turun ke berat', () => {
    const p = buatPenilai();
    expect(p.nilai([{ t: 'putaran', putaran: 1 }, { t: 'resonansi', id: 'kejut', target: 'm0', tim: 'pemain' }], hp200)[1]).toBe('sinematik');
    expect(p.nilai([{ t: 'putaran', putaran: 2 }, { t: 'resonansi', id: 'kejut', target: 'm0', tim: 'pemain' }], hp200)[1]).toBe('berat');
    p.reset();
    expect(p.nilai([{ t: 'putaran', putaran: 1 }, { t: 'resonansi', id: 'kejut', target: 'm0', tim: 'pemain' }], hp200)[1]).toBe('sinematik');
  });
  it('AC11 Break tidak memakai anggaran round', () => {
    const p = buatPenilai();
    const r = p.nilai([
      { t: 'putaran', putaran: 1 },
      { t: 'giliran', unit: 'p0', gelombang: false },
      { t: 'pecah', target: 'm0' },
      { t: 'giliran', unit: 'p1', gelombang: false },
      { t: 'resonansi', id: 'gerhana', target: 'm0', tim: 'pemain' },
    ], hp200);
    expect([r[2], r[4]]).toEqual(['sinematik', 'sinematik']);
  });
  it('prioritas dalam satu aksi: Break mengalahkan Resonance', () => {
    const r = buatPenilai().nilai([{ t: 'resonansi', id: 'kaca', target: 'm0', tim: 'pemain' }, { t: 'pecah', target: 'm0' }], hp200);
    expect(r).toEqual(['berat', 'sinematik']);
  });
  it('Ultimate yang ditelegrafkan lalu dijalankan jadi sinematik; Interrupt yang membatalkannya juga', () => {
    const p = buatPenilai();
    const r1 = p.nilai([{ t: 'telegraf', unit: 'm0', skill: 'telan_kenangan', target: null, elemen: 'bayang' }], hp200);
    expect(r1[0]).toBe('berat');
    const r2 = p.nilai([{ t: 'putaran', putaran: 2 }, { t: 'skill', unit: 'm0', skill: 'telan_kenangan', target: ['p0'] }, dmg('p0', 90)], hp200);
    expect(r2[1]).toBe('sinematik');
    p.nilai([{ t: 'telegraf', unit: 'm0', skill: 'telan_kenangan', target: null, elemen: 'bayang' }], hp200);
    const r3 = p.nilai([{ t: 'putaran', putaran: 3 }, { t: 'batal', unit: 'm0', skill: 'telan_kenangan' }], hp200);
    expect(r3[1]).toBe('sinematik');
  });
  it('AC12 KO terakhir sinematik dan mengalahkan kandidat lain di aksi yang sama', () => {
    const r = buatPenilai().nilai([
      { t: 'pecah', target: 'm0' },
      dmg('m0', 300, 'unggul'),
      { t: 'pingsan', unit: 'm0' },
      { t: 'selesai', pemenang: 'pemain' },
    ], hp200);
    expect(r).toEqual(['berat', 'berat', 'sinematik', 'ringan']);
  });
  it('AC14: 40 auto-battle — setiap event dapat tingkat, tanpa error', () => {
    const tunas = ['kancilo', 'lampito', 'pausi', 'kunangi', 'kafano', 'bemoni'];
    const sah = new Set(['ringan', 'sedang', 'berat', 'sinematik']);
    let sinematik = 0;
    for (let i = 0; i < 40; i++) {
      const tim = (o: number) => [0, 1, 2].map((j) => ({ wujud: tunas[(i + o + j * 2) % 6]!, level: 10 }));
      let { state: s, events } = mulaiBattle({ seed: i + 1, pemain: tim(0), musuh: tim(1), kesulitan: 'normal' }, k);
      const p = buatPenilai();
      const hpMaks = (id: string) => s.units.find((u) => u.id === id)?.hpMaks ?? 0;
      let semua = p.nilai(events, hpMaks);
      let n = 0;
      while (s.fase !== 'selesai' && n++ < 500) {
        const r = terapkan(s, perintahOtomatis(s, k) ?? { jenis: 'skill', pelaku: s.giliran!.unit, skill: 'seruduk' }, k);
        s = r.state;
        const t = p.nilai(r.events, hpMaks);
        expect(t).toHaveLength(r.events.length);
        semua = semua.concat(t);
      }
      expect(semua.every((x) => sah.has(x))).toBe(true);
      sinematik += semua.filter((x) => x === 'sinematik').length;
    }
    expect(sinematik).toBeGreaterThan(0);
  });
});
