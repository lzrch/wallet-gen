/**
 * Petak dungeon 16×16 dan objek peta, digambar prosedural (GDD "Strategi aset":
 * Fase 0–2 memakai gambar dari kode). Palet Lapisan 1 Pasar Kenangan:
 * jingga lampion, merah bata, kuning hangat. Cahaya dari kiri atas,
 * tanpa anti-alias (semua operasi di grid piksel bulat).
 */

export const UKURAN_PETAK = 16;

type Gambar = (c: CanvasRenderingContext2D) => void;

function kanvas(w: number, h: number, gambar: Gambar): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  gambar(ctx);
  return c;
}

function kotak(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, warna: string): void {
  c.fillStyle = warna;
  c.fillRect(x, y, w, h);
}

/** Pola piksel dari teks: tiap karakter = indeks palet, '.' = kosong. */
function pola(c: CanvasRenderingContext2D, baris: readonly string[], palet: Record<string, string>, ox = 0, oy = 0): void {
  baris.forEach((b, y) =>
    [...b].forEach((ch, x) => {
      const w = palet[ch];
      if (w) kotak(c, ox + x, oy + y, 1, 1, w);
    }),
  );
}

/** Hash kecil deterministik untuk variasi petak per posisi. */
export function acakPetak(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export interface PaletLapisan {
  latar: string;
  lantai: string;
  lantaiTerang: string;
  lantaiGelap: string;
  bata: string;
  bataTerang: string;
  bataGelap: string;
  depan: string;
  depanGelap: string;
  lampion: string;
  cahaya: string;
}

export const PALET: Record<number, PaletLapisan> = {
  1: {
    latar: '#140c1c',
    lantai: '#4d2b2f',
    lantaiTerang: '#663a36',
    lantaiGelap: '#38202a',
    bata: '#c0583c',
    bataTerang: '#e07a4e',
    bataGelap: '#7a2f26',
    depan: '#8c3a2c',
    depanGelap: '#4a1d1a',
    lampion: '#ff8c3a',
    cahaya: '#ffd23f',
  },
};

export function palet(lapisan: number): PaletLapisan {
  return PALET[lapisan] ?? PALET[1]!;
}

/** Lantai paving: bata 8×4 berselang, variasi kecil per petak. */
export function petakLantai(p: PaletLapisan, variasi: number): HTMLCanvasElement {
  return kanvas(16, 16, (c) => {
    kotak(c, 0, 0, 16, 16, p.lantaiGelap);
    for (let by = 0; by < 4; by++) {
      const geser = by % 2 ? 4 : 0;
      for (let bx = -1; bx < 3; bx++) {
        const x = bx * 8 + geser;
        kotak(c, x + 1, by * 4 + 1, 7, 3, p.lantai);
        kotak(c, x + 1, by * 4 + 1, 6, 1, p.lantaiTerang);
      }
    }
    // Bintik kenangan: kertas, daun, atau koin kecil di sela paving.
    if (variasi % 5 === 0) kotak(c, 4 + (variasi % 7), 6 + (variasi % 5), 1, 1, p.cahaya);
    if (variasi % 7 === 1) kotak(c, 10, 11, 2, 1, p.lantaiTerang);
  });
}

/** Muka atas dinding (bata merah). */
export function petakDinding(p: PaletLapisan): HTMLCanvasElement {
  return kanvas(16, 16, (c) => {
    kotak(c, 0, 0, 16, 16, p.bataGelap);
    for (let by = 0; by < 4; by++) {
      const geser = by % 2 ? 4 : 0;
      for (let bx = -1; bx < 3; bx++) {
        const x = bx * 8 + geser;
        kotak(c, x + 1, by * 4, 7, 3, p.bata);
        kotak(c, x + 1, by * 4, 7, 1, p.bataTerang);
      }
    }
  });
}

/** Muka depan dinding (terlihat bila di bawahnya lantai), kadang dengan lampion. */
export function petakDindingDepan(p: PaletLapisan, lampion: boolean): HTMLCanvasElement {
  return kanvas(16, 16, (c) => {
    kotak(c, 0, 0, 16, 16, p.depanGelap);
    kotak(c, 0, 0, 16, 3, p.bata);
    kotak(c, 0, 0, 16, 1, p.bataTerang);
    for (let by = 0; by < 3; by++) {
      const geser = by % 2 ? 4 : 0;
      for (let bx = -1; bx < 3; bx++) kotak(c, bx * 8 + geser + 1, 4 + by * 4, 7, 3, p.depan);
    }
    kotak(c, 0, 15, 16, 1, '#2a1018');
    if (lampion) {
      pola(c, ['..k..', '.lLl.', 'lLcLl', 'lLcLl', '.lLl.', '..k..'], { k: '#3a1418', l: '#d9472c', L: p.lampion, c: '#ffe08a' }, 5, 4);
    }
  });
}

export function petakRetak(p: PaletLapisan): HTMLCanvasElement {
  const dasar = petakDindingDepan(p, false);
  return kanvas(16, 16, (c) => {
    c.drawImage(dasar, 0, 0);
    pola(c, ['....r.....', '...rw.....', '..rw.r....', '..w..wr...', '.rw...w...', '.w....rw..', 'r......w..', '.......rw.'], { w: '#f4efe6', r: '#2a1018' }, 3, 4);
  });
}

export function petakTangga(p: PaletLapisan): HTMLCanvasElement {
  const dasar = petakLantai(p, 3);
  return kanvas(16, 16, (c) => {
    c.drawImage(dasar, 0, 0);
    kotak(c, 2, 2, 12, 12, '#1b1020');
    for (let i = 0; i < 4; i++) {
      kotak(c, 3 + i, 3 + i * 3, 10 - i * 2, 2, i % 2 ? '#b06a30' : '#e0a050');
      kotak(c, 3 + i, 3 + i * 3, 10 - i * 2, 1, p.cahaya);
    }
  });
}

const PALET_PETI = { k: '#2a1018', w: '#a0642a', W: '#c98a44', d: '#5e3414', g: '#ffd23f', G: '#fff2a8', h: '#1b1020' };

export function gambarPeti(buka: boolean): HTMLCanvasElement {
  return kanvas(16, 16, (c) =>
    pola(
      c,
      buka
        ? ['................', '................', '..kkkkkkkkkkkk..', '..kWWWWWWWWWWk..', '..kwwwwwwwwwwk..', '..kkkkkkkkkkkk..', '..khhhhhhhhhhk..', '..kdhhhhhhhhdk..', '..kwwwwwwwwwwk..', '..kWWWWggWWWWk..', '..kwwwwggwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kkkkkkkkkkkk..']
        : ['................', '................', '................', '...kkkkkkkkkk...', '..kWWWWWWWWWWk..', '..kwwwwwwwwwwk..', '..kwwwwwwwwwwk..', '..kggggGGggggk..', '..kwwwwggwwwwk..', '..kWWWwGGwWWWk..', '..kwwwwggwwwwk..', '..kwwwwwwwwwwk..', '..kddddddddddk..', '..kkkkkkkkkkkk..'],
      PALET_PETI,
    ),
  );
}

export function gambarJebakan(jenis: 'listrik' | 'ranjau' | 'kabut'): HTMLCanvasElement {
  return kanvas(16, 16, (c) => {
    if (jenis === 'listrik') pola(c, ['......yy....', '.....yy.....', '....yyyyy...', '.......yy...', '......yy....', '.....y......'], { y: '#ffd23f' }, 3, 5);
    else if (jenis === 'ranjau') pola(c, ['...r...', '..rRr..', '.rRwRr.', 'rRwwwRr', '.rRwRr.', '..rRr..', '...r...'], { r: '#7a1020', R: '#e8452c', w: '#ffb3a8' }, 4, 4);
    else pola(c, ['...gggg...', '.gGGGGGg..', 'gGGggGGGg.', '.gGGGGGGGg', '..ggggggg.'], { g: '#7d7590', G: '#b8b0c8' }, 3, 5);
  });
}

/** Objek Titik Rehat: kedai jamu (rawat), lapak lampion (toko), gerbang pulang. */
export function gambarObjek(jenis: 'rawat' | 'toko' | 'pulang'): HTMLCanvasElement {
  return kanvas(16, 16, (c) => {
    if (jenis === 'rawat') {
      pola(c, [
        '................',
        '..kkkkkkkkkkkk..',
        '..kgGgGgGgGgGk..',
        '..kkkkkkkkkkkk..',
        '...k........k...',
        '...k.kk..kk.k...',
        '...k.bb..bb.k...',
        '...k.bB..bB.k...',
        '..kkkkkkkkkkkk..',
        '..kwWWWWWWWWwk..',
        '..kwwwlLlwwwwk..',
        '..kwwwLlLwwwwk..',
        '..kwwwwwwwwwwk..',
        '..kddddddddddk..',
        '..kkkkkkkkkkkk..',
        '................',
      ], { k: '#2a1018', g: '#2f8f4e', G: '#7ad08a', b: '#3fb6a8', B: '#a8f0e0', w: '#a0642a', W: '#c98a44', d: '#5e3414', l: '#2f8f4e', L: '#7ad08a' });
    } else if (jenis === 'toko') {
      pola(c, [
        '..kkkkkkkkkkkk..',
        '.kRwRwRwRwRwRwk.',
        '.kRwRwRwRwRwRwk.',
        '..kkkkkkkkkkkk..',
        '...k..lL..k.....',
        '...k.lLcl.k.....',
        '...k..lL..k.....',
        '...k......k.....',
        '..kkkkkkkkkkkk..',
        '..kAAAAAAAAAAk..',
        '..kayyagggaaak..',
        '..kayyagggaaak..',
        '..kaaaaaaaaaak..',
        '..kddddddddddk..',
        '..kkkkkkkkkkkk..',
        '................',
      ], { k: '#2a1018', R: '#e8452c', w: '#fff8ec', l: '#d9472c', L: '#ff8c3a', c: '#ffe08a', a: '#a0642a', A: '#c98a44', d: '#5e3414', y: '#ffd23f', g: '#4fb06a' });
    } else {
      pola(c, [
        '.....kkkkkk.....',
        '...kkpPPPPpkk...',
        '..kpPttttttPpk..',
        '.kpPtTTTTTTtPpk.',
        '.kPtTt....tTtPk.',
        'kpPtT......TtPpk',
        'kPtT...cc...TtPk',
        'kPtT..cCCc..TtPk',
        'kPtT..cCCc..TtPk',
        'kPtT...cc...TtPk',
        'kpPtT......TtPpk',
        '.kPtTt....tTtPk.',
        '.kpPtTTTTTTtPpk.',
        '..kpPttttttPpk..',
        '...kkpPPPPpkk...',
        '.....kkkkkk.....',
      ], { k: '#1b1020', p: '#5a3cb0', P: '#8a5cff', t: '#2a9d94', T: '#4fe0d0', c: '#bff7ef', C: '#ffffff' });
    }
  });
}

/** Rover Kancil-07, tampak samping menghadap kanan (cermin untuk kiri). */
export function gambarRover(): HTMLCanvasElement {
  return kanvas(16, 16, (c) =>
    pola(c, [
      '......y.y.......',
      '.......k........',
      '......kAk.......',
      '.....kkkkkkk....',
      '....kTTTTTTTk...',
      '...kTtttttttTk..',
      '...ktwwttttttkk.',
      '...ktwbtttttthk.',
      '..kktttttttttkk.',
      '..kDDDDDDDDDDDk.',
      '..kdddddddddddk.',
      '...kkkkkkkkkkk..',
      '...kGk.....kGk..',
      '..kGgGk...kGgGk.',
      '...kGk.....kGk..',
      '....k.......k...',
    ], { k: '#1b1020', y: '#ffd23f', A: '#c98a44', T: '#7ff0e0', t: '#3fb6a8', w: '#e8f8ff', b: '#1b1020', h: '#ffe08a', D: '#e07a4e', d: '#8c3a2c', G: '#5a5068', g: '#a89cb8' }),
  );
}

/** Penanda kecil: bintang Elite dan tanda bahaya musuh. */
export function gambarBintang(): HTMLCanvasElement {
  return kanvas(7, 7, (c) => pola(c, ['...y...', '..yYy..', 'yyyYyyy', '.yYYYy.', '..yYy..', '.yy.yy.', 'y.....y'], { y: '#ffd23f', Y: '#fff2a8' }));
}
