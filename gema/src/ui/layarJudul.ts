/**
 * Layar judul: "Ketuk untuk mulai" (sekaligus membuka kunci audio di
 * browser HP), lalu menu utama dengan "Lanjutkan" sebagai tombol utama.
 */
import { suara } from '../audio/suara';
import { t } from '../core/teks';
import { bisaInstall, dengarInstall, mintaInstall } from '../platform/pwa';
import type { App, Layar } from './aplikasi';
import { h, isi } from './dom';
import { nav } from './nav';

let sudahDibuka = false;

export function layarJudul(app: App): Layar {
  const bawah = h('div', { class: 'judul-bawah' });
  const el = h(
    'section',
    { class: 'layar-judul', 'aria-label': 'GEMA' },
    h('div', { class: 'judul-panggung' }),
    h('div', { class: 'judul-logo' }, h('h1', {}, 'GEMA'), h('p', {}, 'Penjaga Lapisan')),
    bawah,
  );
  let lepasInstall: (() => void) | null = null;

  const tampilkanMenu = () => {
    const st = app.store.get();
    const ada = st.petualangan !== null || st.battle !== null;
    const tombolInstall = h('button', { type: 'button', class: 'kecil', hidden: !bisaInstall(), onclick: () => void mintaInstall() }, t('ui.install'));
    lepasInstall?.();
    lepasInstall = dengarInstall((bisa) => (tombolInstall.hidden = !bisa));
    const menu = h(
      'nav',
      { class: 'menu-utama', 'aria-label': t('ui.menu') },
      ada ? h('button', { type: 'button', class: 'utama', autofocus: true, onclick: () => { suara.main('konfirmasi'); nav.lanjutkan(); } }, t('ui.lanjutkan')) : null,
      h('button', { type: 'button', class: ada ? '' : 'utama', autofocus: !ada, onclick: () => { suara.main('konfirmasi'); nav.starter(); } }, t('ui.petualanganBaru')),
      h('button', { type: 'button', onclick: () => { suara.main('konfirmasi'); nav.uji(); } }, t('ui.modeUji')),
      h('button', { type: 'button', onclick: () => { suara.main('konfirmasi'); nav.simpanMuat(); } }, t('ui.simpanMuat')),
      h('button', { type: 'button', onclick: () => { suara.main('konfirmasi'); nav.pengaturan(); } }, t('ui.pengaturan')),
      tombolInstall,
    );
    const peringatan = app.save.backend === 'memori' ? h('p', { class: 'peringatan' }, t('ui.penyimpanan.memori')) : null;
    isi(bawah, menu, peringatan, h('p', { class: 'versi' }, t('ui.versi', { v: __VERSI__ })));
    if (app.input.sumberTerakhir() !== 'sentuh') requestAnimationFrame(() => menu.querySelector<HTMLElement>('button')?.focus());
  };

  const buka = () => {
    if (sudahDibuka) return;
    sudahDibuka = true;
    suara.buka();
    suara.main('konfirmasi');
    suara.mulaiMusik();
    tampilkanMenu();
  };

  return {
    nama: 'judul',
    el,
    masuk() {
      app.panggung.pasang(el.querySelector('.judul-panggung')!);
      app.panggung.judul();
      if (sudahDibuka) {
        tampilkanMenu();
        return;
      }
      const ajak = h(
        'button',
        { type: 'button', class: 'ketuk', autofocus: true, onclick: buka },
        h('span', { class: 'ketuk-sentuh' }, t('ui.ketuk')),
        h('span', { class: 'ketuk-keyboard' }, t('ui.ketuk.keyboard')),
      );
      isi(bawah, ajak);
      // Ketuk di mana saja juga membuka.
      el.addEventListener('pointerup', buka, { once: true });
    },
    keluar() {
      lepasInstall?.();
    },
    aksi(a) {
      if (!sudahDibuka && (a === 'konfirmasi' || a === 'menu')) {
        buka();
        return true;
      }
      return false;
    },
  };
}
