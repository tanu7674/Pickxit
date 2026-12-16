// Loads index.html into jsdom and runs its inline scripts, so unit tests can call
// the app's functions and read its data without changing the single-file app.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const html = readFileSync(join(import.meta.dirname, '..', '..', 'index.html'), 'utf8');

export function loadApp() {
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    url: 'http://localhost/',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
      window.matchMedia = () => ({ matches: false, addListener() {}, removeListener() {},
        addEventListener() {}, removeEventListener() {} });
      window.scrollTo = () => {};
      window.alert = () => {};
      window.gtag = () => {};
    },
  });
  const { window } = dom;
  // Top-level const/let/function in a classic script are reachable through eval.
  const app = (expr) => window.eval(expr);
  return { window, document: window.document, app };
}
