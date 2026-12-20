/**
 * Kerangka aplikasi: pindah layar, dialog, toast, autosave, dan perutean
 * aksi input (sentuh/keyboard/gamepad lewat satu lapisan aksi).
 */
import type { Store } from '../core/state/store';
import { t } from '../core/teks';
import type { AksiInput, LapisanInput } from '../input/aksi';
import { tanganiNavigasi } from '../input/navigasi';
import type { SaveManager } from '../save/saveManager';
import type { Panggung } from '../scenes/panggung';
import { suara } from '../audio/suara';
import { h } from './dom';

export interface Layar {
  nama: string;
  el: HTMLElement;
  masuk?(): void;
  keluar?(): void;
  /** true = aksi sudah ditangani layar. */
  aksi?(a: AksiInput): boolean;
}

export interface TombolDialog {
  label: string;
  utama?: boolean;
  batal?: boolean;
}

export interface App {
  store: Store;
  save: SaveManager;
  input: LapisanInput;
  panggung: Panggung;
  akar: HTMLElement;
  ke(layar: Layar): void;
  layar(): Layar | null;
  toast(teks: string, ms?: number): void;
  dialog(judul: string, isi: string | Node, tombol: TombolDialog[]): Promise<number>;
  /** Simpan ke slot auto (ditunda sebentar agar tidak menulis terus-menerus). */
  autosave(segera?: boolean): void;
}

export function buatApp(opsi: { store: Store; save: SaveManager; input: LapisanInput; panggung: Panggung; akar: HTMLElement }): App {
  const { store, save, input, panggung, akar } = opsi;
  let aktif: Layar | null = null;
  const lapisanToast = h('div', { class: 'toast-wadah', role: 'status', 'aria-live': 'polite' });
  let dialogAktif: HTMLElement | null = null;
  let timerSave = 0;
  akar.append(lapisanToast);

  const app: App = {
    store,
    save,
    input,
    panggung,
    akar,
    ke(layar) {
      aktif?.keluar?.();
      aktif?.el.remove();
      aktif = layar;
      akar.prepend(layar.el);
      layar.el.classList.add('layar');
      layar.masuk?.();
      // Fokus awal untuk keyboard/gamepad.
      if (input.sumberTerakhir() !== 'sentuh') {
        requestAnimationFrame(() => layar.el.querySelector<HTMLElement>('[autofocus], button:not([disabled])')?.focus());
      }
    },
    layar: () => aktif,
    toast(teks, ms = 2200) {
      const el = h('div', { class: 'toast' }, teks);
      lapisanToast.append(el);
      setTimeout(() => el.classList.add('hilang'), ms);
      setTimeout(() => el.remove(), ms + 400);
    },
    dialog(judul, isiDialog, tombol) {
      return new Promise((selesai) => {
        const sebelum = document.activeElement as HTMLElement | null;
        const tutup = (i: number) => {
          latar.remove();
          dialogAktif = null;
          sebelum?.focus?.();
          selesai(i);
        };
        const tombolEl = tombol.map((b, i) =>
          h('button', { type: 'button', class: b.utama ? 'utama' : '', 'data-batal': b.batal ? '' : null, onclick: () => { suara.main(b.batal ? 'batal' : 'konfirmasi'); tutup(i); } }, b.label),
        );
        const kotak = h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': judul }, h('h2', {}, judul), typeof isiDialog === 'string' ? h('p', {}, isiDialog) : isiDialog, h('div', { class: 'dialog-tombol' }, tombolEl));
        const latar = h('div', { class: 'dialog-latar' }, kotak);
        latar.addEventListener('click', (e) => {
          if (e.target === latar) {
            const iBatal = tombol.findIndex((b) => b.batal);
            if (iBatal >= 0) tutup(iBatal);
          }
        });
        akar.append(latar);
        dialogAktif = kotak;
        requestAnimationFrame(() => (tombolEl.find((_, i) => tombol[i]!.utama) ?? tombolEl[0])?.focus());
      });
    },
    autosave(segera = false) {
      clearTimeout(timerSave);
      const tulis = () => {
        save.simpan('auto', store.get()).catch((e: unknown) => console.warn('Autosave gagal', e));
      };
      if (segera) tulis();
      else timerSave = window.setTimeout(tulis, 400);
    },
  };

  input.dengar((a) => {
    if (dialogAktif) {
      if (a === 'menu') return true;
      return tanganiNavigasi(dialogAktif, a);
    }
    if (!aktif) return false;
    if (aktif.aksi?.(a)) return true;
    if (a === 'menu' || a === 'info' || a === 'kecepatan' || a.startsWith('skill')) return false;
    const dipakai = tanganiNavigasi(aktif.el, a);
    if (dipakai && (a === 'atas' || a === 'bawah' || a === 'kiri' || a === 'kanan')) suara.main('pindah');
    return dipakai;
  });

  // Simpan otomatis setiap kali aplikasi diminimalkan / ditutup (GDD: sesi singkat).
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      app.autosave(true);
      suara.jeda(true);
    } else {
      suara.jeda(false);
    }
  });
  window.addEventListener('pagehide', () => app.autosave(true));

  // Hitung waktu main per menit.
  setInterval(() => {
    if (document.visibilityState === 'visible') store.kirim({ tipe: 'waktuMain', detik: 60 });
  }, 60_000);

  return app;
}

/** Judul bagian + tombol kembali standar. */
export function kepala(judul: string, kembali: () => void): HTMLElement {
  return h(
    'header',
    { class: 'kepala' },
    h('button', { type: 'button', class: 'kembali', 'data-batal': '', 'aria-label': t('ui.kembali'), onclick: () => { suara.main('batal'); kembali(); } }, '←'),
    h('h1', {}, judul),
  );
}
