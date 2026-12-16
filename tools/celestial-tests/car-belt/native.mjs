/** Stock Explore UI smoke test. No injected component, game patch, teleport or time overrides. */
import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const file = resolve(process.argv[2] || 'dist/explore/atlas-explore.html');
const out = resolve(process.argv[3]);
mkdirSync(out, { recursive: true });
console.log('Stock Explore', createHash('sha256').update(readFileSync(file)).digest('hex'));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined, headless: true,
  args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1120, height: 720 }, locale: 'zh-CN' });
const errors = [];
page.setDefaultTimeout(150000);
page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
const read = async tag => {
  const info = await page.evaluate(() => {
    const api = window.__ATLAS_EXPLORE__;
    const { systemId, cameraMode, lockedWonderId, intraWarp, wonderDiveBodyId, wonderDiveActive } = api.getStatus();
    return { systemId, cameraMode, lockedWonderId, intraWarp, wonderDiveBodyId, wonderDiveActive,
      position: api.getFlightVector().position.map(v => Math.round(v * 10) / 10) };
  });
  console.log(tag, JSON.stringify(info));
  assert.equal(info.systemId,'carina-pillars');
  return info;
};
const shot = name => page.screenshot({ path: join(out, name + '.png') });
const guide = page.locator('[data-quick-warp="car-belt"]');
const toggle = async open => {
  if (await guide.isVisible() !== open) await page.keyboard.press('g');
  await guide.waitFor({ state: open ? 'visible' : 'hidden' });
};
try {
  await page.goto(pathToFileURL(file).href + '?system=carina-pillars', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ATLAS_EXPLORE__?.getStatus()?.systemId === 'carina-pillars');
  assert.equal((await read('entry')).cameraMode, 'system');
  await toggle(true);
  console.log('guide', await page.locator('[data-body-id="car-belt"]').innerText());
  await guide.scrollIntoViewIfNeeded();
  await shot('native-01-guide');
  await guide.click();
  const depart = await read('warp');
  assert.equal(depart.lockedWonderId, 'car-belt');
  assert.equal(depart.intraWarp?.targetId, 'car-belt');
  await toggle(false);
  await page.waitForFunction(() => !window.__ATLAS_EXPLORE__.getStatus().intraWarp, null, { timeout: 420000 });
  const arrival = await read('arrival');
  assert.equal(arrival.cameraMode, 'chase');
  assert.equal(arrival.lockedWonderId, 'car-belt');
  const [x,,z] = arrival.position;
  assert.ok(Math.hypot(x,z+260)>1380 && Math.hypot(x,z+260)<1740);
  await shot('native-02-belt');
  await page.keyboard.press('b');
  assert.equal((await read('observe')).cameraMode, 'bridge');
  await page.keyboard.press('c');
  await page.keyboard.press('c');
  assert.equal((await read('return')).cameraMode, 'system');
  await toggle(true);
  await page.locator('[data-body-id="car-belt"] strong').click();
  const tour = await read('tour');
  assert.equal(tour.wonderDiveBodyId,'car-belt');
  assert.equal(tour.wonderDiveActive,true);
  await toggle(false);
  await page.waitForFunction(start => {
    const api = window.__ATLAS_EXPLORE__;
    const pos = api.getFlightVector().position;
    return api.getStatus().wonderDiveActive && pos.some((v,i) => Math.abs(v-start[i]) > 2);
  }, tour.position);
  await read('moving');
  await shot('native-03-tour');
  await page.keyboard.press('Escape');
  assert.equal((await read('exit')).wonderDiveActive,false);
  assert.deepEqual(errors, []);
  console.log('PASS: stock Carina guide flight and body tour, not integrated acceptance');
} catch (error) {
  await shot('diagnostic').catch(()=>{});
  throw error;
} finally {
  await browser.close();
}
