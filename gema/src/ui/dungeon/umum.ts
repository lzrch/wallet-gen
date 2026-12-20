/**
 * Komponen bersama layar petualangan: dialog pilihan, baris Gema milik
 * (HP & EXP), dan teks alasan penolakan reducer.
 */
import { suara } from '../../audio/suara';
import { hpMaksGema } from '../../core/dungeon/petualangan';
import type { GemaMilik } from '../../core/dungeon/types';
import { expKeLevelBerikut } from '../../core/gema/stat';
import type { Konten } from '../../core/konten';
import { kamus, namaGema, t } from '../../core/teks';
import type { App } from '../aplikasi';
import { h, tekanLama, type Anak } from '../dom';
import { infoGema } from '../info';
import { bar, labelElemen, potret } from '../komponen';

export interface OpsiPilih<T> {
  nilai: T;
  label: Anak | Anak[];
  sub?: Anak | Anak[];
  nonaktif?: boolean;
  kelas?: string;
}

/**
 * Dialog daftar pilihan. Mengembalikan nilai yang dipilih, atau null bila batal.
 */
export async function dialogPilih<T>(app: App, judul: string, opsi: OpsiPilih<T>[], pengantar?: Anak): Promise<T | null> {
  let pilihan: T | null = null;
  const daftar = h(
    'div',
    { class: 'daftar-pilih' },
    opsi.map((o) =>
      h(
        'button',
        {
          type: 'button',
          class: `pilih ${o.kelas ?? ''}`,
          disabled: !!o.nonaktif,
          onclick: (ev: Event) => {
            suara.main('konfirmasi');
            pilihan = o.nilai;
            (ev.currentTarget as HTMLElement).closest('.dialog')?.querySelector<HTMLButtonElement>('.dialog-tombol [data-batal]')?.click();
          },
        },
        h('span', { class: 'pilih-label' }, o.label),
        o.sub ? h('small', {}, o.sub) : null,
      ),
    ),
  );
  await app.dialog(judul, h('div', {}, pengantar ? h('p', { class: 'petunjuk' }, pengantar) : null, daftar), [{ label: t('ui.batal'), batal: true }]);
  return pilihan;
}

/** Teks alasan penolakan reducer dungeon (dengan cadangan umum). */
export function teksTolak(alasan: string): string {
  const kunci = `dungeon.tolak.${alasan}`;
  return kamus()[kunci] ? t(kunci) : t('dungeon.tolak.umum');
}

export function hpTeks(k: Konten, g: GemaMilik): string {
  const maks = hpMaksGema(k, g);
  return `${Math.round(g.hp * maks)}/${maks}`;
}

/** Baris satu Gema milik pemain: potret, nama, level, HP, EXP. */
export function barisGema(app: App, k: Konten, g: GemaMilik, opsi: { aksi?: Anak | Anak[]; urutan?: number } = {}): HTMLElement {
  const w = k.wujud.get(g.wujud);
  const maks = hpMaksGema(k, g);
  const butuh = expKeLevelBerikut(k, g.level);
  const el = h(
    'div',
    { class: `gema-baris${g.hp <= 0 ? ' pingsan' : ''}`, role: 'listitem' },
    opsi.urutan !== undefined ? h('span', { class: 'lencana' }, opsi.urutan < 3 ? String(opsi.urutan + 1) : t('ui.cadangan')) : null,
    potret(g.wujud, { ukuran: 40 }),
    h(
      'div',
      { class: 'gema-info' },
      h('div', { class: 'gema-nama' }, h('strong', {}, namaGema(g.wujud)), h('span', {}, `Lv ${g.level}`), w ? h('span', { class: 'elemen-baris' }, w.elemen.map((e) => labelElemen(e, true))) : null),
      h('div', { class: 'gema-bar' }, bar('hp', g.hp * maks, maks, 'HP'), h('small', { class: 'angka-hp' }, g.hp <= 0 ? t('ui.pingsan') : `HP ${hpTeks(k, g)}`)),
      h('div', { class: 'gema-bar' }, bar('exp', g.exp, butuh, 'EXP'), h('small', {}, `EXP ${g.exp}/${butuh}`)),
    ),
    opsi.aksi ? h('div', { class: 'gema-aksi' }, opsi.aksi) : null,
  );
  tekanLama(el, () => void infoGema(app, g.wujud, g.level));
  return el;
}
