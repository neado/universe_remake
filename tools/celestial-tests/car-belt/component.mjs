import { createRequire } from 'node:module';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { FIELDS, transect } from '../../../src/celestial-observers/car-belt/model.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const file = resolve(process.argv[2]), out = resolve(process.argv[3]);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined, headless: true,
  args: ['--disable-dev-shm-usage','--disable-gpu'],
});
console.log('Chromium', browser.version());
const errors = [];
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', offline:true });
page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
page.setDefaultTimeout(30000);
const el = s => page.locator(s);
const ready = () => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
});
const before = new Set(), seen = new Set();
const pixels = () => el('canvas').evaluate(async c => {
  const data = c.getContext('2d').getImageData(0,0,c.width,c.height).data;
  const hash = await crypto.subtle.digest('SHA-256',data);
  return Array.from(new Uint8Array(hash)).map(n=>n.toString(16).padStart(2,'0')).join('');
});
const distance = () => el('#distance').textContent();
try {
  await page.goto(pathToFileURL(file).href);
  await ready();
  await el('#help').click();
  assert.equal(await el('#guide').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await el('#guide').isVisible(), false);
  for(const [i,field] of FIELDS.entries()) {
    await el('.fields button').nth(i).click();
    await ready();
    assert.equal(await el('#name').textContent(),field.name);
    assert.equal(await el('#radius').textContent(),transect(i).join(' – '));
    assert.equal(await distance(),'···');
    const a = await pixels();
    before.add(a);
    await el(i%2 ? '#left' : '#right').click();
    await ready();
    assert.equal(await distance(),field.d.toFixed(1));
    const b = await pixels();
    assert.notEqual(a,b);
    seen.add(b);
    const fileName = 'survey-0'+(i+1)+'.png';
    const png = await page.screenshot({path:join(out,fileName)});
    console.log(fileName,field.name,await el('#details').textContent(),await distance(),
      'km',createHash('sha256').update(png).digest('hex'));
  }
  assert.equal(seen.size,8);
  assert.equal(before.size,8);
  const old = await el('#details').textContent();
  await el('#baseline').press('End');
  await ready();
  assert.equal(await distance(),'···');
  await el('#right').click(); await ready();
  assert.equal(await distance(),'280.0');
  assert.notEqual(old,await el('#details').textContent());
  await page.mouse.move(1330,400);
  await page.mouse.down();
  await page.mouse.move(35,400,{steps:5});
  await page.mouse.up();
  await ready();
  assert.equal(await el('#left').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:390,height:844});
  await ready();
  assert.equal(await distance(),'280.0');
  await el('.fields button').nth(4).click(); await ready();
  await el('#right').click(); await ready();
  assert.equal(await distance(),'40.0');
  await page.screenshot({path:join(out,'narrow-review.png')});
  for (const viewport of [{width:390,height:844},{width:720,height:375},{width:960,height:540}]) {
    await page.setViewportSize(viewport);
    await ready();
    for (const s of ['#exit','#baseline','#right','#left','.fields button:last-child']) {
      const box = await el(s).boundingBox();
      assert.ok(box && box.x>=0 && box.x+box.width<=viewport.width && box.y+box.height<=viewport.height,
        JSON.stringify({s,box,viewport}));
    }
  }
  await el('canvas').click({position:{x:460,y:216}});
  await page.keyboard.press('Escape');
  assert.equal(await el('canvas').count(),0);
  await el('body>button').click(); await ready();
  assert.equal(await el('canvas').count(),1);
  assert.equal(await el('#name').textContent(),FIELDS[0].name);
  await el('#exit').click();
  assert.equal(await el('canvas').count(),0);
  assert.deepEqual(errors,[]);
  console.log('PASS: 8 fields, independent stereo pairs, recalibration, drag, resize, Escape, re-open, button exit');
} finally {
  await browser.close();
}
