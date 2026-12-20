/**
 * Komponen UI kecil yang dipakai bersama: ikon elemen (bentuk + warna, aman
 * untuk buta warna, selalu ada label), potret Gema, bar HP/Semangat.
 */
import { konten } from '../core/konten';
import { namaElemen, namaGema, t } from '../core/teks';
import type { ElemenId } from '../schemas';
import { urlPotret } from '../grafis/piksel';
import { h } from './dom';

const NS = 'http://www.w3.org/2000/svg';

/** Path SVG 16×16 per bentuk elemen. */
const PATH_BENTUK: Record<string, string> = {
  segitiga: 'M8 1 L15 14 L1 14 Z',
  tetes: 'M8 1 C11 6 13 8 13 10.5 A5 5 0 0 1 3 10.5 C3 8 5 6 8 1 Z',
  belah: 'M8 1 L15 8 L8 15 L1 8 Z',
  kotak: 'M2 2 H14 V14 H2 Z',
  kilat: 'M9 1 L3 9 H7 L6 15 L13 6 H9 Z',
  daun: 'M2 14 C2 6 7 2 14 2 C14 9 10 14 2 14 Z',
  bintang: 'M8 1 L10 6 L15 6 L11 9.5 L12.5 15 L8 11.8 L3.5 15 L5 9.5 L1 6 L6 6 Z',
  sabit: 'M11 1.5 A7 7 0 1 0 14.5 11 A5.5 5.5 0 1 1 11 1.5 Z',
  netral: 'M8 2 A6 6 0 1 1 7.99 2 Z',
};

export function warnaElemen(id: ElemenId | null): string {
  if (!id) return '#c9c2d6';
  return konten().elemen.get(id)?.warna ?? '#c9c2d6';
}

/** Ikon bentuk elemen (SVG). */
export function svgElemen(id: ElemenId | null, ukuran = 16): SVGSVGElement {
  const bentuk = id ? (konten().elemen.get(id)?.bentuk ?? 'netral') : 'netral';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(ukuran));
  svg.setAttribute('height', String(ukuran));
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('ikon-elemen');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', PATH_BENTUK[bentuk] ?? PATH_BENTUK.netral!);
  p.setAttribute('fill', warnaElemen(id));
  p.setAttribute('stroke', '#1b1020');
  p.setAttribute('stroke-width', '1.2');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}

/** Ikon + label teks elemen. */
export function labelElemen(id: ElemenId | null, pendek = false): HTMLSpanElement {
  return h('span', { class: `label-elemen${pendek ? ' pendek' : ''}` }, svgElemen(id), h('span', {}, namaElemen(id)));
}

export function potret(wujud: string, opsi: { hampa?: boolean; ukuran?: number; elemen?: ElemenId } = {}): HTMLImageElement {
  const img = h('img', {
    class: 'potret',
    alt: namaGema(wujud),
    src: urlPotret(wujud, { hampa: opsi.hampa, warnaElemen: opsi.elemen ? warnaElemen(opsi.elemen) : undefined }),
    draggable: 'false',
  });
  if (opsi.ukuran) {
    img.style.width = `${opsi.ukuran}px`;
    img.style.height = `${opsi.ukuran}px`;
  }
  return img;
}

/** Bar isi (HP/Semangat). */
export function bar(kelas: string, nilai: number, maks: number, label?: string): HTMLDivElement {
  const persen = maks > 0 ? Math.max(0, Math.min(1, nilai / maks)) : 0;
  const el = h('div', { class: `bar ${kelas}`, role: 'meter', 'aria-valuemin': 0, 'aria-valuemax': maks, 'aria-valuenow': Math.round(nilai), 'aria-label': label ?? kelas });
  const isiBar = h('div', { class: 'bar-isi' });
  isiBar.style.width = `${persen * 100}%`;
  el.append(isiBar);
  return el;
}

export function aturBar(el: HTMLElement, nilai: number, maks: number): void {
  const persen = maks > 0 ? Math.max(0, Math.min(1, nilai / maks)) : 0;
  const isiBar = el.querySelector<HTMLElement>('.bar-isi');
  if (isiBar) isiBar.style.width = `${persen * 100}%`;
  el.setAttribute('aria-valuenow', String(Math.round(nilai)));
  el.classList.toggle('kritis', persen <= 0.25);
}

/** Label efektivitas penyerang elemen → target. */
export function teksEfektif(e: 'unggul' | 'netral' | 'kalah'): string {
  return t(`efektif.${e}`);
}
