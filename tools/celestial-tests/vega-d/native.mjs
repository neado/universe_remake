// Unmodified main build only. This checks the existing game, not the candidate.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { withPage, sha256 } from './browser.mjs';

const dir = resolve(process.env.VEGA_NATIVE_DIST || 'dist');
const out = process.env.VEGA_NATIVE_LOGS;
if (out) await mkdir(out, { recursive:true });
const report = {
  kind: 'native-baseline', target:'vega-d', route:'atlas-orbit:vega-d', alias:'body:vega:vega-d',
  files:{}, candidateIntegrated:false, snapshots:[],
};
for (const file of ['app.js','app.css','index.html']) report.files[file] = sha256(await readFile(join(dir,file)));
await withPage(dir, async (page, url, errors, browser) => {
  report.browser = browser.version();
  report.viewport = page.viewportSize();
  page.setDefaultTimeout(90000);
  await page.emulateMedia({ reducedMotion:'reduce' });
  const title = () => page.locator('#location').textContent();
  const selected = '#planet-list [data-system-planet="vega-d"][aria-pressed="true"]';
  const image = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const data = await page.screenshot({ ...(out ? {path:join(out,name)} : {}) });
    const step = { name, sha256:sha256(data), location:await title(),
      meta:await page.locator('#mission-meta').textContent(), app:await page.locator('#app').getAttribute('class') };
    report.snapshots.push(step);
    console.log(JSON.stringify(step));
  };
  try {
    await page.goto(url+'/index.html', { waitUntil:'domcontentloaded' });
    await page.locator('#boot-splash').waitFor({ state:'hidden' });
    await page.keyboard.press('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill('vega-d');
    await page.locator('#voyage-results button[title^="Vega d · 外环气态巨星 · 织女星 · 行星"]').click();
    await page.locator(selected).waitFor();
    assert.match(await title(), /织女星.*Vega d/);
    assert.equal(await page.locator('#planet-list [data-moon][aria-pressed=true]').count(),0);
    report.selection = await title();
    const enter = page.locator('[data-action="enter-surface"]');
    assert.match(await enter.textContent(), /近轨观测.*Vega d/);
    await enter.click();
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(() => document.querySelector('#location').textContent.includes('Vega d'));
    assert.match(await title(),/Vega d.*近轨/);
    assert.match(await page.locator('#mission-meta').textContent(),/第一视角 \(V切追尾\)/);
    await image('09-native-arrival.png');
    await page.keyboard.press('v');
    await page.waitForFunction(() => document.querySelector('#mission-meta').textContent.includes('霜珠星舰追尾'));
    await image('10-native-chase.png');
    await page.keyboard.press('x');
    await page.locator('#app.solar-mode').waitFor();
    await page.locator(selected).waitFor();
    assert.equal(await title(), report.selection);
    assert.equal(await page.locator('#planet-list [data-moon][aria-pressed=true]').count(),0);
    await image('11-native-return.png');
    assert.equal(new Set(report.snapshots.map(x=>x.sha256)).size,3);
    report.pageErrors = [...errors];
    assert.deepEqual(errors,[]);
    if (out) await writeFile(join(out,'native.json'), JSON.stringify(report,null,2)+'\n');
    console.log('Native baseline enter/V/X/return: PASS. Integrated observer: NOT TESTED.');
  } catch (error) {
    console.error(errors, await title(), (await page.locator('body').innerText()).slice(0,600));
    if (out) await page.screenshot({path:join(out,'failure.png')});
    throw error;
  }
});
