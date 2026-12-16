// This test runs the untouched, uninstrumented offline Atlas build, NOT the observer.
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openPage, sha256 } from './browser.mjs';

const build = resolve(process.argv[2] ?? 'dist/atlas-drift.html');
const output = resolve(process.argv[3] ?? 'docs/celestial/vegad-i/evidence');
await mkdir(output, { recursive: true });
const report = { type:'native-baseline', route:'atlas-orbit:vegad-i', build:await sha256(build), actions:[] };
const { browser, page, errors } = await openPage();
report.browser = browser.version();
const inspect = () => page.evaluate(() => {
  const text = id => document.getElementById(id).textContent;
  return { location:text('location'), mode:text('mission-kicker'), goal:text('objective'), camera:text('mission-meta'),
    orbit:document.querySelector('[data-view="orbit"]').getAttribute('aria-pressed'),
    moon:document.querySelector('[data-moon][aria-pressed="true"]')?.dataset.moon };
});
const capture = async file => {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  await page.screenshot({ path:join(output,file), timeout:90000 });
};
try {
  await page.goto(pathToFileURL(build).href);
  await page.locator('#boot-splash').waitFor({ state:'hidden' });
  if (await page.locator('[data-lc="map"]').isVisible()) await page.locator('[data-lc="map"]').click();
  await page.keyboard.press('Slash');
  await page.locator('#voyage-query').fill('Vega-D1');
  await page.locator('#voyage-results button').filter({hasText:'Vega-D1'}).first().click();
  await page.locator('[data-moon="vegad-i"][aria-pressed="true"]').first().waitFor({state:'attached'});
  const start = await inspect();
  assert.equal(start.moon, 'vegad-i');
  report.actions.push({ action:'search Vega-D1', ...start });
  await page.keyboard.press('4');
  await page.waitForFunction(() => document.getElementById('mission-kicker').textContent.includes('ORBIT'));
  const entry = await inspect();
  report.actions.push({action:'enter orbit', ...entry});
  assert.match(entry.goal, /Vega-D1/);
  assert.match(entry.camera, /第一视角/);
  await capture('09-atlas-first.png');
  await page.keyboard.press('v');
  await page.waitForFunction(() => document.getElementById('mission-meta').textContent.includes('星舰追尾'));
  report.actions.push({action:'V', ...await inspect()});
  await capture('10-atlas-chase.png');
  await page.keyboard.press('x');
  await page.waitForFunction(() => !document.getElementById('mission-kicker').textContent.includes('ORBIT'));
  const exit = await inspect();
  report.actions.push({action:'X', ...exit});
  assert.match(exit.location, /Vega-D1/);
  assert.equal(exit.moon,'vegad-i');
  assert.deepEqual(errors, []);
  report.ok = true;
} catch (e) {
  console.error(await inspect().catch(()=>null));
  await page.screenshot({path:join(output,'failure.png'),timeout:8000}).catch(()=>{});
  throw e;
} finally {
  await browser.close();
  report.errors = errors;
  console.log(JSON.stringify(report, null, 2));
  await writeFile(join(output,'native.json'),JSON.stringify(report,null,2)+'\n');
}
