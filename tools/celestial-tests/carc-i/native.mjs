import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { lab, out, hash, record } from './lab.mjs';

// Launch ONLY a separately built, untouched atlas/development root, no injections.
const root=resolve(process.argv[2]||'dist');
const signatures=[];
for(const name of (await readdir(root,{recursive:true,withFileTypes:true}))
  .filter(file=>file.isFile()).map(file=>resolve(file.parentPath,file.name).slice(root.length+1)).sort()) {
  signatures.push(hash(await readFile(resolve(root,name)))+'  ./'+name);
}
const manifest=signatures.join('\n')+'\n';
assert.ok(signatures.includes('7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550  ./app.js'),
  'Not the frozen baseline. Integrated testing is a separate run.');
await lab(root,async({page,origin,meta,capture})=>{
  const states=[];
  const title=()=>page.locator('#location').textContent();
  const step=async (state,name)=>{
    const img=name ? await capture(name):{};
    states.push({state,location:await title(),camera:await page.locator('#mission-meta').textContent(),
      mode:await page.locator('[data-view][aria-pressed=true]').first().getAttribute('data-view'),...img});
    console.log(states.at(-1));
  };
  const selected=async()=>{
    await page.locator('#app.solar-mode').waitFor();
    for(const key of ['system-branch="carina"','system-planet="carina-c"','moon="carc-i"']) {
      await page.locator('[data-'+key+'][aria-pressed="true"]').waitFor({state:'attached'});
    }
    assert.match(await title(),/Keel I/);
    assert.match(await page.locator('[data-action="enter-surface"]').textContent(),/登陆 Keel I/);
  };
  const orbit=async()=>{
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(()=>document.querySelector('#location')?.textContent.includes('Keel I'));
    assert.match(await title(),/Keel I.*近轨/);
  };
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('#boot-splash').waitFor({state:'hidden'});
  await page.keyboard.press('Escape');
  await page.locator('#voyage-open').click();
  await page.locator('#voyage-query').fill('carc-i');
  const result=page.locator('#voyage-results button[title^="Keel I · Carina c"]');
  await result.click();
  await selected();
  const start=await title();
  await step('catalog');
  await page.locator('[data-view="orbit"]').click();
  await orbit();
  await step('enter','09-native-orbit.png');
  assert.match(states.at(-1).camera,/第一视角/);
  await page.keyboard.press('v');
  await page.waitForFunction(()=>document.querySelector('#mission-meta')?.textContent.includes('霜珠星舰追尾'));
  await step('chase','10-native-chase.png');
  await page.keyboard.press('x');
  await selected();
  assert.equal(await title(),start);
  await step('exit','11-native-return.png');
  await page.keyboard.press('4');
  await orbit();
  await step('re-enter');
  await page.keyboard.press('x');
  await selected();
  assert.equal(await title(),start);
  await step('exit-again');
  assert.deepEqual(meta.errors,[]);
  await writeFile(resolve(out,'native-build.sha256'),manifest);
  await record('native.json',{kind:'旧版原生基线',source:'798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc',
    route:'atlas-orbit:carc-i',navigation:'moon:carina:carc-i',candidateIntegrated:false,manifest:hash(manifest),states,...meta});
});
