import { join } from 'node:path';
import { expect, test } from './fixtures.js';

const photo = join(import.meta.dirname, '..', 'fixtures', 'portrait.png');

test('out-of-range custom size shows an alert and blocks Convert', async ({ page }) => {
  await page.goto('/index.html');
  await page.setInputFiles('#fileInput', photo);
  await page.selectOption('#docType', 'custom');
  await page.fill('#customW', '35');
  await page.fill('#customH', '5in');
  const alert = page.getByRole('alert').filter({ hasText: 'between 10 and 100 mm' });
  await expect(alert).toBeVisible();
  await expect(page.locator('#convertBtn')).toBeDisabled();

  await page.fill('#customH', '45mm');
  await expect(alert).toBeHidden();
  await expect(page.locator('#convertBtn')).toBeEnabled();
});
