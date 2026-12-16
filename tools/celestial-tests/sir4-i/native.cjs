// Run against a frozen, untouched main-game dist. Does not inject the candidate.
const { observe, sha256 } = require('./browser.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = process.argv[2];
const out = process.argv[3];
assert.ok(root && out, 'Usage: node native.cjs <dist> <external-output>');
fs.mkdirSync(out, {recursive:true});
const hash = file => sha256(fs.readFileSync(path.join(root,file)));

observe(root, async (page, origin, meta) => {
  meta.kind = 'native-baseline-only';
  meta.build = { app:hash('app.js'), html:hash('index.html'), css:hash('app.css') };
  meta.route = 'atlas-orbit:sir4-i';
  meta.steps = [];
  const entry = [1,7,'sirius',null,null,null,{zoom:1},'readable','balanced',0,true];
  const record = async stage => {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const step = await page.evaluate(() => {
      const $ = s => document.querySelector(s);
      return { location:$('#location').textContent, objective:$('#objective').textContent,
        meta:$('#mission-meta').textContent,
        view: $('[data-view][aria-pressed="true"]')?.dataset.view,
        system: $('[data-system-branch][aria-pressed="true"]')?.dataset.systemBranch,
        planet: $('[data-system-planet][aria-pressed="true"]')?.dataset.systemPlanet,
        moon: $('[data-moon][aria-pressed="true"]')?.dataset.moon };
    });
    step.stage = stage;
    step.sha256 = sha256(await page.screenshot({ path:path.join(out, stage+'.png'), timeout:120000 }));
    meta.steps.push(step);
    console.log(JSON.stringify(step));
    return step;
  };
  const testSelection = step => {
    assert.equal(step.view,'solar');
    assert.equal(step.system,'sirius');
    assert.equal(step.moon,'sir4-i');
    assert.match(step.location,/Frostbite/);
    assert.equal(step.planet,'sirius-4');
  };
  try {
    await page.goto(origin+'/index.html#atlas='+encodeURIComponent(JSON.stringify(entry)), {waitUntil:'domcontentloaded'});
    await page.locator('#boot-splash').waitFor({state:'hidden'});
    assert.match(await page.title(),/ATLAS DRIFT/);
    await page.locator('[data-moon="sir4-i"]').click();
    await page.locator('[data-moon="sir4-i"][aria-pressed=true]').waitFor({state:'attached'});
    testSelection(await record('select'));
    await page.keyboard.press('4');
    await page.locator('[data-view=orbit][aria-pressed=true]').waitFor({state:'attached'});
    const first = await record('orbit');
    assert.match(first.objective,/Frostbite/);
    assert.match(first.meta,/第一视角 \(V切追尾\)/);
    await page.keyboard.press('v');
    await page.waitForFunction(() => document.querySelector('#mission-meta').textContent.includes('霜珠星舰追尾 (V切第一视角)'));
    const chase = await record('chase');
    assert.equal(chase.view, 'orbit');
    assert.notEqual(first.sha256,chase.sha256);
    await page.keyboard.press('x');
    await page.locator('[data-view=solar][aria-pressed=true]').waitFor({state:'attached'});
    testSelection(await record('return'));
    meta.result = meta.errors.length ? 'errors' : 'passed';
  } catch (error) {
    meta.result = 'failed';
    meta.message = error.message;
    await page.screenshot({path:path.join(out,'failed.png'),timeout:15000}).catch(()=>{});
    throw error;
  } finally {
    fs.writeFileSync(path.join(out,'native.json'),JSON.stringify(meta,null,2)+'\n');
  }
}).catch(e=>{console.error(e);process.exitCode=1;});
