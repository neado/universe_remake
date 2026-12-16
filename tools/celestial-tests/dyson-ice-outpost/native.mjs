// Public UI only, pristine build. No observer mounts or game-state manipulation.
import { exercise, sha, report } from './browser.mjs';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = process.env.NATIVE_DIST;
assert(root,'Set NATIVE_DIST to the pristine main build');
const log = { entry:'atlas-orbit:dyson-ice-outpost', alias:'body:dyson-horizon:dyson-ice-outpost',
  kind:'native-baseline', candidateIntegrated:false, build:{}, steps:[] };
for (const f of (await readdir(root)).filter(f => /\.(html|css|js)$/.test(f)).sort()) {
  log.build[f] = sha(await readFile(resolve(root,f)));
}

await exercise(root, async ({open, capture, errors, browser}) => {
  const page = await open(1152,720);
  log.browser = browser;
  const title = () => page.locator('#location').textContent();
  const meta = () => page.locator('#mission-meta').textContent();
  const selected = async () => {
    await page.locator('#planet-list [data-system-planet="dyson-ice-outpost"][aria-pressed="true"]').waitFor();
    assert.equal(await page.locator('#planet-list [data-moon][aria-pressed=true]').count(),0);
    assert.match(await title(),/戴森阵列.*寒冰中继星/);
  };
  const step = async name => {
    const line = { ...await capture(page,name), location:await title(), view:await meta(),
      mode:await page.locator('#app').getAttribute('class') };
    console.log(line);
    log.steps.push(line);
  };
  try {
    await page.locator('#boot-splash').waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill('dyson-ice-outpost');
    await page.locator('#voyage-results button[title^="戴森外轨 · 寒冰中继星 · 戴森阵列 · 行星"]').click();
    await selected();
    log.start = await title();
    await page.locator('[data-view="orbit"]').click();
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(() => document.querySelector('#location').textContent.includes('寒冰中继星'));
    assert.match(await title(),/寒冰中继星.*近轨/);
    assert.match(await meta(),/第一视角 \(V切追尾\)/);
    await step('09-native-orbit.png');
    await page.keyboard.press('v');
    await page.waitForFunction(() => document.querySelector('#mission-meta').textContent.includes('霜珠星舰追尾'));
    await step('10-native-chase.png');
    await page.keyboard.press('x');
    await page.locator('#app.solar-mode').waitFor();
    await selected();
    assert.equal(await title(),log.start);
    await step('11-native-return.png');
    assert.equal(new Set(log.steps.map(x=>x.sha256)).size,3);
    assert.deepEqual(errors,[]);
    await report('native.json',{...log, errors, passed:true});
  } catch (err) {
    console.log(errors,await title(),(await page.locator('body').innerText()).slice(0,850));
    await capture(page,'failure.png');
    throw err;
  }
});
