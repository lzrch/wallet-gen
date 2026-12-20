import * as Phaser from 'phaser';
import { gambarLatar } from './latar';

const PARADE = ['kancilo', 'lampito', 'pausi', 'kunangi', 'kafano', 'bemoni'];

/** Latar layar judul: pasar senja dengan para Tunas yang melompat kecil. */
export class JudulScene extends Phaser.Scene {
  private latar!: Phaser.GameObjects.Graphics;
  private gema: Phaser.GameObjects.Image[] = [];
  private bayangan: Phaser.GameObjects.Image[] = [];
  private kunang!: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor() {
    super('Judul');
  }

  create(): void {
    this.latar = this.add.graphics();
    this.gema = [];
    this.bayangan = [];
    PARADE.forEach((id) => {
      this.bayangan.push(this.add.image(0, 0, 'bayangan'));
      const img = this.add.image(0, 0, `gema_${id}`).setOrigin(0.5, 1);
      this.gema.push(img);
    });
    this.kunang = this.add.particles(0, 0, 'titik', {
      x: { min: 0, max: 400 },
      y: { min: 0, max: 300 },
      lifespan: 2600,
      speedY: { min: -6, max: -2 },
      speedX: { min: -3, max: 3 },
      alpha: { start: 1, end: 0 },
      tint: [0xfff4b8, 0xffd23f, 0x8fe3c8],
      frequency: 260,
    });
    this.tata();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.tata, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.tata, this);
      this.tweens.killAll();
    });
  }

  private tata(): void {
    const { width: w, height: h } = this.scale;
    // Portrait: parade di tengah (menu ada di bawah). Landscape: sedikit di atas menu.
    const portrait = h > w;
    const horizon = portrait ? 0.5 : 0.42;
    gambarLatar(this.latar, w, h, horizon);
    const lantai = Math.round(h * (portrait ? 0.62 : 0.56));
    const jarak = Math.min(40, Math.floor((w - 24) / PARADE.length));
    const kiri = Math.round(w / 2 - (jarak * (PARADE.length - 1)) / 2);
    this.gema.forEach((img, i) => {
      const x = kiri + i * jarak;
      const y = lantai + (i % 2 === 0 ? 0 : 6);
      this.tweens.killTweensOf(img);
      img.setPosition(x, y).setDepth(y);
      this.bayangan[i]!.setPosition(x, y).setDepth(y - 1);
      this.tweens.add({ targets: img, y: y - 3, duration: 380 + i * 37, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 120 });
    });
    this.kunang.setConfig({
      x: { min: 0, max: w },
      y: { min: Math.round(h * 0.2), max: h },
      lifespan: 2600,
      speedY: { min: -6, max: -2 },
      speedX: { min: -3, max: 3 },
      alpha: { start: 1, end: 0 },
      tint: [0xfff4b8, 0xffd23f, 0x8fe3c8],
      frequency: 260,
    });
    this.kunang.setDepth(9999);
  }
}
