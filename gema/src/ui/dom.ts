/** Pembantu kecil untuk membangun DOM tanpa framework. */

export type Anak = Node | string | number | null | undefined | false;
type Atribut = Record<string, string | number | boolean | null | undefined | EventListener>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attr: Atribut = {}, ...anak: (Anak | Anak[])[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [kunci, nilai] of Object.entries(attr)) {
    if (nilai === null || nilai === undefined || nilai === false) continue;
    if (kunci.startsWith('on') && typeof nilai === 'function') {
      el.addEventListener(kunci.slice(2), nilai as EventListener);
    } else if (kunci === 'class') {
      el.className = String(nilai);
    } else if (kunci === 'style') {
      el.setAttribute('style', String(nilai));
    } else if (nilai === true) {
      el.setAttribute(kunci, '');
    } else {
      el.setAttribute(kunci, String(nilai));
    }
  }
  tambahAnak(el, anak);
  return el;
}

function tambahAnak(el: Element, anak: (Anak | Anak[])[]): void {
  for (const a of anak.flat()) {
    if (a === null || a === undefined || a === false) continue;
    el.append(typeof a === 'string' || typeof a === 'number' ? String(a) : a);
  }
}

/** Ganti seluruh isi elemen. */
export function isi(el: Element, ...anak: (Anak | Anak[])[]): void {
  el.replaceChildren();
  tambahAnak(el, anak);
}

/** Tombol standar (minimal 48 px, bisa difokus keyboard/gamepad). */
export function tombol(label: Anak | Anak[], aksi: () => void, attr: Atribut = {}): HTMLButtonElement {
  return h('button', { type: 'button', ...attr, onclick: () => aksi() }, label);
}

/**
 * Tekan lama (sentuh) atau klik kanan = info detail. Tidak ada aksi yang
 * hanya bisa lewat hover (GDD: UI/UX).
 */
export function tekanLama(el: HTMLElement, fn: () => void, ms = 450): void {
  let timer = 0;
  let terpicu = false;
  const batal = () => {
    clearTimeout(timer);
    timer = 0;
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    terpicu = false;
    batal();
    timer = window.setTimeout(() => {
      terpicu = true;
      fn();
    }, ms);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) el.addEventListener(ev, batal);
  el.addEventListener(
    'click',
    (e) => {
      if (terpicu) {
        e.preventDefault();
        e.stopImmediatePropagation();
        terpicu = false;
      }
    },
    true,
  );
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    fn();
  });
}

export const tunggu = (ms: number) => new Promise<void>((r) => setTimeout(r, Math.max(0, ms)));
