import { join } from 'node:path';
import { expect, mockClaude, test } from './fixtures.js';

const photo = join(import.meta.dirname, '..', 'fixtures', 'portrait.png');

// The API key field is hidden in the UI today, so tests set it directly.
async function setApiKey(page, key) {
  await page.evaluate((k) => { document.getElementById('apiKey').value = k; }, key);
}

async function choosePassport(page, country = 'UK') {
  await page.selectOption('#docType', 'passport');
  await page.selectOption('#country', country);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/index.html');
});

test('home page loads without script errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.reload();
  await expect(page.locator('#convertBtn')).toBeDisabled();
  expect(errors).toEqual([]);
});

test('upload shows a preview with the photo size', async ({ page }) => {
  await page.setInputFiles('#fileInput', photo);
  await expect(page.locator('#previewArea')).toHaveClass(/visible/);
  await expect(page.locator('#originalMeta')).toContainText('600×800px');
});

test('converts without an API key using auto-crop', async ({ page }) => {
  await choosePassport(page, 'UK');
  await page.setInputFiles('#fileInput', photo);
  await page.click('#convertBtn');
  await expect(page.locator('#aiStatusText')).toContainText('Auto-crop');
  // 35×45 mm at 300 DPI = 413×531 px
  await expect(page.locator('#convertedMeta')).toHaveText('413×531px · 35×45mm · 300 DPI');
  await expect(page.locator('#downloadBtn')).toHaveClass(/visible/);
  const size = await page.locator('#convertedImg').evaluate((img) =>
    [img.naturalWidth, img.naturalHeight]);
  expect(size).toEqual([413, 531]);
});

test('uses Claude analysis when an API key is given', async ({ page }) => {
  await mockClaude(page, { analysis: { faceDetected: true, faceApproxX: 0.5,
    faceApproxY: 0.35, brightnessAdjust: 10, contrastAdjust: 5 } });
  await choosePassport(page, 'IN');
  await setApiKey(page, 'sk-ant-test');
  await page.setInputFiles('#fileInput', photo);
  await page.click('#convertBtn');
  await expect(page.locator('#aiStatusText')).toContainText('AI-enhanced');
  await expect(page.locator('#convertedMeta')).toContainText('602×602px');
});

test('falls back to auto-crop when the Claude API fails', async ({ page }) => {
  await mockClaude(page, { status: 401 });
  await choosePassport(page, 'UK');
  await setApiKey(page, 'sk-ant-bad');
  await page.setInputFiles('#fileInput', photo);
  await page.click('#convertBtn');
  await expect(page.locator('#aiStatusText')).toContainText('AI unavailable');
  await expect(page.locator('#downloadBtn')).toHaveClass(/visible/, { timeout: 10_000 });
});

test('download uses a descriptive file name', async ({ page }) => {
  await choosePassport(page, 'UK');
  await page.setInputFiles('#fileInput', photo);
  await page.click('#convertBtn');
  await expect(page.locator('#downloadBtn')).toHaveClass(/visible/);
  const [download] = await Promise.all([
    page.waitForEvent('download'), page.click('#downloadBtn')]);
  expect(download.suggestedFilename()).toBe('picxit_passport_UK_35x45mm.jpg');
});

test('start over clears the photo and result', async ({ page }) => {
  await choosePassport(page, 'UK');
  await page.setInputFiles('#fileInput', photo);
  await page.click('#convertBtn');
  await expect(page.locator('#downloadBtn')).toHaveClass(/visible/);
  await page.evaluate(() => resetAll());
  await expect(page.locator('#previewArea')).not.toHaveClass(/visible/);
  await expect(page.locator('#downloadBtn')).not.toHaveClass(/visible/);
  await expect(page.locator('#convertBtn')).toBeDisabled();
});
