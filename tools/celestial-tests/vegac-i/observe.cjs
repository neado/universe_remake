const { digest, fileHash, run } = require('./browser.cjs');
const { mkdirSync, writeFileSync } = require('node:fs');
const { resolve, join } = require('node:path');
const assert = require('node:assert/strict');
const [artifact, out] = process.argv.slice(2);
assert(artifact && out, 'Usage: node observe.cjs <evidence-directory> <capture-directory>');
mkdirSync(out, { recursive: true });
const frames = [];
const bundle = 'vega-m1.html';
const build = fileHash(join(artifact, bundle));
run(resolve(artifact), { width: 1420, height: 880 }, async (page, origin, meta) => {
  const panel = page.locator('#mount > div');
  const visual = page.locator('canvas.scene');
  const wait = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const read = id => page.locator(id).textContent();
  async function snap(name, station, mode, angle) {
    await page.locator('[data-view="' + station + '"]').click();
    await page.locator('[data-channel="' + mode + '"]').click();
    if (angle !== undefined) {
      await page.locator('#angle').focus();
      await page.keyboard.press('Home');
      const count = Math.floor((angle + 130) / 26);
      for (let i = 0; i < count; i++) await page.keyboard.press('PageUp');
      for (let i = count * 26; i < angle + 130; i++) await page.keyboard.press('ArrowRight');
    }
    await wait();
    assert.equal(await page.locator('[data-view="' + station + '"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-channel="' + mode + '"]').getAttribute('aria-pressed'), 'true');
    const state = await panel.getAttribute('data-rendered');
    if (angle !== undefined) assert.equal(+state.split(':')[2], angle);
    await page.mouse.move(0, 0);
    const png = name + '.png';
    const bytes = await page.screenshot({ path: join(out, png) });
    const frame = { png, state, temp: await read('#temp'), albedo: await read('#albedo'),
      viewport: page.viewportSize(), sha256: digest(bytes) };
    console.log(frame);
    frames.push(frame);
  }
  await page.goto(origin + '/' + bundle);
  await page.locator('[data-rendered]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.match(await read('h1'), /Vega-M1/);
  await snap('01-disc', 0, 'visual');
  await snap('02-impact', 1, 'visual');
  await page.locator('.pin').click();
  await snap('03-plains', 2, 'visual');
  assert.match(await read('.delta'), /[+]\d+\.\d K/);
  await page.locator('.pin').click();
  await snap('04-twilight', 3, 'visual');
  await snap('05-reflectance', 0, 'albedo');
  await snap('06-cold-rays', 1, 'heat', -26);
  await snap('07-warm-basin', 2, 'heat', 52);
  await page.setViewportSize({ width: 412, height: 860 });
  await snap('08-west-map', 3, 'albedo');
  for (const el of await page.locator('button, input').all()) {
    if (!(await el.isVisible())) continue;
    const b = await el.boundingBox();
    assert(b.x >= 0 && b.y >= 0 && b.x + b.width <= 412 && b.y + b.height <= 860, 'clipped control');
  }
  assert.equal(new Set(frames.map(f => f.sha256)).size, 8);
  // Verify genuine pointer sampling, keyboard stepping, and cold-side handling.
  await page.locator('[data-view="0"]').click();
  const old = await panel.getAttribute('data-rendered');
  await visual.click({ position: { x: 315, y: 270 } });
  await wait();
  const moved = await panel.getAttribute('data-rendered');
  assert.notEqual(moved, old);
  await visual.focus();
  await page.keyboard.press('ArrowLeft');
  await wait();
  assert.notEqual(await panel.getAttribute('data-rendered'), moved);
  await page.locator('#angle').focus();
  await page.keyboard.press('Home');
  await wait();
  assert.equal(await read('#temp'), '无直射');
  await page.keyboard.press('Escape');
  await page.locator('#launch').waitFor({ state: 'visible' });
  assert.equal(await panel.count(), 0);
  await page.locator('#launch').click();
  await page.locator('[data-rendered]').waitFor();
  assert.match(await panel.getAttribute('data-rendered'), /^0:visual:-43:/);
  await page.locator('.exit').click();
  await page.locator('#launch').waitFor({ state: 'visible' });
  // Cancellation is also safe while the field is still being prepared.
  await page.locator('#launch').click();
  await page.keyboard.press('Escape');
  await page.locator('#launch').waitFor({ state: 'visible' });
  assert.equal(await panel.count(), 0);
  assert.deepEqual(meta.errors, []);
  writeFileSync(join(out, 'component.json'), JSON.stringify({
    kind: 'component-render', route: 'atlas-orbit:vegac-i', bundle, build, frames, ...meta,
    tests: ['pointer-sampling', 'keyboard-sampling', 'equal-angle-comparison', 'night-null',
      'narrow-controls', 'Escape', 're-entry', 'button-exit', 'abort-during-load']
  }, null, 2) + '\n');
}).catch(e => { console.error(e); process.exitCode = 1; });
