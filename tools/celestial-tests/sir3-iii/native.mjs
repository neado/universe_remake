// Old native baseline ONLY. Never inject the proposed observer into the game.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { hash, observe } from './browser.mjs';

const root = resolve(process.argv[2] || 'dist');
const signature = hash(await readFile(resolve(root, 'app.js')));
assert.equal(signature, '7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550',
  'Wrong baseline. Test the pinned build, not an integrated candidate.');
const route = [1,7,'sirius',null,null,null,{zoom:1},'readable','balanced',0,true];
await observe(root, async ({page, origin, out, meta}) => {
  const steps = [];
  const report = {route:'atlas-orbit:sir3-iii', label:'旧版原生基线', signature, ...meta, steps};
  const shot = async tag => {
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0)))));
    const proof = await page.screenshot({path:resolve(out,tag+'.png')});
    const state = await page.evaluate(()=>({
      label:document.querySelector('#location')?.textContent,
      camera:document.querySelector('#mission-meta')?.textContent,
      focus:document.activeElement?.tagName,
      mode:document.querySelector('[data-view][aria-pressed="true"]')?.dataset.view,
    }));
    steps.push({tag,...state,sha256:hash(proof)});
    console.log(tag,state);
    return state;
  };
  const system = '[data-system-branch="sirius"]';
  const planet = '[data-system-planet="sirius-3"]';
  const moon = '[data-moon="sir3-iii"]';
  async function selection() {
    for (const sel of [system, planet, moon]) {
      await page.locator(sel+'[aria-pressed="true"]').waitFor({state:'attached'});
    }
    // Read the output from the existing atlas return-link serializer. Suppress navigation only.
    return page.locator('#entry-explore-link').evaluate(link=>{
      link.addEventListener('auxclick',e=>e.preventDefault(),{once:true});
      link.dispatchEvent(new MouseEvent('auxclick',{button:2,cancelable:true}));
      return JSON.parse(new URLSearchParams(link.hash.slice(1)).get('atlas'));
    });
  }
  try {
    await page.goto(origin+'/index.html#atlas='+encodeURIComponent(JSON.stringify(route)));
    await page.locator(moon).click();
    const before = await selection();
    assert.deepEqual(before.slice(1,6),[7,'sirius',null,'sirius-3','sir3-iii']);
    assert.match((await shot('selected')).label,/Canis III/);
    await page.keyboard.press('4');
    await page.locator('.flight-mode').first().waitFor();
    const first = await shot('orbit');
    assert.equal(first.mode,'orbit');
    assert.match(first.label,/Canis III.*近轨/);
    assert.match(first.camera,/第一视角/);
    await page.keyboard.press('v');
    await page.waitForFunction(()=>document.querySelector('#mission-meta').textContent.includes('霜珠星舰追尾'));
    assert.match((await shot('chase')).camera,/霜珠星舰追尾/);
    await page.keyboard.press('x');
    await page.locator('.solar-mode').first().waitFor();
    const after = await selection();
    assert.deepEqual(after,before);
    report.returnTuple = after;
    const back = await shot('returned');
    assert.equal(back.mode,'solar');
    assert.match(back.label,/Canis III/);
    assert.deepEqual(meta.failures,[]);
    report.result = 'PASS';
  } catch (err) {
    report.result = 'FAIL';
    await page.screenshot({path:resolve(out,'native-error.png'),timeout:10000}).catch(()=>{});
    console.log(JSON.stringify(report));
    throw err;
  } finally {
    await writeFile(resolve(out,'native.json'),JSON.stringify(report,null,2)+'\n');
  }
});
