import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import {
  radius,
  matches,
  poses,
  channels,
  ID,
  SYSTEM,
  ROUTE,
} from '../../../src/celestial-observers/ori-belt/survey.js';

const out = process.argv[2];
if (!out)
  throw Error(
    'Supply an empty screenshot output directory, e.g. node tools/celestial-tests/ori-belt/verify.mjs /tmp/ori-evidence',
  );
await mkdir(out, { recursive: true });
const sha = (b) => createHash('sha256').update(b).digest('hex');
const scene = {
  currentSystemId: SYSTEM,
  wonderDive: { active: true, systemId: SYSTEM, bodyId: ID, mode: 'body:' + ID, paused: false },
};
assert(matches(scene));
for (const invalid of [
  { active: false },
  { mode: 'body:ori-star' },
  { bodyId: 'ori-gate' },
  { systemId: 'imperial-core' },
])
  assert(!matches({ ...scene, wonderDive: { ...scene.wonderDive, ...invalid } }));
assert(!matches({ ...scene, currentSystemId: 'other' }));
const sizes = Array.from({ length: 2001 }, (_, i) => radius(i / 2000, 0.12, 0.3));
assert(sizes.every((x, i) => x >= 0.1199999 && x <= 0.3000001 && (!i || x > sizes[i - 1])));
assert(Math.abs(sizes[1000] ** -2.5 - (0.12 ** -2.5 + 0.3 ** -2.5) / 2) < 1e-10);

const {
  outputFiles: [buildFile],
} = await build({
  entryPoints: ['src/celestial-observers/ori-belt/index.js'],
  globalName: 'Ori',
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  legalComments: 'none',
});
const buildSha256 = sha(buildFile.contents);
const opts = { headless: true, args: ['--enable-webgl', '--enable-unsafe-swiftshader'] };
if (process.env.CHROME_PATH) opts.executablePath = process.env.CHROME_PATH;
else {
  const c = (await import('@sparticuz/chromium')).default;
  opts.executablePath = await c.executablePath();
  opts.args = [...c.args, ...opts.args];
}
const browser = await chromium.launch(opts);
const screenshots = [],
  errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
    deviceScaleFactor: 1,
    hasTouch: true,
  });
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.setContent(
    '<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><title>ori-belt component</title><body></body></html>',
  );
  await page.addScriptTag({ content: buildFile.text });
  await page.evaluate((s) => {
    window.flight = s;
    window.resets = 0;
    window.leaks = 0;
    window.sync = () => Ori.syncOriBelt(document, flight, () => window.resets++);
    window.addEventListener('keydown', () => window.leaks++);
    sync();
    sync();
  }, scene);
  const launch = page.locator('#ori-belt-launch');
  const modal = page.locator('#ori-belt-view');
  const probe = () => page.evaluate(() => Ori.getOriBeltProbe(document));
  const press = (t) => page.getByRole('button', { name: t, exact: true }).click();
  async function ready() {
    await page.waitForFunction(
      () =>
        document.querySelector('#ori-belt-view')?.dataset.render === 'ready' &&
        document.querySelector('canvas')?.width === innerWidth &&
        document.querySelector('canvas')?.height === innerHeight,
    );
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    return (await probe()).frame;
  }
  async function capture(file, description) {
    const frame = await ready();
    assert(frame.triangles > 50000);
    assert(frame.calls > 8);
    const overflow = await page.evaluate(() =>
      Array.from(document.querySelectorAll('dialog button,dialog input'))
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.x < 0 || r.y < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
        })
        .map((e) => e.textContent),
    );
    assert.deepEqual(overflow, []);
    const data = await page.screenshot({ type: 'jpeg', quality: 94, path: join(out, file) });
    assert(data.length > 65000);
    const sha256 = sha(data);
    assert(!screenshots.some((s) => s.sha256 === sha256));
    screenshots.push({
      file,
      description,
      sha256,
      width: frame.width,
      height: frame.height,
      bytes: data.length,
      frame,
    });
    console.log(file, sha256);
  }
  assert.equal(await launch.count(), 1);
  await launch.click();
  assert.equal(await modal.count(), 1);
  assert(await page.evaluate(() => flight.wonderDive.paused));
  const start = await ready();
  await capture('01-track.jpg', '断航道 · 全景与破损的环形肋骨');
  await page.mouse.move(710, 354);
  await page.mouse.down();
  await page.mouse.move(1110, 444, { steps: 4 });
  await page.mouse.up();
  await page.mouse.wheel(0, -98);
  await page.waitForFunction(() => Ori.getOriBeltProbe(document).frame.zoom > 1);
  const shifted = await ready();
  assert(shifted.slide < -0.7 && shifted.climb > 0.1 && shifted.zoom > 1);
  assert.notDeepEqual(shifted.camera, start.camera);
  await press('复位');
  assert.deepEqual(await ready(), start);
  const names = ['', 'scarp', 'keel', 'ice', 'overhead', 'reverse', 'sheet'];
  for (let i = 1; i < poses.length; i++) {
    await press(poses[i][0]);
    assert.equal((await ready()).view, i);
    await capture('0' + (i + 1) + '-' + names[i] + '.jpg', poses[i][0] + ' · ' + poses[i][5]);
  }
  await page.keyboard.press('2');
  await page.keyboard.press('c');
  await press('放大');
  await page.waitForFunction(() => Ori.getOriBeltProbe(document).frame.zoom > 1);
  assert.equal((await ready()).band, 1);
  await capture('08-ice-map.jpg', '伪彩推演 · 岩崖露冰与覆尘');
  await press('俯瞰');
  await press(channels[2][0]);
  await modal.locator('input').focus();
  await page.keyboard.press('End');
  await page.waitForFunction(() => Ori.getOriBeltProbe(document).frame.zoom === 2.08);
  await modal.locator('canvas').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => Ori.getOriBeltProbe(document).frame.slide > 0.48);
  const sparse = await ready();
  assert(sparse.fragments < start.fragments * 0.2 && sparse.band === 2);
  await capture('09-cut.jpg', '移轴观察 · 仅保留示意半径至少 0.12 的大块与残骸');
  await press('反射光');
  await press('模型说明');
  assert(await modal.locator('aside').isVisible());
  await page.keyboard.press('Escape');
  await modal.locator('aside').waitFor({ state: 'hidden' });
  assert((await probe()).open);
  assert.equal(await page.evaluate(() => window.leaks), 0);
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'detached' });
  assert(
    await page.evaluate(() => !flight.wonderDive.paused && document.activeElement.id === 'ori-belt-launch'),
  );
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.evaluate(() => window.leaks), 1, 'flight keys should pass through after exit');
  await page.setViewportSize({ width: 432, height: 852 });
  await page.evaluate(() => {
    flight.wonderDive.paused = true;
    sync();
  });
  await launch.tap();
  await ready();
  await page.getByRole('button', { name: '冰锋', exact: true }).tap();
  assert.equal((await ready()).view, 3);
  await page.getByRole('button', { name: '露冰示踪', exact: true }).tap();
  assert.equal((await ready()).band, 1);
  await capture('10-narrow.jpg', '窄屏触控模拟 · 冰锋露冰示踪，非手机真机');
  await page.getByRole('button', { name: '退出 ×', exact: true }).tap();
  await modal.waitFor({ state: 'detached' });
  assert(await page.evaluate(() => flight.wonderDive.paused));
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.evaluate(() => {
    flight.wonderDive.paused = false;
    sync();
  });
  await launch.click();
  await ready();
  for (let i = 0; i < 6; i++) await page.keyboard.press('c');
  assert.equal((await ready()).band, 0);
  await page.evaluate(() => {
    flight.wonderDive.bodyId = 'ori-star';
    sync();
    sync();
  });
  assert.equal(await probe(), null);
  assert.equal(await launch.count(), 0);
  assert(await page.evaluate(() => !flight.wonderDive.paused && !document.querySelector('canvas')));
  await page.evaluate((s) => {
    window.flight = s;
    sync();
    sync();
  }, scene);
  await launch.click();
  assert.equal((await ready()).view, 0);
  await page.evaluate(() => {
    Ori.disposeOriBelt(document);
    Ori.disposeOriBelt(document);
  });
  assert.equal(await page.evaluate(() => window.resets), 8);
  assert.equal(await modal.count(), 0);
  assert.equal(await launch.count(), 0);
  assert.deepEqual(errors, []);
  const report = {
    id: ID,
    system: SYSTEM,
    route: ROUTE,
    kind: 'component only; simulated approach, not native Explore',
    buildSha256,
    browser: browser.version(),
    quality: 94,
    deviceScaleFactor: 1,
    screenshots,
    errors,
  };
  await writeFile(join(out, 'index.json'), JSON.stringify(report, null, 2) + '\n');
  console.log('PASS', buildSha256, screenshots.length, 'component screenshots');
} finally {
  await browser.close();
}
