/**
 * Bagian HUD battle yang berupa HTML di atas canvas: label unit (HP,
 * Semangat, status, Retakan), angka melayang, pengumuman, Garis Giliran,
 * dan tabel Resonansi mini.
 */
import { pratinjauGiliran } from '../../core/battle/giliran';
import type { BattleState, JejakResonansi } from '../../core/battle/types';
import { konten } from '../../core/konten';
import { namaGema, namaSkill, t } from '../../core/teks';
import type { ElemenId } from '../../schemas';
import { h, isi } from '../dom';
import { aturBar, bar, potret, svgElemen, warnaElemen } from '../komponen';
import type { UnitTampil } from './model';

// ------------------------------------------------------------------ label unit

const STATUS_KELAS: Record<string, string> = { terbakar: 'api', racun: 'racun', kejut: 'petir', lambat: 'air' };

export function buatPlat(u: UnitTampil): HTMLElement {
  const el = h(
    'div',
    { class: `plat plat-${u.tim}`, 'data-id': u.id, 'data-fokus': '', tabindex: '-1' },
    h('div', { class: 'plat-nama' }, h('span', { class: 'nama' }, namaGema(u.wujud)), h('span', { class: 'lv' }, `Lv${u.level}`)),
    h('div', { class: 'plat-hp' }, bar('hp', u.hp, u.hpMaks, t('stat.hp')), h('span', { class: 'angka-hp' })),
    h(
      'div',
      { class: 'plat-bawah' },
      h('div', { class: 'sm', role: 'meter', 'aria-label': t('stat.semangat'), 'aria-valuemin': 0, 'aria-valuemax': konten().aturan.battle.semangatMaks }),
      h('div', { class: 'plat-tanda' }),
    ),
  );
  perbaruiPlat(el, u);
  return el;
}

export function perbaruiPlat(el: HTMLElement, u: UnitTampil): void {
  aturBar(el.querySelector<HTMLElement>('.bar.hp')!, u.hp, u.hpMaks);
  el.querySelector('.angka-hp')!.textContent = `${u.hp}/${u.hpMaks}`;
  const maks = konten().aturan.battle.semangatMaks;
  const sm = el.querySelector<HTMLElement>('.sm')!;
  sm.setAttribute('aria-valuenow', String(u.semangat));
  sm.title = `${t('stat.semangat')} ${u.semangat}/${maks}`;
  if (sm.childElementCount !== maks) isi(sm, Array.from({ length: maks }, () => h('i')));
  [...sm.children].forEach((c, i) => c.classList.toggle('isi', i < u.semangat));
  const tanda: (HTMLElement | null)[] = [];
  for (const s of u.status) tanda.push(h('span', { class: `chip status-${STATUS_KELAS[s] ?? s}` }, t(`status.${s}`)));
  if (u.perisai > 0) tanda.push(h('span', { class: 'chip perisai' }, `${t('status.perisai')} ${u.perisai}`));
  if (u.kebal) tanda.push(h('span', { class: 'chip perisai' }, t('status.kebal')));
  if (u.kuda) tanda.push(h('span', { class: 'chip kuda' }, t('status.kuda')));
  if (u.bertahan) tanda.push(h('span', { class: 'chip kuda' }, t('status.bertahan')));
  if (u.pecah) tanda.push(h('span', { class: 'chip pecah' }, t('status.pecah')));
  if (u.retakanAwal) {
    const sisa = [...(u.retakan ?? [])];
    tanda.push(
      h(
        'span',
        { class: 'retakan', title: t('ui.retakan') },
        u.retakanAwal.map((e) => {
          const i = sisa.indexOf(e);
          const utuh = i >= 0;
          if (utuh) sisa.splice(i, 1);
          const ikon = h('span', { class: `retak-ikon${utuh ? '' : ' pecah'}`, title: e }, svgElemen(e, 14));
          return ikon;
        }),
      ),
    );
  }
  isi(el.querySelector('.plat-tanda')!, tanda);
  el.classList.toggle('pingsan', u.pingsan);
  el.classList.toggle('menyiapkan', !!u.menyiapkan);
  el.hidden = u.slot < 0 || u.pingsan;
}

// ------------------------------------------------------------------ angka melayang

export type JenisAngka = 'damage' | 'unggul' | 'kalah' | 'heal' | 'info' | 'buruk' | 'besar';

const SKALA_TINGKAT: Record<string, number> = { ringan: 1, sedang: 1.2, berat: 1.5, sinematik: 1.8 };

export function angka(lapisan: HTMLElement, x: number, y: number, teks: string, jenis: JenisAngka, kec: number, urutan = 0, tingkat = 'ringan'): void {
  // Label efektivitas ("Super effective") di baris kecil di bawah angka, supaya angka besar tetap muat.
  const pisah = jenis === 'unggul' || jenis === 'kalah' ? /^(\S+) (.+)$/.exec(teks) : null;
  const el = h('div', { class: `angka angka-${jenis} t-${tingkat}` }, ...(pisah ? [pisah[1]!, h('small', { class: 'angka-label' }, pisah[2]!)] : [teks]));
  el.style.top = `${y - urutan * 18}px`;
  el.style.setProperty('--durasi', `${Math.round(1100 / kec)}ms`);
  lapisan.append(el);
  // Jepit ke dalam arena: skala tingkat (sampai 1.8×) bisa mendorong teks keluar layar.
  const skala = (SKALA_TINGKAT[tingkat] ?? 1) * 1.1; // 1.1 = puncak keyframe `naik`
  const setengah = (el.offsetWidth * skala) / 2 + 4;
  const lebar = lapisan.clientWidth || x * 2;
  el.style.left = `${Math.min(Math.max(x, setengah), Math.max(setengah, lebar - setengah))}px`;
  el.addEventListener('animationend', () => el.remove());
  setTimeout(() => el.remove(), 2500);
}

// ------------------------------------------------------------------ pengumuman

export function umumkan(el: HTMLElement, teks: string | Node, kelas: string, ms: number): void {
  const isiEl = h('div', { class: `umum ${kelas}` }, teks);
  isiEl.style.setProperty('--durasi', `${Math.max(250, Math.round(ms))}ms`);
  el.replaceChildren(isiEl);
  isiEl.addEventListener('animationend', () => isiEl.remove());
}

// ------------------------------------------------------------------ Garis Giliran

export function gambarGaris(el: HTMLElement, s: BattleState, model: Map<string, UnitTampil>): void {
  const k = konten();
  const slot = pratinjauGiliran(k, s, k.aturan.battle.garisGiliran);
  let putaranTerakhir = slot[0]?.putaran ?? 0;
  const anak: HTMLElement[] = [];
  slot.forEach((p, i) => {
    const u = model.get(p.unit);
    if (!u) return;
    if (p.putaran !== putaranTerakhir) {
      putaranTerakhir = p.putaran;
      anak.push(h('span', { class: 'garis-pemisah', title: t('ui.putaran', { n: p.putaran }) }));
    }
    anak.push(
      h(
        'span',
        {
          class: `garis-item tim-${u.tim}${p.sekarang ? ' sekarang' : ''}${p.gelombang ? ' gelombang' : ''}`,
          'data-unit': u.id,
          title: `${i === 0 ? `${t('ui.sekarang')}: ` : ''}${namaGema(u.wujud)}${p.gelombang ? ` (${t('ui.gelombangLabel')})` : ''}`,
        },
        potret(u.wujud, { hampa: u.hampa }),
        p.gelombang ? h('b', { class: 'tanda-gelombang' }, '»') : null,
      ),
    );
  });
  isi(el, anak);
  el.setAttribute('aria-label', `${t('ui.garisGiliran')}: ${slot.map((p) => namaGema(model.get(p.unit)?.wujud ?? '')).join(', ')}`);
}

/** Majukan Garis Giliran saat event giliran diputar (sebelum sinkron penuh). */
export function majukanGaris(el: HTMLElement, unit: string): void {
  const item = [...el.querySelectorAll<HTMLElement>('.garis-item')];
  const i = item.findIndex((x) => x.dataset.unit === unit);
  if (i < 0) return;
  for (let j = 0; j < i; j++) item[j]!.remove();
  for (const x of el.querySelectorAll('.garis-pemisah')) {
    if (x === el.firstElementChild) x.remove();
  }
  item.forEach((x) => x.classList.remove('sekarang'));
  item[i]!.classList.add('sekarang');
}

// ------------------------------------------------------------------ Resonansi

/** Elemen yang sudah mengenai musuh mana pun putaran ini (jejak tim pemain). */
function elemenTerjejak(s: BattleState): Set<ElemenId> {
  const set = new Set<ElemenId>();
  for (const [id, j] of Object.entries(s.resonansiPutaran) as [string, JejakResonansi][]) {
    const u = s.units.find((x) => x.id === id);
    if (!u || u.tim !== 'musuh' || j.sudah) continue;
    j.pemain.forEach((e) => set.add(e));
  }
  return set;
}

export function gambarResonansi(el: HTMLElement, s: BattleState | null, lengkap: boolean): void {
  const k = konten();
  const jejak = s ? elemenTerjejak(s) : new Set<ElemenId>();
  const baris = k.resonansi.map((r) => {
    const [a, b] = r.pasangan;
    const siap = jejak.has(a) || (b === '*' ? jejak.size > 0 : jejak.has(b));
    return h(
      'li',
      { class: `reso${siap ? ' siap' : ''}`, title: t(`resonansi.${r.id}.desk`) },
      h('span', { class: 'reso-pasangan' }, svgElemen(a, 12), b === '*' ? h('span', { class: 'bintang-semua' }, '*') : svgElemen(b, 12)),
      h('span', { class: 'reso-nama' }, t(`resonansi.${r.id}`)),
      lengkap ? h('span', { class: 'reso-desk' }, t(`resonansi.${r.id}.desk`)) : null,
    );
  });
  isi(el, h('ul', {}, baris));
}

/** Teks telegraf bos untuk label & pengumuman. */
export function teksTelegraf(u: UnitTampil, model: Map<string, UnitTampil>): string {
  if (!u.menyiapkan) return '';
  const target = u.menyiapkan.target ? model.get(u.menyiapkan.target) : null;
  return t('ui.menyiapkan', { skill: namaSkill(u.menyiapkan.skill), target: target ? namaGema(target.wujud) : t('ui.tim') });
}

export { warnaElemen };
