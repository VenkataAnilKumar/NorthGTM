#!/usr/bin/env node
// Import-boundary check for src/ (layers: docs/architecture/0001-repository-structure.md).
// Imports may only go to the same or a lower layer. Existing violations live in
// scripts/import-boundaries.baseline.json and may only shrink (ratchet):
// a new violation fails, and so does a baseline entry that no longer occurs.
// src/features/gtm is strict: it may not appear in the baseline at all.
//
//   node scripts/check-import-boundaries.mjs            check
//   node scripts/check-import-boundaries.mjs --update   rewrite the baseline (refuses to grow it;
//                                                        --allow-new overrides, for reviewed exceptions)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'src');
const baselinePath = path.join(root, 'scripts/import-boundaries.baseline.json');

const LAYERS = [
  ['types', 'style', 'assets'],
  ['lib', 'api', 'host', 'i18n', 'shared', 'client', 'stack'],
  ['store', 'service', 'hooks', 'context'],
  ['components'],
  ['features'],
  ['pages', 'routers'],
];
const layerOf = new Map(LAYERS.flatMap((names, i) => names.map((n) => [n, i])));
const STRICT = 'src/features/gtm/';
const EXTS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.json', '.css', '.svg'];
const TEST = /(\.test|\.spec)\.[jt]sx?$|\/__tests__\/|\/__mocks__\//;

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.[jt]sx?$/.test(e.name)) out.push(p);
  }
  return out;
}

function resolve(fromFile, spec) {
  let base;
  if (spec.startsWith('@/')) base = path.join(src, spec.slice(2));
  else if (spec.startsWith('.'))
    base = path.resolve(path.dirname(fromFile), spec);
  else return null;
  const cands = [
    base,
    ...EXTS.map((e) => base + e),
    ...EXTS.map((e) => path.join(base, 'index' + e)),
  ];
  const hit = cands.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
  return hit ?? null;
}

const rel = (p) => path.relative(root, p).split(path.sep).join('/');
const top = (p) => path.relative(src, p).split(path.sep)[0];

const found = new Set();
for (const file of walk(src)) {
  const r = rel(file);
  if (TEST.test(r) || r.startsWith('src/stories/')) continue;
  const fromTop = top(file);
  if (!layerOf.has(fromTop)) continue; // App.tsx, main.tsx, stories: composition roots
  const text = fs.readFileSync(file, 'utf8');
  const info = ts.preProcessFile(text, true, true);
  const specs = info.importedFiles.map((f) => f.fileName);
  for (const spec of specs) {
    const target = resolve(file, spec);
    if (!target || !target.startsWith(src + path.sep)) continue;
    const toTop = top(target);
    if (!layerOf.has(toTop)) continue;
    const t = rel(target);
    let why = null;
    if (layerOf.get(toTop) > layerOf.get(fromTop))
      why = `upward ${fromTop}->${toTop}`;
    else if (fromTop === 'features' && toTop === 'features') {
      const [a, b] = [r, t].map((x) => x.split('/')[2]);
      const barrel = /^src\/features\/[^/]+\/index\.[jt]sx?$/.test(t);
      if (a !== b && !barrel) why = `feature-internals ${a}->${b}`;
    }
    if (why) found.add(`${r} -> ${t} [${why}]`);
  }
}

const current = [...found].sort();
if (process.argv.includes('--update')) {
  const bad = current.filter((v) => v.startsWith(STRICT));
  if (bad.length) {
    console.error(
      'Refusing to baseline strict-zone violations:\n' + bad.join('\n')
    );
    process.exit(1);
  }
  const old = fs.existsSync(baselinePath)
    ? new Set(JSON.parse(fs.readFileSync(baselinePath, 'utf8')))
    : new Set();
  const grown = current.filter((v) => !old.has(v));
  if (grown.length && !process.argv.includes('--allow-new')) {
    console.error(
      'Refusing to add violations to the baseline (it may only shrink). ' +
        "Fix them, or pass --allow-new with a reviewer's agreement:\n  " +
        grown.join('\n  ')
    );
    process.exit(1);
  }
  fs.writeFileSync(baselinePath, JSON.stringify(current, null, 2) + '\n');
  console.log(`Baseline written: ${current.length} violations`);
  process.exit(0);
}

const baseline = fs.existsSync(baselinePath)
  ? JSON.parse(fs.readFileSync(baselinePath, 'utf8'))
  : [];
const base = new Set(baseline);
const added = current.filter((v) => !base.has(v));
const stale = baseline.filter((v) => !found.has(v));
const strictInBaseline = baseline.filter((v) => v.startsWith(STRICT));

let failed = false;
if (added.length) {
  failed = true;
  console.error(
    `New import-boundary violations (${added.length}):\n  ` + added.join('\n  ')
  );
}
if (stale.length) {
  failed = true;
  console.error(
    `Baseline entries no longer occur (${stale.length}); run \`npm run check:boundaries -- --update\` to shrink it:\n  ` +
      stale.join('\n  ')
  );
}
if (strictInBaseline.length) {
  failed = true;
  console.error(
    `Strict zone ${STRICT} must not be in the baseline:\n  ` +
      strictInBaseline.join('\n  ')
  );
}
if (failed) process.exit(1);
console.log(
  `Import boundaries OK (${current.length} baselined violations, may only shrink).`
);
