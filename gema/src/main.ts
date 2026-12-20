/**
 * Titik masuk: siapkan penyimpanan, store, input, panggung Phaser, lalu
 * tampilkan layar judul. Battle yang belum selesai bisa dilanjutkan.
 */
import './style.css';
import { stateBaru, buatStore, type GameState } from './core/state/store';
import { konten } from './core/konten';
import { buatLapisanInput } from './input/aksi';
import { aktifkanPwa } from './platform/pwa';
import { buatSaveManager, pilihBackend } from './save/saveManager';
import { buatPanggung } from './scenes/panggung';
import { buatApp } from './ui/aplikasi';
import { layarBattle } from './ui/layarBattle';
import { layarJudul } from './ui/layarJudul';
import { layarPengaturan, terapkanPengaturanTampilan } from './ui/layarPengaturan';
import { layarSimpan } from './ui/layarSimpan';
import { layarUji } from './ui/layarUji';
import { layarDungeon } from './ui/layarDungeon';
import { layarMarkas } from './ui/layarMarkas';
import { layarStarter } from './ui/layarStarter';
import { nav } from './ui/nav';

async function mulai(): Promise<void> {
  const akar = document.getElementById('app')!;
  konten(); // validasi data sekali di awal (error jelas kalau JSON rusak)

  const backend = await pilihBackend();
  const save = buatSaveManager(backend);
  let awal: GameState = stateBaru(Date.now());
  try {
    awal = (await save.terakhir()) ?? awal;
  } catch (e) {
    console.warn('Save terakhir tidak bisa dibuka, mulai baru.', e);
  }
  const store = buatStore(awal);
  terapkanPengaturanTampilan(store.get().pengaturan);

  const input = buatLapisanInput(window);
  const panggung = buatPanggung({ fps30: store.get().pengaturan.fps30 });
  const app = buatApp({ store, save, input, panggung, akar });

  nav.judul = () => app.ke(layarJudul(app));
  nav.uji = () => app.ke(layarUji(app));
  nav.battle = (ev) => {
    if (store.get().battle) app.ke(layarBattle(app, ev ?? []));
    else app.ke(layarUji(app));
  };
  nav.simpanMuat = () => app.ke(layarSimpan(app));
  nav.pengaturan = () => app.ke(layarPengaturan(app));
  nav.starter = () => app.ke(layarStarter(app));
  nav.markas = () => (store.get().petualangan ? app.ke(layarMarkas(app)) : nav.starter());
  nav.dungeon = () => {
    const p = store.get().petualangan;
    if (p?.ekspedisi) app.ke(layarDungeon(app));
    else nav.markas();
  };
  nav.lanjutkan = () => {
    const s = store.get();
    const p = s.petualangan;
    // Battle dungeon yang belum selesai lebih dulu, lalu peta/Markas, baru Battle Test.
    if (p?.ekspedisi?.battle && s.battle) nav.battle();
    else if (p?.ekspedisi) nav.dungeon();
    else if (p) nav.markas();
    else if (s.battle) nav.battle();
    else nav.starter();
  };

  await panggung.siap;
  document.documentElement.classList.add('siap');
  nav.judul();
  void aktifkanPwa();

  // Kait kecil untuk tes otomatis (Playwright) — hanya membaca state.
  (window as unknown as { __gema?: unknown }).__gema = { store, save, app };
}

mulai().catch((e: unknown) => {
  console.error(e);
  const el = document.getElementById('app');
  if (el) el.textContent = `Gagal memulai game: ${(e as Error).message}`;
});
