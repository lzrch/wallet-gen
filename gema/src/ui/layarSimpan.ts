/**
 * Simpan & Muat: slot autosave + 3 slot manual, ekspor/impor file .json.
 */
import { suara } from '../audio/suara';
import { t } from '../core/teks';
import { SLOT_MANUAL, type InfoSlot, type SlotId } from '../save/saveManager';
import type { App, Layar } from './aplikasi';
import { kepala } from './aplikasi';
import { h, isi } from './dom';
import { nav } from './nav';

function formatWaktu(ms: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function iOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && 'ontouchend' in document);
}

export function layarSimpan(app: App): Layar {
  const daftar = h('div', { class: 'daftar-slot', role: 'list' });
  const inputFile = h('input', { type: 'file', accept: '.json,application/json', class: 'tersembunyi', 'aria-hidden': 'true', tabindex: '-1' });
  const el = h(
    'section',
    { class: 'layar-simpan' },
    kepala(t('ui.simpanMuat'), () => nav.judul()),
    h(
      'div',
      { class: 'uji-isi' },
      h('section', { class: 'kartu' }, daftar),
      h(
        'section',
        { class: 'kartu' },
        h('div', { class: 'baris' }, h('button', { type: 'button', onclick: () => ekspor() }, t('ui.ekspor')), h('button', { type: 'button', onclick: () => inputFile.click() }, t('ui.impor'))),
        iOS() ? h('p', { class: 'peringatan' }, t('ui.saveIos')) : null,
        app.save.backend === 'memori' ? h('p', { class: 'peringatan' }, t('ui.penyimpanan.memori')) : null,
        h('p', { class: 'petunjuk' }, t('ui.penyimpanan', { nama: t(app.save.backend === 'memori' ? 'ui.penyimpanan.memori.pendek' : `ui.penyimpanan.${app.save.backend}`) })),
        h('p', { class: 'petunjuk' }, (() => {
          const st = app.store.get().statistik;
          return t('ui.statistikMain', { menang: st.menang, kalah: st.kalah, menit: Math.round(st.detikMain / 60) });
        })()),
      ),
      inputFile,
    ),
  );

  const gambar = async () => {
    let info: (InfoSlot | null)[] = [];
    try {
      info = await app.save.daftar();
    } catch {
      info = [];
    }
    const slot: SlotId[] = ['auto', ...SLOT_MANUAL];
    isi(
      daftar,
      slot.map((id, i) => {
        const x = info[i] ?? null;
        const judul = id === 'auto' ? t('ui.autosave') : t('ui.slot', { n: id });
        return h(
          'div',
          { class: 'slot', role: 'listitem' },
          h('div', { class: 'slot-info' }, h('strong', {}, judul), h('small', {}, x ? t('ui.slot.isi', { waktu: formatWaktu(x.waktu), ringkas: x.ringkas }) : t('ui.slot.kosong'))),
          h(
            'div',
            { class: 'baris' },
            id !== 'auto' ? h('button', { type: 'button', class: 'kecil', onclick: () => void simpan(id, !!x) }, t('ui.simpan')) : null,
            h('button', { type: 'button', class: 'kecil', disabled: !x, onclick: () => void muat(id) }, t('ui.muat')),
          ),
        );
      }),
    );
  };

  const simpan = async (id: SlotId, ada: boolean) => {
    if (ada) {
      const ya = await app.dialog(t('ui.simpan'), t('ui.timpa.yakin'), [{ label: t('ui.ya'), utama: true }, { label: t('ui.tidak'), batal: true }]);
      if (ya !== 0) return;
    }
    await app.save.simpan(id, app.store.get());
    suara.main('konfirmasi');
    app.toast(t('ui.tersimpan'));
    await gambar();
  };

  const muat = async (id: SlotId) => {
    const ya = await app.dialog(t('ui.muat'), t('ui.muat.yakin'), [{ label: t('ui.ya'), utama: true }, { label: t('ui.tidak'), batal: true }]);
    if (ya !== 0) return;
    try {
      const st = await app.save.muat(id);
      if (!st) return;
      app.store.kirim({ tipe: 'ganti', state: st });
      suara.main('konfirmasi');
      app.toast(t('ui.dimuat'));
      nav.judul();
    } catch (e) {
      app.toast(t('ui.gagalImpor', { alasan: (e as Error).message }), 4000);
    }
  };

  const ekspor = () => {
    const teks = app.save.ekspor(app.store.get());
    const blob = new Blob([teks], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const tanggal = new Date().toISOString().slice(0, 10);
    const a = h('a', { href: url, download: `gema-save-${tanggal}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    suara.main('konfirmasi');
  };

  inputFile.addEventListener('change', async () => {
    const f = inputFile.files?.[0];
    inputFile.value = '';
    if (!f) return;
    try {
      const teks = await f.text();
      const st = app.save.impor(teks);
      const ya = await app.dialog(t('ui.impor'), t('ui.impor.yakin'), [{ label: t('ui.ya'), utama: true }, { label: t('ui.tidak'), batal: true }]);
      if (ya !== 0) return;
      app.store.kirim({ tipe: 'ganti', state: st });
      app.autosave(true);
      app.toast(t('ui.dimuat'));
      await gambar();
    } catch (e) {
      suara.main('batal');
      app.toast(t('ui.gagalImpor', { alasan: (e as Error).message }), 4000);
    }
  });

  return {
    nama: 'simpan',
    el,
    masuk() {
      void gambar();
    },
  };
}
