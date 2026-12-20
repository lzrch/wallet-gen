import { describe, expect, it } from 'vitest';
import { mulaiEkspedisi, petualanganBaru } from '../../src/core/dungeon/petualangan';
import { backendMemori, buatSaveManager, buka, bungkus, FORMAT, migrasi } from '../../src/save/saveManager';
import { buatStore, reduksi, stateBaru } from '../../src/core/state/store';
import { mulaiBattle } from '../../src/core/battle/engine';
import { k } from './helper';

describe('Store', () => {
  it('reducer murni dan pendengar dipanggil', () => {
    const awal = stateBaru(1);
    const st = buatStore(awal, () => 2);
    let dipanggil = 0;
    st.dengar(() => dipanggil++);
    st.kirim({ tipe: 'pengaturan', ubah: { kecepatan: 4 } });
    expect(st.get().pengaturan.kecepatan).toBe(4);
    expect(awal.pengaturan.kecepatan).toBe(1);
    expect(dipanggil).toBe(1);
  });
  it('hasil battle dicatat di statistik', () => {
    const s = reduksi(stateBaru(1), { tipe: 'hasilBattle', pemenang: 'pemain' }, 2);
    expect(s.statistik).toMatchObject({ menang: 1, kalah: 0, battle: 1 });
    const seri = reduksi(s, { tipe: 'hasilBattle', pemenang: 'seri' }, 3);
    expect(seri.statistik).toMatchObject({ menang: 1, kalah: 0, battle: 2 });
    const kalah = reduksi(seri, { tipe: 'hasilBattle', pemenang: 'musuh' }, 4);
    expect(kalah.statistik).toMatchObject({ menang: 1, kalah: 1, battle: 3 });
  });
});

describe('Save manager', () => {
  it('simpan & muat 3 slot + autosave, termasuk battle yang sedang berjalan', async () => {
    const sm = buatSaveManager(backendMemori(), () => 1000);
    const s = stateBaru(1);
    s.battle = mulaiBattle({ seed: 3, pemain: [{ wujud: 'kancilo', level: 5 }], musuh: [{ wujud: 'kafano', level: 5 }] }, k).state;
    await sm.simpan(2, s);
    await sm.simpan('auto', stateBaru(5));
    expect(await sm.muat(2)).toEqual(s);
    expect(await sm.muat(1)).toBeNull();
    const daftar = await sm.daftar();
    expect(daftar.map((d) => d?.slot ?? null)).toEqual(['auto', null, 2, null]);
    expect(daftar[2]!.ringkas).toMatch(/Battle berlangsung/);
  });

  it('"terakhir" mengikuti slot yang terakhir disimpan', async () => {
    const sm = buatSaveManager(backendMemori());
    const a = stateBaru(1);
    const b = { ...stateBaru(2), statistik: { menang: 7, kalah: 0, battle: 7, detikMain: 0 } };
    await sm.simpan('auto', a);
    await sm.simpan(3, b);
    expect((await sm.terakhir())?.statistik.menang).toBe(7);
  });

  it('ekspor lalu impor menghasilkan state yang sama', () => {
    const sm = buatSaveManager(backendMemori());
    const s = stateBaru(9);
    expect(sm.impor(sm.ekspor(s))).toEqual(s);
  });

  it('impor menolak file yang bukan save GEMA atau rusak', () => {
    const sm = buatSaveManager(backendMemori());
    expect(() => sm.impor('halo')).toThrow(/JSON/);
    expect(() => sm.impor('{"a":1}')).toThrow(/bukan file save/);
    const rusak = JSON.parse(bungkus(stateBaru(1), 1));
    rusak.data.pengaturan.kecepatan = 3;
    expect(() => sm.impor(JSON.stringify(rusak))).toThrow(/rusak/);
  });

  it('save versi lama dimigrasi otomatis', () => {
    const lama = { format: FORMAT, versi: 0, waktu: 1, ringkas: '', data: { versi: 0, dibuat: 1, diubah: 1, uji: { pemain: [], musuh: [] }, pengaturan: { kecepatan: 2 } } };
    const { state } = buka(JSON.stringify(lama));
    expect(state.versi).toBe(2);
    expect(state.pengaturan.kecepatan).toBe(2);
    expect(state.pengaturan.kesulitan).toBe('normal');
    expect(state.statistik.menang).toBe(0);
    expect(state.petualangan).toBeNull();
  });

  it('save versi 1 (Fase 1) dimigrasi ke versi 2 tanpa kehilangan battle', () => {
    const v1 = { ...stateBaru(5), versi: 1 } as Record<string, unknown>;
    delete v1.petualangan;
    const { state } = buka(JSON.stringify({ format: FORMAT, versi: 1, waktu: 5, ringkas: '', data: v1 }));
    expect(state.versi).toBe(2);
    expect(state.petualangan).toBeNull();
    expect(state.uji).toEqual(stateBaru(5).uji);
  });

  it('ringkasan slot menunjukkan posisi petualangan', () => {
    const s = stateBaru(1);
    s.petualangan = mulaiEkspedisi(k, petualanganBaru(k, 'kancilo', 1), 1, 1).p;
    const { state, ringkas } = buka(bungkus(s, 1));
    expect(ringkas).toBe('Layer 1 · Floor 1 · 1 Gema, Lv 5');
    expect(state.petualangan?.ekspedisi?.lantai.nomor).toBe(1);
  });

  it('save dari versi lebih baru ditolak', () => {
    expect(() => migrasi({}, 99)).toThrow(/lebih baru/);
  });
});
