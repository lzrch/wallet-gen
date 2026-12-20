/**
 * Mode Uji Battle: pilih tim pemain (3 aktif + 3 cadangan) dan 1–3 musuh,
 * atur level, Hampa/Elite, taktik auto, dan kesulitan, lalu mulai battle.
 */
import { suara } from '../audio/suara';
import { mulaiBattle } from '../core/battle/engine';
import { MAKS_MUSUH, MAKS_PEMAIN, musuhAcak, setupDariUji } from '../core/battle/setup';
import type { Kesulitan, SetupUnit, Taktik } from '../core/battle/types';
import { konten } from '../core/konten';
import { seedBaru } from '../core/rng';
import type { PilihanUji } from '../core/state/store';
import { namaGema, t } from '../core/teks';
import type { App, Layar } from './aplikasi';
import { kepala } from './aplikasi';
import { h, isi, tekanLama } from './dom';
import { labelElemen, potret } from './komponen';
import { nav } from './nav';
import { infoGema } from './info';

const TAKTIK: Taktik[] = ['serang_habis', 'hemat_semangat', 'utamakan_heal', 'ikuti_perintah'];
const KESULITAN: Kesulitan[] = ['cerita', 'normal', 'tangguh'];
const LEVEL_MAKS = 30;

export function layarUji(app: App): Layar {
  const k = konten();
  const isiTimku = h('div', { class: 'uji-tim', role: 'list' });
  const isiMusuh = h('div', { class: 'uji-tim', role: 'list' });
  const rosterKu = h('div', { class: 'roster' });
  const rosterMusuh = h('div', { class: 'roster' });
  const pilihKesulitan = h('div', { class: 'segmen', role: 'radiogroup', 'aria-label': t('ui.kesulitan') });
  const tombolMulai = h('button', { type: 'button', class: 'utama besar', onclick: () => mulai() }, t('ui.mulaiBattle'));

  const el = h(
    'section',
    { class: 'layar-uji' },
    kepala(t('ui.modeUji'), () => nav.judul()),
    h(
      'div',
      { class: 'uji-isi' },
      h('section', { class: 'kartu' }, h('h2', {}, t('ui.timmu')), h('p', { class: 'petunjuk' }, t('ui.pilihGema')), rosterKu, isiTimku),
      h(
        'section',
        { class: 'kartu' },
        h('h2', {}, t('ui.timMusuh')),
        h('p', { class: 'petunjuk' }, t('ui.pilihMusuh'), ' ', t('ui.hampa.desk')),
        rosterMusuh,
        isiMusuh,
        h('div', { class: 'baris' }, h('button', { type: 'button', onclick: () => acak() }, t('ui.acak'))),
      ),
      h('section', { class: 'kartu' }, h('h2', {}, t('ui.kesulitan')), pilihKesulitan),
    ),
    h('footer', { class: 'kaki' }, tombolMulai),
  );

  const uji = (): PilihanUji => app.store.get().uji;
  const ubah = (u: PilihanUji) => {
    app.store.kirim({ tipe: 'uji', uji: u });
    gambar();
  };

  const kartuUnit = (u: SetupUnit, i: number, tim: 'pemain' | 'musuh'): HTMLElement => {
    const w = k.wujud.get(u.wujud)!;
    const daftar = tim === 'pemain' ? uji().pemain : uji().musuh;
    const ganti = (baru: SetupUnit | null) => {
      const salin = [...daftar];
      if (baru) salin[i] = baru;
      else salin.splice(i, 1);
      ubah(tim === 'pemain' ? { ...uji(), pemain: salin } : { ...uji(), musuh: salin });
    };
    const lv = (d: number) => {
      suara.main('pindah');
      ganti({ ...u, level: Math.max(1, Math.min(LEVEL_MAKS, u.level + d)) });
    };
    const bos = !!w.bos;
    const label = tim === 'pemain' ? (i < 3 ? `${i + 1}` : t('ui.cadangan')) : `${i + 1}`;
    const kartu = h(
      'div',
      { class: `unit-kartu${tim === 'pemain' && i >= 3 ? ' cadangan' : ''}`, role: 'listitem' },
      h('div', { class: 'unit-kepala' }, h('span', { class: 'lencana' }, label), potret(u.wujud, { hampa: !!u.hampa || bos, ukuran: 48 }), h('div', {}, h('strong', {}, namaGema(u.wujud)), h('div', { class: 'elemen-baris' }, w.elemen.map((e) => labelElemen(e, true))))),
      h(
        'div',
        { class: 'unit-kontrol' },
        h('div', { class: 'stepper', role: 'group', 'aria-label': t('ui.level') },
          h('button', { type: 'button', 'aria-label': `${t('ui.level')} −`, onclick: () => lv(-1) }, '−'),
          h('span', {}, `Lv ${u.level}`),
          h('button', { type: 'button', 'aria-label': `${t('ui.level')} +`, onclick: () => lv(1) }, '+'),
        ),
        tim === 'pemain'
          ? h('button', { type: 'button', class: 'kecil', onclick: () => { suara.main('pindah'); const sekarang = u.taktik ?? app.store.get().pengaturan.taktikBawaan; ganti({ ...u, taktik: TAKTIK[(TAKTIK.indexOf(sekarang) + 1) % TAKTIK.length] }); } }, `${t('ui.taktik')}: ${t(`taktik.${u.taktik ?? app.store.get().pengaturan.taktikBawaan}`)}`)
          : bos
            ? h('span', { class: 'lencana bos' }, t('ui.bos'))
            : h(
                'div',
                { class: 'baris' },
                h('button', { type: 'button', class: `kecil toggle${u.hampa ? ' aktif' : ''}`, 'aria-pressed': u.hampa ? 'true' : 'false', onclick: () => { suara.main('pindah'); ganti({ ...u, hampa: !u.hampa, retakan: undefined }); } }, t('ui.hampa')),
                h('button', { type: 'button', class: `kecil toggle${u.tipe === 'elite' ? ' aktif' : ''}`, 'aria-pressed': u.tipe === 'elite' ? 'true' : 'false', onclick: () => { suara.main('pindah'); ganti({ ...u, tipe: u.tipe === 'elite' ? 'biasa' : 'elite' }); } }, t('ui.elite')),
              ),
      ),
      h('button', { type: 'button', class: 'kecil hapus', 'aria-label': `${t('ui.hapus')} ${namaGema(u.wujud)}`, onclick: () => { suara.main('batal'); ganti(null); } }, '✕'),
    );
    tekanLama(kartu, () => void infoGema(app, u.wujud, u.level));
    return kartu;
  };

  const gambar = () => {
    const { pemain, musuh } = uji();
    isi(isiTimku, pemain.map((u, i) => kartuUnit(u, i, 'pemain')));
    isi(isiMusuh, musuh.map((u, i) => kartuUnit(u, i, 'musuh')));
    const pilihan = [...k.wujud.values()];
    isi(
      rosterKu,
      pilihan.filter((w) => !w.hanyaMusuh).map((w) =>
        h('button', { type: 'button', class: 'roster-item', disabled: pemain.length >= MAKS_PEMAIN, 'aria-label': `+ ${namaGema(w.id)}`, onclick: () => { suara.main('konfirmasi'); ubah({ ...uji(), pemain: [...uji().pemain, { wujud: w.id, level: uji().pemain[0]?.level ?? 10 }] }); } }, potret(w.id, { ukuran: 40 }), h('span', {}, namaGema(w.id))),
      ),
    );
    isi(
      rosterMusuh,
      pilihan.map((w) =>
        h('button', { type: 'button', class: `roster-item${w.bos ? ' bos' : ''}`, disabled: musuh.length >= MAKS_MUSUH, 'aria-label': `+ ${namaGema(w.id)}`, onclick: () => { suara.main('konfirmasi'); ubah({ ...uji(), musuh: [...uji().musuh, { wujud: w.id, level: uji().musuh[0]?.level ?? 10, hampa: !!w.bos }] }); } }, potret(w.id, { ukuran: 40, hampa: !!w.bos }), h('span', {}, namaGema(w.id))),
      ),
    );
    const kes = app.store.get().pengaturan.kesulitan;
    isi(
      pilihKesulitan,
      KESULITAN.map((x) =>
        h('button', { type: 'button', role: 'radio', 'aria-checked': x === kes ? 'true' : 'false', class: x === kes ? 'aktif' : '', onclick: () => { suara.main('pindah'); app.store.kirim({ tipe: 'pengaturan', ubah: { kesulitan: x } }); gambar(); } }, t(`kesulitan.${x}`)),
      ),
    );
    tombolMulai.disabled = pemain.length === 0 || musuh.length === 0;
  };

  const acak = () => {
    suara.main('konfirmasi');
    const level = uji().pemain[0]?.level ?? 10;
    ubah({ ...uji(), musuh: musuhAcak(k, seedBaru(), level) });
  };

  const mulai = () => {
    const { pemain, musuh } = uji();
    if (!pemain.length || !musuh.length) return;
    suara.main('konfirmasi');
    const p = app.store.get().pengaturan;
    const setup = setupDariUji(k, pemain, musuh, { seed: seedBaru(), kesulitan: p.kesulitan, taktikBawaan: p.taktikBawaan });
    const { state, events } = mulaiBattle(setup, k);
    app.store.kirim({ tipe: 'battle', battle: state });
    app.autosave(true);
    nav.battle(events);
  };

  return {
    nama: 'uji',
    el,
    masuk() {
      gambar();
    },
  };
}
