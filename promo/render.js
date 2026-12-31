#!/usr/bin/env node
/*
 * Рендер промо-ролика «ASCII-обои»: детерминированные кадры 1080×1920 @ 30 fps
 * через headless Chromium (Playwright), затем сборка MP4 с музыкой через ffmpeg.
 *
 *   node render.js preview 0.8,2.5,5.5,8.0     # отдельные кадры в /tmp/opencode/promo-preview
 *   node render.js frames                      # все кадры в promo/frames/
 *   node render.js all                         # кадры + музыка + mp4
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    '/home/furik/.local/lib/node_modules/@playwright/mcp/node_modules/playwright',
    'playwright',
    'playwright-core',
  ].filter(Boolean);
  for (const c of candidates) {
    try { return require(c); } catch (e) {}
  }
  throw new Error('Playwright не найден: задайте PLAYWRIGHT_MODULE или установите playwright');
}

const ROOT = __dirname;
const W = 1080, H = 1920;
const PREVIEW_DIR = '/tmp/opencode/promo-preview';
const FRAMES_DIR = path.join(ROOT, 'frames');

async function openPage(playwright) {
  const browser = await playwright.chromium.launch({
    args: ['--force-color-profile=srgb', '--font-render-hinting=none'],
  });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()); });
  await page.goto('file://' + path.join(ROOT, 'promo.html'), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  // убедиться, что картинки (иконки) загрузились
  await page.evaluate(async () => {
    await Promise.all([...document.images].map((img) => img.complete ? 1 : new Promise((r) => { img.onload = img.onerror = r; })));
  });
  await page.waitForTimeout(200);
  return { browser, page, errors };
}

async function preview(playwright, times) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const { browser, page, errors } = await openPage(playwright);
  const info = await page.evaluate(() => ({ dur: window.PROMO_DURATION, fps: window.PROMO_FPS }));
  for (const t of times) {
    await page.evaluate((tt) => window.renderAt(tt), t);
    const file = path.join(PREVIEW_DIR, 'p_' + t.toFixed(2).replace('.', '_') + '.jpg');
    await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
    console.log('preview', t.toFixed(2), '->', file);
  }
  if (errors.length) console.log('ERRORS:', errors.join('\n'));
  await browser.close();
}

async function frames(playwright) {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });
  const { browser, page, errors } = await openPage(playwright);
  const info = await page.evaluate(() => ({ dur: window.PROMO_DURATION, fps: window.PROMO_FPS }));
  const total = Math.round(info.dur * info.fps);
  console.log('Рендер', total, 'кадров,', info.dur.toFixed(2), 'с @', info.fps, 'fps');
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const t = i / info.fps;
    await page.evaluate((tt) => window.renderAt(tt), t);
    await page.screenshot({
      path: path.join(FRAMES_DIR, 'f_' + String(i).padStart(4, '0') + '.jpg'),
      type: 'jpeg', quality: 94,
    });
    if (i % 60 === 0) {
      const el = (Date.now() - t0) / 1000;
      console.log('  кадр', String(i).padStart(4), '/', total, '·', el.toFixed(1) + ' c', '·', (el / Math.max(1, i) * 1000).toFixed(0) + ' мс/кадр');
    }
  }
  if (errors.length) console.log('ERRORS:', errors.join('\n'));
  await browser.close();
  console.log('Кадры готовы:', FRAMES_DIR, 'за', ((Date.now() - t0) / 1000).toFixed(1), 'c');
}

function build(playwright) {
  // 1) музыка (если ещё нет music.wav)
  const wav = path.join(ROOT, 'music.wav');
  if (!fs.existsSync(wav)) {
    console.log('Синтез музыки...');
    execFileSync(process.execPath, [path.join(ROOT, 'music.js')], { stdio: 'inherit' });
  }
  // 2) ffmpeg
  const out = path.join(ROOT, 'ascii-oboi-promo.mp4');
  const args = [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-framerate', '30', '-i', path.join(FRAMES_DIR, 'f_%04d.jpg'),
    '-i', wav,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-profile:v', 'high', '-level', '4.2',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-movflags', '+faststart',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '44100',
    '-shortest', out,
  ];
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  const stat = fs.statSync(out);
  console.log('MP4 готов:', out, (stat.size / 1048576).toFixed(1), 'МБ');
}

(async () => {
  const mode = process.argv[2] || 'all';
  const playwright = loadPlaywright();
  if (mode === 'preview') {
    const times = (process.argv[3] || '1.5,6,13,17,22,27,31').split(',').map(Number).filter((x) => !isNaN(x));
    await preview(playwright, times);
  } else if (mode === 'frames') {
    await frames(playwright);
  } else {
    await frames(playwright);
    build(playwright);
  }
})().catch((e) => { console.error(e); process.exit(1); });
