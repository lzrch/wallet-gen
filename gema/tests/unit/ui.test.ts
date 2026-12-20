/**
 * Tes lapisan tampilan yang murni (tanpa DOM/Phaser): model tampilan battle,
 * skala piksel bulat, setup Mode Uji, sprite prosedural, dan kelengkapan teks.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mulaiBattle, perintahOtomatis, terapkan } from '../../src/core/battle/engine';
import { musuhAcak, setupDariUji } from '../../src/core/battle/setup';
import { kamus } from '../../src/core/teks';
import { rgbaSprite } from '../../src/grafis/piksel';
import { hitungUkuran } from '../../src/scenes/skala';
import { modelDari, terapkanEvent } from '../../src/ui/battle/model';
import { k } from './helper';

const OPSI = { seed: 99, kesulitan: 'normal' as const, taktikBawaan: 'serang_habis' as const };

describe('Skala piksel bulat', () => {
  const kasus: [string, number, number, number][] = [
    ['Pixel 7 portrait', 412, 400, 2.625],
    ['iPhone 14 portrait', 390, 380, 3],
    ['HP landscape', 844, 300, 3],
    ['Laptop', 936, 706, 1],
    ['Laptop retina', 936, 706, 2],
    ['Layar mungil', 200, 100, 1],
  ];
  for (const [nama, w, h, dpr] of kasus) {
    it(`${nama}: tiap piksel game = bilangan bulat piksel fisik, muat di wadah`, () => {
      const u = hitungUkuran(w, h, dpr);
      expect(Number.isInteger(u.skala)).toBe(true);
      expect(u.skala).toBeGreaterThanOrEqual(1);
      expect(u.zoom * dpr).toBeCloseTo(u.skala, 10);
      // Ukuran canvas di layar (piksel fisik) tidak melebihi wadah.
      expect(u.w * u.skala).toBeLessThanOrEqual(Math.floor(w * dpr));
      expect(u.h * u.skala).toBeLessThanOrEqual(Math.floor(h * dpr));
      // Sisa yang tidak terisi kurang dari satu piksel game.
      expect(Math.floor(w * dpr) - u.w * u.skala).toBeLessThan(u.skala);
    });
  }
  it('resolusi internal tetap rendah (pixel art)', () => {
    const u = hitungUkuran(1920, 1080, 2);
    expect(u.w).toBeLessThan(600);
    expect(u.h).toBeLessThan(400);
  });
});

describe('Setup Mode Uji', () => {
  it('musuh Hampa mendapat Retakan dari elemen yang unggul atasnya', () => {
    const s = setupDariUji(k, [{ wujud: 'kancilo', level: 5 }], [{ wujud: 'kafano', level: 5, hampa: true }], OPSI);
    const r = s.musuh[0]!.retakan!;
    expect(r.length).toBeGreaterThanOrEqual(2);
    for (const e of r) expect(k.elemen.get(e)!.unggul).toContain('bayang');
  });
  it('bos otomatis bertipe bos, taktik bawaan diterapkan, tas terisi', () => {
    const s = setupDariUji(k, [{ wujud: 'pausi', level: 5 }], [{ wujud: 'gerobak_hampa', level: 5, hampa: true }], { ...OPSI, taktikBawaan: 'utamakan_heal' });
    expect(s.musuh[0]!.tipe).toBe('bos');
    expect(s.pemain[0]!.taktik).toBe('utamakan_heal');
    expect(s.tas!.kue_lapis).toBeGreaterThan(0);
  });
  it('deterministik per seed dan membatasi ukuran tim', () => {
    const p = Array.from({ length: 8 }, () => ({ wujud: 'kancilo', level: 3 }));
    const m = Array.from({ length: 5 }, () => ({ wujud: 'lampito', level: 3, hampa: true }));
    const a = setupDariUji(k, p, m, OPSI);
    const b = setupDariUji(k, p, m, OPSI);
    expect(a).toEqual(b);
    expect(a.pemain).toHaveLength(6);
    expect(a.musuh).toHaveLength(3);
  });
  it('tim kosong ditolak', () => {
    expect(() => setupDariUji(k, [], [{ wujud: 'kancilo', level: 1 }], OPSI)).toThrow();
  });
  it('musuh acak: 2–3 Gema non-bos', () => {
    for (let seed = 1; seed < 30; seed++) {
      const m = musuhAcak(k, seed, 7);
      expect(m.length).toBeGreaterThanOrEqual(2);
      expect(m.length).toBeLessThanOrEqual(3);
      for (const u of m) expect(k.wujud.get(u.wujud)!.bos).toBeUndefined();
    }
  });
});

describe('Model tampilan battle', () => {
  it('memutar semua event menghasilkan HP/Semangat/slot yang sama dengan state akhir', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const setup = setupDariUji(
        k,
        [{ wujud: 'kancilo', level: 8 }, { wujud: 'pausi', level: 8 }, { wujud: 'bemoni', level: 8 }, { wujud: 'kunangi', level: 8 }],
        musuhAcak(k, seed, 8),
        { ...OPSI, seed },
      );
      let { state, events } = mulaiBattle(setup, k);
      const model = modelDari(state);
      // Mulai dari model "sebelum" bukan perkara di sini: uji tiap langkah perintah.
      let langkah = 0;
      while (state.fase !== 'selesai' && langkah++ < 200) {
        const m = modelDari(state);
        const r = terapkan(state, perintahOtomatis(state, k)!, k);
        for (const ev of r.events) terapkanEvent(m, ev);
        for (const u of r.state.units) {
          const x = m.get(u.id)!;
          expect(x.hp, `seed ${seed} ${u.id} hp`).toBe(u.hp);
          expect(x.pingsan, `seed ${seed} ${u.id} pingsan`).toBe(u.pingsan);
          expect(x.slot, `seed ${seed} ${u.id} slot`).toBe(u.slot);
          expect(x.semangat, `seed ${seed} ${u.id} semangat`).toBe(u.semangat);
          expect(x.menyiapkan?.skill ?? null, `seed ${seed} ${u.id} telegraf`).toBe(u.menyiapkan?.skill ?? null);
        }
        state = r.state;
        events = r.events;
      }
      expect(events.length).toBeGreaterThan(0);
      expect(model.size).toBe(state.units.length);
    }
  });

  it('retak & pulihRetakan mengubah ikon Retakan', () => {
    const { state } = mulaiBattle(setupDariUji(k, [{ wujud: 'kancilo', level: 5 }], [{ wujud: 'kafano', level: 5, retakan: ['cahaya', 'cahaya'] }], OPSI), k);
    const m = modelDari(state);
    const id = state.units.find((u) => u.tim === 'musuh')!.id;
    terapkanEvent(m, { t: 'retak', target: id, elemen: 'cahaya', sisa: 1 });
    expect(m.get(id)!.retakan).toEqual(['cahaya']);
    terapkanEvent(m, { t: 'pecah', target: id });
    expect(m.get(id)!.pecah).toBe(true);
    terapkanEvent(m, { t: 'pulihRetakan', target: id });
    expect(m.get(id)!.retakan).toEqual(['cahaya', 'cahaya']);
    expect(m.get(id)!.pecah).toBe(false);
  });
});

describe('Sprite prosedural', () => {
  it('setiap Gema punya sprite dengan garis tepi gelap dan transparansi', () => {
    for (const w of k.wujud.values()) {
      const s = rgbaSprite(w.id);
      expect(s.data.length).toBe(s.w * s.h * 4);
      let isi = 0;
      let kosong = 0;
      for (let i = 3; i < s.data.length; i += 4) {
        if (s.data[i] === 255) isi++;
        else if (s.data[i] === 0) kosong++;
        else throw new Error('Ada piksel semi-transparan (anti-aliasing)');
      }
      expect(isi).toBeGreaterThan(80);
      expect(kosong).toBeGreaterThan(80);
    }
  });
  it('varian Hampa lebih pucat dari aslinya', () => {
    const asli = rgbaSprite('lampito');
    const hampa = rgbaSprite('lampito', { hampa: true });
    const jenuh = (d: Uint8ClampedArray) => {
      let t = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i + 3]) t += Math.max(d[i]!, d[i + 1]!, d[i + 2]!) - Math.min(d[i]!, d[i + 1]!, d[i + 2]!);
      return t;
    };
    expect(jenuh(hampa.data)).toBeLessThan(jenuh(asli.data) * 0.6);
  });
});

describe('Teks bahasa', () => {
  function berkas(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? berkas(p) : p.endsWith('.ts') ? [p] : [];
    });
  }
  it('setiap kunci t("...") literal di kode ada di id.json', () => {
    const kunci = kamus();
    const hilang: string[] = [];
    for (const f of berkas('src')) {
      const teks = readFileSync(f, 'utf8');
      for (const m of teks.matchAll(/\bt\(\s*'([a-zA-Z0-9_.]+)'/g)) if (!(m[1]! in kunci)) hilang.push(`${f}: ${m[1]}`);
    }
    expect(hilang).toEqual([]);
  });
  it('kunci dinamis yang dipakai UI tersedia (status, efektif, tolak, sebab)', () => {
    const kunci = kamus();
    for (const s of ['terbakar', 'racun', 'kejut', 'lambat', 'pecah', 'perisai', 'kebal', 'kuda', 'bertahan']) expect(kunci[`status.${s}`]).toBeTruthy();
    for (const e of ['unggul', 'kalah']) expect(kunci[`efektif.${e}`]).toBeTruthy();
    for (const s of ['kejut', 'pecah', 'utang']) expect(kunci[`log.sebab.${s}`]).toBeTruthy();
    for (const r of k.resonansi) expect(kunci[`resonansi.${r.id}.desk`]).toBeTruthy();
    for (const id of Object.keys(k.aturan.tasUji)) expect(kunci[`item.${id}.desk`]).toBeTruthy();
    for (const s of ['kuat', 'tahan', 'fokus', 'cepat', 'akurasi']) expect(kunci[`stat.${s}`]).toBeTruthy();
  });
});
