/**
 * Lapisan aksi: sentuh, keyboard, dan gamepad diterjemahkan ke satu set aksi
 * yang sama, sehingga ketiga jenis kontrol selalu setara. Tidak ada aksi yang
 * hanya bisa lewat hover.
 */
export type AksiInput =
  | 'konfirmasi'
  | 'batal'
  | 'menu'
  | 'atas'
  | 'bawah'
  | 'kiri'
  | 'kanan'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'skill4'
  | 'info'
  | 'kecepatan';

export type SumberInput = 'keyboard' | 'gamepad' | 'sentuh';

/** Peta tombol keyboard (KeyboardEvent.code / key) → aksi. */
export const PETA_KEYBOARD: Record<string, AksiInput> = {
  Enter: 'konfirmasi',
  NumpadEnter: 'konfirmasi',
  Space: 'konfirmasi',
  Escape: 'batal',
  Backspace: 'batal',
  KeyM: 'menu',
  ArrowUp: 'atas',
  KeyW: 'atas',
  ArrowDown: 'bawah',
  KeyS: 'bawah',
  ArrowLeft: 'kiri',
  KeyA: 'kiri',
  ArrowRight: 'kanan',
  KeyD: 'kanan',
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Digit4: 'skill4',
  Numpad1: 'skill1',
  Numpad2: 'skill2',
  Numpad3: 'skill3',
  Numpad4: 'skill4',
  Tab: 'info',
  KeyF: 'kecepatan',
};

/** Peta tombol gamepad (standard mapping) → aksi. */
export const PETA_GAMEPAD: Record<number, AksiInput> = {
  0: 'konfirmasi', // A / Silang
  1: 'batal', // B / Lingkaran
  3: 'info', // Y / Segitiga
  5: 'kecepatan', // R1
  9: 'menu', // Start
  12: 'atas',
  13: 'bawah',
  14: 'kiri',
  15: 'kanan',
};

type Pendengar = (aksi: AksiInput, sumber: SumberInput) => boolean | void;

export interface LapisanInput {
  dengar(fn: Pendengar): () => void;
  /** Kirim aksi dari sumber lain (mis. tombol sentuh virtual). */
  pancar(aksi: AksiInput, sumber: SumberInput): void;
  sumberTerakhir(): SumberInput;
  hancurkan(): void;
}

function sedangMengetik(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el?.tagName) return false;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea' || el.isContentEditable) return true;
  if (tag !== 'input') return false;
  const tipe = (el as HTMLInputElement).type;
  return !['button', 'checkbox', 'radio', 'range', 'submit', 'file'].includes(tipe);
}

export function buatLapisanInput(win: Window = window): LapisanInput {
  const pendengar: Pendengar[] = [];
  let terakhir: SumberInput = 'sentuh';
  let raf = 0;

  const pancar = (aksi: AksiInput, sumber: SumberInput): boolean => {
    terakhir = sumber;
    document.documentElement.dataset.input = sumber;
    // Pendengar terbaru diprioritaskan (lapisan UI paling atas).
    for (let i = pendengar.length - 1; i >= 0; i--) {
      if (pendengar[i]!(aksi, sumber) === true) return true;
    }
    return false;
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (sedangMengetik(e.target)) return;
    const aksi = PETA_KEYBOARD[e.code] ?? PETA_KEYBOARD[e.key];
    if (!aksi) return;
    if (pancar(aksi, 'keyboard')) e.preventDefault();
  };
  const onPointer = (e: PointerEvent) => {
    terakhir = e.pointerType === 'mouse' ? 'keyboard' : 'sentuh';
    document.documentElement.dataset.input = e.pointerType === 'mouse' ? 'mouse' : 'sentuh';
  };
  win.addEventListener('keydown', onKey);
  win.addEventListener('pointerdown', onPointer, { passive: true });

  // Gamepad: polling tiap frame, dengan auto-ulang untuk arah.
  const sebelumnya = new Map<number, boolean>();
  const tahanSejak = new Map<number, number>();
  const ULANG_AWAL = 380;
  const ULANG = 140;
  const poll = (t: number) => {
    raf = win.requestAnimationFrame(poll);
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const pad = [...pads].find((p) => p && p.connected);
    if (!pad) return;
    const tekan = new Map<number, boolean>();
    for (const [i, b] of pad.buttons.entries()) tekan.set(i, b.pressed);
    // Stik kiri sebagai D-pad.
    const [x = 0, y = 0] = pad.axes;
    if (y < -0.55) tekan.set(12, true);
    if (y > 0.55) tekan.set(13, true);
    if (x < -0.55) tekan.set(14, true);
    if (x > 0.55) tekan.set(15, true);
    for (const [tombol, aksi] of Object.entries(PETA_GAMEPAD)) {
      const n = Number(tombol);
      const kini = tekan.get(n) ?? false;
      const dulu = sebelumnya.get(n) ?? false;
      if (kini && !dulu) {
        tahanSejak.set(n, t);
        pancar(aksi, 'gamepad');
      } else if (kini && n >= 12 && n <= 15) {
        const sejak = tahanSejak.get(n) ?? t;
        if (t - sejak > ULANG_AWAL) {
          tahanSejak.set(n, t - ULANG_AWAL + ULANG);
          pancar(aksi, 'gamepad');
        }
      }
      sebelumnya.set(n, kini);
    }
  };
  raf = win.requestAnimationFrame(poll);

  return {
    dengar(fn) {
      pendengar.push(fn);
      return () => {
        const i = pendengar.indexOf(fn);
        if (i >= 0) pendengar.splice(i, 1);
      };
    },
    pancar: (a, s) => void pancar(a, s),
    sumberTerakhir: () => terakhir,
    hancurkan() {
      win.removeEventListener('keydown', onKey);
      win.removeEventListener('pointerdown', onPointer);
      win.cancelAnimationFrame(raf);
    },
  };
}
