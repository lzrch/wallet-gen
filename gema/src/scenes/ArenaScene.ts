/**
 * Arena battle. Scene ini TIDAK tahu aturan battle: ia hanya diperintah oleh
 * pemutar event (src/ui/battle) untuk menggerakkan sprite. Semua durasi
 * dibagi kecepatan battle (1×/2×/4×) dan bisa dilewati sepenuhnya.
 */
import * as Phaser from 'phaser';
import type { Tim } from '../core/battle/types';
import { gambarLatar } from './latar';

export interface UnitArena {
  id: string;
  wujud: string;
  tim: Tim;
  slot: number;
  hampa: boolean;
  pingsan: boolean;
}

interface Aktor {
  data: UnitArena;
  img: Phaser.GameObjects.Image;
  bayangan: Phaser.GameObjects.Image;
  bahaya: Phaser.GameObjects.Image;
  x: number;
  y: number;
  napas: Phaser.Tweens.Tween | null;
}

export interface PosisiCss {
  x: number;
  /** Kaki sprite (piksel CSS dari kiri-atas canvas). */
  y: number;
  /** Puncak kepala sprite. */
  atas: number;
}

function warnaAngka(hex: string): number {
  return parseInt(hex.slice(1), 16);
}

export class ArenaScene extends Phaser.Scene {
  private latar!: Phaser.GameObjects.Graphics;
  private aktor = new Map<string, Aktor>();
  private penanda!: Phaser.GameObjects.Image;
  private percik!: Phaser.GameObjects.Particles.ParticleEmitter;
  private kilauFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private layarKilat!: Phaser.GameObjects.Rectangle;
  private siapPromise: Promise<void>;
  private siapSelesai!: () => void;
  private sorot: string | null = null;

  /** Pengali kecepatan (1, 2, 4). */
  kecepatan = 1;
  /** Lewati semua animasi (durasi 0). */
  lewati = false;
  /** Tanpa getar layar & kilatan. */
  kurangiEfek = false;
  /** Dipanggil saat sprite Gema diketuk (untuk memilih target). */
  onKetuk: ((id: string) => void) | null = null;
  /** Dipanggil setelah posisi sprite berubah (UI HTML ikut menata label). */
  onTata: (() => void) | null = null;

  constructor() {
    super('Arena');
    this.siapPromise = new Promise((r) => (this.siapSelesai = r));
  }

  /** Selesai saat create() sudah jalan. */
  siap(): Promise<void> {
    return this.siapPromise;
  }

  create(): void {
    this.aktor.clear();
    this.latar = this.add.graphics().setDepth(-10);
    this.penanda = this.add.image(0, 0, 'penanda').setOrigin(0.5, 1).setVisible(false).setDepth(5000);
    this.tweens.add({ targets: this.penanda, y: '-=2', duration: 300, yoyo: true, repeat: -1 });
    this.percik = this.add.particles(0, 0, 'titik', {
      emitting: false,
      speed: { min: 20, max: 70 },
      lifespan: 420,
      scale: { start: 1, end: 0 },
      gravityY: 60,
    }).setDepth(6000);
    this.kilauFx = this.add.particles(0, 0, 'kilau', {
      emitting: false,
      speed: { min: 6, max: 30 },
      lifespan: 700,
      alpha: { start: 1, end: 0 },
      angle: { min: 200, max: 340 },
    }).setDepth(6000);
    this.layarKilat = this.add.rectangle(0, 0, 10, 10, 0xffffff, 1).setOrigin(0, 0).setAlpha(0).setDepth(7000);
    this.tata();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.tata, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.tata, this);
      this.lepasSemua();
      this.aktor.clear();
      this.siapPromise = new Promise((r) => (this.siapSelesai = r));
    });
    this.siapSelesai();
  }

  // ------------------------------------------------------------------ tata letak

  private titikSlot(tim: Tim, slot: number): { x: number; y: number } {
    const { width: w, height: h } = this.scale;
    const s = Math.max(0, slot);
    if (this.formasiLebar()) {
      // Laptop / landscape lebar: tim pemain di baris bawah-kiri, musuh di baris atas-kanan.
      return tim === 'pemain' ? { x: Math.round(w * (0.12 + 0.17 * s)), y: Math.round(h * 0.82) } : { x: Math.round(w * (0.88 - 0.17 * s)), y: Math.round(h * 0.42) };
    }
    // HP / portrait: dua baris.
    return tim === 'pemain' ? { x: Math.round(w * (0.2 + 0.3 * s)), y: Math.round(h * 0.74) } : { x: Math.round(w * (0.8 - 0.3 * s)), y: Math.round(h * 0.36) };
  }

  /** Formasi miring butuh arena lebar (label 6 Gema berjajar tanpa tumpuk). */
  private formasiLebar(): boolean {
    const { width: w, height: h } = this.scale;
    return w / h >= 1.25 && w * this.scale.zoom >= 760;
  }

  private tata(): void {
    const { width: w, height: h } = this.scale;
    gambarLatar(this.latar, w, h, this.formasiLebar() ? 0.3 : w / h >= 1.25 ? 0.2 : 0.16);
    this.layarKilat.setSize(w, h);
    for (const a of this.aktor.values()) this.tempatkan(a, false);
    this.aturPenanda();
    this.onTata?.();
  }

  private tempatkan(a: Aktor, animasi: boolean): void {
    const p = this.titikSlot(a.data.tim, a.data.slot);
    a.x = p.x;
    a.y = p.y;
    const tampak = a.data.slot >= 0;
    a.img.setVisible(tampak || a.img.alpha < 1);
    a.bayangan.setVisible(tampak && !a.data.pingsan);
    a.bayangan.setPosition(p.x, p.y).setDepth(p.y - 1);
    a.bahaya.setPosition(p.x + Math.round(a.img.width / 2), p.y - a.img.height - 2).setDepth(5001);
    a.napas?.stop();
    a.napas = null;
    if (animasi) {
      this.tweens.add({ targets: a.img, x: p.x, y: p.y, duration: this.d(220) });
    } else {
      a.img.setPosition(p.x, p.y);
    }
    a.img.setDepth(p.y);
    if (tampak && !a.data.pingsan && !this.kurangiEfek) {
      a.napas = this.tweens.add({
        targets: a.img,
        scaleY: 0.94,
        duration: 520 + (a.data.slot * 70),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  /** Pasang ulang semua sprite sesuai state (dipanggil di awal & setelah sinkron). */
  pasangUnit(units: UnitArena[]): void {
    const ada = new Set(units.map((u) => u.id));
    for (const [id, a] of this.aktor) {
      if (!ada.has(id)) {
        a.img.destroy();
        a.bayangan.destroy();
        a.bahaya.destroy();
        this.aktor.delete(id);
      }
    }
    for (const u of units) {
      let a = this.aktor.get(u.id);
      const kunci = `gema_${u.wujud}${u.hampa ? '_hampa' : ''}`;
      if (!a) {
        const img = this.add.image(0, 0, kunci).setOrigin(0.5, 1);
        img.setFlipX(u.tim === 'musuh');
        img.setInteractive({ useHandCursor: true, pixelPerfect: false });
        img.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.onKetuk?.(u.id));
        const bayangan = this.add.image(0, 0, 'bayangan');
        const bahaya = this.add.image(0, 0, 'bahaya').setOrigin(0.5, 1).setVisible(false);
        a = { data: u, img, bayangan, bahaya, x: 0, y: 0, napas: null };
        this.aktor.set(u.id, a);
      }
      a.data = { ...u };
      a.img.setTexture(kunci);
      a.img.setScale(1).setAngle(0).clearTint();
      a.img.setAlpha(u.pingsan || u.slot < 0 ? 0 : 1);
      this.tempatkan(a, false);
    }
    this.aturPenanda();
    this.onTata?.();
  }

  posisiCss(id: string): PosisiCss | null {
    const a = this.aktor.get(id);
    if (!a || a.data.slot < 0) return null;
    const z = this.scale.zoom;
    return { x: a.x * z, y: a.y * z, atas: (a.y - a.img.height) * z };
  }

  /** Kotak arena yang dipakai sprite (untuk menata label HTML). */
  zoom(): number {
    return this.scale.zoom;
  }

  soroti(id: string | null): void {
    this.sorot = id;
    this.aturPenanda();
  }

  private aturPenanda(): void {
    const a = this.sorot ? this.aktor.get(this.sorot) : undefined;
    if (!a || a.data.slot < 0 || a.data.pingsan) {
      this.penanda.setVisible(false);
      return;
    }
    this.tweens.killTweensOf(this.penanda);
    const y = a.y - a.img.height - 2;
    this.penanda.setPosition(a.x, y).setVisible(true);
    this.tweens.add({ targets: this.penanda, y: y - 2, duration: 300, yoyo: true, repeat: -1 });
  }

  telegraf(id: string, aktif: boolean): void {
    const a = this.aktor.get(id);
    if (!a) return;
    a.bahaya.setVisible(aktif);
    this.tweens.killTweensOf(a.bahaya);
    if (aktif) this.tweens.add({ targets: a.bahaya, alpha: { from: 1, to: 0.35 }, duration: 260, yoyo: true, repeat: -1 });
  }

  // ------------------------------------------------------------------ animasi

  private d(ms: number): number {
    return this.lewati ? 0 : ms / this.kecepatan;
  }

  /**
   * Janji animasi yang belum selesai. killTweensOf() menghancurkan tween tanpa
   * memanggil onComplete, jadi janji yang menunggu harus dituntaskan manual
   * (lihat tuntaskan()); kalau tidak, pemutar event akan menunggu selamanya.
   */
  private tertunda = new Set<() => void>();

  private janji(mulai: (selesai: () => void) => void): Promise<void> {
    return new Promise((r) => {
      const selesai = () => {
        if (!this.tertunda.delete(selesai)) return;
        r();
      };
      this.tertunda.add(selesai);
      mulai(selesai);
    });
  }

  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    if (this.lewati || !this.sys.isActive()) return Promise.resolve();
    return this.janji((selesai) => {
      this.tweens.add({ ...cfg, onComplete: selesai, onStop: selesai });
    });
  }

  private jeda(ms: number): Promise<void> {
    const t = this.d(ms);
    if (t <= 0 || !this.sys.isActive()) return Promise.resolve();
    return this.janji((selesai) => this.time.delayedCall(t, selesai));
  }

  /** Selesaikan semua janji animasi yang masih menunggu. */
  private lepasSemua(): void {
    for (const selesai of [...this.tertunda]) selesai();
  }

  private cari(id: string | null): Aktor | undefined {
    return id ? this.aktor.get(id) : undefined;
  }

  /** Penyerang maju ke arah target lalu kembali. */
  async serang(pelaku: string, target: string | null, warna: string | null): Promise<void> {
    const a = this.cari(pelaku);
    if (!a) return;
    const t = this.cari(target);
    const arah = a.data.tim === 'pemain' ? 1 : -1;
    const dx = t ? Math.round((t.x - a.x) * 0.35) : 10 * arah;
    const dy = t ? Math.round((t.y - a.y) * 0.35) : 0;
    if (warna && !this.lewati) {
      this.kilauFx.setParticleTint(warnaAngka(warna));
      this.kilauFx.explode(6, a.x, a.y - a.img.height / 2);
    }
    await this.tween({ targets: a.img, x: a.x + dx, y: a.y + dy, duration: this.d(150), ease: 'Quad.easeOut' });
    void this.tween({ targets: a.img, x: a.x, y: a.y, duration: this.d(220), ease: 'Quad.easeIn' });
  }

  /** Aura bantu (heal/buff) pada pelaku. */
  async bantu(pelaku: string, warna: string | null): Promise<void> {
    const a = this.cari(pelaku);
    if (!a) return;
    if (!this.lewati) {
      this.kilauFx.setParticleTint(warnaAngka(warna ?? '#fff4b8'));
      this.kilauFx.explode(10, a.x, a.y - 4);
    }
    await this.tween({ targets: a.img, y: a.y - 5, duration: this.d(140), yoyo: true, ease: 'Quad.easeOut' });
  }

  /** Target terkena: berkedip putih, terdorong, percikan warna elemen. */
  async kena(target: string, warna: string | null, efektivitas: 'unggul' | 'netral' | 'kalah'): Promise<void> {
    const a = this.cari(target);
    if (!a) return;
    if (!this.lewati) {
      a.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.percik.setParticleTint(warnaAngka(warna ?? '#fff8ec'));
      this.percik.explode(efektivitas === 'unggul' ? 18 : efektivitas === 'kalah' ? 5 : 10, a.x, a.y - a.img.height / 2);
      if (efektivitas === 'unggul') this.goyang(0.006);
    }
    const dorong = a.data.tim === 'pemain' ? -4 : 4;
    await this.tween({ targets: a.img, x: a.x + dorong, duration: this.d(70), yoyo: true, repeat: 1 });
    a.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
  }

  async meleset(target: string): Promise<void> {
    const a = this.cari(target);
    if (!a) return;
    const geser = a.data.tim === 'pemain' ? -8 : 8;
    await this.tween({ targets: a.img, x: a.x + geser, duration: this.d(110), yoyo: true, ease: 'Quad.easeOut' });
  }

  async pulih(target: string): Promise<void> {
    const a = this.cari(target);
    if (!a) return;
    if (!this.lewati) {
      this.kilauFx.setParticleTint(0x8fe3a0);
      this.kilauFx.explode(8, a.x, a.y - 2);
    }
    await this.jeda(160);
  }

  async resonansi(target: string, warna: string[]): Promise<void> {
    const a = this.cari(target);
    if (!a) return;
    if (!this.lewati) {
      for (const w of warna) {
        this.kilauFx.setParticleTint(warnaAngka(w));
        this.kilauFx.explode(14, a.x, a.y - a.img.height / 2);
      }
      this.kilat(warnaAngka(warna[0] ?? '#ffffff'), 0.45);
    }
    await this.tween({ targets: a.img, angle: { from: -8, to: 8 }, duration: this.d(70), yoyo: true, repeat: 2 });
    a.img.setAngle(0);
  }

  async pecah(target: string): Promise<void> {
    const a = this.cari(target);
    if (!a) return;
    if (!this.lewati) {
      this.percik.setParticleTint(0xfff8ec);
      this.percik.explode(30, a.x, a.y - a.img.height / 2);
      this.kilat(0xffffff, 0.7);
      this.goyang(0.012);
    }
    await this.tween({ targets: a.img, scaleX: 1.15, scaleY: 0.85, duration: this.d(90), yoyo: true });
  }

  async gelombang(unit: string): Promise<void> {
    const a = this.cari(unit);
    if (!a) return;
    if (!this.lewati) {
      this.kilauFx.setParticleTint(0x8fe3c8);
      this.kilauFx.explode(12, a.x, a.y);
    }
    await this.tween({ targets: a.img, y: a.y - 8, duration: this.d(120), yoyo: true, ease: 'Back.easeOut' });
  }

  async goyah(unit: string): Promise<void> {
    const a = this.cari(unit);
    if (!a) return;
    await this.tween({ targets: a.img, angle: { from: -12, to: 12 }, duration: this.d(80), yoyo: true, repeat: 1 });
    a.img.setAngle(0);
  }

  async pingsan(id: string): Promise<void> {
    const a = this.cari(id);
    if (!a) return;
    a.data.pingsan = true;
    a.napas?.stop();
    a.napas = null;
    a.bayangan.setVisible(false);
    a.bahaya.setVisible(false);
    if (this.sorot === id) this.penanda.setVisible(false);
    await this.tween({ targets: a.img, alpha: 0, y: a.y + 6, angle: a.data.tim === 'pemain' ? -20 : 20, duration: this.d(380), ease: 'Quad.easeIn' });
    a.img.setAlpha(0).setAngle(0).setPosition(a.x, a.y);
  }

  async hidup(id: string): Promise<void> {
    const a = this.cari(id);
    if (!a) return;
    a.data.pingsan = false;
    this.tempatkan(a, false);
    a.img.setAlpha(0);
    await this.pulih(id);
    await this.tween({ targets: a.img, alpha: 1, duration: this.d(260) });
    a.img.setAlpha(1);
  }

  /** Unit masuk ke slot (menggantikan unit lain yang keluar ke cadangan). */
  async masuk(id: string, slot: number, keluar: string | null): Promise<void> {
    const out = this.cari(keluar);
    if (out) {
      await this.tween({ targets: out.img, alpha: 0, x: out.x - (out.data.tim === 'pemain' ? 20 : -20), duration: this.d(200) });
      out.data.slot = -1;
      out.img.setAlpha(0);
      this.tempatkan(out, false);
    }
    const a = this.cari(id);
    if (!a) return;
    a.data.slot = slot;
    a.data.pingsan = false;
    this.tempatkan(a, false);
    const dari = a.data.tim === 'pemain' ? -20 : 20;
    a.img.setAlpha(0).setX(a.x + dari);
    await this.tween({ targets: a.img, alpha: 1, x: a.x, duration: this.d(240), ease: 'Quad.easeOut' });
    a.img.setAlpha(1).setX(a.x);
    this.aturPenanda();
    this.onTata?.();
  }

  goyang(kuat: number): void {
    if (this.kurangiEfek || this.lewati) return;
    this.cameras.main.shake(this.d(160), kuat);
  }

  kilat(warna: number, alpha: number): void {
    if (this.kurangiEfek || this.lewati) return;
    this.layarKilat.setFillStyle(warna, 1).setAlpha(alpha);
    this.tweens.add({ targets: this.layarKilat, alpha: 0, duration: this.d(260) });
  }

  /** Jeda pendek antarevent (mengikuti kecepatan). */
  tunggu(ms: number): Promise<void> {
    return this.jeda(ms);
  }

  /** Selesaikan semua animasi yang sedang berjalan (dipakai saat dilewati). */
  tuntaskan(): void {
    for (const a of this.aktor.values()) {
      this.tweens.killTweensOf(a.img);
      a.img.clearTint().setTintMode(Phaser.TintModes.MULTIPLY).setAngle(0).setScale(1);
      this.tempatkan(a, false);
      a.img.setAlpha(a.data.pingsan || a.data.slot < 0 ? 0 : 1);
    }
    this.lepasSemua();
  }
}
