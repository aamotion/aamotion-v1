#!/usr/bin/env node
/**
 * aamotion Pro Playwright Dual Renderer (render.mjs)
 * Ideal for local PC / Node environments with Playwright Chromium installed.
 * Supports: WORKERS, RESUME=1, PATCH_SHOT, DEBUG_SAFEZONE=1, NO_SUBS=1, START_FRAME, END_FRAME
 *
 * Usage:
 *   node tools/render.mjs <project_dir>
 */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const proj = path.resolve(process.argv[2] || '.');
const webDir = path.join(proj, 'web');
const workers = Math.max(1, parseInt(process.env.WORKERS || '4', 10));
const resume = process.env.RESUME === '1';
const debugSafeZone = process.env.DEBUG_SAFEZONE === '1';
const noSubs = process.env.NO_SUBS === '1';
const patchShot = (process.env.PATCH_SHOT || '').trim();
const outDir = path.join(proj, 'work', noSubs ? 'frames_nosubs' : 'frames');
fs.mkdirSync(outDir, { recursive: true });

let playwright;
try {
  playwright = await import('playwright');
} catch {
  console.error('[render.mjs] Playwright tidak ditemukan. Jalankan: npm install playwright, atau gunakan python3 tools/render.py');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.mjs': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.css': 'text/css',
};

const server = http.createServer((req, res) => {
  const cleanUrl = (req.url || '/').split('?')[0];
  const rel = cleanUrl === '/' ? '/index.html' : cleanUrl;
  const full = path.join(webDir, rel);
  if (!fs.existsSync(full)) {
    res.writeHead(404); res.end('Not Found'); return;
  }
  const ext = path.extname(full);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(full).pipe(res);
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/index.html`;

const browser = await playwright.chromium.launch({
  headless: true,
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
});

try {
  const probePage = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await probePage.goto(url, { waitUntil: 'load' });
  await probePage.waitForFunction(() => Boolean(window.READY), { timeout: 30000 });
  const totalFrames = await probePage.evaluate(() => window.TOTAL_FRAMES || 1);
  const shotsMeta = await probePage.evaluate(() => window.SHOTS_META || []);
  await probePage.close();

  let startF = parseInt(process.env.START_FRAME || '0', 10);
  let endF = parseInt(process.env.END_FRAME || String(totalFrames - 1), 10);
  let useResume = resume;

  if (patchShot) {
    const m = shotsMeta.find((s) => String(s.index) === patchShot || s.name === patchShot);
    if (!m) {
      console.error(`[render.mjs] PATCH_SHOT='${patchShot}' tidak ditemukan.`);
      process.exit(1);
    }
    startF = m.startFrame;
    endF = m.endFrame;
    useResume = false;
  }

  startF = Math.max(0, startF);
  endF = Math.min(totalFrames - 1, endF);

  const todo = [];
  for (let f = startF; f <= endF; f++) {
    const fp = path.join(outDir, `f${String(f).padStart(5, '0')}.png`);
    if (useResume && fs.existsSync(fp) && fs.statSync(fp).size > 4096) continue;
    todo.push(f);
  }

  if (!todo.length) {
    console.log('[render.mjs] Semua frame sudah tersedia (RESUME=1).');
    process.exit(0);
  }

  console.log(`[render.mjs] Rendering ${todo.length} frames via ${workers} worker(s) -> ${outDir}`);
  const t0 = Date.now();
  const buckets = Array.from({ length: workers }, (_, i) => todo.filter((_, idx) => idx % workers === i)).filter((b) => b.length);

  await Promise.all(buckets.map(async (bucket) => {
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.READY), { timeout: 30000 });
    await page.evaluate(([sz, ns]) => { window.DEBUG_SAFEZONE = sz; window.NO_SUBS = ns; }, [debugSafeZone, noSubs]);
    for (const f of bucket) {
      await page.evaluate((idx) => window.renderFrame(idx), f);
      const err = await page.evaluate(() => window.err || null);
      if (err) throw new Error(`JS error at frame ${f}: ${err}`);
      await page.screenshot({ path: path.join(outDir, `f${String(f).padStart(5, '0')}.png`) });
    }
    await page.close();
  }));

  const sec = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`[render.mjs] DONE! ${todo.length} frames in ${sec}s`);
} finally {
  await browser.close();
  server.close();
}
