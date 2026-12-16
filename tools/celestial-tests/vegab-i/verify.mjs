import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { sha, testInBrowser } from './browser.mjs';

const result = await testInBrowser(resolve(process.env.LYRA_OUTPUT,'build'), async ({ page, out, info }) => {
  info.kind = '组件渲染 · 隔离构建（未接入原生游戏）';
  info.buildSHA256 = sha(await readFile(resolve(out,'build/index.html')));
  const entry = page.getByRole('button',{ name:'进入 Lyra I · 独立观测组件' });
  const site = i => page.locator('button[data-site="' + i + '"]');
  const mode = key => page.locator('button[data-mode="' + key + '"]');
  const find = page.locator('.find'), field = page.locator('.field');
  const output = page.locator('output');
  const snap = async name => {
    await page.locator('.pin').waitFor();
    const png = await page.screenshot({ path:resolve(out,name+'.png') });
    const meta = { name:name+'.png', sha256:sha(png), viewport:page.viewportSize(),
      site:await page.locator('button[data-site][aria-pressed=true]').innerText(),
      mode:await page.locator('button[data-mode][aria-pressed=true]').innerText(),
      probe:await output.innerText() };
    console.log(meta);
    info.frames.push(meta);
  };
  info.frames = [];
  await entry.click();
  await page.locator('.pin').waitFor();
  assert.equal(await site(0).getAttribute('aria-pressed'),'true');
  await snap('01-rise');
  await page.locator('.ref summary').click();
  assert.match(await page.locator('.ref section').innerText(),/观测[\s\S]+推演[\s\S]+虚构/);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.ref section').isVisible(),false);
  await site(1).click();
  await snap('02-disc');
  await site(2).click();
  await page.locator('.pin').waitFor();
  const bounds = await field.boundingBox();
  await field.click({ position: { x:bounds.width*.49,y:bounds.height*.5 } });
  const initial = await output.innerText();
  await snap('03-crust');
  await mode('heat').click();
  assert.equal(await output.innerText(),initial);
  await find.click();
  assert.match(await output.innerText(),/热岸/);
  assert.notEqual(await output.innerText(),initial);
  await snap('04-peak');
  await page.mouse.move(bounds.width*.54,bounds.height*.48);
  await page.mouse.down(); await page.mouse.move(bounds.width*.44,bounds.height*.58,{steps:7}); await page.mouse.up();
  const probe = page.locator('.pin');
  const before = await probe.getAttribute('style');
  await page.mouse.move(bounds.width*.8,bounds.height*.56);
  assert.equal(await probe.getAttribute('style'),before);
  await field.focus(); await page.keyboard.press('ArrowRight');
  assert.notEqual(await probe.getAttribute('style'),before);
  await mode('rock').click(); await site(3).click();
  await snap('05-bay');
  await mode('visible').click(); await site(4).click();
  await snap('06-dusk');
  await mode('heat').click(); await site(1).click();
  await snap('07-thermal');
  await page.setViewportSize({width:430,height:880});
  await site(3).tap(); await find.tap();
  assert.match(await output.innerText(), /热岸/);
  await snap('08-pocket');
  await page.setViewportSize({width:360,height:780});
  await page.locator('.close').tap();
  assert.equal(await entry.getAttribute('data-exits'),'1');
  assert.deepEqual(JSON.parse(await entry.getAttribute('data-last')), {
    id:'vegab-i', route:'atlas-orbit:vegab-i', site:'北湾', channel:'heat',
  });
  assert.equal(await field.count(),0);
  await entry.click(); await page.locator('.pin').waitFor();
  assert.equal(await site(0).getAttribute('aria-pressed'),'true');
  assert.equal(await mode('visible').getAttribute('aria-pressed'),'true');
  await site(2).click();
  await page.keyboard.press('Escape');
  assert.equal(await field.count(),0);
  assert.equal(await entry.getAttribute('data-exits'),'2');
  assert.equal(await entry.evaluate(b => b === document.activeElement),true);
  assert.equal(new Set(info.frames.map(f => f.sha256)).size,8);
  assert.deepEqual(info.errors,[]);
  assert.deepEqual(info.failures,[]);
});
await writeFile(resolve(process.env.LYRA_OUTPUT,'component.json'), JSON.stringify(result, null, 2)+'\n');
