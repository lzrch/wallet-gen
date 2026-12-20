/**
 * Markas Penjaga: tempat sementara sampai Kota Simpul dibangun di Fase 3.
 * Tim pulih penuh di sini, Gema bisa ditukar dengan Sarang, lalu pemain
 * berangkat ke lantai yang sudah terbuka.
 */
import { suara } from '../audio/suara';
import { jalankan, lantaiBolehMulai, mulaiEkspedisi } from '../core/dungeon/petualangan';
import { konten } from '../core/konten';
import { namaGema, namaItem, t } from '../core/teks';
import type { App, Layar } from './aplikasi';
import { kepala } from './aplikasi';
import { h, isi } from './dom';
import { barisGema, dialogPilih, teksTolak } from './dungeon/umum';
import { potret } from './komponen';
import { nav } from './nav';

export function layarMarkas(app: App): Layar {
  const k = konten();
  const p = () => app.store.get().petualangan!;
  const kartuTim = h('section', { class: 'kartu' });
  const kartuBerangkat = h('section', { class: 'kartu' });
  const kartuTas = h('section', { class: 'kartu' });
  const el = h('section', { class: 'layar-markas' }, kepala(t('markas.judul'), () => nav.judul()), h('div', { class: 'uji-isi' }, kartuBerangkat, kartuTim, kartuTas));

  const ubah = (q: ReturnType<typeof p>) => {
    app.store.kirim({ tipe: 'petualangan', p: q });
    app.autosave();
    gambar();
  };

  const tukar = (a: string, b: string) => {
    const hasil = jalankan(k, p(), { t: 'tukarTim', uid: a, dengan: b });
    const tolak = hasil.ev.find((x) => x.t === 'tolak');
    if (tolak && tolak.t === 'tolak') {
      app.toast(teksTolak(tolak.alasan));
      return;
    }
    suara.main('pindah');
    ubah(hasil.p);
  };

  const keTim = (uid: string) => {
    const q = structuredClone(p());
    const i = q.sarang.findIndex((g) => g.uid === uid);
    if (i < 0 || q.tim.length >= k.dungeon.rover.slotTim) return;
    q.tim.push({ ...q.sarang[i]!, hp: 1 });
    q.sarang.splice(i, 1);
    suara.main('konfirmasi');
    ubah(q);
  };

  const pilihTukarSarang = async (uid: string) => {
    const q = p();
    const dipilih = await dialogPilih(
      app,
      t('markas.tukarDengan'),
      q.tim.map((g) => ({ nilai: g.uid, label: [potret(g.wujud, { ukuran: 28 }), ` ${namaGema(g.wujud)} Lv ${g.level}`] })),
    );
    if (dipilih) tukar(dipilih, uid);
  };

  const berangkat = async (nomor: number) => {
    const hasil = mulaiEkspedisi(k, p(), 1, nomor);
    const tolak = hasil.ev.find((x) => x.t === 'tolak');
    if (tolak && tolak.t === 'tolak') {
      app.toast(teksTolak(tolak.alasan));
      return;
    }
    suara.main('konfirmasi');
    app.store.kirim({ tipe: 'petualangan', p: hasil.p });
    app.autosave(true);
    nav.dungeon();
  };

  function gambar() {
    const q = p();
    const pr = q.progres[1];
    const boleh = lantaiBolehMulai(k, q, 1);
    const lp = k.dungeon.lapisan[0]!;
    isi(
      kartuBerangkat,
      h('h2', {}, `${t('dungeon.layer')} 1: ${t('lapisan.1')}`),
      h('p', { class: 'petunjuk' }, pr ? t('markas.progres', { n: pr.tertinggi, total: lp.lantai.length }) : t('markas.belumPernah'), pr?.bos ? ` · ${t('markas.bosKalah')}` : ''),
      h(
        'div',
        { class: 'grid-lantai' },
        boleh.map((n) => {
          const d = lp.lantai[n - 1]!;
          const ket = d.jenis === 'rehat' ? t('dungeon.rehat') : d.jenis === 'bos' ? t('dungeon.bos') : '';
          return h('button', { type: 'button', class: n === boleh[boleh.length - 1] ? 'utama' : '', onclick: () => void berangkat(n) }, h('strong', {}, `${t('dungeon.floor')} ${n}`), ket ? h('small', {}, ket) : null);
        }),
      ),
      h('p', { class: 'petunjuk' }, t('markas.pulih')),
    );
    isi(
      kartuTim,
      h('h2', {}, t('dungeon.tim')),
      h('p', { class: 'petunjuk' }, t('dungeon.timPetunjuk')),
      h(
        'div',
        { class: 'daftar-gema', role: 'list' },
        q.tim.map((g, i) =>
          barisGema(app, k, g, {
            urutan: i,
            aksi: [
              h('button', { type: 'button', class: 'kecil', disabled: i === 0, 'aria-label': t('dungeon.naik'), onclick: () => tukar(g.uid, q.tim[i - 1]!.uid) }, '↑'),
              h('button', { type: 'button', class: 'kecil', disabled: i === q.tim.length - 1, 'aria-label': t('dungeon.turun'), onclick: () => tukar(g.uid, q.tim[i + 1]!.uid) }, '↓'),
            ],
          }),
        ),
      ),
      q.sarang.length ? h('h3', {}, t('markas.sarang', { n: q.sarang.length })) : null,
      q.sarang.length
        ? h(
            'div',
            { class: 'daftar-gema', role: 'list' },
            q.sarang.map((g) =>
              barisGema(app, k, g, {
                aksi: q.tim.length < k.dungeon.rover.slotTim
                  ? h('button', { type: 'button', class: 'kecil', onclick: () => keTim(g.uid) }, t('markas.keTim'))
                  : h('button', { type: 'button', class: 'kecil', onclick: () => void pilihTukarSarang(g.uid) }, t('markas.tukar')),
              }),
            ),
          )
        : null,
    );
    const isiTas = Object.entries(q.tas).filter(([, n]) => n > 0);
    isi(
      kartuTas,
      h('h2', {}, t('ui.tas')),
      h('p', {}, t('dungeon.koin', { n: q.koin })),
      isiTas.length ? h('ul', { class: 'daftar-tas' }, isiTas.map(([id, n]) => h('li', {}, namaItem(id), h('span', {}, `×${n}`)))) : h('p', { class: 'petunjuk' }, t('dungeon.tasKosong')),
      q.telur.length ? h('p', {}, q.telur.map((tl) => t('dungeon.telurSisa', { gema: namaGema(tl.wujud), n: tl.sisa })).join(' · ')) : null,
    );
  }

  return {
    nama: 'markas',
    el,
    masuk() {
      app.panggung.judul();
      // Di Markas tim selalu pulih penuh.
      const q = structuredClone(p());
      if (q.tim.some((g) => g.hp < 1)) {
        for (const g of q.tim) g.hp = 1;
        app.store.kirim({ tipe: 'petualangan', p: q });
      }
      gambar();
    },
  };
}
