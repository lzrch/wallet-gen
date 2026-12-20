/**
 * Layar battle. Alur: pemain memilih perintah → mesin battle (murni) mengolah
 * → event diputar satu per satu oleh Phaser + HUD HTML → state disimpan.
 * Tata letak: HP portrait = Garis Giliran di atas, arena, panel perintah besar
 * di bawah. Laptop landscape = arena kiri, panel perintah & info kanan.
 */
import { suara, type Sfx } from '../audio/suara';
import { cariResonansi } from '../core/battle/resonansi';
import { efektivitasTunggal } from '../core/battle/elemen';
import { musuhUntukExp, opsiSkill, perintahOtomatis, terapkan } from '../core/battle/engine';
import type { BattleEvent, BattleState, Perintah, Unit } from '../core/battle/types';
import { aktifTim, cadanganTim, cariUnit, skillData } from '../core/battle/util';
import { expBattle, expUntukGema, tambahExp } from '../core/gema/stat';
import { jalankan as jalankanDungeon, selesaikanBattle } from '../core/dungeon/petualangan';
import { konten } from '../core/konten';
import { seedBaru } from '../core/rng';
import { setupDariUji } from '../core/battle/setup';
import { mulaiBattle } from '../core/battle/engine';
import { namaGema, namaItem, namaSkill, t } from '../core/teks';
import type { AksiInput } from '../input/aksi';
import type { ArenaScene } from '../scenes/ArenaScene';
import type { ElemenId, SkillData } from '../schemas';
import type { App, Layar } from './aplikasi';
import { h, isi, tekanLama } from './dom';
import { labelElemen, potret, svgElemen, warnaElemen } from './komponen';
import { angka, buatPlat, gambarGaris, gambarResonansi, majukanGaris, perbaruiPlat, teksTelegraf, umumkan, type JenisAngka } from './battle/hud';
import { modelDari, terapkanEvent, type ModelTampil } from './battle/model';
import { barisSkill, infoUnit } from './info';
import { RASA, buatPenilai, durasiSinematik, lebihTinggi, type Tingkat } from './battle/rasa';
import { nav } from './nav';

type Mode =
  | { m: 'tunggu' }
  | { m: 'perintah' }
  | { m: 'target'; judul: string; pilihan: string[]; jalankan: (id: string) => Perintah; skill?: SkillData }
  | { m: 'penjaga' }
  | { m: 'hasil' };

const KECEPATAN: (1 | 2 | 4)[] = [1, 2, 4];

export function layarBattle(app: App, awal: BattleEvent[] = []): Layar {
  const k = konten();
  let s: BattleState = app.store.get().battle!;
  let model: ModelTampil = modelDari(s);
  let mode: Mode = { m: 'tunggu' };
  let memutar = false;
  let scene: ArenaScene | null = null;
  let percepat = false;
  let hidup = true;
  let timerAuto = 0;
  const plat = new Map<string, HTMLElement>();
  const catatan: string[] = [];
  let selisihPaksa = 0;
  /** Battle Feel: tingkat intensitas tiap event (design/gdd/battle-feel.md). */
  const penilai = buatPenilai();

  // ---------------------------------------------------------------- kerangka DOM
  const garis = h('div', { class: 'garis', role: 'list' });
  const tombolKec = h('button', { type: 'button', class: 'kecil kec', onclick: () => gantiKecepatan() });
  const tombolAuto = h('button', { type: 'button', class: 'kecil toggle', onclick: () => gantiAuto() }, t('ui.auto'));
  const tombolMenu = h('button', { type: 'button', class: 'kecil', 'aria-label': t('ui.menu'), onclick: () => void bukaMenu() }, '☰');
  const panggungSlot = h('div', { class: 'arena-kanvas' });
  const lapisPlat = h('div', { class: 'lapis-plat' });
  const lapisAngka = h('div', { class: 'lapis-angka', 'aria-hidden': 'true' });
  const pengumuman = h('div', { class: 'pengumuman', role: 'status', 'aria-live': 'polite' });
  const keterangan = h('div', { class: 'keterangan', 'aria-live': 'polite' });
  const vinyet = h('div', { class: 'vinyet', 'aria-hidden': 'true' });
  const lapisJudul = h('div', { class: 'lapis-judul', 'aria-hidden': 'true' });
  const resoMini = h('div', { class: 'reso-mini', role: 'button', tabindex: '0', 'aria-label': t('ui.tabelResonansi'), 'data-fokus': '' });
  const arena = h('div', { class: 'arena' }, panggungSlot, vinyet, lapisPlat, lapisAngka, lapisJudul, pengumuman, keterangan, resoMini, h('div', { class: 'arena-tombol' }, tombolKec, tombolAuto));
  const panelKepala = h('div', { class: 'panel-kepala' });
  const panelIsi = h('div', { class: 'panel-isi' });
  const resoPanel = h('div', { class: 'reso-panel' });
  const logPanel = h('ol', { class: 'log-panel', 'aria-label': t('ui.log') });
  const panel = h('aside', { class: 'panel' }, panelKepala, panelIsi, h('div', { class: 'panel-info' }, h('h3', {}, t('ui.tabelResonansi')), resoPanel, h('h3', {}, t('ui.log')), logPanel));
  const el = h('section', { class: 'layar-battle' }, h('header', { class: 'battle-atas' }, tombolMenu, garis), arena, panel);

  resoMini.addEventListener('click', () => void tabelResonansiLengkap());
  resoMini.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') void tabelResonansiLengkap();
  });
  arena.addEventListener('pointerdown', (e) => {
    // Ketuk arena saat animasi = percepat sisa animasi.
    if (memutar && e.target === arena.querySelector('canvas')) lewatiSisa();
  });

  const peng = () => app.store.get().pengaturan;
  const kec = () => (percepat || peng().skipAnimasi ? 8 : peng().kecepatan);

  function aturTombolAtas() {
    tombolKec.textContent = `${peng().kecepatan}×`;
    tombolKec.setAttribute('aria-label', `${t('ui.kecepatan')} ${peng().kecepatan}×`);
    tombolAuto.classList.toggle('aktif', peng().auto);
    tombolAuto.setAttribute('aria-pressed', peng().auto ? 'true' : 'false');
  }

  function gantiKecepatan() {
    const i = KECEPATAN.indexOf(peng().kecepatan);
    app.store.kirim({ tipe: 'pengaturan', ubah: { kecepatan: KECEPATAN[(i + 1) % KECEPATAN.length]! } });
    suara.main('pindah');
    aturTombolAtas();
    if (scene) scene.kecepatan = kec();
  }

  function gantiAuto() {
    app.store.kirim({ tipe: 'pengaturan', ubah: { auto: !peng().auto } });
    suara.main('pindah');
    aturTombolAtas();
    if (peng().auto && mode.m === 'perintah') jadwalkanAuto();
    if (!peng().auto) clearTimeout(timerAuto);
  }

  function lewatiSisa() {
    percepat = true;
    vinyet.classList.remove('aktif');
    lapisJudul.replaceChildren();
    if (scene) {
      scene.lewati = true;
      scene.tuntaskan();
    }
  }

  /** Tab disembunyikan saat event diputar: selesaikan sisa tanpa animasi & suara. */
  function saatTersembunyi() {
    if (document.hidden && memutar) lewatiSisa();
  }

  // ---------------------------------------------------------------- label & posisi
  function tataPlat() {
    if (!scene) return;
    for (const [id, p] of plat) {
      const pos = scene.posisiCss(id);
      const u = model.get(id)!;
      if (!pos) {
        p.hidden = true;
        continue;
      }
      p.hidden = u.pingsan || u.slot < 0;
      p.style.left = `${pos.x}px`;
      p.style.top = `${pos.y + 2}px`;
    }
  }

  function pasangPlat() {
    plat.clear();
    isi(lapisPlat);
    for (const u of model.values()) {
      const p = buatPlat(u);
      p.addEventListener('click', () => ketukUnit(u.id));
      tekanLama(p, () => {
        const unit = cariUnit(s, u.id);
        if (unit) void infoUnit(app, unit);
      });
      plat.set(u.id, p);
      lapisPlat.append(p);
    }
    tataPlat();
  }

  function segarkanPlat(id: string) {
    const p = plat.get(id);
    const u = model.get(id);
    if (p && u) {
      perbaruiPlat(p, u);
      const tel = p.querySelector('.telegraf');
      if (u.menyiapkan) {
        const teks = teksTelegraf(u, model);
        if (tel) tel.textContent = teks;
        else p.append(h('div', { class: 'telegraf' }, teks));
      } else tel?.remove();
    }
  }

  function unitArena() {
    return [...model.values()].map((u) => ({ id: u.id, wujud: u.wujud, tim: u.tim, slot: u.slot, hampa: u.hampa, pingsan: u.pingsan }));
  }

  /** Samakan semua tampilan dengan state asli. */
  function sinkron() {
    model = modelDari(s);
    scene?.pasangUnit(unitArena());
    for (const u of model.values()) {
      segarkanPlat(u.id);
      scene?.telegraf(u.id, !!u.menyiapkan);
    }
    tataPlat();
    gambarGaris(garis, s, model);
    gambarResonansi(resoMini, s, false);
    gambarResonansi(resoPanel, s, true);
    scene?.soroti(s.fase === 'perintah' ? (s.giliran?.unit ?? null) : null);
  }

  // ---------------------------------------------------------------- catatan
  function tulis(teks: string) {
    catatan.push(teks);
    if (catatan.length > 60) catatan.shift();
    keterangan.textContent = teks;
    logPanel.append(h('li', {}, teks));
    while (logPanel.childElementCount > 60) logPanel.firstElementChild?.remove();
    logPanel.scrollTop = logPanel.scrollHeight;
  }

  const nama = (id: string | null | undefined) => {
    const u = id ? model.get(id) : undefined;
    return u ? namaGema(u.wujud) : '';
  };

  function apung(id: string, teks: string, jenis: JenisAngka, urutan = 0, tingkat: Tingkat = 'ringan') {
    const pos = scene?.posisiCss(id);
    if (!pos) return;
    angka(lapisAngka, pos.x, pos.atas, teks, jenis, kec(), urutan, tingkat);
  }

  function bunyi(x: Sfx) {
    if (!percepat) suara.main(x);
  }

  function getar(pola: number[]) {
    if (peng().getar && !percepat && 'vibrate' in navigator) navigator.vibrate?.(pola);
  }

  /** Momen sinematik: judul besar + vinyet + stinger, kamera diurus ArenaScene. */
  async function momen(target: string | null, elemen: ElemenId[], judul: string, sub?: string) {
    const sc = scene;
    if (!sc || percepat || sc.lewati) return;
    const ms = durasiSinematik(kec());
    const j = h('div', { class: 'judul-sinematik' }, judul, sub ? h('small', {}, sub) : null);
    j.style.setProperty('--durasi', `${Math.round(ms * 1.15)}ms`);
    if (elemen[0]) j.style.setProperty('--warna', warnaElemen(elemen[0]));
    j.addEventListener('animationend', () => j.remove());
    lapisJudul.replaceChildren(j);
    vinyet.classList.add('aktif');
    suara.stinger(ms);
    await sc.sinematik(target, elemen, ms);
    vinyet.classList.remove('aktif');
  }

  const KUAT: Record<Tingkat, number> = { ringan: 0.2, sedang: 0.5, berat: 0.85, sinematik: 1 };

  /** Angka, bunyi, dan getar satu pukulan (tanpa animasi tubuh). */
  function tampilDamage(ev: Extract<BattleEvent, { t: 'damage' }>, tg: Tingkat, urutan: number) {
    const jenis: JenisAngka = ev.efektivitas === 'unggul' ? 'unggul' : ev.efektivitas === 'kalah' ? 'kalah' : ev.jenis === 'status' ? 'buruk' : 'damage';
    const label = ev.efektivitas !== 'netral' ? ` ${t(`efektif.${ev.efektivitas}`)}` : '';
    apung(ev.target, `${ev.jumlah}${label}`, jenis, urutan, tg);
    if (!percepat) {
      suara.elemen(ev.elemen, KUAT[tg]);
      if (ev.efektivitas === 'kalah') suara.main('ditahan');
    }
    if (model.get(ev.target)?.tim === 'pemain' && (tg === 'berat' || tg === 'sinematik')) getar(RASA.getar.berat);
  }

  // ---------------------------------------------------------------- pemutar event
  async function putar(events: BattleEvent[]) {
    if (!scene) return;
    memutar = true;
    percepat = false;
    scene.lewati = peng().skipAnimasi;
    scene.kecepatan = kec();
    scene.kurangiEfek = peng().kurangiEfek;
    lapisAngka.style.setProperty('--kec', String(kec()));
    let urutanAngka = new Map<string, number>();
    const tingkat = penilai.nilai(events, (id) => model.get(id)?.hpMaks ?? 0);
    const ke = (id: string) => {
      const n = urutanAngka.get(id) ?? 0;
      urutanAngka.set(id, n + 1);
      return n;
    };
    for (let i = 0; i < events.length; i++) {
      if (!hidup) return;
      const ev = events[i]!;
      scene.kecepatan = kec();
      // Serangan banyak target: pukulan berurutan dari satu sumber ke target berbeda diputar bersamaan.
      if (ev.t === 'damage' && ev.jenis === 'serangan') {
        const grup = [i];
        const target = new Set([ev.target]);
        for (let j = i + 1; j < events.length; j++) {
          const n = events[j]!;
          if (n.t !== 'damage' || n.jenis !== 'serangan' || n.sumber !== ev.sumber || target.has(n.target)) break;
          target.add(n.target);
          grup.push(j);
        }
        if (grup.length > 1) {
          let puncak: Tingkat = 'ringan';
          const kena: Promise<void>[] = [];
          for (const g of grup) {
            const d = events[g] as Extract<BattleEvent, { t: 'damage' }>;
            for (const id of terapkanEvent(model, d)) segarkanPlat(id);
            tampilDamage(d, tingkat[g]!, ke(d.target));
            puncak = lebihTinggi(puncak, tingkat[g]!);
            kena.push(scene.kena(d.target, d.elemen, d.efektivitas, tingkat[g]!, false));
          }
          await Promise.all([...kena, scene.benturan(puncak)]);
          i = grup[grup.length - 1]!;
          continue;
        }
      }
      selisihPaksa = ev.t === 'paksa' ? Math.max(0, (model.get(ev.unit)?.hp ?? ev.hp) - ev.hp) : 0;
      const berubah = terapkanEvent(model, ev);
      for (const id of berubah) segarkanPlat(id);
      await putarSatu(ev, ke, tingkat[i]!);
      if (ev.t === 'giliran') urutanAngka = new Map();
    }
    vinyet.classList.remove('aktif');
    scene.lewati = false;
    memutar = false;
    percepat = false;
  }

  async function putarSatu(ev: BattleEvent, ke: (id: string) => number, tg: Tingkat) {
    const sc = scene!;
    switch (ev.t) {
      case 'putaran':
        tulis(t('log.putaran', { n: ev.putaran }));
        return;
      case 'giliran': {
        sc.soroti(ev.unit);
        majukanGaris(garis, ev.unit);
        const u = model.get(ev.unit);
        if (u?.tim === 'musuh') isiPanelTunggu(t('ui.musuhBergerak', { unit: nama(ev.unit) }));
        await sc.tunggu(120);
        return;
      }
      case 'skill': {
        const sk = skillData(k, ev.skill);
        tulis(t('log.skill', { unit: nama(ev.unit), skill: namaSkill(ev.skill) }));
        umumkan(pengumuman, h('span', {}, svgElemen(sk.elemen, 16), ' ', namaSkill(ev.skill)), `tim-${model.get(ev.unit)?.tim ?? 'pemain'}${sk.pamungkas ? ' pamungkas' : ''}`, 900 / kec());
        if (tg === 'sinematik') await momen(ev.target[0] ?? ev.unit, sk.elemen ? [sk.elemen] : [], namaSkill(ev.skill), t('ui.ultimate'));
        if (sk.jenis === 'serang' || sk.jenis === 'sela') await sc.serang(ev.unit, ev.target[0] ?? null, sk.elemen);
        else await sc.bantu(ev.unit, sk.elemen);
        return;
      }
      case 'item':
        tulis(t('log.item', { item: namaItem(ev.item) }));
        umumkan(pengumuman, namaItem(ev.item), 'tim-pemain', 900 / kec());
        await sc.tunggu(200);
        return;
      case 'semangati':
        tulis(t('log.semangati', { target: nama(ev.target) }));
        apung(ev.target, t('ui.f.sm', { n: ev.jumlah }), 'info', ke(ev.target));
        bunyi('heal');
        await sc.bantu(ev.target, 'petir');
        return;
      case 'paksa':
        tulis(t('log.paksa', { unit: nama(ev.unit) }));
        apung(ev.unit, t('ui.f.paksa', { n: selisihPaksa }), 'buruk', ke(ev.unit));
        return;
      case 'meleset':
        tulis(t('log.meleset', { target: nama(ev.target) }));
        apung(ev.target, t('ui.f.meleset'), 'info', ke(ev.target));
        await sc.meleset(ev.target);
        return;
      case 'damage':
        tampilDamage(ev, tg, ke(ev.target));
        await sc.kena(ev.target, ev.elemen, ev.efektivitas, tg);
        return;
      case 'kebal':
        if (!ev.aktif) tulis(t('log.kebal', { target: nama(ev.target) }));
        apung(ev.target, t('ui.f.kebal'), ev.aktif ? 'heal' : 'info', ke(ev.target));
        await sc.tunggu(200);
        return;
      case 'heal':
        tulis(t('log.heal', { target: nama(ev.target), jumlah: ev.jumlah }));
        apung(ev.target, `+${ev.jumlah}`, 'heal', ke(ev.target));
        bunyi('heal');
        await sc.pulih(ev.target);
        return;
      case 'perisai':
        apung(ev.target, t('ui.f.perisai', { n: ev.jumlah }), 'heal', ke(ev.target));
        await sc.tunggu(120);
        return;
      case 'status':
        if (ev.aktif) {
          tulis(t('log.status', { target: nama(ev.target), status: t(`status.${ev.status}`) }));
          apung(ev.target, t(`status.${ev.status}`), 'buruk', ke(ev.target));
          await sc.tunggu(150);
        }
        return;
      case 'mod': {
        const naik = ev.nilai > 0;
        apung(ev.target, t(naik ? 'ui.f.naik' : 'ui.f.turun', { stat: t(`stat.${ev.stat}`) }), naik ? 'heal' : 'buruk', ke(ev.target));
        await sc.tunggu(120);
        return;
      }
      case 'hapusBuruk':
        apung(ev.target, t('ui.f.bersih'), 'heal', ke(ev.target));
        await sc.tunggu(120);
        return;
      case 'curiBuff':
        tulis(t('log.curi', { ke: nama(ev.ke), stat: t(`stat.${ev.stat}`) }));
        apung(ev.dari, t('ui.f.dicuri'), 'buruk', ke(ev.dari));
        await sc.tunggu(150);
        return;
      case 'kuda':
        tulis(t('log.kuda', { unit: nama(ev.unit) }));
        return;
      case 'bertahan':
        apung(ev.unit, t('status.bertahan'), 'info', ke(ev.unit));
        return;
      case 'balas':
        tulis(t('log.balas', { unit: nama(ev.unit) }));
        umumkan(pengumuman, `${t('jenis.balas')}! ${namaSkill(ev.skill)}`, `tim-${model.get(ev.unit)?.tim ?? 'pemain'}`, 800 / kec());
        await sc.serang(ev.unit, ev.target, null);
        return;
      case 'resonansi': {
        const r = k.resonansi.find((x) => x.id === ev.id);
        const warna = (r?.pasangan ?? []).filter((e) => e !== '*').map((e) => warnaElemen(e as ElemenId));
        tulis(t('log.resonansi', { nama: t(`resonansi.${ev.id}`) }));
        getar(RASA.getar.resonansi);
        if (tg === 'sinematik') {
          const elemen = (r?.pasangan ?? []).filter((e) => e !== '*') as ElemenId[];
          umumkan(pengumuman, h('small', {}, t(`resonansi.${ev.id}.desk`)), 'resonansi', 1500 / kec());
          bunyi('resonansi');
          await momen(ev.target, elemen, t(`resonansi.${ev.id}`), t('ui.tabelResonansi'));
          return;
        }
        umumkan(pengumuman, h('span', {}, h('small', {}, t('ui.tabelResonansi')), h('strong', {}, t(`resonansi.${ev.id}`)), h('small', {}, t(`resonansi.${ev.id}.desk`))), 'resonansi', 1500 / kec());
        bunyi('resonansi');
        await sc.resonansi(ev.target, warna);
        await sc.tunggu(350);
        return;
      }
      case 'gelombang':
        tulis(t('log.gelombang', { unit: nama(ev.unit) }));
        umumkan(pengumuman, t('ui.gelombangLabel') + '!', `gelombang tim-${ev.tim}`, 1000 / kec());
        bunyi('gelombang');
        await sc.gelombang(ev.unit);
        return;
      case 'goyah':
        tulis(t('log.goyah', { unit: nama(ev.unit) }));
        apung(ev.unit, t('ui.f.goyah'), 'buruk', ke(ev.unit));
        await sc.goyah(ev.unit);
        return;
      case 'nyalip':
        tulis(t('log.nyalip', { unit: nama(ev.unit), target: nama(ev.target) }));
        apung(ev.unit, t('ui.f.nyalip'), 'info', ke(ev.unit));
        await sc.tunggu(150);
        return;
      case 'retak':
        apung(ev.target, t('ui.f.retak'), 'unggul', ke(ev.target));
        await sc.tunggu(150);
        return;
      case 'pecah':
        tulis(t('log.pecah', { target: nama(ev.target) }));
        bunyi('pecah');
        getar(RASA.getar.pecah);
        if (tg === 'sinematik') await momen(ev.target, [], `${t('status.pecah').toUpperCase()}!`);
        else umumkan(pengumuman, t('status.pecah') + '!', 'pecah', 1100 / kec());
        await sc.pecah(ev.target);
        return;
      case 'lewatGiliran':
        tulis(t('log.lewat', { unit: nama(ev.unit), sebab: t(`log.sebab.${ev.sebab}`) }));
        apung(ev.unit, t('ui.f.lewat'), 'info', ke(ev.unit));
        await sc.tunggu(250);
        return;
      case 'telegraf': {
        tulis(t('log.telegraf', { unit: nama(ev.unit), skill: namaSkill(ev.skill) }));
        const u = model.get(ev.unit);
        umumkan(pengumuman, u ? teksTelegraf(u, model) : namaSkill(ev.skill), 'bahaya', 1600 / kec());
        sc.telegraf(ev.unit, true);
        bunyi('telegraf');
        void sc.benturan(tg);
        await sc.tunggu(500);
        return;
      }
      case 'batal':
        tulis(t('log.batal', { unit: nama(ev.unit), skill: namaSkill(ev.skill) }));
        sc.telegraf(ev.unit, false);
        if (tg === 'sinematik') {
          await momen(ev.unit, [], t('ui.dibatalkan'), namaSkill(ev.skill));
          return;
        }
        umumkan(pengumuman, t('log.batal', { unit: nama(ev.unit), skill: namaSkill(ev.skill) }), 'tim-pemain', 1200 / kec());
        await sc.tunggu(300);
        return;
      case 'pingsan':
        tulis(t('log.pingsan', { unit: nama(ev.unit) }));
        bunyi('pingsan');
        getar(RASA.getar.ko);
        sc.telegraf(ev.unit, false);
        if (tg === 'sinematik') await momen(ev.unit, [], t(model.get(ev.unit)?.tim === 'musuh' ? 'ui.menang' : 'ui.kalah'));
        await sc.pingsan(ev.unit);
        plat.get(ev.unit)!.hidden = true;
        return;
      case 'hidup':
        tulis(t('log.hidup', { unit: nama(ev.unit) }));
        await sc.hidup(ev.unit);
        tataPlat();
        return;
      case 'masuk':
        tulis(t('log.masuk', { unit: nama(ev.unit) }));
        await sc.masuk(ev.unit, ev.slot, ev.menggantikan);
        tataPlat();
        return;
      case 'selesai':
        tulis(t(ev.pemenang === 'pemain' ? 'log.menang' : ev.pemenang === 'musuh' ? 'log.kalah' : 'log.seri'));
        return;
      default:
        return;
    }
  }

  // ---------------------------------------------------------------- perintah
  async function kirim(p: Perintah) {
    if (memutar || s.fase !== 'perintah') return;
    clearTimeout(timerAuto);
    const hasil = terapkan(s, p, k);
    const tolak = hasil.events.find((e) => e.t === 'tolak');
    if (tolak && tolak.t === 'tolak') {
      suara.main('batal');
      app.toast(t(`tolak.${tolak.alasan}`));
      return;
    }
    suara.main('konfirmasi');
    s = hasil.state;
    app.store.kirim({ tipe: 'battle', battle: s });
    app.autosave();
    isiPanelTunggu('');
    await putar(hasil.events);
    if (!hidup) return;
    setelahPutar();
  }

  function setelahPutar() {
    sinkron();
    if (s.fase === 'selesai') {
      tampilkanHasil();
      return;
    }
    mode = { m: 'perintah' };
    gambarPanel();
    jadwalkanAuto();
  }

  function jadwalkanAuto() {
    clearTimeout(timerAuto);
    if (!peng().auto || s.fase !== 'perintah') return;
    const p = perintahOtomatis(s, k);
    if (!p) return; // taktik Ikuti Perintah: tunggu pemain
    timerAuto = window.setTimeout(() => {
      if (hidup && mode.m === 'perintah' && peng().auto) void kirim(p);
    }, 350 / Math.min(4, kec()));
  }

  function unitGiliran(): Unit | undefined {
    return s.fase === 'perintah' ? cariUnit(s, s.giliran?.unit) : undefined;
  }

  function isiPanelTunggu(teks: string) {
    mode = { m: 'tunggu' };
    isi(panelKepala, teks ? h('p', { class: 'menunggu' }, teks) : null);
    isi(panelIsi, h('p', { class: 'petunjuk' }, t('ui.lewatiAnimasi')));
  }

  function kepalaUnit(u: Unit) {
    const maks = k.aturan.battle.semangatMaks;
    isi(
      panelKepala,
      potret(u.wujud, { ukuran: 32 }),
      h('div', { class: 'panel-judul' }, h('strong', {}, t('ui.giliranSiapa', { unit: namaGema(u.wujud) })), h('span', {}, `${t('ui.sp')} ${u.semangat}/${maks} · HP ${u.hp}/${u.hpMaks}`)),
      h('button', { type: 'button', class: 'kecil', 'aria-label': t('ui.info'), onclick: () => void infoUnit(app, u) }, 'i'),
    );
  }

  /** Ada bos yang sedang menyiapkan jurus? (untuk menyorot skill Sela) */
  const adaTelegraf = () => s.units.some((u) => u.tim === 'musuh' && u.menyiapkan && !u.pingsan);

  function gambarPanel() {
    const u = unitGiliran();
    if (!u || u.tim !== 'pemain') {
      isiPanelTunggu(t('ui.menungguMusuh'));
      return;
    }
    if (mode.m === 'target') return gambarTarget(u, mode);
    if (mode.m === 'penjaga') return gambarPenjaga(u);
    kepalaUnit(u);
    const opsi = opsiSkill(s, k);
    const telegraf = adaTelegraf();
    const tombolSkill = opsi.map((o, i) => {
      const sk = skillData(k, o.id);
      const paksa = o.biaya > u.semangat;
      const biaya = o.biaya === 0 ? t('ui.gratis') : paksa ? t('ui.biayaHp', { hp: o.biayaHp }) : t('ui.biaya', { sm: o.biaya });
      const b = h(
        'button',
        {
          type: 'button',
          class: `skill${paksa ? ' paksa' : ''}${sk.khas ? ' khas' : ''}${telegraf && sk.jenis === 'sela' ? ' sorot' : ''}`,
          'data-skill-index': i,
          disabled: !o.bisa,
          style: `--warna:${warnaElemen(sk.elemen)}`,
          onclick: () => pilihSkill(u, sk),
        },
        h('span', { class: 'skill-atas' }, svgElemen(sk.elemen, 16), h('span', { class: 'skill-nama' }, namaSkill(sk.id)), i < 4 ? h('kbd', {}, String(i + 1)) : null),
        h('span', { class: 'skill-bawah' }, h('span', {}, t(`jenis.${sk.jenis}`), sk.kuasa ? ` ${sk.kuasa}` : ''), h('span', { class: 'biaya' }, biaya)),
        telegraf && sk.jenis === 'sela' ? h('span', { class: 'lencana' }, t('ui.batalkan')) : null,
      );
      tekanLama(b, () => void app.dialog(namaSkill(sk.id), barisSkill(sk.id, o.biaya), [{ label: t('ui.tutup'), utama: true, batal: true }]));
      return b;
    });
    const seruduk = skillData(k, k.aturan.battle.seruduk);
    const adaCadangan = cadanganTim(s, 'pemain').some((x) => !x.pingsan);
    isi(
      panelIsi,
      telegraf ? h('p', { class: 'peringatan-sela' }, t('ui.peringatanSela')) : null,
      h('div', { class: 'grid-skill' }, tombolSkill),
      h(
        'div',
        { class: 'grid-dasar' },
        h('button', { type: 'button', class: 'dasar', onclick: () => pilihSkill(u, seruduk) }, h('strong', {}, namaSkill(seruduk.id)), h('small', {}, `${t('ui.gratis')} · +1 ${t('ui.sp')}`)),
        h('button', { type: 'button', class: 'dasar', onclick: () => void kirim({ jenis: 'bertahan', pelaku: u.id }) }, h('strong', {}, t('ui.bertahan')), h('small', {}, '−50%')),
        h('button', { type: 'button', class: 'dasar', disabled: !adaCadangan, onclick: () => pilihTukar(u) }, h('strong', {}, t('ui.tukar')), h('small', {}, t('ui.cadangan'))),
        h('button', { type: 'button', class: 'dasar penjaga', disabled: s.perintahPenjagaDipakai, onclick: () => { mode = { m: 'penjaga' }; suara.main('konfirmasi'); gambarPanel(); } }, h('strong', {}, t('ui.perintahPenjaga')), h('small', {}, t('ui.tas'))),
      ),
      u.taktik === 'ikuti_perintah' && peng().auto ? h('p', { class: 'petunjuk' }, t('ui.auto.ikuti', { unit: namaGema(u.wujud) })) : null,
    );
    if (app.input.sumberTerakhir() !== 'sentuh') panelIsi.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true });
  }

  function pilihSkill(u: Unit, sk: SkillData) {
    suara.main('konfirmasi');
    if (sk.id === 'panggil_teman') {
      const pilihan = cadanganTim(s, 'pemain').filter((x) => !x.pingsan).map((x) => x.id);
      mode = { m: 'target', judul: t('ui.pilihCadangan'), pilihan, jalankan: (id) => ({ jenis: 'skill', pelaku: u.id, skill: sk.id, target: id }), skill: sk };
      return gambarPanel();
    }
    if (sk.target === 'musuh') {
      const pilihan = aktifTim(s, 'musuh').map((x) => x.id);
      if (pilihan.length === 1) return void kirim({ jenis: 'skill', pelaku: u.id, skill: sk.id, target: pilihan[0] });
      mode = { m: 'target', judul: t('ui.pilihTarget'), pilihan, jalankan: (id) => ({ jenis: 'skill', pelaku: u.id, skill: sk.id, target: id }), skill: sk };
      return gambarPanel();
    }
    if (sk.target === 'teman') {
      const pilihan = aktifTim(s, 'pemain').map((x) => x.id);
      mode = { m: 'target', judul: t('ui.pilihTeman'), pilihan, jalankan: (id) => ({ jenis: 'skill', pelaku: u.id, skill: sk.id, target: id }), skill: sk };
      return gambarPanel();
    }
    void kirim({ jenis: 'skill', pelaku: u.id, skill: sk.id });
  }

  function pilihTukar(u: Unit) {
    suara.main('konfirmasi');
    const pilihan = cadanganTim(s, 'pemain').filter((x) => !x.pingsan).map((x) => x.id);
    if (!pilihan.length) return app.toast(t('ui.tidakAdaCadangan'));
    mode = { m: 'target', judul: t('ui.pilihCadangan'), pilihan, jalankan: (id) => ({ jenis: 'tukar', pelaku: u.id, cadangan: id }) };
    gambarPanel();
  }

  /** Petunjuk efektivitas & Resonansi untuk tombol target. */
  function petunjukTarget(sk: SkillData | undefined, target: Unit): HTMLElement[] {
    if (!sk?.elemen || target.tim !== 'musuh') return [];
    const hasil: HTMLElement[] = [];
    let ef: 'unggul' | 'netral' | 'kalah' = 'netral';
    const nilai = target.elemen.map((e) => efektivitasTunggal(k, sk.elemen!, e));
    if (nilai.includes('unggul') && !nilai.includes('kalah')) ef = 'unggul';
    else if (nilai.includes('kalah') && !nilai.includes('unggul')) ef = 'kalah';
    if (ef !== 'netral') hasil.push(h('span', { class: `ef ef-${ef}` }, t(`efektif.${ef}`)));
    if (target.retakan?.includes(sk.elemen)) hasil.push(h('span', { class: 'ef ef-retak' }, t('ui.retakCocok')));
    const jejak = s.resonansiPutaran[target.id];
    if (jejak && !jejak.sudah) {
      const r = cariResonansi(k, jejak.pemain, sk.elemen);
      if (r) hasil.push(h('span', { class: 'ef ef-reso' }, t('ui.resonansiSiap', { nama: t(`resonansi.${r}`) })));
    }
    return hasil;
  }

  function gambarTarget(u: Unit, m: Extract<Mode, { m: 'target' }>) {
    kepalaUnit(u);
    const tombol = m.pilihan.map((id) => {
      const x = cariUnit(s, id)!;
      return h(
        'button',
        { type: 'button', class: `target tim-${x.tim}`, 'data-target': id, onclick: () => void kirim(m.jalankan(id)) },
        potret(x.wujud, { ukuran: 32, hampa: !!x.retakanAwal }),
        h('span', { class: 'target-info' }, h('strong', {}, namaGema(x.wujud)), h('small', {}, `HP ${x.hp}/${x.hpMaks}`), h('span', { class: 'ef-baris' }, petunjukTarget(m.skill, x))),
      );
    });
    isi(
      panelIsi,
      h('p', { class: 'petunjuk' }, m.skill ? h('span', {}, labelElemen(m.skill.elemen, true), ' ', h('strong', {}, namaSkill(m.skill.id)), ' — ') : null, m.judul, '. ', t('ui.sentuhTarget')),
      h('div', { class: 'grid-target' }, tombol),
      h('button', { type: 'button', class: 'batal', 'data-batal': '', onclick: () => kembaliKePerintah() }, t('ui.batal')),
    );
    for (const id of m.pilihan) plat.get(id)?.classList.add('bisa-dipilih');
    if (app.input.sumberTerakhir() !== 'sentuh') panelIsi.querySelector<HTMLElement>('.target')?.focus({ preventScroll: true });
  }

  function gambarPenjaga(u: Unit) {
    kepalaUnit(u);
    const teman = aktifTim(s, 'pemain');
    const item = Object.entries(s.tas).filter(([, n]) => n > 0);
    const pilihItem = (id: string) => {
      const it = k.item.get(id)!;
      suara.main('konfirmasi');
      const buat = (target?: string): Perintah => ({ jenis: 'penjaga', aksi: 'item', item: id, target });
      if (it.target === 'tim') return void kirim(buat());
      const pilihan =
        it.target === 'teman' ? s.units.filter((x) => x.tim === 'pemain' && !x.pingsan && x.slot >= 0).map((x) => x.id)
        : it.target === 'pingsan' ? s.units.filter((x) => x.tim === 'pemain' && x.pingsan).map((x) => x.id)
        : aktifTim(s, 'musuh').map((x) => x.id);
      if (!pilihan.length) return app.toast(t('tolak.target_tidak_sah'));
      const sk: SkillData | undefined = it.elemen ? { id: it.id, elemen: it.elemen, jenis: 'serang', kuasa: it.kuasa ?? null, sm: 0, target: 'musuh', efek: [] } : undefined;
      mode = { m: 'target', judul: it.target === 'musuh' ? t('ui.pilihTarget') : t('ui.pilihTeman'), pilihan, jalankan: buat, skill: sk };
      gambarPanel();
    };
    isi(
      panelIsi,
      h('p', { class: 'petunjuk' }, t('ui.pilihItem')),
      h(
        'div',
        { class: 'grid-item' },
        h('button', { type: 'button', class: 'item', onclick: () => { suara.main('konfirmasi'); mode = { m: 'target', judul: t('ui.pilihTeman'), pilihan: teman.map((x) => x.id), jalankan: (id) => ({ jenis: 'penjaga', aksi: 'semangati', target: id }) }; gambarPanel(); } }, h('strong', {}, t('ui.semangati')), h('small', {}, t('ui.semangati.desk'))),
        item.map(([id, n]) => {
          const it = k.item.get(id);
          return h('button', { type: 'button', class: 'item', onclick: () => pilihItem(id) }, h('span', { class: 'item-atas' }, it?.elemen ? svgElemen(it.elemen, 14) : null, h('strong', {}, namaItem(id)), h('span', { class: 'jumlah' }, `×${n}`)), h('small', {}, t(`item.${id}.desk`)));
        }),
      ),
      h('button', { type: 'button', class: 'batal', 'data-batal': '', onclick: () => kembaliKePerintah() }, t('ui.batal')),
    );
    if (app.input.sumberTerakhir() !== 'sentuh') panelIsi.querySelector<HTMLElement>('.item')?.focus({ preventScroll: true });
  }

  function kembaliKePerintah() {
    suara.main('batal');
    for (const p of plat.values()) p.classList.remove('bisa-dipilih');
    mode = mode.m === 'target' && isPenjaga(mode) ? { m: 'penjaga' } : { m: 'perintah' };
    gambarPanel();
  }

  function isPenjaga(m: Extract<Mode, { m: 'target' }>): boolean {
    const contoh = m.pilihan[0];
    if (!contoh) return false;
    return m.jalankan(contoh).jenis === 'penjaga';
  }

  function ketukUnit(id: string) {
    if (mode.m === 'target' && mode.pilihan.includes(id) && !memutar) {
      void kirim(mode.jalankan(id));
      for (const p of plat.values()) p.classList.remove('bisa-dipilih');
      return;
    }
    if (memutar) return;
    const u = cariUnit(s, id);
    if (u) void infoUnit(app, u);
  }

  // ---------------------------------------------------------------- hasil
  function tampilkanHasil() {
    if (app.store.get().petualangan?.ekspedisi?.battle) {
      tampilkanHasilDungeon();
      return;
    }
    mode = { m: 'hasil' };
    clearTimeout(timerAuto);
    const menang = s.pemenang === 'pemain';
    bunyi(menang ? 'menang' : 'kalah');
    const pemain = s.units.filter((u) => u.tim === 'pemain');
    const dasar = menang ? expBattle(k, musuhUntukExp(s)) : 0;
    const rata = pemain.reduce((a, u) => a + u.level, 0) / Math.max(1, pemain.length);
    const daftarExp = pemain.map((u) => {
      const exp = expUntukGema(k, dasar, { level: u.level, rataTim: rata, cadangan: u.slot < 0 });
      const naik = tambahExp(k, u.level, 0, exp);
      return h('li', {}, potret(u.wujud, { ukuran: 32 }), h('span', {}, namaGema(u.wujud)), h('strong', {}, t('ui.exp', { n: exp })), naik.naik > 0 ? h('em', {}, t('ui.exp.naik', { n: naik.level })) : null);
    });
    const judul = t(menang ? 'ui.menang' : s.pemenang === 'musuh' ? 'ui.kalah' : 'ui.seri');
    app.store.kirim({ tipe: 'hasilBattle', pemenang: s.pemenang ?? 'seri' });
    app.store.kirim({ tipe: 'battle', battle: null });
    app.autosave(true);
    isi(panelKepala, h('h2', { class: `hasil-judul ${menang ? 'menang' : 'kalah'}` }, judul));
    isi(
      panelIsi,
      h('p', {}, t('ui.statistik', { putaran: s.putaran, resonansi: s.statistik.resonansi, gelombang: s.statistik.gelombang, pecah: s.statistik.pecah })),
      menang ? h('ul', { class: 'daftar-exp' }, daftarExp) : null,
      h(
        'div',
        { class: 'grid-dasar' },
        h('button', { type: 'button', class: 'utama', autofocus: true, onclick: () => mainLagi() }, t('ui.mainLagi')),
        h('button', { type: 'button', onclick: () => nav.uji() }, t('ui.ubahTim')),
        h('button', { type: 'button', 'data-batal': '', onclick: () => nav.judul() }, t('ui.keJudul')),
      ),
    );
    umumkan(pengumuman, judul, menang ? 'menang' : 'kalah', 2400);
    requestAnimationFrame(() => panelIsi.querySelector<HTMLElement>('.utama')?.focus());
  }

  /** Hasil battle dungeon: EXP & level tersimpan, koin, tawaran rekrut, telur menetas. */
  function tampilkanHasilDungeon() {
    mode = { m: 'hasil' };
    clearTimeout(timerAuto);
    const { p, laporan } = selesaikanBattle(k, app.store.get().petualangan!, s);
    app.store.kirim({ tipe: 'petualangan', p });
    app.store.kirim({ tipe: 'hasilBattle', pemenang: s.pemenang ?? 'seri' });
    app.store.kirim({ tipe: 'battle', battle: null });
    app.autosave(true);
    const menang = laporan.hasil === 'menang';
    bunyi(menang ? 'menang' : 'kalah');
    const judul = t(menang ? (laporan.bos ? 'dungeon.bosKalah' : 'ui.menang') : laporan.hasil === 'kalah' ? 'ui.kalah' : 'ui.seri');
    const lanjut = h('button', { type: 'button', class: 'utama', autofocus: true, onclick: () => nav.dungeon() }, t('ui.lanjut'));
    const kotakTawaran = h('div', { class: 'tawaran-battle' });
    const jawab = (terima: boolean) => {
      const hasil = jalankanDungeon(k, app.store.get().petualangan!, { t: 'tawaran', terima });
      app.store.kirim({ tipe: 'petualangan', p: hasil.p });
      app.autosave(true);
      suara.main(terima ? 'menang' : 'batal');
      const g = laporan.tawaran!;
      const keSarang = terima && !hasil.p.tim.some((x) => x.uid === g.uid);
      isi(kotakTawaran, h('p', {}, terima ? t(keSarang ? 'dungeon.masukSarang' : 'dungeon.bergabung', { gema: namaGema(g.wujud) }) : t('dungeon.ditolak', { gema: namaGema(g.wujud) })));
      lanjut.disabled = false;
      lanjut.focus();
    };
    if (laporan.tawaran) {
      const g = laporan.tawaran;
      lanjut.disabled = true;
      isi(
        kotakTawaran,
        potret(g.wujud, { ukuran: 48 }),
        h('div', {}, h('strong', {}, t('dungeon.tawaran', { gema: namaGema(g.wujud) })), h('small', {}, t('dungeon.tawaranPeluang', { n: laporan.peluangRekrut, lv: g.level }))),
        h('div', { class: 'baris' }, h('button', { type: 'button', class: 'utama', onclick: () => jawab(true) }, t('dungeon.terima')), h('button', { type: 'button', onclick: () => jawab(false) }, t('dungeon.tolakTawaran'))),
      );
    } else if (laporan.peluangRekrut > 0) {
      isi(kotakTawaran, h('p', { class: 'petunjuk' }, t('dungeon.tidakIkut', { n: laporan.peluangRekrut })));
    }
    isi(panelKepala, h('h2', { class: `hasil-judul ${menang ? 'menang' : 'kalah'}` }, judul));
    isi(
      panelIsi,
      menang
        ? h(
            'ul',
            { class: 'daftar-exp' },
            laporan.exp.map((x) => h('li', {}, potret(x.wujud, { ukuran: 32 }), h('span', {}, namaGema(x.wujud)), h('strong', {}, t('ui.exp', { n: x.exp })), x.naik > 0 ? h('em', {}, t('ui.exp.naik', { n: x.level })) : null)),
          )
        : h('p', {}, laporan.hasil === 'kalah' ? t('dungeon.kalah.desk') : t('dungeon.seri.desk')),
      laporan.koin ? h('p', {}, t('dungeon.dapatKoin', { n: laporan.koin })) : null,
      laporan.menetas.map((m) => h('p', {}, t('dungeon.menetas', { gema: namaGema(m.gema.wujud), n: m.gema.level }), m.ke === 'sarang' ? ` ${t('dungeon.keSarang')}` : '')),
      kotakTawaran,
      h('div', { class: 'grid-dasar' }, lanjut),
    );
    umumkan(pengumuman, judul, menang ? 'menang' : 'kalah', 2400);
    requestAnimationFrame(() => panelIsi.querySelector<HTMLElement>('.utama:not([disabled])')?.focus());
  }

  function mainLagi() {
    suara.main('konfirmasi');
    const { pemain, musuh } = app.store.get().uji;
    const p = peng();
    const setup = setupDariUji(k, pemain, musuh, { seed: seedBaru(), kesulitan: p.kesulitan, taktikBawaan: p.taktikBawaan });
    const hasil = mulaiBattle(setup, k);
    app.store.kirim({ tipe: 'battle', battle: hasil.state });
    app.autosave(true);
    nav.battle(hasil.events);
  }

  // ---------------------------------------------------------------- menu & dialog
  async function bukaMenu() {
    if (mode.m === 'hasil') return;
    clearTimeout(timerAuto);
    const pilihan = await app.dialog(t('ui.menu'), t('ui.keluarBattle.yakin'), [
      { label: t('ui.lanjut'), utama: true, batal: true },
      { label: t('ui.keluarBattle') },
    ]);
    if (pilihan === 1) {
      app.autosave(true);
      nav.judul();
      return;
    }
    if (mode.m === 'perintah') jadwalkanAuto();
  }

  async function tabelResonansiLengkap() {
    const isiTabel = h('div', { class: 'reso-lengkap' });
    gambarResonansi(isiTabel, s, true);
    await app.dialog(t('ui.tabelResonansi'), h('div', {}, h('p', { class: 'petunjuk' }, t('ui.tabelResonansi.desk')), isiTabel), [{ label: t('ui.tutup'), utama: true, batal: true }]);
  }

  function tanganiAksi(a: AksiInput): boolean {
    if (a === 'kecepatan') {
      gantiKecepatan();
      return true;
    }
    if (a === 'menu') {
      void bukaMenu();
      return true;
    }
    if (memutar && (a === 'konfirmasi' || a === 'batal')) {
      lewatiSisa();
      return true;
    }
    if (a === 'info') {
      const u = unitGiliran();
      if (u) void infoUnit(app, u);
      return true;
    }
    if (a.startsWith('skill') && mode.m === 'perintah') {
      const i = Number(a.slice(5)) - 1;
      panelIsi.querySelector<HTMLButtonElement>(`[data-skill-index="${i}"]:not([disabled])`)?.click();
      return true;
    }
    if (a === 'batal' && (mode.m === 'target' || mode.m === 'penjaga')) {
      kembaliKePerintah();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- siklus hidup
  return {
    nama: 'battle',
    el,
    masuk() {
      aturTombolAtas();
      document.addEventListener('visibilitychange', saatTersembunyi);
      app.panggung.pasang(panggungSlot);
      const sc = app.panggung.arena();
      scene = sc;
      const mulai = async () => {
        if (!app.panggung.game.scene.isActive('Arena')) {
          app.panggung.game.scene.start('Arena');
        }
        await sc.siap();
        if (!hidup) return;
        sc.onTata = () => tataPlat();
        sc.ukurUlangFps();
        sc.onKetuk = (id) => ketukUnit(id);
        // Mulai dari state sebelum event pembuka diputar.
        const sebelum = awal.length ? stateSebelum(s) : s;
        model = modelDari(sebelum);
        sc.pasangUnit(unitArena());
        pasangPlat();
        if (awal.length) {
          gambarGaris(garis, s, model);
          gambarResonansi(resoMini, s, false);
          gambarResonansi(resoPanel, s, true);
          isiPanelTunggu(t('ui.menungguMusuh'));
          await putar(awal);
          if (!hidup) return;
        }
        setelahPutar();
      };
      void mulai();
    },
    keluar() {
      hidup = false;
      document.removeEventListener('visibilitychange', saatTersembunyi);
      clearTimeout(timerAuto);
      if (scene) {
        scene.onKetuk = null;
        scene.onTata = null;
        scene.lewati = false;
      }
    },
    aksi: tanganiAksi,
  };
}

/**
 * Perkiraan state tampilan sebelum event pembuka: semua unit penuh, posisi
 * awal (tanpa pingsan). Event pembuka lalu memutar perubahannya.
 */
function stateSebelum(s: BattleState): BattleState {
  const salin = structuredClone(s);
  for (const u of salin.units) {
    u.hp = s.hpAwal?.[u.id] ?? u.hpMaks;
    u.semangat = 0;
    u.status = [];
    u.mod = [];
    u.perisai = 0;
    u.kuda = null;
    u.bertahan = 0;
    u.menyiapkan = null;
    u.pingsan = false;
    u.pecah = null;
    const urutan = Number(u.id.slice(1));
    u.slot = urutan < 3 ? urutan : -1;
    u.retakan = u.retakanAwal ? [...u.retakanAwal] : null;
  }
  return salin;
}
