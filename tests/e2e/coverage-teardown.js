// Converts raw V8 coverage of the inline <script> blocks back to index.html line
// numbers and writes coverage/lcov.info, coverage/cobertura-coverage.xml and
// coverage/coverage.json (coverage.py format with per-test contexts).
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW_DIR } from './fixtures.js';

const ROOT = join(import.meta.dirname, '..', '..');
const FILE = 'index.html';
const MIN_SCRIPT_CHARS = 200; // skip tiny inline handlers like onclick="..."

export function lineHits(html, entries) {
  const lineStarts = [0];
  for (let i = 0; i < html.length; i++) if (html[i] === '\n') lineStarts.push(i + 1);
  const lineOf = (offset) => {
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= offset) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
  };

  const hits = new Map(); // line -> max count seen
  for (const entry of entries) {
    const src = entry.source || '';
    if (src.length < MIN_SCRIPT_CHARS) continue;
    const base = html.indexOf(src);
    if (base < 0) continue;
    // Per-character counts: later (more nested) ranges override outer ones.
    const counts = new Int32Array(src.length).fill(-1);
    for (const fn of entry.functions) {
      for (const r of fn.ranges) {
        counts.fill(r.count, r.startOffset, Math.min(r.endOffset, src.length));
      }
    }
    const perLine = new Map();
    for (let i = 0; i < src.length; i++) {
      if (/\s/.test(src[i]) || counts[i] < 0) continue;
      const line = lineOf(base + i);
      const prev = perLine.get(line);
      // A line is covered if any of its code ran; keep the highest count.
      perLine.set(line, prev === undefined ? counts[i] : Math.max(prev, counts[i]));
    }
    for (const [line, c] of perLine) hits.set(line, Math.max(hits.get(line) ?? 0, c));
  }
  return hits;
}

function writeContexts(perTest) {
  const executed = new Set();
  const missing = new Set();
  const contexts = {};
  for (const [testId, hits] of perTest) {
    for (const [line, c] of hits) {
      if (c > 0) {
        executed.add(line);
        (contexts[line] ??= []).push(testId);
      } else missing.add(line);
    }
  }
  for (const l of executed) missing.delete(l);
  const sort = (s) => [...s].sort((a, b) => a - b);
  const json = { meta: { format: 2, generator: 'pickxit coverage-teardown' }, files: {
    [FILE]: { executed_lines: sort(executed), missing_lines: sort(missing), contexts } } };
  writeFileSync(join(ROOT, 'coverage', 'coverage.json'), JSON.stringify(json));
}

function writeReports(hits) {
  const lines = [...hits.entries()].sort((a, b) => a[0] - b[0]);
  const covered = lines.filter(([, c]) => c > 0).length;
  const lcov = ['TN:', `SF:${FILE}`, ...lines.map(([l, c]) => `DA:${l},${c}`),
    `LF:${lines.length}`, `LH:${covered}`, 'end_of_record', ''].join('\n');
  writeFileSync(join(ROOT, 'coverage', 'lcov.info'), lcov);
  const rate = lines.length ? (covered / lines.length).toFixed(4) : '0';
  const xml = `<?xml version="1.0" ?>
<coverage line-rate="${rate}" lines-valid="${lines.length}" lines-covered="${covered}" version="1">
  <sources><source>.</source></sources>
  <packages><package name="pickxit" line-rate="${rate}"><classes>
    <class name="${FILE}" filename="${FILE}" line-rate="${rate}"><lines>
${lines.map(([l, c]) => `      <line number="${l}" hits="${c}"/>`).join('\n')}
    </lines></class>
  </classes></package></packages>
</coverage>
`;
  writeFileSync(join(ROOT, 'coverage', 'cobertura-coverage.xml'), xml);
  console.log(`index.html JS line coverage: ${covered}/${lines.length} ` +
    `(${(100 * covered / Math.max(lines.length, 1)).toFixed(1)}%) -> coverage/`);
}

export default async function globalTeardown() {
  if (!existsSync(RAW_DIR)) return;
  const html = readFileSync(join(ROOT, FILE), 'utf8');
  const runs = readdirSync(RAW_DIR).map((f) => JSON.parse(readFileSync(join(RAW_DIR, f), 'utf8')));
  writeReports(lineHits(html, runs.flatMap((r) => r.entries)));
  writeContexts(runs.map((r) => [r.testId, lineHits(html, r.entries)]));
  rmSync(RAW_DIR, { recursive: true, force: true });
}
