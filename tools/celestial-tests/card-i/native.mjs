// Run only against the unmodified atlas main build, never the component.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { run, hash, json } from './runner.mjs';

const root = resolve('dist');
const paths = (await readdir(root,{recursive:true,withFileTypes:true}))
  .filter(f=>f.isFile()).map(f=>resolve(f.parentPath,f.name).slice(root.length+1).replaceAll('\\','/')).sort();
const build = {};
for (const file of paths) build[file]=hash(await readFile(resolve(root,file)));
assert.equal(build['app.js'],'7b03ca794b706bc5c22ad38c876a84befbcd355c7231361dfb803ad409b7c550');
await run(root,{width:1120,height:720},async({page,origin,shot,meta})=>{
  const steps = [];
  const route = [1,7,'carina',null,null,null,{zoom:1},'readable','balanced',0,true];
  await page.goto(origin + '/index.html#atlas=' + encodeURIComponent(JSON.stringify(route)));
  await page.locator('[data-moon="card-i"]').click();
  async function check(phase, mode, camera, file) {
    await page.waitForFunction(([mode,camera])=>{
      const label=document.querySelector('#location')?.textContent;
      return document.querySelector('[data-view="'+mode+'"][aria-pressed="true"]') &&
        label?.includes('Argos I') && (mode!=='orbit'||label.includes('近轨')) &&
        (!camera||document.querySelector('#mission-meta').textContent.includes(camera));
    }, [mode,camera]);
    const state=await page.evaluate(()=>({
      label:document.querySelector('#location').textContent,
      camera:document.querySelector('#mission-meta').textContent,
      mode:document.querySelector('[data-view][aria-pressed="true"]').dataset.view,
      moon:document.querySelector('[data-moon][aria-pressed="true"]')?.dataset.moon,
      planet:document.querySelector('[data-system-planet][aria-pressed="true"]')?.dataset.systemPlanet,
      system:document.querySelector('[data-system-branch][aria-pressed="true"]')?.dataset.systemBranch
    }));
    if (mode==='solar') {
      assert.equal(state.system,'carina');
      assert.equal(state.planet,'carina-d');
      assert.equal(state.moon,'card-i');
    }
    if (file) Object.assign(state,await shot(file));
    steps.push({phase,...state});
    console.log(phase,state.label,state.camera);
  }
  await check('select','solar');
  await page.keyboard.press('4');
  await check('enter','orbit','第一视角','09-native-orbit.png');
  await page.keyboard.press('v');
  await check('observe','orbit','星舰追尾','10-native-chase.png');
  await page.keyboard.press('x');
  await check('exit','solar');
  await page.keyboard.press('4');
  await check('re-enter','orbit');
  await page.keyboard.press('x');
  await check('return','solar');
  assert.deepEqual(meta.errors,[]);
  await json('native.json',{label:'旧版原生基线 · 未接入候选组件',route:'atlas-orbit:card-i',
    base:'798d4ae462f350a6040b247c822ddc43273bf79cd1f0c5c7bab2d0443007b3cc',
    ...meta,steps,build,buildSha256:hash(JSON.stringify(build)),result:'PASS'});
});
