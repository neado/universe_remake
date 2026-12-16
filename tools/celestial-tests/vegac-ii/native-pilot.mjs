import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { run, sha } from './browser.mjs';
import { measure } from '../../../src/celestial-observers/vegac-ii/optics.js';

const root = process.env.NATIVE_DIST;
assert(root, 'NATIVE_DIST must be the frozen integrated build');
await run(root, async ({ url, output, open, errors, version }) => {
  const page = await open(1366, 840);
  const dialog = page.locator('#vegac-ii-observer');
  const trigger = page.locator('#vegac-ii-launch');
  const field = dialog.locator('#field');
  const launch = async () => {
    await trigger.click();
    await field.waitFor({ state: 'visible' });
    await settle();
    assert(await dialog.evaluate(el => el.matches(':modal')));
  };
  const click = name => dialog.getByRole('button', { name, exact: true }).click();
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  const orbitState = () => page.evaluate(() => ({
    location: document.querySelector('#location')?.textContent,
    camera: document.querySelector('#mission-meta')?.textContent,
    moon: document.querySelector('[data-moon][aria-pressed="true"]')?.dataset.moon,
    mode: document.querySelector('#app')?.className,
  }));
  const route = 'atlas-orbit:vegac-ii';
  const frames = [];
  const files = {};
  for (const name of (await readdir(root)).sort()) {
    if (/\.(js|css|html)$/.test(name)) files[name] = sha(await readFile(resolve(root, name)));
  }
  const save = async (id, label, expectedText) => {
    await settle();
    const radius = Number(await dialog.locator('#radius').inputValue()) / 1000;
    const opening = Number((await dialog.locator('#degrees').textContent()).replace('°','').replace('−','-'));
    const reading = (await dialog.locator('#transmission').textContent()).trim();
    assert.equal(reading, (measure(radius, opening).transmission * 100).toFixed(1) + '%');
    if (expectedText) assert.equal(reading, expectedText);
    const rendered = await field.evaluate(c => {
      const {width:w,height:h} = c;
      const data = c.getContext('2d').getImageData(0,0,w,h).data;
      let v = 2166136261, lit = 0;
      for (let i=0;i<data.length;i+=4) {
        if (data[i+2] > 125) lit++;
        v = Math.imul(v ^ ((data[i]<<16)|(data[i+1]<<8)|data[i+2]),16777619);
      }
      return { w, h, lit, pixels: v >>> 0 };
    });
    assert(rendered.lit > 250);
    const file = id + '.png';
    const bytes = await page.screenshot({path:resolve(output,file)});
    frames.push({file,label,radius,opening,reading,rendered,sha256:sha(bytes)});
    console.log(file, opening, radius, reading);
  };
  const angle = async value => {
    const slider = dialog.locator('#opening');
    await slider.press('Home');
    for (let i=5; i<Math.abs(value); i++) await slider.press('ArrowRight');
    await click(value < 0 ? '南侧' : '北侧');
    assert.equal(await slider.inputValue(), String(Math.abs(value)));
  };
  const assertClosed = async before => {
    await dialog.waitFor({state:'hidden'});
    assert.equal(await field.count(),0);
    assert(await trigger.evaluate(el => document.activeElement === el));
    assert.deepEqual(await orbitState(), before);
  };
  const select = async (id, name) => {
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill(id);
    await page.locator('#voyage-results button').filter({hasText:name}).click();
    await page.locator(`.solar-mode [data-moon="${id}"][aria-pressed="true"]`).waitFor();
  };
  const enterOrbit = async () => {
    await page.locator('[data-view="orbit"]').click();
    await page.locator('#app.flight-mode').waitFor();
  };
  await page.goto(url+'/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('#voyage-open').waitFor({state:'attached'});
  if (await page.locator('#light-chase').isVisible()) await page.keyboard.press('Escape');
  await select('vegac-ii','Vega-M2');
  assert(!(await trigger.isVisible()),'instrument must not appear in solar map');
  await enterOrbit();
  await trigger.waitFor({state:'visible'});
  await page.keyboard.press('v');
  await page.waitForFunction(() => document.querySelector('#mission-meta')?.textContent.includes('霜珠星舰追尾 (V切第一视角)'));
  const before = await orbitState();
  assert.match(before.location, /Vega-M2.*近轨/);
  assert.equal(before.moon,'vegac-ii');
  await launch();
  await page.keyboard.press('v');
  await page.keyboard.press('g');
  await page.keyboard.press('x');
  assert.deepEqual(await orbitState(),before);
  assert(await dialog.evaluate(el => el.matches(':modal')));
  await save('01-ice-shelf','冰原远望：环外参照','100.0%');
  await click('记下读数');
  await click('全环'); await click('主环');
  await save('02-main-band','全环主带遮星','6.1%');
  await click('环缘'); await click('环隙');
  await save('03-wide-gap','环缘同张角对照','95.3%');
  await click('清除对照');
  await angle(7); await click('全环'); await click('狭缝');
  await save('04-grazing','掠视稀薄狭缝','79.9%');
  await angle(46); await click('微隙');
  await save('05-double-edge','高张角双缘微隙','96.3%');
  await angle(-51); await click('环缘'); await click('主环');
  await save('06-southern','南侧主环逆光');
  await page.keyboard.press('Escape');
  await assertClosed(before);
  await launch();
  assert.equal(await dialog.locator('#pin').textContent(),'记下读数');
  await click('全环'); await click('环隙'); await angle(61);
  await save('07-high-angle','高张角环隙');
  await click('环外'); await click('微隙'); await angle(-8);
  await save('08-outer-filaments','南侧低角外缘');
  await click('退出观测');
  await assertClosed(before);
  await page.keyboard.press('v');
  await page.waitForFunction(() => document.querySelector('#mission-meta')?.textContent.includes('第一视角 (V切追尾)'));
  await page.keyboard.press('x');
  await page.locator('.solar-mode [data-moon="vegac-ii"][aria-pressed="true"]').waitFor();
  assert(!(await trigger.isVisible()));
  await select('vegac-i','Vega-M1');
  await enterOrbit();
  await page.waitForFunction(() => document.querySelector('#location')?.textContent.includes('Vega-M1'));
  assert(!(await trigger.isVisible()), 'sibling orbit must not expose Vega-M2 instrument');
  assert.equal(await dialog.evaluate(el => el.open),false);
  assert.equal(new Set(frames.map(f=>f.sha256)).size,8);
  assert.equal(new Set(frames.map(f=>f.rendered.pixels)).size,8);
  assert.deepEqual(errors,[]);
  const steps = ['exact menu selection', 'native orbit', 'chase-camera capture', 'isolated flight keys', 'calibrated readings', 'Escape exit and focus', 'reopen reset and button exit', 'native V and X restored', 'sibling exclusion'];
  const log = { kind:'native-game-integrated-pilot', passed:true, route, version, before, steps, files, frames, errors };
  await writeFile(resolve(output,'native-pilot.json'), JSON.stringify(log,null,2)+'\n');
  await page.close();
});
