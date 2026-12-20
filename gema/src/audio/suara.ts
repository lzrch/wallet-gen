/**
 * Audio prosedural (Web Audio API), tanpa file aset: bunyi bonang kecil untuk
 * konfirmasi, gong pelan untuk menang/naik level, dan stinger singkat untuk
 * Resonansi, Gelombang, dan Pecah. Musik battle: pola gamelan sederhana
 * (laras pelog) di atas bas synth.
 *
 * Audio di HP baru boleh bunyi setelah sentuhan pertama: panggil buka() dari
 * handler input pengguna ("Ketuk untuk mulai").
 */
export type Sfx = 'konfirmasi' | 'batal' | 'pindah' | 'pukul' | 'unggul' | 'ditahan' | 'heal' | 'resonansi' | 'gelombang' | 'pecah' | 'menang' | 'kalah' | 'telegraf' | 'pingsan' | 'langkah' | 'tabrak' | 'peti' | 'jebakan' | 'pindai' | 'bor' | 'hadiah' | 'tangga';

// Laras pelog (perkiraan, Hz) — nada dasar sekitar D4.
const PELOG = [293.7, 311.1, 349.2, 415.3, 440.0, 466.2, 523.3];

class MesinSuara {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private busEfek: GainNode | null = null;
  private busMusik: GainNode | null = null;
  private musikTimer = 0;
  private langkahMusik = 0;
  volumeEfek = 0.7;
  volumeMusik = 0.5;

  get aktif(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Buka audio dari gestur pengguna. Aman dipanggil berkali-kali. */
  buka(): void {
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(this.ctx.destination);
        this.busEfek = this.ctx.createGain();
        this.busMusik = this.ctx.createGain();
        this.busEfek.connect(this.master);
        this.busMusik.connect(this.master);
        this.aturVolume(this.volumeEfek, this.volumeMusik);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  aturVolume(efek: number, musik: number): void {
    this.volumeEfek = efek;
    this.volumeMusik = musik;
    if (this.busEfek) this.busEfek.gain.value = efek * 0.6;
    if (this.busMusik) this.busMusik.gain.value = musik * 0.25;
  }

  /** Jeda total saat aplikasi tidak terlihat. */
  jeda(ya: boolean): void {
    if (!this.ctx) return;
    if (ya) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  private nada(frek: number, mulai: number, durasi: number, o: { tipe?: OscillatorType; vol?: number; bus?: GainNode | null; detune?: number; turun?: number } = {}): void {
    const ctx = this.ctx;
    const bus = o.bus ?? this.busEfek;
    if (!ctx || !bus) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = o.tipe ?? 'sine';
    osc.frequency.setValueAtTime(frek, mulai);
    if (o.turun) osc.frequency.exponentialRampToValueAtTime(Math.max(30, frek * o.turun), mulai + durasi);
    if (o.detune) osc.detune.value = o.detune;
    const vol = o.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, mulai);
    g.gain.exponentialRampToValueAtTime(vol, mulai + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, mulai + durasi);
    osc.connect(g).connect(bus);
    osc.start(mulai);
    osc.stop(mulai + durasi + 0.02);
  }

  /** Bilah logam: fundamental + parsial inharmonik (bonang/gong). */
  private logam(frek: number, mulai: number, durasi: number, vol: number, bus: GainNode | null = this.busEfek): void {
    this.nada(frek, mulai, durasi, { vol, bus });
    this.nada(frek * 2.76, mulai, durasi * 0.45, { vol: vol * 0.35, bus });
    this.nada(frek * 5.4, mulai, durasi * 0.2, { vol: vol * 0.12, bus });
  }

  private desis(mulai: number, durasi: number, vol: number, frek = 1800, tipe: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx;
    if (!ctx || !this.busEfek) return;
    const n = Math.floor(ctx.sampleRate * durasi);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    const f = ctx.createBiquadFilter();
    f.type = tipe;
    f.frequency.value = frek;
    src.connect(f).connect(g).connect(this.busEfek);
    src.start(mulai);
  }

  main(sfx: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volumeEfek <= 0) return;
    const t = ctx.currentTime + 0.005;
    switch (sfx) {
      case 'konfirmasi':
        this.logam(PELOG[4]! * 2, t, 0.35, 0.25);
        break;
      case 'pindah':
        this.nada(PELOG[2]! * 2, t, 0.06, { tipe: 'triangle', vol: 0.08 });
        break;
      case 'batal':
        this.logam(PELOG[1]! * 2, t, 0.25, 0.18);
        break;
      case 'pukul':
        this.desis(t, 0.12, 0.35);
        this.nada(160, t, 0.12, { tipe: 'square', vol: 0.12, turun: 0.5 });
        break;
      case 'unggul':
        this.desis(t, 0.16, 0.45);
        this.nada(220, t, 0.18, { tipe: 'sawtooth', vol: 0.14, turun: 0.4 });
        this.logam(PELOG[6]! * 2, t + 0.05, 0.3, 0.15);
        break;
      case 'ditahan':
        this.nada(120, t, 0.2, { tipe: 'triangle', vol: 0.2, turun: 0.7 });
        break;
      case 'heal':
        [0, 2, 4].forEach((i, n) => this.nada(PELOG[i]! * 2, t + n * 0.06, 0.3, { tipe: 'sine', vol: 0.12 }));
        break;
      case 'resonansi':
        [0, 2, 4, 6].forEach((i, n) => this.logam(PELOG[i]! * 2, t + n * 0.07, 0.5, 0.16));
        break;
      case 'gelombang':
        this.nada(PELOG[0]!, t, 0.3, { tipe: 'sawtooth', vol: 0.1, turun: 2 });
        this.logam(PELOG[5]! * 2, t + 0.12, 0.4, 0.18);
        break;
      case 'pecah':
        this.desis(t, 0.4, 0.6);
        this.logam(PELOG[3]!, t, 0.9, 0.25);
        break;
      case 'telegraf':
        this.logam(PELOG[0]! / 2, t, 1.2, 0.3);
        this.logam(PELOG[1]! / 2, t + 0.35, 1.2, 0.25);
        break;
      case 'pingsan':
        this.nada(330, t, 0.5, { tipe: 'triangle', vol: 0.15, turun: 0.3 });
        break;
      case 'menang':
        // Gong pelan + motif bonang naik.
        this.logam(PELOG[0]! / 4, t, 2.4, 0.4);
        [0, 2, 3, 4, 6].forEach((i, n) => this.logam(PELOG[i]! * 2, t + 0.15 + n * 0.12, 0.6, 0.18));
        break;
      case 'kalah':
        [4, 3, 1, 0].forEach((i, n) => this.logam(PELOG[i]!, t + n * 0.2, 0.8, 0.16));
        break;
      // ---- dungeon
      case 'langkah':
        this.desis(t, 0.03, 0.05, 900, 'lowpass');
        break;
      case 'tabrak':
        this.nada(90, t, 0.08, { tipe: 'square', vol: 0.08, turun: 0.6 });
        break;
      case 'peti':
        [2, 4, 6].forEach((i, n) => this.logam(PELOG[i]! * 2, t + n * 0.08, 0.5, 0.16));
        break;
      case 'jebakan':
        this.desis(t, 0.25, 0.3, 2400, 'highpass');
        this.nada(180, t, 0.25, { tipe: 'sawtooth', vol: 0.12, turun: 0.5 });
        break;
      case 'pindai':
        this.nada(PELOG[0]! * 2, t, 0.6, { tipe: 'sine', vol: 0.12, turun: 2.5 });
        this.logam(PELOG[5]! * 2, t + 0.3, 0.5, 0.1);
        break;
      case 'bor':
        this.desis(t, 0.4, 0.4, 500, 'lowpass');
        this.nada(70, t, 0.4, { tipe: 'square', vol: 0.12 });
        break;
      case 'hadiah':
        [0, 4, 2, 6].forEach((i, n) => this.nada(PELOG[i]! * 2, t + n * 0.07, 0.25, { tipe: 'triangle', vol: 0.1 }));
        break;
      case 'tangga':
        [6, 4, 2, 0].forEach((i, n) => this.logam(PELOG[i]!, t + n * 0.09, 0.6, 0.14));
        break;
    }
  }

  /**
   * Bunyi khas elemen saat serangan mengenai (design/gdd/battle-feel.md, Visual/Audio).
   * `kuat` 0..1 mengikuti tingkat intensitas.
   */
  elemen(elemen: string | null, kuat: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volumeEfek <= 0) return;
    const t = ctx.currentTime + 0.005;
    const v = 0.6 + 0.6 * kuat;
    switch (elemen) {
      case 'api':
        this.desis(t, 0.28, 0.35 * v, 900, 'lowpass');
        this.nada(110, t, 0.22, { tipe: 'sawtooth', vol: 0.12 * v, turun: 0.5 });
        break;
      case 'air':
        this.desis(t, 0.16, 0.3 * v, 3200, 'highpass');
        this.nada(PELOG[4]! * 2, t + 0.04, 0.12, { tipe: 'sine', vol: 0.1 * v, turun: 1.6 });
        break;
      case 'angin':
        this.desis(t, 0.3, 0.3 * v, 1400);
        this.nada(300, t, 0.3, { tipe: 'triangle', vol: 0.05 * v, turun: 2.2 });
        break;
      case 'tanah':
        this.nada(70, t, 0.3, { tipe: 'sine', vol: 0.4 * v, turun: 0.5 });
        this.desis(t, 0.12, 0.25 * v, 500, 'lowpass');
        break;
      case 'petir':
        this.nada(880, t, 0.08, { tipe: 'square', vol: 0.08 * v, turun: 0.3 });
        this.desis(t, 0.18, 0.35 * v, 4200, 'highpass');
        this.nada(440, t + 0.05, 0.08, { tipe: 'square', vol: 0.06 * v, turun: 0.4 });
        break;
      case 'rimba':
        this.desis(t, 0.2, 0.18 * v, 2600);
        this.nada(PELOG[2]! * 2, t + 0.03, 0.25, { tipe: 'triangle', vol: 0.1 * v });
        break;
      case 'cahaya':
        this.logam(PELOG[6]! * 4, t, 0.5, 0.12 * v);
        this.logam(PELOG[4]! * 4, t + 0.06, 0.4, 0.08 * v);
        break;
      case 'bayang':
        this.nada(180, t, 0.35, { tipe: 'sawtooth', vol: 0.08 * v, turun: 0.6, detune: -20 });
        this.desis(t, 0.35, 0.18 * v, 400, 'lowpass');
        break;
      default:
        this.desis(t, 0.12, 0.35 * v);
        this.nada(160, t, 0.12, { tipe: 'square', vol: 0.12 * v, turun: 0.5 });
    }
  }

  /** Stinger momen sinematik: gong rendah + bonang naik cepat; musik diredam sebentar. */
  stinger(ms: number): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;
    if (this.volumeEfek > 0) {
      this.logam(PELOG[0]! / 2, t, 1.4, 0.32);
      [0, 2, 4, 6].forEach((i, n) => this.logam(PELOG[i]! * 2, t + n * 0.045, 0.45, 0.15));
    }
    const bus = this.busMusik;
    if (bus) {
      const asli = this.volumeMusik * 0.25;
      bus.gain.cancelScheduledValues(t);
      bus.gain.setValueAtTime(asli * 0.3, t);
      bus.gain.linearRampToValueAtTime(asli, t + Math.max(0.2, ms / 1000));
    }
  }

  /** Musik battle: pola gamelan 16 ketuk di atas bas, dijadwalkan sedikit ke depan. */
  mulaiMusik(): void {
    if (!this.ctx || this.musikTimer) return;
    const tempo = 0.19;
    let berikut = this.ctx.currentTime + 0.1;
    const pola = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 4];
    const bas = [0, 0, 3, 3, 4, 4, 1, 1];
    const jadwal = () => {
      const ctx = this.ctx;
      if (!ctx || !this.busMusik) return;
      while (berikut < ctx.currentTime + 0.4) {
        const i = this.langkahMusik % 16;
        if (i % 2 === 0) this.logam(PELOG[pola[i]!]! * 2, berikut, 0.4, 0.22, this.busMusik);
        else this.nada(PELOG[pola[i]!]! * 4, berikut, 0.12, { vol: 0.06, bus: this.busMusik });
        if (i % 4 === 0) this.nada(PELOG[bas[(this.langkahMusik / 4) % 8 | 0]!]! / 2, berikut, tempo * 3.6, { tipe: 'sawtooth', vol: 0.09, bus: this.busMusik, detune: -6 });
        if (this.langkahMusik % 64 === 0) this.logam(PELOG[0]! / 4, berikut, 2.5, 0.35, this.busMusik);
        berikut += tempo;
        this.langkahMusik += 1;
      }
    };
    this.musikTimer = window.setInterval(jadwal, 100);
    jadwal();
  }

  hentikanMusik(): void {
    if (this.musikTimer) window.clearInterval(this.musikTimer);
    this.musikTimer = 0;
    this.langkahMusik = 0;
  }
}

export const suara = new MesinSuara();
