import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { run, sha } from './browser.mjs';
import { measure } from '../../../src/celestial-observers/vegac-ii/optics.js';

const preview = '/docs/celestial/vegac-ii/evidence/instrument.html';
const build = sha(await readFile('.'+preview));
await run(process.cwd(), async ({url, output, open, errors, version}) => {
  const frames = [];
  let page;
  const click = async name => {
    const btn = page.getByRole('button',{name, exact:true});
    if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await btn.tap();
    else await btn.click();
  };
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  async function start(width, height, touch = false) {
    page = await open(width, height, touch);
    const response = await page.goto(url + preview);
    assert.equal(sha(await response.body()),build);
    await click('进入 Vega-M2 观测');
    await settle();
    assert.equal(await page.locator('#exit').count(),1);
    assert.equal(await page.locator('#field').evaluate(c => c.width),width);
    assert.equal(await page.locator('section').evaluate(c => c.scrollWidth <= c.clientWidth),true);
  }
  async function angle(value) {
    const slider = page.locator('#opening');
    const rect = await slider.boundingBox();
    await slider.click({ position: { x: 8 + (rect.width - 16) * ((Math.abs(value)-5) / 60), y: rect.height / 2 } });
    const diff = Math.abs(value) - Number(await slider.inputValue());
    assert(Math.abs(diff) < 5);
    for (let n = 0; n < Math.abs(diff); n++) await slider.press(diff > 0 ? 'ArrowRight' : 'ArrowLeft');
    await click(value < 0 ? '南侧' : '北侧');
    await page.waitForFunction(deg => document.querySelector('#host > div')?.shadowRoot?.querySelector('#degrees')?.textContent === deg, (value < 0 ? '−' : '+') + Math.abs(value) + '°');
    await settle();
  }
  async function save(name) {
    await settle();
    const radius = Number(await page.locator('#radius').inputValue()) / 1000;
    const opening = Number((await page.locator('#degrees').textContent()).replace('°','').replace('−','-'));
    const expected = measure(radius, opening);
    assert.equal(await page.locator('#transmission').textContent(),(expected.transmission * 100).toFixed(1)+'%');
    assert.equal(await page.locator('#tau').textContent(),expected.depth.toFixed(3));
    assert(await page.locator('#field').evaluate(canvas => {
      const image = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
      let bright = 0;
      for (let i = 2; i < image.data.length; i+=4) if (image.data[i] > 125) bright++;
      return bright > 250;
    }));
    const file = name + '.png';
    const bytes = await page.screenshot({path:resolve(output,file)});
    const row = {file, ...page.viewportSize(), lens:await page.locator('[data-lens][aria-pressed="true"]').textContent(),
      opening,radius,transmission:expected.transmission,sha256:sha(bytes)};
    console.log(row);
    frames.push(row);
  }
  await start(1366,840);
  await save('01-ice-shelf');
  await click('记下读数');
  await click('全环'); await click('主环');
  await save('02-main-band');
  await click('环缘'); await click('环隙');
  await save('03-wide-gap');
  await click('清除对照');
  await angle(7); await click('全环'); await click('狭缝');
  await save('04-grazing');
  await angle(46); await click('微隙');
  await save('05-double-edge');
  await angle(-51); await click('环缘'); await click('主环');
  await save('06-southern');
  await page.keyboard.press('Escape');
  assert(await page.locator('#launch').evaluate(el => el === document.activeElement));
  await click('进入 Vega-M2 观测'); await settle();
  assert.equal(await page.locator('#pin').textContent(),'记下读数');
  const slider = page.locator('#radius');
  await slider.press('Home');
  await slider.press('ArrowRight');
  assert.equal(await slider.inputValue(),'1121');
  const rect = await slider.boundingBox();
  await page.mouse.move(rect.x + 4,rect.y + rect.height / 2);
  await page.mouse.down();
  await page.mouse.move(rect.x + 0.45 * rect.width,rect.y + rect.height / 2,{steps:6});
  await page.mouse.up();
  assert(Math.abs(Number(await slider.inputValue()) - 1750) < 12);
  await click('退出观测'); assert.equal(await page.locator('#field').count(),0);
  await page.close();

  await start(390,844,true);
  await click('全环'); await click('环隙'); await angle(61);
  await save('07-polar-touch');
  await page.setViewportSize({width:844,height:390}); await settle();
  assert(await page.locator('section').evaluate(el => el.scrollWidth <= el.clientWidth));
  await click('主环'); await settle();
  assert.equal(await page.locator('#zone').textContent(),'厚实主环');
  await click('退出观测'); await page.close();

  await start(820,860,true);
  await click('环外'); await click('微隙'); await angle(-8);
  await save('08-outer-filaments');
  await click('退出观测'); await page.close();
  assert.equal(new Set(frames.map(f=>f.sha256)).size,8);
  assert.deepEqual(errors,[]);
  await writeFile(resolve(output,'components.json'), JSON.stringify({kind:'standalone-component',build,version,frames,errors},null,2)+'\n');
});
