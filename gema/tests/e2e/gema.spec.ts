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
  await page.getByRole('button', { name: 'Mode Uji Battle' }).first().click();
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
  await expect(page.getByRole('button', { name: 'Mode Uji Battle' })).toBeVisible();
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
  await page.keyboard.press('Enter'); // tombol utama = Mode Uji Battle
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
