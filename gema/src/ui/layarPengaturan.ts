/**
 * Pengaturan: ukuran teks, kecepatan & animasi battle, efek, 30 fps,
 * volume, getar, kesulitan, taktik auto, dan hapus data.
 */
import { suara } from '../audio/suara';
import type { Kesulitan, Taktik } from '../core/battle/types';
import type { Pengaturan } from '../core/state/store';
import { stateBaru } from '../core/state/store';
import { t } from '../core/teks';
import type { App, Layar } from './aplikasi';
import { kepala } from './aplikasi';
import { h, isi } from './dom';
import { nav } from './nav';

const TAKTIK: Taktik[] = ['serang_habis', 'hemat_semangat', 'utamakan_heal', 'ikuti_perintah'];
const KESULITAN: Kesulitan[] = ['cerita', 'normal', 'tangguh'];

export function terapkanPengaturanTampilan(p: Pengaturan): void {
  const root = document.documentElement;
  root.style.setProperty('--skala-teks', String(p.ukuranTeks));
  root.dataset.kurangiEfek = p.kurangiEfek ? '1' : '0';
  suara.aturVolume(p.volumeEfek, p.volumeMusik);
}

export function layarPengaturan(app: App): Layar {
  const isiEl = h('div', { class: 'kartu daftar-set' });
  const el = h('section', { class: 'layar-pengaturan' }, kepala(t('ui.pengaturan'), () => nav.judul()), h('div', { class: 'uji-isi' }, isiEl, h('section', { class: 'kartu' }, h('h2', {}, t('ui.kontrol')), h('p', {}, t('ui.kontrol.desk')))));

  const ubah = (u: Partial<Pengaturan>) => {
    app.store.kirim({ tipe: 'pengaturan', ubah: u });
    terapkanPengaturanTampilan(app.store.get().pengaturan);
    app.autosave();
  };

  const geser = (label: string, nilai: number, min: number, maks: number, langkah: number, ubahNilai: (n: number) => void, tampil: (n: number) => string) => {
    const keluaran = h('output', {}, tampil(nilai));
    const input = h('input', { type: 'range', min, max: maks, step: langkah, value: nilai, 'aria-label': label });
    input.addEventListener('input', () => {
      const n = Number(input.value);
      keluaran.textContent = tampil(n);
      ubahNilai(n);
    });
    return h('label', { class: 'set' }, h('span', {}, label), h('span', { class: 'set-kontrol' }, input, keluaran));
  };

  const centang = (label: string, nilai: boolean, ubahNilai: (b: boolean) => void) => {
    const input = h('input', { type: 'checkbox', checked: nilai });
    input.addEventListener('change', () => {
      suara.main('pindah');
      ubahNilai(input.checked);
    });
    return h('label', { class: 'set centang' }, input, h('span', {}, label));
  };

  const pilih = <T extends string>(label: string, nilai: T, opsi: readonly T[], teks: (x: T) => string, ubahNilai: (x: T) => void) =>
    h(
      'div',
      { class: 'set' },
      h('span', {}, label),
      h(
        'div',
        { class: 'segmen', role: 'radiogroup', 'aria-label': label },
        opsi.map((x) => h('button', { type: 'button', role: 'radio', 'aria-checked': x === nilai ? 'true' : 'false', class: x === nilai ? 'aktif' : '', onclick: () => { suara.main('pindah'); ubahNilai(x); gambar(); } }, teks(x))),
      ),
    );

  const gambar = () => {
    const p = app.store.get().pengaturan;
    isi(
      isiEl,
      geser(t('ui.set.ukuranTeks'), p.ukuranTeks, 0.9, 1.5, 0.1, (n) => ubah({ ukuranTeks: n }), (n) => `${Math.round(n * 100)}%`),
      pilih(t('ui.set.kecepatanBattle'), String(p.kecepatan) as '1' | '2' | '4', ['1', '2', '4'] as const, (x) => `${x}×`, (x) => ubah({ kecepatan: Number(x) as 1 | 2 | 4 })),
      centang(t('ui.set.skipAnimasi'), p.skipAnimasi, (b) => ubah({ skipAnimasi: b })),
      centang(t('ui.set.auto'), p.auto, (b) => ubah({ auto: b })),
      pilih(t('ui.set.autoTaktik'), p.taktikBawaan, TAKTIK, (x) => t(`taktik.${x}`), (x) => ubah({ taktikBawaan: x })),
      pilih(t('ui.set.kesulitan'), p.kesulitan, KESULITAN, (x) => t(`kesulitan.${x}`), (x) => ubah({ kesulitan: x })),
      centang(t('ui.set.kurangiEfek'), p.kurangiEfek, (b) => ubah({ kurangiEfek: b })),
      centang(t('ui.set.dpad'), p.dpad, (b) => ubah({ dpad: b })),
      centang(t('ui.set.fps30'), p.fps30, (b) => ubah({ fps30: b })),
      geser(t('ui.set.volumeMusik'), p.volumeMusik, 0, 1, 0.1, (n) => ubah({ volumeMusik: n }), (n) => `${Math.round(n * 100)}%`),
      geser(t('ui.set.volumeEfek'), p.volumeEfek, 0, 1, 0.1, (n) => ubah({ volumeEfek: n }), (n) => `${Math.round(n * 100)}%`),
      centang('vibrate' in navigator ? t('ui.set.getar') : t('ui.set.getar.tidakDidukung'), p.getar, (b) => ubah({ getar: b })),
      h('button', { type: 'button', class: 'bahaya', onclick: () => void reset() }, t('ui.set.reset')),
    );
  };

  const reset = async () => {
    const ya = await app.dialog(t('ui.set.reset'), t('ui.set.reset.yakin'), [{ label: t('ui.tidak'), utama: true, batal: true }, { label: t('ui.ya') }]);
    if (ya !== 1) return;
    for (const slot of ['auto', 1, 2, 3] as const) await app.save.hapus(slot);
    app.store.kirim({ tipe: 'ganti', state: stateBaru(Date.now()) });
    terapkanPengaturanTampilan(app.store.get().pengaturan);
    app.toast(t('ui.terhapus'));
    gambar();
  };

  return {
    nama: 'pengaturan',
    el,
    masuk() {
      gambar();
    },
  };
}
