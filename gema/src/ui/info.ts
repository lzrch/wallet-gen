/**
 * Panel info detail (tekan lama / Tab / tombol Y): Gema dan skill.
 * Semua angka penting tampil langsung (GDD: aturan desain UI).
 */
import { biayaSemangat } from '../core/battle/util';
import type { Unit } from '../core/battle/types';
import { konten } from '../core/konten';
import { statPadaLevel, skillTerbuka } from '../core/gema/stat';
import { namaGema, namaSkill, t } from '../core/teks';
import type { ElemenId } from '../schemas';
import type { App } from './aplikasi';
import { h } from './dom';
import { labelElemen, potret } from './komponen';

function relasiElemen(elemen: readonly ElemenId[]): HTMLElement {
  const k = konten();
  const lemah = new Set<ElemenId>();
  const unggul = new Set<ElemenId>();
  for (const e of elemen) {
    const d = k.elemen.get(e);
    d?.lemah.forEach((x) => lemah.add(x));
    d?.unggul.forEach((x) => unggul.add(x));
  }
  return h(
    'dl',
    { class: 'relasi' },
    h('dt', {}, t('ui.unggulAtas')),
    h('dd', {}, [...unggul].map((e) => labelElemen(e, true))),
    h('dt', {}, t('ui.lemahTerhadap')),
    h('dd', {}, [...lemah].map((e) => labelElemen(e, true))),
  );
}

/** Baris ringkas sebuah skill: elemen, jenis, Kuasa, biaya. */
export function barisSkill(id: string, biaya?: number): HTMLElement {
  const sk = konten().skill.get(id);
  if (!sk) return h('div', {}, id);
  return h(
    'div',
    { class: 'skill-info' },
    h('div', { class: 'skill-info-kepala' }, labelElemen(sk.elemen, true), h('strong', {}, namaSkill(id)), sk.khas ? h('span', { class: 'lencana' }, t('ui.khas')) : null),
    h('div', { class: 'skill-info-angka' }, t(`jenis.${sk.jenis}`), sk.kuasa ? ` · ${t('ui.kuasa', { n: sk.kuasa })}` : '', ` · ${biaya ?? sk.sm} ${t('ui.sp')}`),
    h('p', {}, t(`skill.${id}.desk`)),
  );
}

export async function infoGema(app: App, wujud: string, level: number): Promise<void> {
  const k = konten();
  const w = k.wujud.get(wujud);
  if (!w) return;
  const st = statPadaLevel(k, w, level);
  const isi = h(
    'div',
    { class: 'info-gema' },
    h('div', { class: 'info-kepala' }, potret(wujud, { ukuran: 64, hampa: !!w.bos }), h('div', {}, h('p', {}, `${t(`tahap.${w.tahap}`)} · ${t(`peran.${w.peran}`)} · Lv ${level}`), h('div', { class: 'elemen-baris' }, w.elemen.map((e) => labelElemen(e))))),
    h('p', { class: 'desk' }, t(`gema.${wujud}.desk`)),
    h('table', { class: 'tabel-stat' }, h('tbody', {}, (['hp', 'kuat', 'tahan', 'fokus', 'cepat'] as const).map((s) => h('tr', {}, h('th', {}, t(`stat.${s}`)), h('td', {}, s === 'hp' ? st.hpMaks : st[s]))))),
    relasiElemen(w.elemen),
    h('h3', {}, 'Skill'),
    skillTerbuka(w, level).map((id) => barisSkill(id)),
  );
  await app.dialog(namaGema(wujud), isi, [{ label: t('ui.tutup'), utama: true, batal: true }]);
}

/** Info unit di tengah battle (status, buff, Retakan). */
export async function infoUnit(app: App, u: Unit): Promise<void> {
  const k = konten();
  const isi = h(
    'div',
    { class: 'info-gema' },
    h('div', { class: 'info-kepala' }, potret(u.wujud, { ukuran: 64, hampa: !!u.retakanAwal }), h('div', {}, h('p', {}, `${t(`tahap.${u.tahap}`)} · Lv ${u.level}`), h('div', { class: 'elemen-baris' }, u.elemen.map((e) => labelElemen(e))))),
    h(
      'table',
      { class: 'tabel-stat' },
      h(
        'tbody',
        {},
        h('tr', {}, h('th', {}, t('stat.hp')), h('td', {}, `${u.hp}/${u.hpMaks}`)),
        h('tr', {}, h('th', {}, t('stat.semangat')), h('td', {}, `${u.semangat}/${k.aturan.battle.semangatMaks}`)),
        (['kuat', 'tahan', 'fokus', 'cepat'] as const).map((s) => h('tr', {}, h('th', {}, t(`stat.${s}`)), h('td', {}, u[s]))),
      ),
    ),
    u.mod.length ? h('p', {}, u.mod.map((m) => `${t(`stat.${m.stat}`)} ${m.nilai > 0 ? '+' : ''}${Math.round(m.nilai * 100)}%`).join(' · ')) : null,
    u.status.length ? h('p', {}, u.status.map((s) => t(`status.${s.id}`)).join(' · ')) : null,
    u.retakan ? h('div', {}, h('strong', {}, `${t('ui.retakan')}: `), u.retakan.map((e) => labelElemen(e, true))) : null,
    relasiElemen(u.elemen),
    u.tim === 'pemain' ? [...u.skill, ...(u.khas ? [u.khas] : [])].map((id) => barisSkill(id, biayaSemangat(k, u, k.skill.get(id)!))) : null,
  );
  await app.dialog(namaGema(u.wujud), isi, [{ label: t('ui.tutup'), utama: true, batal: true }]);
}
