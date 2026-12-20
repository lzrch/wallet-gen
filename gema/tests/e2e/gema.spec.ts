import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

/** Kumpulkan error halaman supaya tes gagal kalau ada exception. */
function pantauError(page: Page): string[] {
  const err: string[] = [];
  page.on('pageerror', (e) => err.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') err.push(m.text());
  });
  return err;
}

async function buka(page: Page) {
  await page.goto('/');
  await expect(page.locator('.ketuk')).toBeVisible();
  await page.locator('.ketuk').click();
  await expect(page.locator('.menu-utama')).toBeVisible();
}

async function mulaiBattleUji(page: Page) {
  await page.getByRole('button', { name: 'Battle Test' }).first().click();
  await page.getByRole('button', { name: 'Mulai Battle' }).click();
  await expect(page.locator('.layar-battle')).toBeVisible();
  await expect(page.locator('button.skill').first()).toBeVisible({ timeout: 30_000 });
}

const stateBattle = (page: Page) => page.evaluate(() => JSON.stringify((window as never as { __gema: { store: { get(): { battle: unknown } } } }).__gema.store.get().battle));

test('layar judul: ketuk untuk mulai, menu utama, PWA manifest, skala piksel bulat', async ({ page }) => {
  const err = pantauError(page);
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Ketuk untuk mulai|Tekan Enter atau Spasi/ })).toBeVisible();
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', /manifest\.webmanifest/);
  const manifest = await (await page.request.get('/manifest.webmanifest')).json();
  expect(manifest.name).toBe('GEMA: Penjaga Lapisan');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);
  await page.locator('.ketuk').click();
  await expect(page.getByRole('button', { name: 'Battle Test' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Simpan & Muat' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pengaturan' })).toBeVisible();
  // Setiap piksel game = bilangan bulat piksel layar fisik.
  const rasio = await page.evaluate(() => {
    const c = document.querySelector('#panggung canvas') as HTMLCanvasElement;
    return (c.getBoundingClientRect().width * devicePixelRatio) / c.width;
  });
  expect(Math.abs(rasio - Math.round(rasio))).toBeLessThan(0.01);
  expect(Math.round(rasio)).toBeGreaterThanOrEqual(1);
  expect(err).toEqual([]);
});

test('battle: pilih skill & target, Garis Giliran 8 slot, tabel Resonansi, kembali ke giliran pemain', async ({ page }) => {
  const err = pantauError(page);
  await buka(page);
  await mulaiBattleUji(page);
  await expect(page.locator('.garis .garis-item')).toHaveCount(8);
  // Tabel Resonansi kecil (12 pasangan) selalu terlihat.
  const resoTerlihat = page.locator('.reso-mini:visible .reso, .reso-panel:visible .reso');
  await expect(resoTerlihat).toHaveCount(12);
  const sebelum = await stateBattle(page);
  await page.locator('button.skill:not([disabled])').first().click();
  const target = page.locator('button.target').first();
  if (await target.isVisible().catch(() => false)) await target.click();
  await expect(page.locator('button.skill').first()).toBeVisible({ timeout: 30_000 });
  expect(await stateBattle(page)).not.toBe(sebelum);
  expect(err).toEqual([]);
});

test('tata letak: panel perintah di bawah (HP) atau kanan (laptop), tombol cukup besar', async ({ page, isMobile }) => {
  await buka(page);
  await mulaiBattleUji(page);
  const arena = (await page.locator('.arena').boundingBox())!;
  const panel = (await page.locator('.panel').boundingBox())!;
  if (isMobile) {
    expect(panel.y).toBeGreaterThanOrEqual(arena.y + arena.height - 1);
    for (const b of await page.locator('button.skill').all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(64);
  } else {
    expect(panel.x).toBeGreaterThanOrEqual(arena.x + arena.width - 1);
  }
  for (const b of await page.locator('.layar-battle button:visible').all()) {
    const box = (await b.boundingBox())!;
    expect(box.height, (await b.textContent()) ?? '').toBeGreaterThanOrEqual(47.5);
  }
});

test('auto-battle 4× sampai selesai, layar hasil dengan EXP', async ({ page }) => {
  const err = pantauError(page);
  await buka(page);
  await mulaiBattleUji(page);
  const kec = page.locator('.arena-tombol .kec');
  await kec.click();
  await kec.click();
  await expect(kec).toHaveText('4×');
  await page.locator('.arena-tombol button', { hasText: 'Auto' }).click();
  await expect(page.locator('.hasil-judul')).toBeVisible({ timeout: 100_000 });
  await expect(page.getByRole('button', { name: 'Main lagi' })).toBeVisible();
  expect(await stateBattle(page)).toBe('null');
  expect(err).toEqual([]);
});

test('lanjut tepat di posisi terakhir setelah halaman dimuat ulang', async ({ page }) => {
  await buka(page);
  await mulaiBattleUji(page);
  await page.locator('button.skill:not([disabled])').first().click();
  const target = page.locator('button.target').first();
  if (await target.isVisible().catch(() => false)) await target.click();
  await expect(page.locator('button.skill').first()).toBeVisible({ timeout: 30_000 });
  const sebelum = await stateBattle(page);
  await page.waitForTimeout(700); // autosave ditunda 400 ms
  await page.reload();
  await page.locator('.ketuk').click();
  await page.getByRole('button', { name: 'Lanjutkan' }).click();
  await expect(page.locator('button.skill').first()).toBeVisible();
  // Urutan kunci boleh beda (save divalidasi ulang saat dimuat), isinya harus identik.
  expect(JSON.parse(await stateBattle(page))).toEqual(JSON.parse(sebelum));
});

test('simpan ke slot, ekspor file, impor kembali', async ({ page }, info) => {
  await buka(page);
  await page.getByRole('button', { name: 'Simpan & Muat' }).click();
  await page.locator('.slot').nth(1).getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Tersimpan.')).toBeVisible();
  await expect(page.locator('.slot').nth(1).locator('small')).not.toHaveText('Kosong');
  const unduh = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Ekspor ke file' }).click();
  const file = await unduh;
  const jalur = info.outputPath('save.json');
  await file.saveAs(jalur);
  const isi = JSON.parse(readFileSync(jalur, 'utf8'));
  expect(isi.format).toBe('gema-save');
  await page.locator('input[type=file]').setInputFiles(jalur);
  await page.getByRole('button', { name: 'Ya' }).click();
  await expect(page.getByText('Data dimuat.')).toBeVisible();
  // File rusak ditolak dengan pesan jelas.
  await page.locator('input[type=file]').setInputFiles({ name: 'rusak.json', mimeType: 'application/json', buffer: Buffer.from('{"bukan":"save"}') });
  await expect(page.getByText(/File save tidak valid/)).toBeVisible();
});

test('keyboard saja: Enter, panah, angka skill, Esc', async ({ page, isMobile }) => {
  test.skip(isMobile, 'khusus laptop');
  await page.goto('/');
  await expect(page.locator('.ketuk')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.menu-utama')).toBeVisible();
  // Tanpa save, tombol utama = Petualangan Baru; Battle Test dicapai lewat fokus.
  await expect(page.locator('.menu-utama button.utama')).toHaveText(/Petualangan Baru/);
  await page.getByRole('button', { name: 'Battle Test' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.layar-uji')).toBeVisible();
  await page.getByRole('button', { name: 'Mulai Battle' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('button.skill').first()).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('f');
  await expect(page.locator('.arena-tombol .kec')).toHaveText('2×');
  // Pilih skill 1 lalu batalkan dengan Esc.
  const skill1 = page.locator('[data-skill-index="0"]');
  if (await skill1.isEnabled()) {
    await page.keyboard.press('1');
    if (await page.locator('button.target').first().isVisible().catch(() => false)) {
      await page.keyboard.press('Escape');
      await expect(page.locator('button.skill').first()).toBeVisible();
    }
  }
  // Panah + Enter memilih tombol yang terfokus.
  await page.keyboard.press('ArrowDown');
  const fokus = await page.evaluate(() => document.activeElement?.tagName);
  expect(fokus).toBe('BUTTON');
});

test('pengaturan: slider ukuran teks mengubah ukuran huruf', async ({ page }) => {
  await buka(page);
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  const awal = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  const slider = page.getByRole('slider', { name: 'Ukuran teks' });
  await slider.fill('1.4');
  const akhir = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  expect(parseFloat(akhir)).toBeGreaterThan(parseFloat(awal));
});

// ---------------------------------------------------------------------------
// Fase 2: Dungeon
// ---------------------------------------------------------------------------

type JendelaGema = { __gema: { store: { get(): any; kirim(a: unknown): void } } };
const petualangan = (page: Page) => page.evaluate(() => (window as unknown as JendelaGema).__gema.store.get().petualangan);

async function mulaiPetualangan(page: Page, starter = 'Kancilo') {
  await buka(page);
  await page.getByRole('button', { name: 'Petualangan Baru' }).click();
  await expect(page.locator('.layar-starter')).toBeVisible();
  await page.getByRole('button', { name: `Pilih ${starter}` }).click();
  await page.getByRole('button', { name: 'Mulai' }).click();
  await expect(page.locator('.layar-dungeon')).toBeVisible();
  // Tutorial lantai 1 lalu modul Item Cannon.
  for (let i = 0; i < 3; i++) {
    const b = page.getByRole('button', { name: /Mengerti|Oke|Lanjut/ });
    if (await b.isVisible({ timeout: 1500 }).catch(() => false)) await b.click();
  }
  await expect(page.locator('.dialog')).toHaveCount(0);
}

test('dungeon: pilih starter, HUD lengkap, tata letak HP/laptop, tombol cukup besar', async ({ page, isMobile }) => {
  const err = pantauError(page);
  await mulaiPetualangan(page);
  const p = await petualangan(page);
  expect(p.tim).toHaveLength(1);
  expect(p.tim[0].wujud).toBe('kancilo');
  expect(p.ekspedisi.lantai.nomor).toBe(1);
  await expect(page.locator('.dg-judul')).toContainText('Layer 1');
  await expect(page.locator('.dg-judul')).toContainText('Floor 1');
  await expect(page.locator('.dg-daya')).toContainText('100/100');
  const peta = (await page.locator('.dg-peta').boundingBox())!;
  const aksi = (await page.locator('.dg-aksi').boundingBox())!;
  if (isMobile) expect(aksi.y).toBeGreaterThanOrEqual(peta.y + peta.height - 1);
  else expect(aksi.x).toBeGreaterThanOrEqual(peta.x + peta.width - 1);
  expect(peta.height).toBeGreaterThan(250);
  for (const b of await page.locator('.layar-dungeon button:visible').all()) {
    const box = (await b.boundingBox())!;
    expect(box.height, (await b.getAttribute('aria-label')) ?? (await b.textContent()) ?? '').toBeGreaterThanOrEqual(47.5);
  }
  expect(err).toEqual([]);
});

test('dungeon: bergerak dengan ketukan peta / keyboard, lalu lanjut setelah muat ulang', async ({ page, isMobile }) => {
  const err = pantauError(page);
  await mulaiPetualangan(page);
  const awal = await petualangan(page);
  const l = awal.ekspedisi.lantai;
  const { x, y } = awal.ekspedisi.pos;
  const lantai = (cx: number, cy: number) => l.petak[cy * l.w + cx] === 1 && !l.musuh.some((m: { x: number; y: number }) => m.x === cx && m.y === cy);
  const arah = ([['kanan', 1, 0, 'ArrowRight'], ['kiri', -1, 0, 'ArrowLeft'], ['bawah', 0, 1, 'ArrowDown'], ['atas', 0, -1, 'ArrowUp']] as const).find(([, dx, dy]) => lantai(x + dx, y + dy))!;
  if (isMobile) {
    // Ketuk petak tetangga: posisi CSS dihitung oleh scene.
    const pos = await page.evaluate(([tx, ty]) => {
      const s = (window as any).__gema.app.panggung.game.scene.getScene('Dungeon');
      return s.posisiCss(tx, ty);
    }, [x + arah[1], y + arah[2]]);
    const peta = (await page.locator('.dg-peta').boundingBox())!;
    await page.mouse.click(peta.x + pos.x, peta.y + pos.y + 8);
  } else {
    await page.keyboard.press(arah[3]);
  }
  await expect.poll(async () => (await petualangan(page)).ekspedisi.pos).toEqual({ x: x + arah[1], y: y + arah[2] });
  expect((await petualangan(page)).ekspedisi.langkah).toBeGreaterThan(0);
  await page.waitForTimeout(700);
  await page.reload();
  await page.locator('.ketuk').click();
  await page.getByRole('button', { name: 'Lanjutkan' }).click();
  await expect(page.locator('.layar-dungeon')).toBeVisible();
  expect((await petualangan(page)).ekspedisi.pos).toEqual({ x: x + arah[1], y: y + arah[2] });
  expect(err).toEqual([]);
});

test('dungeon: tabrak musuh dari belakang → battle → hasil → kembali ke peta', async ({ page, isMobile }) => {
  test.skip(isMobile, 'alur keyboard; ketuk peta dites terpisah');
  const err = pantauError(page);
  await mulaiPetualangan(page);
  // Taruh satu musuh lemah tepat di samping rover, menghadap menjauh (serangan dari belakang).
  const arahKey = await page.evaluate(() => {
    const g = (window as unknown as JendelaGema).__gema;
    const p = structuredClone(g.store.get().petualangan);
    const e = p.ekspedisi;
    const l = e.lantai;
    const opsi = [['kanan', 1, 0, 'ArrowRight'], ['kiri', -1, 0, 'ArrowLeft'], ['bawah', 0, 1, 'ArrowDown'], ['atas', 0, -1, 'ArrowUp']] as const;
    const pilih = opsi.find(([, dx, dy]) => l.petak[(e.pos.y + dy) * l.w + e.pos.x + dx] === 1)!;
    l.musuh = [{ id: 'mx', x: e.pos.x + pilih[1], y: e.pos.y + pilih[2], arah: pilih[0], tim: [{ wujud: 'bemoni', level: 2 }], akrab: 100, elite: false, bos: false }];
    e.tenang = 5;
    g.store.kirim({ tipe: 'petualangan', p });
    return pilih[3];
  });
  await page.keyboard.press(arahKey);
  await expect(page.locator('.layar-battle')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('button.skill').first()).toBeVisible({ timeout: 30_000 });
  const kec = page.locator('.arena-tombol .kec');
  await kec.click();
  await kec.click();
  await page.locator('.arena-tombol button', { hasText: 'Auto' }).click();
  await expect(page.locator('.hasil-judul')).toBeVisible({ timeout: 100_000 });
  await expect(page.locator('.hasil-judul')).toHaveText('Menang!');
  await expect(page.getByRole('button', { name: 'Main lagi' })).toHaveCount(0);
  // Affinity 100% → Gema menawarkan diri.
  await expect(page.locator('.tawaran-battle')).toContainText('ingin ikut');
  await page.getByRole('button', { name: 'Terima' }).click();
  await expect(page.locator('.tawaran-battle')).toContainText('bergabung');
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await expect(page.locator('.layar-dungeon')).toBeVisible();
  const p = await petualangan(page);
  expect(p.tim.map((g: { wujud: string }) => g.wujud)).toEqual(['kancilo', 'bemoni']);
  expect(p.ekspedisi.battle).toBeNull();
  expect(p.ekspedisi.lantai.musuh).toHaveLength(0);
  expect(p.tim[0].exp + p.tim[0].level).toBeGreaterThan(5);
  expect(await stateBattle(page)).toBe('null');
  await expect(page.locator('.dg-chip')).toHaveCount(2);
  expect(err).toEqual([]);
});

test('markas: pulang lewat menu, pilih lantai, berangkat lagi', async ({ page }) => {
  const err = pantauError(page);
  await mulaiPetualangan(page);
  await page.locator('.menu-tombol').click();
  await expect(page.locator('.dialog')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('menu.png') });
  await page.getByRole('button', { name: 'Kembali ke Markas' }).click();
  await page.getByRole('button', { name: 'Pulang' }).click();
  await expect(page.locator('.layar-markas')).toBeVisible();
  await expect(page.locator('.grid-lantai button')).toHaveCount(1);
  await page.locator('.grid-lantai button').first().click();
  await expect(page.locator('.layar-dungeon')).toBeVisible();
  expect((await petualangan(page)).ekspedisi.lantai.nomor).toBe(1);
  expect(err).toEqual([]);
});
