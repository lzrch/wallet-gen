/**
 * Pilih Gema pertama (GDD "Gema pertama"): satu dari tiga Tunas awal,
 * masing-masing mewakili satu asal. Setelah memilih, petualangan langsung
 * dimulai di Lapisan 1, Floor 1 (tutorial gerak).
 */
import { suara } from '../audio/suara';
import { mulaiEkspedisi, petualanganBaru } from '../core/dungeon/petualangan';
import { konten } from '../core/konten';
import { seedBaru } from '../core/rng';
import { namaGema, t } from '../core/teks';
import type { App, Layar } from './aplikasi';
import { kepala } from './aplikasi';
import { h } from './dom';
import { infoGema } from './info';
import { labelElemen, potret } from './komponen';
import { nav } from './nav';

export function layarStarter(app: App): Layar {
  const k = konten();
  const pilih = async (id: string) => {
    suara.main('konfirmasi');
    const ada = app.store.get().petualangan;
    const ya = await app.dialog(t('starter.yakin', { gema: namaGema(id) }), ada ? t('starter.timpa') : t('starter.yakin.desk'), [
      { label: t('starter.mulai'), utama: true },
      { label: t('ui.batal'), batal: true },
    ]);
    if (ya !== 0) return;
    const baru = petualanganBaru(k, id, seedBaru());
    const { p } = mulaiEkspedisi(k, baru, 1, 1);
    app.store.kirim({ tipe: 'petualangan', p });
    app.autosave(true);
    nav.dungeon();
  };

  const kartu = k.dungeon.awal.pilihan.map((id) => {
    const w = k.wujud.get(id)!;
    return h(
      'article',
      { class: 'kartu starter' },
      h('div', { class: 'starter-potret' }, potret(id, { ukuran: 96 })),
      h('h2', {}, namaGema(id)),
      h('div', { class: 'elemen-baris' }, w.elemen.map((e) => labelElemen(e)), h('span', { class: 'lencana' }, t(`peran.${w.peran}`))),
      h('p', {}, t(`starter.${id}`)),
      h('div', { class: 'baris' }, h('button', { type: 'button', class: 'utama', onclick: () => void pilih(id) }, t('starter.pilih', { gema: namaGema(id) })), h('button', { type: 'button', class: 'kecil', onclick: () => void infoGema(app, id, k.dungeon.awal.level) }, t('ui.info'))),
    );
  });

  const el = h('section', { class: 'layar-starter' }, kepala(t('starter.judul'), () => nav.judul()), h('div', { class: 'uji-isi starter-isi' }, h('p', { class: 'petunjuk starter-pengantar' }, t('starter.pengantar')), kartu));
  return {
    nama: 'starter',
    el,
    masuk() {
      app.panggung.judul();
    },
  };
}
