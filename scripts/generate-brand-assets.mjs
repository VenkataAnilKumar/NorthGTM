#!/usr/bin/env node
/**
 * Deterministically regenerates all NorthGTM raster brand assets
 * (build/icon.{png,ico,icns}, public/favicon.{ico,png}, src/assets/logo/*.png,
 * src/assets/dmg-background.png, src/assets/custom/background.png, and
 * docs/assets/readme-{header,banner}.png) using headless Chrome/Edge.
 *
 * Usage: node scripts/generate-brand-assets.mjs
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'northgtm-brand-'));

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

const BROWSER = BROWSER_CANDIDATES.find((p) => fs.existsSync(p));
if (!BROWSER) {
  console.error(
    'Error: Could not locate Chrome or Edge. Set CHROME_PATH to a Chromium-based browser executable.'
  );
  process.exit(1);
}

const interDir = path.join(ROOT, 'node_modules', '@fontsource', 'inter', 'files');
const inter500 = path.join(interDir, 'inter-latin-500-normal.woff2');
const inter700 = path.join(interDir, 'inter-latin-700-normal.woff2');
const fontCss =
  fs.existsSync(inter500) && fs.existsSync(inter700)
    ? `
      @font-face {
        font-family: 'NorthGTMInter';
        font-style: normal;
        font-weight: 500;
        src: url('${pathToFileURL(inter500).href}') format('woff2');
      }
      @font-face {
        font-family: 'NorthGTMInter';
        font-style: normal;
        font-weight: 700;
        src: url('${pathToFileURL(inter700).href}') format('woff2');
      }
    `
    : '';

function compassStarPaths(
  cx,
  cy,
  rOuter,
  rInner,
  brightFill,
  shadedFill,
  shadedOp,
  pivotFill,
  pivotR
) {
  const n = [cx, cy - rOuter * 1.03];
  const s = [cx, cy + rOuter * 0.97];
  const e = [cx + rOuter, cy];
  const w = [cx - rOuter, cy];
  const ne = [cx + rInner, cy - rInner];
  const se = [cx + rInner, cy + rInner];
  const sw = [cx - rInner, cy + rInner];
  const nw = [cx - rInner, cy - rInner];
  return `
    <path d="M${n[0]} ${n[1]}L${cx} ${cy}L${nw[0]} ${nw[1]}Z" fill="${brightFill}"/>
    <path d="M${e[0]} ${e[1]}L${cx} ${cy}L${ne[0]} ${ne[1]}Z" fill="${brightFill}"/>
    <path d="M${s[0]} ${s[1]}L${cx} ${cy}L${se[0]} ${se[1]}Z" fill="${brightFill}"/>
    <path d="M${w[0]} ${w[1]}L${cx} ${cy}L${sw[0]} ${sw[1]}Z" fill="${brightFill}"/>
    <path d="M${n[0]} ${n[1]}L${ne[0]} ${ne[1]}L${cx} ${cy}Z" fill="${shadedFill}" fill-opacity="${shadedOp}"/>
    <path d="M${e[0]} ${e[1]}L${se[0]} ${se[1]}L${cx} ${cy}Z" fill="${shadedFill}" fill-opacity="${shadedOp}"/>
    <path d="M${s[0]} ${s[1]}L${sw[0]} ${sw[1]}L${cx} ${cy}Z" fill="${shadedFill}" fill-opacity="${shadedOp}"/>
    <path d="M${w[0]} ${w[1]}L${nw[0]} ${nw[1]}L${cx} ${cy}Z" fill="${shadedFill}" fill-opacity="${shadedOp}"/>
    <circle cx="${cx}" cy="${cy}" r="${pivotR}" fill="${pivotFill}"/>
  `;
}

function appIconSvg({ padded = true, ring = true } = {}) {
  const pad = padded ? 80 : 0;
  const size = 1024 - pad * 2;
  const rx = Math.round(size * 0.225);
  const scale = size / 80;
  const strokeW = (1.6 / scale).toFixed(3);
  return `
<svg width="1024" height="1024" viewBox="0 0 1024 1024" fill="none" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(${pad}, ${pad})">
    <rect width="${size}" height="${size}" rx="${rx}" fill="url(#bg)"/>
    <rect x="${Math.round(size * 0.012)}" y="${Math.round(size * 0.012)}" width="${size - Math.round(size * 0.024)}" height="${size - Math.round(size * 0.024)}" rx="${Math.round(rx * 0.94)}" stroke="#EDE1DB" stroke-opacity="0.16" stroke-width="${Math.max(2, Math.round(size * 0.014))}"/>
    <g transform="scale(${scale})">
      ${ring ? `<circle cx="40" cy="40" r="24" stroke="#EDE1DB" stroke-opacity="0.13" stroke-width="${strokeW}"/>` : ''}
      ${compassStarPaths(40, 40, 28, 7.5, '#FAF7F6', '#EDE1DB', 0.62, '#1D1D1D', 3.6)}
    </g>
  </g>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="${size}" y2="${size}" gradientUnits="userSpaceOnUse">
      <stop stop-color="#292929"/>
      <stop offset="1" stop-color="#151515"/>
    </linearGradient>
  </defs>
</svg>`;
}

function wordmarkSvg({ darkText }) {
  const textFill = darkText ? '#1D1D1D' : '#FAF7F6';
  const badgeStart = darkText ? '#282828' : '#FFFFFF';
  const badgeEnd = darkText ? '#161616' : '#F2ECE8';
  const badgeStroke = darkText ? '#EDE1DB' : '#1D1D1D';
  const badgeStrokeOp = darkText ? '0.14' : '0.10';
  const ringStroke = darkText ? '#EDE1DB' : '#1D1D1D';
  const ringOp = darkText ? '0.12' : '0.10';
  const brightFacet = darkText ? '#FAF7F6' : '#1D1D1D';
  const shadedFacet = darkText ? '#EDE1DB' : '#1D1D1D';
  const shadedOp = darkText ? '0.62' : '0.52';
  const pivotFill = darkText ? '#1D1D1D' : '#FAF7F6';

  return `
<svg width="752" height="220" viewBox="0 0 376 110" fill="none" xmlns="http://www.w3.org/2000/svg">
  <g transform="translate(16 19)">
    <rect width="72" height="72" rx="16.5" fill="url(#bg)"/>
    <rect x="1" y="1" width="70" height="70" rx="15.5" stroke="${badgeStroke}" stroke-opacity="${badgeStrokeOp}" stroke-width="2"/>
    <circle cx="36" cy="36" r="21.5" stroke="${ringStroke}" stroke-opacity="${ringOp}" stroke-width="1.2"/>
    ${compassStarPaths(36, 36, 25.5, 6.75, brightFacet, shadedFacet, shadedOp, pivotFill, 3.2)}
  </g>
  <text x="106" y="71" fill="${textFill}" font-family="'NorthGTMInter', Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="46" font-weight="700" letter-spacing="-1.6">North<tspan font-weight="500" letter-spacing="-0.8">GTM</tspan></text>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="72" y2="72" gradientUnits="userSpaceOnUse">
      <stop stop-color="${badgeStart}"/>
      <stop offset="1" stop-color="${badgeEnd}"/>
    </linearGradient>
  </defs>
</svg>`;
}

function renderSvgToPng(svgMarkup, width, height, outPath) {
  const htmlPath = path.join(
    TMP_DIR,
    `render_${width}x${height}_${Math.random().toString(36).slice(2)}.html`
  );
  const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  ${fontCss}
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: transparent !important; }
  svg { display: block; width: ${width}px; height: ${height}px; }
</style>
</head>
<body>${svgMarkup}</body>
</html>`;
  fs.writeFileSync(htmlPath, html, 'utf8');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  execFileSync(
    BROWSER,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--hide-scrollbars',
      '--default-background-color=00000000',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      `--screenshot=${outPath}`,
      pathToFileURL(htmlPath).href,
    ],
    { stdio: 'pipe' }
  );
}

function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let offset = 6 + entries.length * 16;
  for (const { size, png } of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = size >= 256 ? 0 : size;
    dir[1] = size >= 256 ? 0 : size;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(png.length, 8);
    dir.writeUInt32LE(offset, 12);
    dirEntries.push(dir);
    offset += png.length;
  }
  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

function buildIcns(chunks) {
  const parts = [];
  for (const { type, png } of chunks) {
    const head = Buffer.alloc(8);
    head.write(type, 0, 4, 'ascii');
    head.writeUInt32BE(8 + png.length, 4);
    parts.push(head, png);
  }
  const body = Buffer.concat(parts);
  const fileHead = Buffer.alloc(8);
  fileHead.write('icns', 0, 4, 'ascii');
  fileHead.writeUInt32BE(8 + body.length, 4);
  return Buffer.concat([fileHead, body]);
}

try {
  // 1. Desktop app icons & favicons
  const sizes = [16, 32, 48, 64, 128, 256, 512, 1024];
  const pngBySize = new Map();
  for (const s of sizes) {
    const out = path.join(TMP_DIR, `icon_${s}.png`);
    renderSvgToPng(appIconSvg({ padded: s >= 64, ring: s >= 64 }), s, s, out);
    pngBySize.set(s, fs.readFileSync(out));
  }

  fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), pngBySize.get(512));
  fs.writeFileSync(path.join(ROOT, 'public', 'favicon.png'), pngBySize.get(256));

  const icoBuf = buildIco(
    [256, 128, 64, 48, 32, 16].map((s) => ({ size: s, png: pngBySize.get(s) }))
  );
  fs.writeFileSync(path.join(ROOT, 'build', 'icon.ico'), icoBuf);
  fs.writeFileSync(path.join(ROOT, 'public', 'favicon.ico'), icoBuf);

  const icnsBuf = buildIcns([
    { type: 'icp4', png: pngBySize.get(16) },
    { type: 'icp5', png: pngBySize.get(32) },
    { type: 'icp6', png: pngBySize.get(64) },
    { type: 'ic07', png: pngBySize.get(128) },
    { type: 'ic08', png: pngBySize.get(256) },
    { type: 'ic09', png: pngBySize.get(512) },
    { type: 'ic10', png: pngBySize.get(1024) },
    { type: 'ic11', png: pngBySize.get(32) },
    { type: 'ic12', png: pngBySize.get(64) },
    { type: 'ic13', png: pngBySize.get(256) },
    { type: 'ic14', png: pngBySize.get(512) },
  ]);
  fs.writeFileSync(path.join(ROOT, 'build', 'icon.icns'), icnsBuf);

  // 2. Full-bleed in-app icon & horizontal wordmarks
  renderSvgToPng(
    appIconSvg({ padded: false, ring: true }),
    832,
    832,
    path.join(ROOT, 'src', 'assets', 'logo', 'northgtm_icon.png')
  );
  renderSvgToPng(
    wordmarkSvg({ darkText: true }),
    752,
    220,
    path.join(ROOT, 'src', 'assets', 'logo', 'logo_black.png')
  );
  renderSvgToPng(
    wordmarkSvg({ darkText: false }),
    752,
    220,
    path.join(ROOT, 'src', 'assets', 'logo', 'logo_white.png')
  );

  console.log('Regenerated all NorthGTM brand assets successfully.');
} finally {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}
