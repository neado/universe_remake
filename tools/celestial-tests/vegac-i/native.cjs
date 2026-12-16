// Untouched atlas build only. No component registration or game-state injection.
const { fileHash, digest, run } = require('./browser.cjs');
const { mkdirSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [dist, out] = process.argv.slice(2);
assert(dist && out, 'Usage: node native.cjs <pristine-dist> <scratch>');
mkdirSync(out, { recursive: true });

run(dist, { width: 1360, height: 820 }, async (page, origin, meta) => {
  const build = Object.fromEntries(['app.js', 'index.html', 'app.css'].map(f => [f, fileHash(path.join(dist, f))]));
  const frames = [];
  const active = name => page.locator('[data-' + name + '][aria-pressed=true]');
  const check = async (step, mode) => {
    await page.locator('[data-view=' + mode + '][aria-pressed=true]').waitFor({ state: 'attached' });
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    const item = { step, mode, location: await page.locator('#location').textContent(),
      objective: await page.locator('#objective').textContent(), camera: await page.locator('#mission-meta').textContent() };
    if (mode === 'solar') {
      for (const [key, id] of [['system-branch', 'vega'], ['system-planet', 'vega-c'], ['moon', 'vegac-i']]) {
        item[key] = await active(key).getAttribute('data-' + key);
        assert.equal(item[key], id);
      }
      assert.match(item.location, /Vega-M1/);
    } else assert.match(item.objective, /Vega-M1/);
    item.sha256 = digest(await page.screenshot({ path: path.join(out, step + '.png') }));
    frames.push(item);
    console.log(item);
    return item;
  };
  const catalog = [1, 7, 'vega', null, null, null, { zoom: 1 }, 'readable', 'balanced', 0, true];
  try {
    await page.goto(origin + '/index.html#atlas=' + encodeURIComponent(JSON.stringify(catalog)), { waitUntil: 'domcontentloaded' });
    await page.locator('#boot-splash').waitFor({ state: 'hidden' });
    await page.locator('[data-moon="vegac-i"]').click();
    await page.locator('[data-moon="vegac-i"][aria-pressed=true]').waitFor({ state: 'attached' });
    await check('selected', 'solar');
    await page.keyboard.press('4');
    const first = await check('orbit', 'orbit');
    assert.match(first.camera, /第一视角 \(V切追尾\)/);
    await page.keyboard.press('v');
    await page.locator('#mission-meta').filter({ hasText: '霜珠星舰追尾' }).waitFor({ state: 'attached' });
    const chase = await check('chase', 'orbit');
    assert.notEqual(first.sha256, chase.sha256);
    await page.keyboard.press('x');
    await check('return', 'solar');
    assert.deepEqual(meta.errors, []);
    meta.passed = true;
  } catch (error) {
    meta.passed = false;
    await page.screenshot({ path: path.join(out, 'failed.png'), timeout: 12000 }).catch(() => {});
    throw error;
  } finally {
    writeFileSync(path.join(out, 'baseline.json'), JSON.stringify({
      kind: 'native-baseline', route: 'atlas-orbit:vegac-i', build, frames, ...meta,
    }, null, 2) + '\n');
  }
}).catch(e => { console.error(e); process.exitCode = 1; });
