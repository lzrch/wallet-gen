/**
 * Peta dungeon top-down (petak 16×16). Seperti ArenaScene, scene ini tidak
 * tahu aturan: ia menggambar state Ekspedisi dan memutar animasi untuk
 * event dari reducer murni (src/core/dungeon).
 */
import * as Phaser from 'phaser';
import { jarakDari, idx, petakJalan } from '../core/dungeon/generator';
import { PETAK, type Ekspedisi, type EventDungeon, type Lantai } from '../core/dungeon/types';
import { konten } from '../core/konten';
import { kanvasIkon } from '../grafis/piksel';
import {
  acakPetak,
  gambarBintang,
  gambarJebakan,
  gambarObjek,
  gambarPeti,
  gambarRover,
  palet,
  petakDinding,
  petakDindingDepan,
  petakLantai,
  petakRetak,
  petakTangga,
  UKURAN_PETAK as T,
} from '../grafis/petak';

interface SpriteMusuh {
  img: Phaser.GameObjects.Image;
  bintang: Phaser.GameObjects.Image | null;
  bar: Phaser.GameObjects.Graphics;
  akrab: number;
}

const KUNCI_PETA = 'dg_peta';

export class DungeonScene extends Phaser.Scene {
  private siapPromise: Promise<void>;
  private siapSelesai!: () => void;
  private ubin = new Map<string, HTMLCanvasElement>();
  private lapisanUbin = 0;
  private peta: Phaser.GameObjects.Image | null = null;
  private rover!: Phaser.GameObjects.Image;
  private musuh = new Map<string, SpriteMusuh>();
  private peti = new Map<string, Phaser.GameObjects.Image>();
  private jebakan = new Map<string, Phaser.GameObjects.Image>();
  private objek = new Map<string, Phaser.GameObjects.Image>();
  private kilau!: Phaser.GameObjects.Particles.ParticleEmitter;
  private debu!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hati!: Phaser.GameObjects.Particles.ParticleEmitter;
  private lantaiAktif: Lantai | null = null;
  private tekan: { x: number; y: number; t: number; lama: boolean; timer: Phaser.Time.TimerEvent | null } | null = null;

  /** Tanpa getar layar & kilatan. */
  kurangiEfek = false;
  /** Durasi satu langkah (ms). */
  durasiLangkah = 120;
  onKetuk: ((x: number, y: number) => void) | null = null;
  onTekanLama: ((x: number, y: number) => void) | null = null;

  constructor() {
    super('Dungeon');
    this.siapPromise = new Promise((r) => (this.siapSelesai = r));
  }

  siap(): Promise<void> {
    return this.siapPromise;
  }

  create(): void {
    const k = konten();
    const tambah = (kunci: string, c: HTMLCanvasElement) => {
      if (!this.textures.exists(kunci)) this.textures.addCanvas(kunci, c);
    };
    tambah('dg_rover', gambarRover());
    tambah('dg_peti', gambarPeti(false));
    tambah('dg_peti_buka', gambarPeti(true));
    tambah('dg_bintang', gambarBintang());
    for (const j of ['listrik', 'ranjau', 'kabut'] as const) tambah(`dg_jebakan_${j}`, gambarJebakan(j));
    for (const o of ['rawat', 'toko', 'pulang'] as const) tambah(`dg_objek_${o}`, gambarObjek(o));
    for (const w of k.wujud.values()) {
      const warna = k.elemen.get(w.elemen[0]!)?.warna;
      tambah(`ikon_${w.id}`, kanvasIkon(w.id, { warnaElemen: warna }));
      tambah(`ikon_${w.id}_hampa`, kanvasIkon(w.id, { warnaElemen: warna, hampa: true }));
    }
    this.rover = this.add.image(0, 0, 'dg_rover').setOrigin(0.5, 1).setDepth(1000);
    this.kilau = this.add.particles(0, 0, 'kilau', { speed: { min: 20, max: 60 }, lifespan: 500, scale: { start: 1, end: 0 }, tint: [0xffd23f, 0xfff2a8], emitting: false }).setDepth(5000);
    this.hati = this.add.particles(0, 0, 'kilau', { speed: { min: 15, max: 45 }, gravityY: -40, lifespan: 600, scale: { start: 1, end: 0 }, tint: [0xff7aa8, 0xffc2d6], emitting: false }).setDepth(5000);
    this.debu = this.add.particles(0, 0, 'titik', { speed: { min: 15, max: 50 }, lifespan: 450, alpha: { start: 1, end: 0 }, tint: [0xc0583c, 0x7a2f26, 0xe0a050], emitting: false }).setDepth(5000);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const timer = this.time.delayedCall(450, () => {
        if (!this.tekan) return;
        this.tekan.lama = true;
        const [x, y] = this.petakDari(p);
        this.onTekanLama?.(x, y);
      });
      this.tekan = { x: p.x, y: p.y, t: this.time.now, lama: false, timer };
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const t = this.tekan;
      this.tekan = null;
      if (!t) return;
      t.timer?.remove();
      if (t.lama || Math.hypot(p.x - t.x, p.y - t.y) > 8) return;
      const [x, y] = this.petakDari(p);
      this.onKetuk?.(x, y);
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.lantaiAktif = null;
      this.musuh.clear();
      this.peti.clear();
      this.jebakan.clear();
      this.objek.clear();
      this.peta = null;
    });
    this.siapSelesai();
  }

  private petakDari(p: Phaser.Input.Pointer): [number, number] {
    const cam = this.cameras.main;
    const w = cam.getWorldPoint(p.x, p.y);
    return [Math.floor(w.x / T), Math.floor(w.y / T)];
  }

  override update(): void {
    // Kamera mengikuti rover; peta kecil diletakkan di tengah. Posisi dibulatkan agar piksel tetap tajam.
    const l = this.lantaiAktif;
    if (!l) return;
    const cam = this.cameras.main;
    const mw = l.w * T;
    const mh = l.h * T;
    // Rover selalu di tengah (boleh melewati tepi peta) kecuali seluruh peta muat di layar.
    const tx = mw <= cam.width ? (mw - cam.width) / 2 : this.rover.x - cam.width / 2;
    const ty = mh <= cam.height ? (mh - cam.height) / 2 : this.rover.y - T / 2 - cam.height / 2;
    cam.scrollX = Math.round(cam.scrollX + (tx - cam.scrollX) * 0.25);
    cam.scrollY = Math.round(cam.scrollY + (ty - cam.scrollY) * 0.25);
    if (Math.abs(tx - cam.scrollX) < 1) cam.scrollX = Math.round(tx);
    if (Math.abs(ty - cam.scrollY) < 1) cam.scrollY = Math.round(ty);
  }

  // ---------------------------------------------------------------- menggambar

  private siapkanUbin(lapisan: number): void {
    if (this.lapisanUbin === lapisan && this.ubin.size) return;
    const p = palet(lapisan);
    this.ubin.clear();
    for (let i = 0; i < 4; i++) this.ubin.set(`lantai${i}`, petakLantai(p, i * 3 + 1));
    this.ubin.set('dinding', petakDinding(p));
    this.ubin.set('depan', petakDindingDepan(p, false));
    this.ubin.set('depanLampion', petakDindingDepan(p, true));
    this.ubin.set('retak', petakRetak(p));
    this.ubin.set('tangga', petakTangga(p));
    this.lapisanUbin = lapisan;
    this.cameras.main.setBackgroundColor(p.latar);
  }

  /** Gambar ulang petak + kabut perang ke satu tekstur kanvas. */
  private gambarPeta(e: Ekspedisi): void {
    const l = e.lantai;
    this.siapkanUbin(l.lapisan);
    const w = l.w * T;
    const h = l.h * T;
    let tex = this.textures.exists(KUNCI_PETA) ? (this.textures.get(KUNCI_PETA) as Phaser.Textures.CanvasTexture) : null;
    if (tex && (tex.width !== w || tex.height !== h)) {
      this.peta?.destroy();
      this.peta = null;
      this.textures.remove(KUNCI_PETA);
      tex = null;
    }
    tex ??= this.textures.createCanvas(KUNCI_PETA, w, h)!;
    const c = tex.context;
    c.imageSmoothingEnabled = false;
    const lat = palet(l.lapisan).latar;
    c.fillStyle = lat;
    c.fillRect(0, 0, w, h);
    const terang = jarakDari(l, e.pos);
    const r = konten().dungeon.rover.radiusTerang;
    for (let y = 0; y < l.h; y++) {
      for (let x = 0; x < l.w; x++) {
        const i = idx(l, x, y);
        if (!e.kenal[i]) continue;
        const p = l.petak[i];
        let u: HTMLCanvasElement | undefined;
        if (p === PETAK.LANTAI) u = this.ubin.get(`lantai${acakPetak(x, y) % 4}`);
        else if (p === PETAK.TANGGA) u = this.ubin.get('tangga');
        else if (p === PETAK.RETAK) u = this.ubin.get('retak');
        else {
          const bawah = y + 1 < l.h ? l.petak[idx(l, x, y + 1)] : PETAK.DINDING;
          const terbuka = petakJalan(bawah) || bawah === PETAK.RETAK;
          u = this.ubin.get(terbuka ? (acakPetak(x, y) % 9 === 0 ? 'depanLampion' : 'depan') : 'dinding');
        }
        if (u) c.drawImage(u, x * T, y * T);
        // Petak yang diingat tapi tidak sedang diterangi rover: sedikit redup.
        const d = terang[i]!;
        const dekat = d >= 0 && d <= r + 1;
        const tetanggaDekat = !dekat && !petakJalan(p) && [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => {
          const nx = x + dx!;
          const ny = y + dy!;
          if (nx < 0 || ny < 0 || nx >= l.w || ny >= l.h) return false;
          const dd = terang[idx(l, nx, ny)]!;
          return dd >= 0 && dd <= r + 1;
        });
        if (!dekat && !tetanggaDekat && !e.dipindai) {
          c.fillStyle = 'rgba(20, 12, 28, 0.45)';
          c.fillRect(x * T, y * T, T, T);
        }
      }
    }
    tex.refresh();
    if (!this.peta) this.peta = this.add.image(0, 0, KUNCI_PETA).setOrigin(0, 0).setDepth(0);
  }

  private keDunia(x: number, y: number): { x: number; y: number } {
    return { x: x * T + T / 2, y: y * T + T };
  }

  /** Sinkronkan semua sprite dengan state (tanpa animasi). */
  segarkan(e: Ekspedisi): void {
    const l = e.lantai;
    const lantaiBaru = this.lantaiAktif !== null && (this.lantaiAktif.nomor !== l.nomor || this.lantaiAktif.w !== l.w || this.lantaiAktif.h !== l.h);
    if (lantaiBaru) this.bersihkan();
    this.lantaiAktif = l;
    this.gambarPeta(e);
    const kenal = (x: number, y: number) => !!e.kenal[idx(l, x, y)];

    const pr = this.keDunia(e.pos.x, e.pos.y);
    this.rover.setPosition(pr.x, pr.y).setFlipX(e.arah === 'kiri').setDepth(pr.y + 0.5);

    // Musuh
    const ada = new Set<string>();
    for (const m of l.musuh) {
      ada.add(m.id);
      const u = m.tim[0]!;
      const bos = m.bos;
      const kunci = bos ? `gema_${u.wujud}_hampa` : `ikon_${u.wujud}${u.hampa ? '_hampa' : ''}`;
      let s = this.musuh.get(m.id);
      if (!s) {
        const img = this.add.image(0, 0, kunci).setOrigin(0.5, 1);
        const bintang = m.elite ? this.add.image(0, 0, 'dg_bintang').setOrigin(0.5, 1) : null;
        s = { img, bintang, bar: this.add.graphics(), akrab: -1 };
        this.musuh.set(m.id, s);
        if (!bos) this.tweens.add({ targets: img, scaleY: 0.92, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: (acakPetak(m.x, m.y) % 400) });
      }
      const p = this.keDunia(m.x, m.y);
      s.img.setPosition(p.x, p.y).setFlipX(m.arah === 'kiri').setDepth(p.y).setVisible(kenal(m.x, m.y));
      s.bintang?.setPosition(p.x, p.y - 16).setDepth(p.y + 0.2).setVisible(kenal(m.x, m.y));
      if (s.akrab !== m.akrab) {
        s.akrab = m.akrab;
        s.bar.clear();
        if (m.akrab > 0) {
          s.bar.fillStyle(0x1b1020).fillRect(-7, 0, 14, 4);
          s.bar.fillStyle(0xff7aa8).fillRect(-6, 1, Math.max(1, Math.round((12 * m.akrab) / 100)), 2);
        }
      }
      s.bar.setPosition(p.x, p.y - (bos ? 50 : 20)).setDepth(p.y + 0.3).setVisible(m.akrab > 0 && kenal(m.x, m.y));
    }
    for (const [id, s] of this.musuh) {
      if (ada.has(id)) continue;
      s.img.destroy();
      s.bintang?.destroy();
      s.bar.destroy();
      this.musuh.delete(id);
    }

    // Peti
    for (const pt of l.peti) {
      let img = this.peti.get(pt.id);
      if (!img) {
        img = this.add.image(0, 0, 'dg_peti').setOrigin(0.5, 1);
        this.peti.set(pt.id, img);
      }
      const p = this.keDunia(pt.x, pt.y);
      img.setTexture(pt.dibuka ? 'dg_peti_buka' : 'dg_peti').setPosition(p.x, p.y).setDepth(p.y - 0.5).setVisible(kenal(pt.x, pt.y));
    }

    // Jebakan (hanya yang terlihat)
    const adaJ = new Set(l.jebakan.map((j) => j.id));
    for (const j of l.jebakan) {
      let img = this.jebakan.get(j.id);
      if (!img) {
        img = this.add.image(0, 0, `dg_jebakan_${j.jenis}`).setOrigin(0, 0).setAlpha(0.85);
        this.jebakan.set(j.id, img);
      }
      img.setPosition(j.x * T, j.y * T).setDepth(1).setVisible(j.terlihat && kenal(j.x, j.y));
    }
    for (const [id, img] of this.jebakan) {
      if (adaJ.has(id)) continue;
      img.destroy();
      this.jebakan.delete(id);
    }

    // Objek
    for (const o of l.objek) {
      let img = this.objek.get(o.id);
      if (!img) {
        img = this.add.image(0, 0, `dg_objek_${o.jenis}`).setOrigin(0.5, 1);
        this.objek.set(o.id, img);
        if (o.jenis === 'pulang') this.tweens.add({ targets: img, alpha: 0.7, duration: 700, yoyo: true, repeat: -1 });
      }
      const p = this.keDunia(o.x, o.y);
      img.setPosition(p.x, p.y).setDepth(p.y - 0.5).setVisible(kenal(o.x, o.y));
    }
  }

  private bersihkan(): void {
    for (const s of this.musuh.values()) {
      s.img.destroy();
      s.bintang?.destroy();
      s.bar.destroy();
    }
    for (const m of [this.peti, this.jebakan, this.objek]) {
      for (const img of m.values()) img.destroy();
      m.clear();
    }
    this.musuh.clear();
  }

  /** Pasang lantai baru (atau setelah layar dibuka) dan langsung pusatkan kamera. */
  pasang(e: Ekspedisi): void {
    if (this.lantaiAktif && this.lantaiAktif !== e.lantai) this.bersihkan();
    this.lantaiAktif = null;
    this.segarkan(e);
    const cam = this.cameras.main;
    cam.scrollX = Math.round(this.rover.x - cam.width / 2);
    cam.scrollY = Math.round(this.rover.y - cam.height / 2);
    this.update();
    if (!this.kurangiEfek) cam.fadeIn(250, 20, 12, 28);
  }

  // ---------------------------------------------------------------- animasi

  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((r) => this.tweens.add({ ...cfg, onComplete: () => r() }));
  }

  private tunggu(ms: number): Promise<void> {
    return new Promise((r) => this.time.delayedCall(ms, () => r()));
  }

  /** Putar animasi untuk event satu perintah, lalu sinkronkan dengan state akhir. */
  async putar(ev: readonly EventDungeon[], e: Ekspedisi): Promise<void> {
    const l = e.lantai;
    const d = this.durasiLangkah;
    if (ev.some((x) => x.t === 'lantai')) {
      this.pasang(e);
      return;
    }
    const gerak: Promise<void>[] = [];
    for (const x of ev) {
      if (x.t === 'hadap') this.rover.setFlipX(x.arah === 'kiri');
      if (x.t === 'gerak') {
        const p = this.keDunia(x.ke.x, x.ke.y);
        this.rover.setFlipX(x.arah === 'kiri');
        gerak.push(this.tween({ targets: this.rover, x: p.x, y: p.y, duration: d, ease: 'Linear' }));
        // Rover sedikit memantul saat melaju.
        gerak.push(this.tween({ targets: this.rover, scaleY: 0.9, duration: d / 2, yoyo: true }));
      }
      if (x.t === 'musuhGerak') {
        const s = this.musuh.get(x.id);
        if (!s) continue;
        const p = this.keDunia(x.ke.x, x.ke.y);
        const terlihat = !!e.kenal[idx(l, x.ke.x, x.ke.y)];
        s.img.setFlipX(x.arah === 'kiri').setVisible(terlihat);
        s.bintang?.setVisible(terlihat);
        gerak.push(this.tween({ targets: s.img, x: p.x, y: p.y, duration: d, ease: 'Linear' }));
        if (s.bintang) gerak.push(this.tween({ targets: s.bintang, x: p.x, y: p.y - 16, duration: d }));
        s.bar.setPosition(p.x, p.y - 20);
      }
    }
    // Petak baru terungkap ikut tergambar saat rover mulai melaju.
    if (gerak.length) this.gambarPeta(e);
    await Promise.all(gerak);

    for (const x of ev) {
      switch (x.t) {
        case 'tabrak': {
          const [dx, dy] = x.arah === 'kiri' ? [-1, 0] : x.arah === 'kanan' ? [1, 0] : x.arah === 'atas' ? [0, -1] : [0, 1];
          await this.tween({ targets: this.rover, x: this.rover.x + dx * 3, y: this.rover.y + dy * 3, duration: 60, yoyo: true });
          break;
        }
        case 'peti': {
          const img = this.peti.get(x.id);
          if (img) {
            img.setTexture('dg_peti_buka');
            this.kilau.explode(12, img.x, img.y - 8);
            await this.tween({ targets: img, scaleY: 1.2, duration: 90, yoyo: true });
          }
          break;
        }
        case 'jebakan': {
          const warna = x.jenis === 'listrik' ? [255, 210, 63] : x.jenis === 'ranjau' ? [232, 69, 44] : [184, 176, 200];
          if (!this.kurangiEfek) {
            this.cameras.main.flash(220, warna[0], warna[1], warna[2]);
            this.cameras.main.shake(180, 0.006);
          }
          await this.tunggu(220);
          break;
        }
        case 'pindai': {
          const g = this.add.graphics().setDepth(6000);
          const o = { r: 4 };
          await this.tween({
            targets: o,
            r: Math.max(l.w, l.h) * T,
            duration: 650,
            ease: 'Quad.easeOut',
            onUpdate: () => {
              g.clear();
              g.lineStyle(2, 0x4fe0d0, 0.9).strokeCircle(this.rover.x, this.rover.y - 8, o.r);
              g.lineStyle(1, 0xbff7ef, 0.5).strokeCircle(this.rover.x, this.rover.y - 8, o.r * 0.8);
            },
          });
          g.destroy();
          break;
        }
        case 'bor': {
          const p = this.keDunia(x.pos.x, x.pos.y);
          this.debu.explode(18, p.x, p.y - 8);
          if (!this.kurangiEfek) this.cameras.main.shake(200, 0.008);
          await this.tunggu(200);
          break;
        }
        case 'akrab': {
          const s = this.musuh.get(x.musuh);
          if (s) {
            this.hati.explode(x.suka ? 14 : 6, s.img.x, s.img.y - 10);
            await this.tween({ targets: s.img, y: s.img.y - 4, duration: 110, yoyo: true });
          }
          break;
        }
        case 'battle': {
          const s = this.musuh.get(x.musuh);
          const jejak: Promise<void>[] = [this.tween({ targets: this.rover, y: this.rover.y - 5, duration: 100, yoyo: true })];
          if (s) jejak.push(this.tween({ targets: s.img, y: s.img.y - 5, duration: 100, yoyo: true }));
          await Promise.all(jejak);
          if (!this.kurangiEfek) {
            const cam = this.cameras.main;
            cam.flash(160, 255, 248, 236);
            cam.zoomTo(1.5, 260, 'Quad.easeIn');
          }
          await this.tunggu(280);
          this.cameras.main.setZoom(1);
          break;
        }
      }
    }
    this.segarkan(e);
  }

  /** Posisi CSS sebuah petak (untuk label/tooltip HTML). */
  posisiCss(x: number, y: number): { x: number; y: number } {
    const cam = this.cameras.main;
    const z = this.scale.zoom;
    return { x: (x * T + T / 2 - cam.scrollX) * z, y: (y * T - cam.scrollY) * z };
  }
}
