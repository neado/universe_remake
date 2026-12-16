// This checks the legacy, unmodified game only; no instrumentation or test globals.
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { run, sha } from './browser.mjs';
const root = process.env.NATIVE_DIST;
assert(root, 'NATIVE_DIST should point at the frozen original main game build');
await run(root, async ({url, output, open, errors, version}) => {
  const page = await open(1152, 720);
  const log = { kind:'native-baseline-only', integratedObserver:false, version,
    route:'atlas-orbit:vegac-ii', entry:'moon:vega:vegac-ii', files:{}, steps:[] };
  for (const name of ['index.html', 'app.js', 'app.css']) log.files[name] = sha(await readFile(resolve(root,name)));
  const snap = async step => {
    const status = await page.evaluate(() => ({
      location:document.querySelector('#location')?.textContent,
      detail:document.querySelector('#planet-detail')?.textContent,
      moon:document.querySelector('[data-moon][aria-pressed="true"]')?.dataset.moon,
      app:document.querySelector('#app')?.className,
      camera:document.querySelector('#mission-meta')?.textContent,
      focus:document.activeElement?.id || document.activeElement?.tagName,
    }));
    console.log(step, status);
    const file = step + '.png';
    const hash = sha(await page.screenshot({path:resolve(output, file), timeout:90000}));
    log.steps.push({step,...status,file,sha256:hash});
    return status;
  };
  try {
    await page.goto(url + '/index.html', {waitUntil:'domcontentloaded', timeout:90000});
    await page.locator('#voyage-open').waitFor({state:'attached'});
    if (await page.locator('#light-chase').isVisible()) await page.keyboard.press('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill('vegac-ii');
    await page.locator('#voyage-results button').filter({hasText:'Vega-M2'}).click();
    await page.locator('.solar-mode [data-moon="vegac-ii"][aria-pressed="true"]').waitFor();
    const before = await snap('selected');
    assert.match(before.location,/织女星.*Vega-M2/);
    assert.match(before.detail,/Vega c/);
    await page.locator('[data-view="orbit"]').click();
    await page.locator('#app.flight-mode').waitFor();
    await page.waitForFunction(() => document.querySelector('#location')?.textContent.includes('Vega-M2'));
    const first = await snap('orbit');
    assert.match(first.location,/Vega-M2.*近轨/);
    assert.match(first.camera,/第一视角 \(V切追尾\)/);
    await page.keyboard.press('v');
    await page.waitForFunction(() => document.querySelector('#mission-meta')?.textContent.includes('星舰追尾'));
    const observed = await snap('observe');
    assert.match(observed.camera,/追尾/);
    assert.equal(observed.moon,'vegac-ii');
    await page.keyboard.press('x');
    await page.locator('.solar-mode [data-moon="vegac-ii"][aria-pressed="true"]').waitFor();
    const back = await snap('return');
    assert.equal(before.location,back.location);
    assert.equal(before.detail,back.detail);
    assert.equal(back.moon,'vegac-ii');
    assert.deepEqual(errors,[]);
    log.passed = true;
  } catch (e) {
    console.log('FAILED',e.message.slice(0,800));
    await snap('failure').catch(() => {});
    throw e;
  } finally {
    log.errors = errors;
    await writeFile(resolve(output,'baseline.json'), JSON.stringify(log,null,2) + '\n');
  }
});
