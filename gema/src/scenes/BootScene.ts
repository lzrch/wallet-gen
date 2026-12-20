import * as Phaser from 'phaser';
import { daftarkanTekstur } from './panggung';

/** Membuat semua tekstur prosedural lalu membuka layar judul. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    daftarkanTekstur(this);
    this.scene.start('Judul');
  }
}
