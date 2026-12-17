import { chromium } from 'playwright-core';
import { build, version } from 'esbuild';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { stations, target } from '../../../src/celestial-observers/vela-comet/survey.mjs';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('../../../', import.meta.url));
const dest = path.join(root, 'docs/celestial/vela-comet/evidence');
const record = process.argv.includes('--record');
const sha = (body) => createHash('sha256').update(body).digest('hex');
const commit = '9d0c4a97b795f89044e7b6b4d45c00bf66b37955bd3a3d4b90de13400f96a7c0';
const input = 'src/celestial-observers/vela-comet/index.mjs';
const product = await build({
  absWorkingDir: root,
  entryPoints: [input],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  write: false,
  metafile: true,
});
const bytes = product.outputFiles[0].contents;
const manifest = {
  kind: 'WebGL 2 observer component, not integrated native game',
  ...target,
  base: commit,
  build: {
    entry: input,
    esbuild: version,
    target: 'es2022',
    format: 'esm',
    bytes: bytes.length,
    sha256: sha(bytes),
    sourceHashes: {},
  },
  screenshots: [],
  actions: [],
};
for (const p of Object.keys(product.metafile.inputs).sort()) {
  assert(p.startsWith('src/celestial-observers/vela-comet/'));
  manifest.build.sourceHashes[p] = sha(await readFile(path.join(root, p)));
}
const html = `<!DOCTYPE html><html lang="zh"><meta charset="utf-8"><title>Vela comet · isolated component</title>
<button id="open">观测残骸带掠空彗星</button>
<script type="module">
import {openVelaComet} from '/observer.mjs';
const scope=${JSON.stringify(target)};
window.exits=[];
scope.onExit=reason=>window.exits.push(reason);
window.gate=[
  openVelaComet({...scope,targetId:'vela-ns'}),
  openVelaComet({...scope,route:'orbit:vela-comet'}),
  openVelaComet({...scope,systemId:'dyson-horizon'}),
];
document.querySelector('#open').onclick=()=>{
 window.api=openVelaComet(scope);
 window.unique=api===openVelaComet(scope);
};
</script></html>`;
const server = createServer((req, res) => {
  if (req.method !== 'GET') {
    res.writeHead(405);
    res.end();
    return;
  }
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
  } else if (req.url === '/observer.mjs') {
    res.setHeader('Content-Type', 'text/javascript');
    res.end(bytes);
  } else if (req.url === '/favicon.ico') {
    res.writeHead(204);
    res.end();
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  let executablePath = process.env.CHROMIUM,
    args = [];
  if (!executablePath) {
    const runtime = (await import('@sparticuz/chromium')).default;
    executablePath = await runtime.executablePath();
    args = runtime.args;
  }
  browser = await chromium.launch({ executablePath, args, headless: true });
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
    hasTouch: true,
    locale: 'zh-CN',
  });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (q) => errors.push(q.url()));
  page.setDefaultTimeout(25000);
  const origin = 'http://127.0.0.1:' + server.address().port;
  await page.goto(origin);
  assert.equal(await page.title(), 'Vela comet · isolated component');
  assert.deepEqual(await page.evaluate(() => window.gate), [null, null, null]);
  const click = (key) => page.locator(key).click();
  const snap = () => page.evaluate(() => window.api.snapshot());
  const settle = async () => {
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
    );
    assert.equal(await page.locator('#notice').isVisible(), false, errors.join(';'));
  };
  const enter = async () => {
    await click('#open');
    await page.waitForFunction(() => window.api?.snapshot().frames > 0);
    assert.equal(await page.locator('dialog[open][data-observer=vela-comet]').count(), 1);
    assert.equal(await page.evaluate(() => window.unique), true);
    await settle();
  };
  const exit = async (reason) => {
    await page.waitForSelector('dialog', { state: 'detached' });
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'open');
    assert.equal(await page.evaluate(() => window.exits.at(-1)), reason);
    assert.equal((await snap()).active, false);
  };
  const checkLayout = async () => {
    const clipped = await page.locator('main').evaluate((main) =>
      [...main.querySelectorAll('button,input,h1')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          return (
            b.width && (b.x < 0 || b.y < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5)
          );
        })
        .map((e) => e.id || e.textContent),
    );
    assert.deepEqual(clipped, []);
  };
  const shot = async (file, subject) => {
    await settle();
    await checkLayout();
    const state = await snap();
    assert.equal(await page.locator('dialog').getAttribute('data-station'), stations[state.view][0]);
    const raw = await page.screenshot({ type: 'jpeg', quality: 94, fullPage: false });
    assert(raw.length > 35000);
    assert.equal(raw[0], 255);
    assert.equal(raw[1], 216);
    const digest = sha(raw);
    assert(!manifest.screenshots.some((row) => row.sha256 === digest));
    manifest.screenshots.push({
      file,
      subject,
      viewport: page.viewportSize(),
      dpr: 1,
      view: state.view + 1,
      flow: state.flow,
      phase: state.age,
      meter: state.showAngle,
      bytes: raw.length,
      sha256: digest,
    });
    if (record) {
      await mkdir(dest, { recursive: true });
      await writeFile(path.join(dest, file), raw);
    }
    console.log(file, raw.length);
  };
  await enter();
  manifest.runtime = {
    browser: browser.version(),
    playwright: require('playwright-core/package.json').version,
    backend: await page.locator('canvas').evaluate((c) => {
      const g = c.getContext('webgl2'),
        debug = g.getExtension('WEBGL_debug_renderer_info');
      return g.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : g.RENDERER);
    }),
    headless: true,
    encoding: 'Playwright page.screenshot JPEG quality 94, no edits',
    touch: 'emulated',
  };
  manifest.actions.push('Scoped system+route+body negative cases, exact open and idempotent re-open');
  for (const [i, [id, name]] of stations.entries()) {
    if (i) await click('[data-view="' + id + '"]');
    assert.equal((await snap()).view, i);
    if (i === 4) await click('#flow');
    if (i === 6) {
      await page.locator('#age').focus();
      await page.keyboard.press('End');
      assert.equal((await snap()).age, 1);
    }
    await shot('0' + (i + 1) + '-' + id + '.jpg', name);
    if (i === 1) {
      const before = await page.locator('#angle').innerText();
      await page.locator('#range').focus();
      await page.keyboard.press('End');
      await settle();
      assert.notEqual(await page.locator('#angle').innerText(), before);
      await click('#meter');
      await settle();
      assert.equal((await snap()).showAngle, false);
    }
  }
  manifest.actions.push('8 stations, adjustable projected separation, gas gain and simulated phase');
  const v = await snap();
  await page.mouse.move(620, 355);
  await page.mouse.down();
  await page.mouse.move(687, 396);
  await page.mouse.up();
  await settle();
  assert(!(await snap()).dragging);
  assert.notEqual((await snap()).yaw, v.yaw);
  await page.mouse.down();
  await page
    .locator('canvas')
    .evaluate((c) => c.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
  assert(!(await snap()).dragging);
  await page.mouse.up();
  await page.mouse.wheel(0, -55);
  await settle();
  assert((await snap()).zoom > v.zoom);
  await click('#reset');
  await settle();
  assert.equal((await snap()).zoom, v.zoom);
  await page.keyboard.press('ArrowLeft');
  assert((await snap()).yaw < v.yaw);
  await page.keyboard.press('4');
  assert.equal((await snap()).view, 3);
  await click('#info');
  assert(await page.locator('#guide').isVisible());
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#guide').isVisible()));
  await click('#exit');
  await exit('exit');
  manifest.actions.push(
    'Mouse orbit/release, synthetic pointer cancel, wheel, reset, keyboard orbit and station, notes dismissal, exit + focus restore',
  );
  await enter();
  assert.equal((await snap()).view, 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await settle();
  await page.locator('#in').tap();
  await settle();
  assert((await snap()).zoom > 0.112);
  await page.locator('#reset').tap();
  await shot('09-portrait.jpg', '窄屏模拟触控 · 纵向取景');
  await page.setViewportSize({ width: 844, height: 390 });
  await settle();
  await checkLayout();
  await page.keyboard.press('Escape');
  await exit('escape');
  await enter();
  await page.evaluate(() => window.api.close('route'));
  await exit('route');
  assert.deepEqual(await page.evaluate(() => window.exits), ['exit', 'escape', 'route']);
  manifest.actions.push(
    'Reentry, portrait touch zoom/reset, landscape bounds, Escape + focus, third entry and host route disposal',
  );
  assert.deepEqual(errors, []);
  manifest.errors = errors;
  if (record) await writeFile(path.join(dest, 'index.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('PASS', manifest.build.sha256, manifest.runtime, manifest.actions);
} finally {
  await browser?.close();
  server.close();
}
