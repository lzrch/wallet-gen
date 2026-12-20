/**
 * Layar peta dungeon (GDD "Eksplorasi dan dungeon", "UI/UX"): peta di atas,
 * tombol aksi di bawah dalam jangkauan jempol (HP), panel tim di kanan (laptop).
 *
 * Semua aturan ada di src/core/dungeon; layar ini hanya mengirim perintah,
 * memutar animasi lewat DungeonScene, lalu menampilkan dialog & toast.
 */
import { suara } from '../audio/suara';
import { ARAH, DELTA, PETAK, type Arah, type EventDungeon, type MusuhPeta } from '../core/dungeon/types';
import { dalam, dataLantai, idx, petakJalan } from '../core/dungeon/generator';
import { hpMaksGema, jalankan, mulaiBattleDungeon, musuhDi, diTangga } from '../core/dungeon/petualangan';
import type { PerintahDungeon } from '../core/dungeon/types';
import { konten } from '../core/konten';
import { seedBaru } from '../core/rng';
import { namaGema, namaItem, t } from '../core/teks';
import type { AksiInput } from '../input/aksi';
import type { DungeonScene } from '../scenes/DungeonScene';
import type { App, Layar } from './aplikasi';
import { h, isi } from './dom';
import { barisGema, dialogPilih, teksTolak } from './dungeon/umum';
import { bar, aturBar, labelElemen, potret } from './komponen';
import { nav } from './nav';

const MAX_LANGKAH_JALUR = 60;

export function layarDungeon(app: App): Layar {
  const k = konten();
  const r = k.dungeon.rover;
  const p = () => app.store.get().petualangan!;
  const e = () => p().ekspedisi!;
  let scene: DungeonScene | null = null;
  let hidup = true;
  let sibuk = false;
  let dialogTerbuka = false;
  let antre: Arah | null = null;
  let jalur: Arah[] = [];

  // ------------------------------------------------------------------ DOM
  const judul = h('div', { class: 'dg-judul' });
  const dayaBar = bar('daya', 0, r.dayaMaks, t('dungeon.energy'));
  const dayaTeks = h('small', {});
  const koinTeks = h('span', { class: 'dg-koin' });
  const tombolMenu = h('button', { type: 'button', class: 'menu-tombol', 'aria-label': t('ui.menu'), onclick: () => void bukaMenu() }, '☰');
  const atas = h('header', { class: 'dg-atas' }, tombolMenu, judul, h('div', { class: 'dg-daya' }, h('span', {}, t('dungeon.energy')), dayaBar, dayaTeks), koinTeks);
  const slotPeta = h('div', { class: 'dg-peta', 'aria-label': t('dungeon.peta') });
  const timEl = h('div', { class: 'dg-tim', role: 'list', 'aria-label': t('dungeon.tim') });

  const tombolAksi = (kunci: string, ikon: string, fn: () => void, kbd: string) =>
    h('button', { type: 'button', class: 'dg-tombol', 'data-aksi': kunci, onclick: () => fn() }, h('span', { class: 'dg-ikon', 'aria-hidden': 'true' }, ikon), h('span', {}, t(`dungeon.aksi.${kunci}`)), h('kbd', {}, kbd));
  const tPindai = tombolAksi('pindai', '◎', () => void pindai(), '1');
  const tBor = tombolAksi('bor', '⛏', () => void bor(), '2');
  const tHadiah = tombolAksi('hadiah', '♥', () => void hadiah(), '3');
  const tTas = tombolAksi('tas', '▣', () => void bukaTas(), '4');
  const tTim = tombolAksi('tim', '☺', () => void bukaTim(), 'Tab');
  const dpad = h(
    'div',
    { class: 'dpad', role: 'group', 'aria-label': t('dungeon.dpad') },
    (['atas', 'kiri', 'kanan', 'bawah'] as const).map((a) =>
      h('button', { type: 'button', class: `dpad-${a}`, 'aria-label': t(`dungeon.arah.${a}`), onclick: () => gerakArah(a) }, { atas: '▲', bawah: '▼', kiri: '◀', kanan: '▶' }[a]),
    ),
  );
  const aksiEl = h('footer', { class: 'dg-aksi' }, h('div', { class: 'dg-tombol-baris' }, tPindai, tBor, tHadiah, tTas, tTim), dpad);
  const el = h('section', { class: 'layar-dungeon' }, atas, h('div', { class: 'dg-tengah' }, slotPeta, timEl), aksiEl);

  // ------------------------------------------------------------------ tampilan
  function segarkanHud() {
    const q = p();
    const ek = q.ekspedisi;
    if (!ek) return;
    const nomor = ek.lantai.nomor;
    const jenis = ek.lantai.jenis;
    isi(judul, h('strong', {}, `${t('dungeon.layer')} ${ek.lapisan}: ${t(`lapisan.${ek.lapisan}`)}`), h('span', {}, jenis === 'rehat' ? `${t('dungeon.floor')} ${nomor} · ${t('dungeon.rehat')}` : jenis === 'bos' ? `${t('dungeon.floor')} ${nomor} · ${t('dungeon.bos')}` : `${t('dungeon.floor')} ${nomor}`));
    aturBar(dayaBar, q.daya, r.dayaMaks);
    dayaTeks.textContent = `${q.daya}/${r.dayaMaks}`;
    koinTeks.textContent = `◉ ${q.koin}`;
    koinTeks.setAttribute('aria-label', t('dungeon.koin', { n: q.koin }));
    tPindai.hidden = !q.modul.includes('pemindai');
    tBor.hidden = !q.modul.includes('bor');
    tPindai.disabled = ek.dipindai || q.daya < r.biaya.pemindai;
    tPindai.title = t('dungeon.biaya', { n: r.biaya.pemindai });
    tBor.title = t('dungeon.biaya', { n: r.biaya.bor });
    const jumlahHadiah = Object.entries(q.tas).filter(([id, n]) => n > 0 && k.item.get(id)?.jenis === 'hadiah').reduce((a, [, n]) => a + n, 0);
    tHadiah.querySelector('kbd')!.textContent = `3 · ${jumlahHadiah}`;
    dpad.hidden = !app.store.get().pengaturan.dpad;
    isi(
      timEl,
      q.tim.map((g, i) => {
        const maks = hpMaksGema(k, g);
        return h(
          'button',
          { type: 'button', class: `dg-chip${g.hp <= 0 ? ' pingsan' : ''}${i >= 3 ? ' cadangan' : ''}`, role: 'listitem', 'aria-label': `${namaGema(g.wujud)} Lv ${g.level}, HP ${Math.round(g.hp * maks)}/${maks}`, onclick: () => void bukaTim() },
          potret(g.wujud, { ukuran: 28 }),
          h('span', { class: 'dg-chip-isi' }, h('small', {}, `Lv${g.level}`), bar('hp', g.hp * maks, maks, 'HP')),
        );
      }),
    );
    for (const b of timEl.querySelectorAll<HTMLElement>('.bar.hp')) b.classList.toggle('kritis', Number(b.getAttribute('aria-valuenow')) / Number(b.getAttribute('aria-valuemax')) <= 0.25);
  }

  // ------------------------------------------------------------------ perintah
  /** Kirim satu perintah ke reducer; putar animasi; tangani event. */
  async function kirim(cmd: PerintahDungeon): Promise<EventDungeon[]> {
    const hasil = jalankan(k, p(), cmd);
    const tolak = hasil.ev.find((x) => x.t === 'tolak');
    if (tolak && tolak.t === 'tolak') {
      suara.main('batal');
      app.toast(teksTolak(tolak.alasan));
      return hasil.ev;
    }
    app.store.kirim({ tipe: 'petualangan', p: hasil.p });
    app.autosave();
    sibuk = true;
    for (const x of hasil.ev) bunyiEvent(x);
    if (scene && hasil.p.ekspedisi) await scene.putar(hasil.ev, hasil.p.ekspedisi);
    sibuk = false;
    if (!hidup) return hasil.ev;
    segarkanHud();
    await tanganiEvent(hasil.ev);
    return hasil.ev;
  }

  function bunyiEvent(x: EventDungeon) {
    const peta: Partial<Record<EventDungeon['t'], Parameters<typeof suara.main>[0]>> = {
      gerak: 'langkah',
      tabrak: 'tabrak',
      peti: 'peti',
      jebakan: 'jebakan',
      pindai: 'pindai',
      bor: 'bor',
      akrab: 'hadiah',
      lantai: 'tangga',
      rawat: 'heal',
      beli: 'konfirmasi',
      battle: 'gelombang',
    };
    const s = peta[x.t];
    if (s) suara.main(s);
  }

  async function tanganiEvent(ev: EventDungeon[]) {
    for (const x of ev) {
      if (!hidup) return;
      switch (x.t) {
        case 'lantai':
          app.toast(x.jenis === 'rehat' ? t('dungeon.masukRehat', { n: x.nomor }) : x.jenis === 'bos' ? t('dungeon.masukBos', { n: x.nomor }) : t('dungeon.masukLantai', { n: x.nomor }));
          app.autosave(true);
          break;
        case 'modul':
          await tampilDialog(t('dungeon.modulBaru', { nama: t(`modul.${x.modul}`) }), h('div', {}, h('p', {}, t(`modul.${x.modul}.desk`)), h('p', { class: 'petunjuk' }, t('dungeon.modulDari'))));
          break;
        case 'peti':
          app.toast(x.isi.tipe === 'item' ? t('dungeon.dapatItem', { item: namaItem(x.isi.item), n: x.isi.jumlah }) : x.isi.tipe === 'koin' ? t('dungeon.dapatKoin', { n: x.isi.jumlah }) : t('dungeon.dapatTelur', { gema: namaGema(x.isi.wujud), n: k.dungeon.telurBattle }));
          break;
        case 'jebakan':
          app.toast(t(`dungeon.jebakan.${x.jenis}`, { n: Math.round(k.dungeon.jebakan.listrikHp * 100), daya: k.dungeon.jebakan.ranjauDaya }), 2800);
          if (x.jenis !== 'kabut') getar([30]);
          break;
        case 'akrab': {
          const m = e().lantai.musuh.find((mm) => mm.id === x.musuh);
          app.toast(t(x.suka ? 'dungeon.akrabSuka' : 'dungeon.akrabBiasa', { gema: m ? namaGema(m.tim[0]!.wujud) : '', tambah: x.tambah, n: x.nilai }), 2800);
          break;
        }
        case 'hadiahMeleset':
          app.toast(t('dungeon.hadiahMeleset', { n: r.jarakHadiah }));
          break;
        case 'pakai':
          app.toast(t('dungeon.dipakai', { item: namaItem(x.item) }));
          break;
        case 'beli':
          app.toast(t('dungeon.dibeli', { item: namaItem(x.item), n: x.jumlah }));
          break;
        case 'rawat':
          app.toast(t('dungeon.dirawat'));
          app.autosave(true);
          break;
        case 'tangga':
          jalur = [];
          await tanyaTurun();
          break;
        case 'objek':
          jalur = [];
          await interaksiObjek(x.jenis);
          break;
        case 'battle':
          jalur = [];
          antre = null;
          if (x.sergap === 'pemain') app.toast(t('dungeon.sergapPemain'), 2400);
          else if (x.sergap === 'musuh') app.toast(t('dungeon.sergapMusuh'), 2400);
          mulaiBattle();
          return;
        case 'pulang':
          app.autosave(true);
          nav.markas();
          return;
      }
    }
  }

  function getar(pola: number[]) {
    if (app.store.get().pengaturan.getar && 'vibrate' in navigator) navigator.vibrate?.(pola);
  }

  async function tampilDialog(judulDialog: string, isiDialog: string | Node, tombol = [{ label: t('ui.lanjut'), utama: true, batal: true }]): Promise<number> {
    dialogTerbuka = true;
    jalur = [];
    antre = null;
    const i = await app.dialog(judulDialog, isiDialog, tombol);
    dialogTerbuka = false;
    return i;
  }

  function mulaiBattle() {
    const peng = app.store.get().pengaturan;
    const { p: q, battle } = mulaiBattleDungeon(k, p(), { seed: seedBaru(), kesulitan: peng.kesulitan, taktikBawaan: peng.taktikBawaan });
    app.store.kirim({ tipe: 'petualangan', p: q });
    app.store.kirim({ tipe: 'battle', battle: battle.state });
    app.autosave(true);
    nav.battle(battle.events);
  }

  // ------------------------------------------------------------------ gerak
  function gerakArah(a: Arah) {
    if (dialogTerbuka || !hidup) return;
    jalur = [];
    if (sibuk) {
      antre = a;
      return;
    }
    void langkah(a);
  }

  async function langkah(a: Arah) {
    let arah: Arah | null = a;
    while (arah && hidup && !dialogTerbuka) {
      antre = null;
      await kirim({ t: 'gerak', arah });
      arah = antre;
    }
  }

  /** Ketuk petak: jalan otomatis lewat petak yang sudah dikenal, berhenti bila ada kejadian. */
  async function ketuk(x: number, y: number) {
    if (dialogTerbuka || !hidup) return;
    const ek = e();
    const l = ek.lantai;
    if (!dalam(l, x, y) || !ek.kenal[idx(l, x, y)]) return;
    if (x === ek.pos.x && y === ek.pos.y) {
      if (diTangga(ek)) await tanyaTurun();
      return;
    }
    const rute = cariJalur(x, y);
    if (!rute.length) {
      suara.main('tabrak');
      return;
    }
    jalur = rute;
    if (sibuk) return;
    while (jalur.length && hidup && !dialogTerbuka) {
      const a = jalur.shift()!;
      const ev = await kirim({ t: 'gerak', arah: a });
      const penting = ev.some((v) => v.t !== 'gerak' && v.t !== 'musuhGerak' && v.t !== 'hadap');
      if (penting) {
        jalur = [];
        break;
      }
      // Berhenti bila musuh mendekat (pemain tetap memegang kendali).
      const sekarang = e();
      if (sekarang.lantai.musuh.some((m) => Math.abs(m.x - sekarang.pos.x) + Math.abs(m.y - sekarang.pos.y) <= 2 && sekarang.kenal[idx(sekarang.lantai, m.x, m.y)])) {
        jalur = [];
        app.toast(t('dungeon.musuhDekat'));
        break;
      }
    }
  }

  function cariJalur(tx: number, ty: number): Arah[] {
    const ek = e();
    const l = ek.lantai;
    const tujuan = idx(l, tx, ty);
    const blok = (x: number, y: number) => {
      const i = idx(l, x, y);
      if (i === tujuan) return false;
      if (!ek.kenal[i]) return true;
      if (l.peti.some((pt) => !pt.dibuka && pt.x === x && pt.y === y)) return true;
      if (l.objek.some((o) => o.x === x && o.y === y)) return true;
      if (l.jebakan.some((j) => j.terlihat && j.x === x && j.y === y)) return true;
      return !!musuhDi(l, x, y);
    };
    // Tujuan berupa peti/objek/musuh: berjalan ke sebelahnya lalu "menabrak".
    const dari = new Int32Array(l.w * l.h).fill(-1);
    const awal = idx(l, ek.pos.x, ek.pos.y);
    dari[awal] = awal;
    const antrean = [awal];
    const bisaDiinjak = (x: number, y: number) => petakJalan(l.petak[idx(l, x, y)]);
    for (let i = 0; i < antrean.length; i++) {
      const c = antrean[i]!;
      if (c === tujuan) break;
      const cx = c % l.w;
      const cy = (c - cx) / l.w;
      for (const a of ARAH) {
        const [dx, dy] = DELTA[a];
        const nx = cx + dx;
        const ny = cy + dy;
        if (!dalam(l, nx, ny)) continue;
        const n = idx(l, nx, ny);
        if (dari[n] >= 0 || !bisaDiinjak(nx, ny) || blok(nx, ny)) continue;
        dari[n] = c;
        antrean.push(n);
      }
    }
    if (dari[tujuan]! < 0) return [];
    const rute: Arah[] = [];
    for (let c = tujuan; c !== awal; c = dari[c]!) {
      const pc = dari[c]!;
      const dx = (c % l.w) - (pc % l.w);
      const dy = Math.floor(c / l.w) - Math.floor(pc / l.w);
      rute.unshift(dx === 1 ? 'kanan' : dx === -1 ? 'kiri' : dy === 1 ? 'bawah' : 'atas');
    }
    return rute.slice(0, MAX_LANGKAH_JALUR);
  }

  // ------------------------------------------------------------------ modul & item
  async function pindai() {
    if (sibuk || dialogTerbuka) return;
    await kirim({ t: 'pindai' });
  }

  async function bor() {
    if (sibuk || dialogTerbuka) return;
    // Bantu membidik: hadap ke dinding retak terdekat di sebelah rover.
    const ek = e();
    const l = ek.lantai;
    const [dx, dy] = DELTA[ek.arah];
    const depanRetak = dalam(l, ek.pos.x + dx, ek.pos.y + dy) && l.petak[idx(l, ek.pos.x + dx, ek.pos.y + dy)] === PETAK.RETAK;
    if (!depanRetak) {
      const a = ARAH.find((aa) => {
        const [ex, ey] = DELTA[aa];
        return dalam(l, ek.pos.x + ex, ek.pos.y + ey) && l.petak[idx(l, ek.pos.x + ex, ek.pos.y + ey)] === PETAK.RETAK;
      });
      if (a) await kirim({ t: 'hadap', arah: a });
    }
    await kirim({ t: 'bor' });
  }

  /** Musuh terdekat dalam garis lurus dari rover (untuk membidik Gift). */
  function sasaranLurus(): { arah: Arah; m: MusuhPeta } | null {
    const ek = e();
    const l = ek.lantai;
    const urut = [ek.arah, ...ARAH.filter((a) => a !== ek.arah)];
    for (const a of urut) {
      const [dx, dy] = DELTA[a];
      for (let i = 1; i <= r.jarakHadiah; i++) {
        const x = ek.pos.x + dx * i;
        const y = ek.pos.y + dy * i;
        if (!dalam(l, x, y) || !petakJalan(l.petak[idx(l, x, y)])) break;
        if (l.peti.some((pt) => !pt.dibuka && pt.x === x && pt.y === y) || l.objek.some((o) => o.x === x && o.y === y)) break;
        const m = musuhDi(l, x, y);
        if (m) return { arah: a, m };
      }
    }
    return null;
  }

  async function hadiah() {
    if (sibuk || dialogTerbuka) return;
    const q = p();
    const hadiahAda = [...k.item.values()].filter((it) => it.jenis === 'hadiah' && (q.tas[it.id] ?? 0) > 0);
    if (!hadiahAda.length) {
      suara.main('batal');
      app.toast(t('dungeon.tidakAdaHadiah'));
      return;
    }
    const s = sasaranLurus();
    if (!s) {
      suara.main('batal');
      app.toast(t('dungeon.hadiahMeleset', { n: r.jarakHadiah }));
      return;
    }
    if (s.m.bos) {
      app.toast(teksTolak('bosTidakMau'));
      return;
    }
    const pemimpin = k.wujud.get(s.m.tim[0]!.wujud)!;
    const a = k.dungeon.akrab;
    dialogTerbuka = true;
    const pilih = await dialogPilih(
      app,
      t('dungeon.pilihHadiah', { gema: namaGema(pemimpin.id) }),
      hadiahAda.map((it) => {
        const suka = pemimpin.selera.includes(it.selera!);
        const tambah = Math.min(100 - s.m.akrab, Math.round(a.dasar * (suka ? a.suka : a.tidakSuka)));
        return {
          nilai: it.id,
          label: [namaItem(it.id), ` ×${q.tas[it.id]}`],
          sub: [t(`selera.${it.selera}`), ' · ', suka ? t('dungeon.disukai', { n: tambah }) : t('dungeon.biasaSaja', { n: tambah })],
          kelas: suka ? 'disukai' : '',
        };
      }),
      t('dungeon.akrabSekarang', { gema: namaGema(pemimpin.id), n: s.m.akrab }),
    );
    dialogTerbuka = false;
    if (!pilih) return;
    if (s.arah !== e().arah) await kirim({ t: 'hadap', arah: s.arah });
    await kirim({ t: 'hadiah', item: pilih });
  }

  async function bukaTas() {
    if (sibuk || dialogTerbuka) return;
    const q = p();
    const isiTas = Object.entries(q.tas).filter(([, n]) => n > 0);
    if (!isiTas.length) {
      app.toast(t('dungeon.tasKosong'));
      return;
    }
    dialogTerbuka = true;
    const pilih = await dialogPilih(
      app,
      t('ui.tas'),
      isiTas.map(([id, n]) => {
        const it = k.item.get(id)!;
        const bisa = it.jenis === 'heal' || it.jenis === 'hidupkan' || it.jenis === 'rover';
        const ket = bisa ? t(`item.${id}.desk`) : it.jenis === 'hadiah' ? t('dungeon.pakaiTombolHadiah') : t('dungeon.hanyaBattle');
        return { nilai: id, label: [it.elemen ? labelElemen(it.elemen, true) : null, namaItem(id), ` ×${n}`], sub: ket, nonaktif: !bisa };
      }),
      t('dungeon.koin', { n: q.koin }),
    );
    dialogTerbuka = false;
    if (!pilih) return;
    const it = k.item.get(pilih)!;
    if (it.target === 'tim' || it.jenis === 'rover') {
      await kirim({ t: 'pakai', item: pilih });
      return;
    }
    dialogTerbuka = true;
    const uid = await dialogPilih(
      app,
      t('dungeon.pakaiKe', { item: namaItem(pilih) }),
      p().tim.map((g) => ({
        nilai: g.uid,
        label: [potret(g.wujud, { ukuran: 28 }), ` ${namaGema(g.wujud)} Lv ${g.level}`],
        sub: g.hp <= 0 ? t('ui.pingsan') : `HP ${Math.round(g.hp * hpMaksGema(k, g))}/${hpMaksGema(k, g)}`,
        nonaktif: it.jenis === 'hidupkan' ? g.hp > 0 : g.hp <= 0 || g.hp >= 1,
      })),
    );
    dialogTerbuka = false;
    if (uid) {
      await kirim({ t: 'pakai', item: pilih, uid });
      suara.main('heal');
    }
  }

  async function bukaTim() {
    if (sibuk || dialogTerbuka) return;
    dialogTerbuka = true;
    const wadah = h('div', { class: 'daftar-gema', role: 'list' });
    const gambar = () => {
      const q = p();
      isi(
        wadah,
        h('p', { class: 'petunjuk' }, t('dungeon.timPetunjuk')),
        q.tim.map((g, i) =>
          barisGema(app, k, g, {
            urutan: i,
            aksi: [
              h('button', { type: 'button', class: 'kecil', disabled: i === 0, 'aria-label': t('dungeon.naik'), onclick: () => tukar(g.uid, q.tim[i - 1]!.uid) }, '↑'),
              h('button', { type: 'button', class: 'kecil', disabled: i === q.tim.length - 1, 'aria-label': t('dungeon.turun'), onclick: () => tukar(g.uid, q.tim[i + 1]!.uid) }, '↓'),
            ],
          }),
        ),
        q.telur.length ? h('h3', {}, t('dungeon.telur')) : null,
        q.telur.map((tl) => h('p', { class: 'telur' }, '◖◗ ', t('dungeon.telurSisa', { gema: namaGema(tl.wujud), n: tl.sisa }))),
        q.sarang.length ? h('p', { class: 'petunjuk' }, t('dungeon.diSarang', { n: q.sarang.length })) : null,
      );
    };
    const tukar = (a: string, b: string) => {
      const hasil = jalankan(k, p(), { t: 'tukarTim', uid: a, dengan: b });
      if (hasil.ev.some((x) => x.t === 'tolak')) return;
      suara.main('pindah');
      app.store.kirim({ tipe: 'petualangan', p: hasil.p });
      gambar();
      segarkanHud();
    };
    gambar();
    await app.dialog(t('dungeon.tim'), wadah, [{ label: t('ui.tutup'), utama: true, batal: true }]);
    dialogTerbuka = false;
  }

  // ------------------------------------------------------------------ tangga, objek, menu
  async function tanyaTurun() {
    const ek = e();
    const berikut = dataLantai(k, ek.lapisan, ek.lantai.nomor + 1);
    const isiTanya = berikut?.jenis === 'bos' ? t('dungeon.turunBos') : berikut?.jenis === 'rehat' ? t('dungeon.turunRehat') : t('dungeon.turunBiasa');
    const pilih = await tampilDialog(t('dungeon.turunKe', { n: ek.lantai.nomor + 1 }), isiTanya, [
      { label: t('dungeon.turun.ya'), utama: true, batal: false },
      { label: t('dungeon.nanti'), utama: false, batal: true },
    ]);
    if (pilih === 0) await kirim({ t: 'turun' });
  }

  async function interaksiObjek(jenis: 'rawat' | 'toko' | 'pulang') {
    if (jenis === 'rawat') {
      const pilih = await tampilDialog(t('dungeon.objek.rawat'), t('dungeon.objek.rawat.desk'), [
        { label: t('dungeon.pulihkan'), utama: true, batal: false },
        { label: t('ui.batal'), utama: false, batal: true },
      ]);
      if (pilih === 0) await kirim({ t: 'rawat' });
    } else if (jenis === 'toko') {
      await toko();
    } else {
      const bos = !!p().progres[e().lapisan]?.bos && e().lantai.jenis === 'bos';
      const pilih = await tampilDialog(bos ? t('dungeon.lapisanSelesai') : t('dungeon.objek.pulang'), bos ? t('dungeon.lapisanSelesai.desk') : t('dungeon.objek.pulang.desk'), [
        { label: t('dungeon.pulang'), utama: true, batal: false },
        { label: t('dungeon.nanti'), utama: false, batal: true },
      ]);
      if (pilih === 0) await kirim({ t: 'pulang' });
    }
  }

  async function toko() {
    const d = dataLantai(k, e().lapisan, e().lantai.nomor);
    if (d?.jenis !== 'rehat') return;
    dialogTerbuka = true;
    const wadah = h('div', { class: 'toko' });
    const gambar = () => {
      const q = p();
      isi(
        wadah,
        h('p', { class: 'toko-koin' }, t('dungeon.koin', { n: q.koin })),
        h(
          'div',
          { class: 'daftar-pilih' },
          d.toko.map((id) => {
            const it = k.item.get(id)!;
            return h(
              'div',
              { class: 'toko-baris' },
              h('div', {}, h('strong', {}, it.elemen ? labelElemen(it.elemen, true) : null, namaItem(id)), h('small', {}, t(`item.${id}.desk`)), h('small', { class: 'punya' }, t('dungeon.punya', { n: q.tas[id] ?? 0 }))),
              h('button', { type: 'button', class: 'kecil', disabled: q.koin < it.harga, onclick: () => void beli(id) }, `◉ ${it.harga}`),
            );
          }),
        ),
      );
    };
    const beli = async (id: string) => {
      const hasil = jalankan(k, p(), { t: 'beli', item: id, jumlah: 1 });
      const tolak = hasil.ev.find((x) => x.t === 'tolak');
      if (tolak && tolak.t === 'tolak') {
        suara.main('batal');
        app.toast(teksTolak(tolak.alasan));
        return;
      }
      suara.main('konfirmasi');
      app.store.kirim({ tipe: 'petualangan', p: hasil.p });
      segarkanHud();
      gambar();
    };
    gambar();
    await app.dialog(t('dungeon.objek.toko'), wadah, [{ label: t('ui.tutup'), utama: true, batal: true }]);
    dialogTerbuka = false;
  }

  async function bukaMenu() {
    if (dialogTerbuka) return;
    const pilih = await tampilDialog(t('ui.menu'), t('dungeon.menu.desk'), [
      { label: t('ui.lanjut'), utama: true, batal: true },
      { label: t('ui.simpanMuat'), utama: false, batal: false },
      { label: t('ui.pengaturan'), utama: false, batal: false },
      { label: t('dungeon.keMarkas'), utama: false, batal: false },
      { label: t('ui.keJudul'), utama: false, batal: false },
    ]);
    if (pilih === 0) return;
    if (pilih === 3) {
      const yakin = await tampilDialog(t('dungeon.keMarkas'), t('dungeon.keMarkas.desk'), [
        { label: t('dungeon.pulang'), utama: true, batal: false },
        { label: t('ui.batal'), utama: false, batal: true },
      ]);
      if (yakin === 0) await kirim({ t: 'pulang', darurat: true });
      return;
    }
    app.autosave(true);
    if (pilih === 1) nav.simpanMuat();
    else if (pilih === 2) nav.pengaturan();
    else nav.judul();
  }

  async function infoMusuh(x: number, y: number) {
    const ek = e();
    const m = musuhDi(ek.lantai, x, y);
    if (!m || !ek.kenal[idx(ek.lantai, x, y)] || dialogTerbuka) return;
    const pemimpin = k.wujud.get(m.tim[0]!.wujud)!;
    const daftar = h(
      'ul',
      { class: 'daftar-musuh' },
      m.tim.map((u) =>
        h(
          'li',
          {},
          potret(u.wujud, { ukuran: 32, hampa: !!u.hampa || m.bos }),
          h('strong', {}, namaGema(u.wujud)),
          ` Lv ${u.level} `,
          (k.wujud.get(u.wujud)?.elemen ?? []).map((el2) => labelElemen(el2, true)),
          u.tipe === 'elite' ? h('span', { class: 'lencana' }, t('ui.elite')) : null,
          u.hampa ? h('span', { class: 'lencana bos' }, t('ui.hampa')) : null,
        ),
      ),
    );
    await tampilDialog(
      m.bos ? t('dungeon.bos') : t('dungeon.grupMusuh'),
      h('div', {}, daftar, m.bos ? h('p', {}, t('dungeon.bos.desk')) : h('p', {}, t('dungeon.akrabInfo', { n: m.akrab, selera: pemimpin.selera.map((s) => t(`selera.${s}`)).join(', ') }))),
      [{ label: t('ui.tutup'), utama: true, batal: true }],
    );
  }

  // ------------------------------------------------------------------ tawaran rekrut & tutorial
  async function tawaran() {
    const g = p().tawaran;
    if (!g) return;
    const penuh = p().tim.length >= r.slotTim;
    const pilih = await tampilDialog(t('dungeon.tawaran', { gema: namaGema(g.wujud) }), h('div', { class: 'tawaran' }, potret(g.wujud, { ukuran: 64 }), h('p', {}, t('dungeon.tawaran.desk', { gema: namaGema(g.wujud), n: g.level })), penuh ? h('p', { class: 'petunjuk' }, t('dungeon.keSarang')) : null), [
      { label: t('dungeon.terima'), utama: true, batal: false },
      { label: t('dungeon.tolakTawaran'), utama: false, batal: true },
    ]);
    const hasil = jalankan(k, p(), { t: 'tawaran', terima: pilih === 0 });
    app.store.kirim({ tipe: 'petualangan', p: hasil.p });
    if (pilih === 0) {
      suara.main('menang');
      app.toast(t(penuh ? 'dungeon.masukSarang' : 'dungeon.bergabung', { gema: namaGema(g.wujud) }));
    }
    app.autosave(true);
    segarkanHud();
  }

  async function tutorialLantai() {
    const ek = e();
    const d = dataLantai(k, ek.lapisan, ek.lantai.nomor);
    const id = d?.jenis === 'biasa' ? d.tutorial : undefined;
    if (!id || p().tutorial.includes(id)) return;
    app.store.kirim({ tipe: 'petualangan', p: jalankan(k, p(), { t: 'tutorial', id }).p });
    await tampilDialog(t(`tutorial.${id}`), t(`tutorial.${id}.desk`), [{ label: t('dungeon.mengerti'), utama: true, batal: true }]);
  }

  // ------------------------------------------------------------------ input
  function aksi(a: AksiInput): boolean {
    if (dialogTerbuka) return false;
    switch (a) {
      case 'atas':
      case 'bawah':
      case 'kiri':
      case 'kanan':
        gerakArah(a);
        return true;
      case 'konfirmasi':
        if (!sibuk && diTangga(e())) void tanyaTurun();
        return true;
      case 'skill1':
        void pindai();
        return true;
      case 'skill2':
        void bor();
        return true;
      case 'skill3':
        void hadiah();
        return true;
      case 'skill4':
        void bukaTas();
        return true;
      case 'info':
        void bukaTim();
        return true;
      case 'menu':
      case 'batal':
        void bukaMenu();
        return true;
      default:
        return false;
    }
  }

  // ------------------------------------------------------------------ siklus hidup
  return {
    nama: 'dungeon',
    el,
    masuk() {
      app.panggung.pasang(slotPeta);
      const sc = app.panggung.dungeon();
      scene = sc;
      segarkanHud();
      const mulai = async () => {
        if (!app.panggung.game.scene.isActive('Dungeon')) app.panggung.game.scene.start('Dungeon');
        await sc.siap();
        if (!hidup) return;
        sc.kurangiEfek = app.store.get().pengaturan.kurangiEfek;
        sc.onKetuk = (x, y) => void ketuk(x, y);
        sc.onTekanLama = (x, y) => void infoMusuh(x, y);
        sc.pasang(e());
        // Battle dungeon yang terputus (mis. ditimpa Battle Test): ulangi pertemuannya.
        if (e().battle) {
          if (app.store.get().battle) nav.battle();
          else mulaiBattle();
          return;
        }
        await tawaran();
        await tutorialLantai();
      };
      void mulai();
    },
    keluar() {
      hidup = false;
      if (scene) {
        scene.onKetuk = null;
        scene.onTekanLama = null;
      }
    },
    aksi,
  };
}
