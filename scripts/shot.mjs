#!/usr/bin/env node
/**
 * Headless QA driver (system Chrome via puppeteer-core): load a page, run actions, screenshot.
 *
 * node scripts/shot.mjs <url> <out.png> [--w 1440] [--h 900] [--dpr 1] [--wait 5000] [--full] [--transparent] [--verbose]
 *                       [--actions '<json array>']
 * Actions (run in order, after --wait):
 *   {"t":"wait","ms":1000}
 *   {"t":"click","x":720,"y":450}
 *   {"t":"move","x":720,"y":450}
 *   {"t":"drag","path":[[500,400],[900,420]],"ms":700}      // pointer down → moves → up
 *   {"t":"scroll","y":1800}                                  // window.scrollTo (also tries lenis)
 *   {"t":"key","key":"Enter"}
 *   {"t":"eval","js":"window.__bus.emit({type:'celebrate'})"} // result is printed
 *   {"t":"shot","path":".shots/x/step2.png"}                // extra screenshot mid-sequence
 *   {"t":"fps","ms":2000}                                    // prints measured requestAnimationFrame fps
 * Prints the GPU renderer and any console errors / page errors.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const argv = process.argv.slice(2);
const [url, out] = argv;
if (!url || !out) {
  console.error('usage: node scripts/shot.mjs <url> <out.png> [options]');
  process.exit(1);
}
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : d;
};
const flag = (k) => argv.includes(`--${k}`);
const W = Number(opt('w', 1440));
const H = Number(opt('h', 900));
const WAIT = Number(opt('wait', 5000));
const actions = JSON.parse(opt('actions', '[]'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shot-'));
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  userDataDir,
  args: [
    '--use-angle=metal',
    '--enable-gpu',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--no-first-run',
    '--no-default-browser-check',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    `--window-size=${W},${H}`,
  ],
  defaultViewport: { width: W, height: H, deviceScaleFactor: Number(opt('dpr', 1)), isMobile: W < 768, hasTouch: W < 768 },
});

const logs = [];
try {
  const page = await browser.newPage();
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error' || t === 'warn' || t === 'warning' || flag('verbose')) logs.push(`[${t}] ${m.text()}`.slice(0, 500));
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`.slice(0, 800)));

  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await sleep(WAIT);

  for (const a of actions) {
    switch (a.t) {
      case 'wait':
        await sleep(a.ms ?? 500);
        break;
      case 'click':
        await page.mouse.click(a.x, a.y);
        break;
      case 'move':
        await page.mouse.move(a.x, a.y, { steps: 8 });
        break;
      case 'drag': {
        const pts = a.path;
        const total = a.ms ?? 700;
        await page.mouse.move(pts[0][0], pts[0][1]);
        await page.mouse.down();
        const segs = Math.max(1, pts.length - 1);
        for (let i = 1; i < pts.length; i++) {
          const steps = Math.max(4, Math.round(total / segs / 16));
          await page.mouse.move(pts[i][0], pts[i][1], { steps });
        }
        await page.mouse.up();
        break;
      }
      case 'scroll':
        await page.evaluate((y) => {
          const w = window;
          if (w.__lenis && typeof w.__lenis.scrollTo === 'function') w.__lenis.scrollTo(y, { immediate: true });
          window.scrollTo(0, y);
        }, a.y);
        break;
      case 'key':
        await page.keyboard.press(a.key);
        break;
      case 'hold': {
        // press, keep still for holdMs, then drag along the path and release
        const pts = a.path;
        await page.mouse.move(pts[0][0], pts[0][1]);
        await page.mouse.down();
        await sleep(a.holdMs ?? 450);
        for (let i = 1; i < pts.length; i++) await page.mouse.move(pts[i][0], pts[i][1], { steps: 18 });
        await sleep(120);
        await page.mouse.up();
        break;
      }
      case 'eval': {
        const r = await page.evaluate(a.js);
        console.log('eval →', JSON.stringify(r)?.slice(0, 1500));
        break;
      }
      case 'shot':
        fs.mkdirSync(path.dirname(path.resolve(a.path)), { recursive: true });
        await page.screenshot({ path: a.path, fullPage: !!a.full, omitBackground: !!a.transparent });
        console.log('shot →', a.path);
        break;
      case 'fps': {
        const fps = await page.evaluate(
          (ms) =>
            new Promise((res) => {
              let n = 0;
              const t0 = performance.now();
              const tick = () => {
                n++;
                if (performance.now() - t0 < ms) requestAnimationFrame(tick);
                else res(Math.round((n * 1000) / (performance.now() - t0)));
              };
              requestAnimationFrame(tick);
            }),
          a.ms ?? 2000,
        );
        console.log('fps →', fps);
        break;
      }
      default:
        console.log('unknown action', a);
    }
  }

  await page.screenshot({ path: out, fullPage: flag('full'), omitBackground: flag('transparent') });
  const gpu = await page.evaluate(() => {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return 'NO WEBGL2';
    const d = g.getExtension('WEBGL_debug_renderer_info');
    return d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'webgl2 (renderer hidden)';
  });
  console.log('saved →', out, '| gpu:', gpu);
} finally {
  console.log(logs.length ? logs.slice(0, 40).join('\n') : 'no console errors');
  await browser.close();
  fs.rmSync(userDataDir, { recursive: true, force: true });
}
