// Shared fixture: blocks third-party calls, mocks the Anthropic API, and saves raw
// V8 JS coverage for each test. tests/e2e/coverage-teardown.js turns it into
// line coverage of index.html (LCOV + Cobertura) for the QE gap reviewer.
import { mkdirSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { test as base, expect } from '@playwright/test';

export const RAW_DIR = join(import.meta.dirname, '..', '..', 'coverage', 'raw');

export const test = base.extend({
  page: async ({ page, browserName }, use, testInfo) => {
    await page.route(/googletagmanager|google-analytics|formspree|workers\.dev/, (r) =>
      r.fulfill({ status: 204, body: '' }));
    const collect = browserName === 'chromium';
    if (collect) await page.coverage.startJSCoverage({ resetOnNavigation: false });
    await use(page);
    if (collect) {
      const entries = (await page.coverage.stopJSCoverage())
        .filter((e) => e.url.startsWith('http://localhost'));
      mkdirSync(RAW_DIR, { recursive: true });
      const testId = `${testInfo.file.slice(testInfo.file.lastIndexOf('tests/'))}::${testInfo.title}`;
      writeFileSync(join(RAW_DIR, `${randomUUID()}.json`), JSON.stringify({ testId, entries }));
    }
  },
});

export function mockClaude(page, { status = 200, analysis } = {}) {
  return page.route('https://api.anthropic.com/v1/messages', (route) => {
    if (status !== 200) {
      return route.fulfill({ status, contentType: 'application/json',
        body: JSON.stringify({ error: { message: 'invalid x-api-key' } }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(analysis) }] }) });
  });
}

export { expect };
