/**
 * Navigasi fokus spasial untuk UI HTML: panah/D-pad memindah fokus ke tombol
 * terdekat di arah itu, konfirmasi menekan tombol yang terfokus, batal menekan
 * tombol [data-batal]. Membuat keyboard & gamepad setara dengan sentuh.
 */
import type { AksiInput } from './aksi';

const SELEKTOR = 'button:not([disabled]), [data-fokus]:not([aria-disabled="true"]), input, select';

function terlihat(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
}

export function kandidat(akar: HTMLElement): HTMLElement[] {
  return [...akar.querySelectorAll<HTMLElement>(SELEKTOR)].filter(terlihat);
}

/** Pilih elemen terdekat di arah tertentu dari elemen asal. */
export function terdekat(asal: HTMLElement | null, daftar: HTMLElement[], arah: 'atas' | 'bawah' | 'kiri' | 'kanan'): HTMLElement | null {
  if (daftar.length === 0) return null;
  if (!asal || !daftar.includes(asal)) return daftar[0]!;
  const a = asal.getBoundingClientRect();
  const ax = a.left + a.width / 2;
  const ay = a.top + a.height / 2;
  let terbaik: HTMLElement | null = null;
  let skorTerbaik = Infinity;
  for (const el of daftar) {
    if (el === asal) continue;
    const r = el.getBoundingClientRect();
    const dx = r.left + r.width / 2 - ax;
    const dy = r.top + r.height / 2 - ay;
    const maju = arah === 'atas' ? -dy : arah === 'bawah' ? dy : arah === 'kiri' ? -dx : dx;
    const samping = arah === 'atas' || arah === 'bawah' ? Math.abs(dx) : Math.abs(dy);
    if (maju <= 1) continue;
    const skor = maju + samping * 2.2;
    if (skor < skorTerbaik) {
      skorTerbaik = skor;
      terbaik = el;
    }
  }
  return terbaik;
}

/** Tangani satu aksi untuk lapisan UI di `akar`. true = aksi terpakai. */
export function tanganiNavigasi(akar: HTMLElement, aksi: AksiInput): boolean {
  const daftar = kandidat(akar);
  const aktif = document.activeElement as HTMLElement | null;
  const dalam = aktif && akar.contains(aktif) ? aktif : null;
  switch (aksi) {
    case 'atas':
    case 'bawah':
    case 'kiri':
    case 'kanan': {
      if (dalam instanceof HTMLInputElement && dalam.type === 'range' && (aksi === 'kiri' || aksi === 'kanan')) {
        if (aksi === 'kiri') dalam.stepDown();
        else dalam.stepUp();
        dalam.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      }
      const tujuan = terdekat(dalam, daftar, aksi);
      if (tujuan) {
        tujuan.focus({ preventScroll: false });
        tujuan.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      return true;
    }
    case 'konfirmasi': {
      if (!dalam) {
        daftar[0]?.focus();
        return true;
      }
      if (dalam instanceof HTMLInputElement && dalam.type === 'checkbox') {
        dalam.click();
        return true;
      }
      dalam.click();
      return true;
    }
    case 'batal': {
      const batal = akar.querySelector<HTMLElement>('[data-batal]');
      if (batal && terlihat(batal)) {
        batal.click();
        return true;
      }
      return false;
    }
    default:
      return false;
  }
}
