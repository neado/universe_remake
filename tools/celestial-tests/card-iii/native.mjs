// Native baseline only: no injected script, route override, or candidate observer.
import { strict as assert } from 'node:assert';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { browserRun, hash } from './browser.mjs';

const dir=resolve('dist');
await browserRun({dir, kind:'native', async run({page,base,out,report,shot}) {
  const inputs=[];
  for (const file of (await readdir(dir,{recursive:true})).sort()){
    if(!/\.(js|css|html|glb|wasm)$/.test(file)) continue;
    inputs.push(hash(await readFile(join(dir,file)))+'  '+file);
  }
  await writeFile(join(out,'native-build.sha256'),inputs.join('\n')+'\n');
  report.manifest = hash(await readFile(join(out,'native-build.sha256')));
  const current = () => page.evaluate(()=>({
    view:document.querySelector('[data-view][aria-pressed="true"]')?.dataset.view,
    title:document.querySelector('#location')?.textContent,
    meta:document.querySelector('#mission-meta')?.textContent,
    planet:document.querySelector('[data-system-planet][aria-pressed=true]')?.dataset.systemPlanet,
    moon:document.querySelector('[data-moon][aria-pressed=true]')?.dataset.moon,
  }));
  const selected = async () => {
    await page.locator('#planet-list [data-moon=card-iii][aria-pressed=true]').waitFor({state:'attached'});
    const state=await current();
    assert.equal(state.planet,'carina-d'); assert.equal(state.moon,'card-iii');
    assert.match(state.title,/Argos III/); assert.equal(state.view,'solar');
    return state;
  };
  try {
    await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
    await page.locator('#boot-splash').waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill('card-iii');
    await page.locator('#voyage-results button[title^="Argos III · Carina d"]').click();
    report.selection=await selected();
    console.log('selected',report.selection);
    await page.keyboard.press('4');
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(()=>/Argos III.*近轨/.test(document.querySelector('#location').textContent));
    const a=await current();
    assert.equal(a.view,'orbit'); assert.match(a.meta,/第一视角/);
    await shot('09-native-orbit.png',a);
    await page.keyboard.press('v');
    await page.waitForFunction(()=>/霜珠星舰追尾/.test(document.querySelector('#mission-meta').textContent));
    const b=await current();
    assert.equal(b.view,'orbit'); assert.match(b.title,/Argos III/);
    await shot('10-native-chase.png',b);
    await page.keyboard.press('x');
    await page.locator('#app.solar-mode').waitFor();
    const c=await selected();
    assert.equal(c.title,report.selection.title);
    await shot('11-native-return.png',c);
    await page.keyboard.press('4');
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    report.reentry=await current();
    assert.match(report.reentry.title,/Argos III.*近轨/);
    await page.keyboard.press('x');
    await page.locator('#app.solar-mode').waitFor();
    report.restored=await selected();
  } catch(e) {
    console.error(await current(), (await page.locator('body').innerText()).slice(0,500));
    throw e;
  }
}});
