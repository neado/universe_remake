import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha, testInBrowser } from './browser.mjs';

const dist = process.env.ATLAS_DIST;
if (!dist) throw Error('Set ATLAS_DIST to a frozen native main build');
const result = await testInBrowser(dist, async ({ page, out, info }) => {
  info.kind = '旧版原生游戏基线 · 不含候选组件';
  info.appSHA256 = sha(await readFile(resolve(dist, 'app.js')));
  info.route = 'atlas-orbit:vegab-i';
  info.frames = [];
  assert.match(await page.title(), /ATLAS DRIFT/);
  await page.locator('#boot-splash').waitFor({ state: 'hidden' });
  if (!await page.locator('#voyage-open').isVisible()) await page.keyboard.press('Escape');
  await page.locator('#voyage-open').click();
  await page.locator('#voyage-query').fill('vegab-i');
  const match = page.locator('#voyage-results button').filter({ hasText: 'Lyra I' });
  assert.match(await match.innerText(), /Vega b/);
  await match.click();
  const checkSelected = async () => {
    await page.locator('#app.solar-mode #planet-list [data-moon="vegab-i"][aria-pressed=true]').waitFor();
    assert.equal(await page.locator('#planet-list [data-system-planet="vega-b"][aria-pressed=true]').count(), 1);
    const label = await page.locator('#location').innerText();
    assert.match(label, /织女星.*Lyra I/);
    return label;
  };
  info.before = await checkSelected();
  await page.locator('.view-switcher [data-view="orbit"]').click();
  await page.locator('#app.flight-mode').waitFor();
  assert.match(await page.locator('#location').innerText(), /Lyra I.*近轨/);
  const snap = async (name, camera) => {
    await page.waitForFunction(needle => document.querySelector('#mission-meta')?.textContent.includes(needle), camera);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const png = await page.screenshot({ path: resolve(out, name) });
    info.frames.push({ name, sha256: sha(png), title: await page.locator('#location').innerText(),
      meta: await page.locator('#mission-meta').textContent() });
  };
  await snap('native-orbit.png', '第一视角 (V切追尾)');
  await page.keyboard.press('v');
  await snap('native-chase.png', '霜珠星舰追尾 (V切第一视角)');
  assert.notEqual(info.frames[0].sha256, info.frames[1].sha256);
  await page.keyboard.press('x');
  info.after = await checkSelected();
  assert.equal(info.before, info.after);
  assert.deepEqual(info.errors, []);
  assert.deepEqual(info.failures, []);
}, { width: 1280, height: 800 });
await writeFile(resolve(process.env.LYRA_OUTPUT, 'native.json'), JSON.stringify(result, null, 2) + '\n');
console.log(result);
