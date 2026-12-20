/**
 * Panggung Phaser: satu instance game yang canvas-nya dipindah ke layar yang
 * butuh (judul atau arena battle). Phaser hanya menggambar & memutar animasi;
 * semua aturan ada di src/core.
 *
 * Skala piksel: resolusi internal rendah, dan setiap piksel game selalu
 * memakai jumlah piksel layar fisik yang bulat (Scale NONE + zoom = s / dpr).
 */
import * as Phaser from 'phaser';
import { konten } from '../core/konten';
import { kanvasSprite } from '../grafis/piksel';
import { ArenaScene } from './ArenaScene';
import { BootScene } from './BootScene';
import { DungeonScene } from './DungeonScene';
import { JudulScene } from './JudulScene';
import { hitungUkuran, type ProfilSkala, type UkuranPanggung } from './skala';

export { hitungUkuran, type UkuranPanggung };

export interface Panggung {
  game: Phaser.Game;
  wadah: HTMLDivElement;
  pasang(induk: HTMLElement): void;
  judul(): void;
  arena(): ArenaScene;
  dungeon(): DungeonScene;
  ukuran(): UkuranPanggung;
  siap: Promise<void>;
}

export function buatPanggung(opsi: { fps30: boolean }): Panggung {
  const wadah = document.createElement('div');
  wadah.id = 'panggung';
  let ukuran = hitungUkuran(320, 180, 1);
  let profil: ProfilSkala = 'arena';
  let selesaiSiap!: () => void;
  const siap = new Promise<void>((r) => (selesaiSiap = r));

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: wadah,
    width: ukuran.w,
    height: ukuran.h,
    pixelArt: true,
    backgroundColor: '#140c1c',
    banner: false,
    audio: { noAudio: true },
    fps: opsi.fps30 ? { target: 30, limit: 30 } : { target: 60 },
    scale: { mode: Phaser.Scale.NONE, zoom: ukuran.zoom, autoRound: false },
    input: { activePointers: 2 },
    scene: [BootScene, JudulScene, ArenaScene, DungeonScene],
    callbacks: {
      postBoot: () => selesaiSiap(),
    },
  });

  const sesuaikan = () => {
    const r = wadah.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const baru = hitungUkuran(r.width, r.height, window.devicePixelRatio || 1, profil);
    if (baru.w === ukuran.w && baru.h === ukuran.h && baru.zoom === ukuran.zoom) return;
    ukuran = baru;
    game.scale.resize(baru.w, baru.h);
    game.scale.setZoom(baru.zoom);
  };
  const aturProfil = (p: ProfilSkala) => {
    if (p === profil) return;
    profil = p;
    sesuaikan();
  };
  const ro = new ResizeObserver(() => sesuaikan());
  ro.observe(wadah);
  // dpr berubah saat pindah layar / zoom browser.
  const pantauDpr = () => {
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener('change', () => {
      sesuaikan();
      pantauDpr();
    }, { once: true });
  };
  pantauDpr();

  return {
    game,
    wadah,
    siap,
    pasang(induk) {
      if (wadah.parentElement !== induk) induk.append(wadah);
      requestAnimationFrame(sesuaikan);
    },
    judul() {
      aturProfil('arena');
      const sm = game.scene;
      for (const n of ['Arena', 'Dungeon']) if (sm.isActive(n)) sm.stop(n);
      if (!sm.isActive('Judul')) sm.start('Judul');
    },
    arena() {
      aturProfil('arena');
      const sm = game.scene;
      for (const n of ['Judul', 'Dungeon']) if (sm.isActive(n)) sm.stop(n);
      return sm.getScene('Arena') as ArenaScene;
    },
    dungeon() {
      aturProfil('peta');
      const sm = game.scene;
      for (const n of ['Judul', 'Arena']) if (sm.isActive(n)) sm.stop(n);
      return sm.getScene('Dungeon') as DungeonScene;
    },
    ukuran: () => ukuran,
  };
}

/** Daftarkan semua tekstur prosedural (dipanggil dari BootScene). */
export function daftarkanTekstur(scene: Phaser.Scene): void {
  const k = konten();
  for (const w of k.wujud.values()) {
    const warna = k.elemen.get(w.elemen[0]!)?.warna;
    if (!scene.textures.exists(`gema_${w.id}`)) scene.textures.addCanvas(`gema_${w.id}`, kanvasSprite(w.id, { warnaElemen: warna }));
    if (!scene.textures.exists(`gema_${w.id}_hampa`)) scene.textures.addCanvas(`gema_${w.id}_hampa`, kanvasSprite(w.id, { warnaElemen: warna, hampa: true }));
  }
  const g = scene.make.graphics({}, false);
  // Titik partikel 2×2 & 4×4.
  g.fillStyle(0xffffff);
  g.fillRect(0, 0, 2, 2);
  g.generateTexture('titik', 2, 2);
  g.clear();
  g.fillStyle(0xffffff);
  g.fillRect(1, 0, 2, 4);
  g.fillRect(0, 1, 4, 2);
  g.generateTexture('kilau', 4, 4);
  g.clear();
  // Bayangan elips di bawah Gema.
  g.fillStyle(0x000000, 0.35);
  g.fillEllipse(12, 3, 24, 6);
  g.generateTexture('bayangan', 24, 6);
  g.clear();
  // Penanda giliran (segitiga kecil).
  g.fillStyle(0x1b1020);
  g.fillTriangle(0, 0, 8, 0, 4, 5);
  g.fillStyle(0xffd23f);
  g.fillTriangle(1, 0, 7, 0, 4, 4);
  g.generateTexture('penanda', 8, 5);
  g.clear();
  // Tanda bahaya telegraf.
  g.fillStyle(0x1b1020);
  g.fillRect(0, 0, 9, 11);
  g.fillStyle(0xe8452c);
  g.fillRect(1, 1, 7, 9);
  g.fillStyle(0xfff8ec);
  g.fillRect(4, 2, 1, 5);
  g.fillRect(4, 8, 1, 1);
  g.generateTexture('bahaya', 9, 11);
  g.clear();
  // Partikel khas elemen (putih; diwarnai lewat tint emitter). Lihat design/gdd/battle-feel.md.
  const bentuk: Record<string, [number, number, [number, number, number, number][]]> = {
    p_api: [3, 3, [[1, 0, 1, 3], [0, 1, 3, 1]]],
    p_air: [2, 3, [[0, 1, 2, 2], [0, 0, 1, 1]]],
    p_angin: [5, 1, [[0, 0, 5, 1]]],
    p_tanah: [3, 3, [[0, 0, 3, 3]]],
    p_petir: [3, 4, [[0, 0, 2, 1], [1, 1, 1, 1], [1, 2, 2, 1], [2, 3, 1, 1]]],
    p_rimba: [3, 2, [[1, 0, 2, 1], [0, 1, 2, 1]]],
    p_cahaya: [3, 3, [[1, 0, 1, 3], [0, 1, 3, 1]]],
    p_bayang: [4, 4, [[1, 0, 2, 4], [0, 1, 4, 2]]],
    p_netral: [2, 2, [[0, 0, 2, 2]]],
  };
  for (const [kunci, [w, h, kotak]] of Object.entries(bentuk)) {
    g.fillStyle(0xffffff);
    for (const [x, y, kw, kh] of kotak) g.fillRect(x, y, kw, kh);
    g.generateTexture(kunci, w, h);
    g.clear();
  }
  g.destroy();
}
