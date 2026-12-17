import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { views, shadowRatio } from '../../../src/celestial-observers/carc-i/model.mjs';
import { lab, hash, record, out } from './lab.mjs';

await lab(out, async({page,origin,meta,capture})=>{
  const url=origin+'/frozen.html';
  await page.goto(url);
  const root=page.locator('section[data-ready=true]');
  await root.waitFor();
  const canvas=page.locator('canvas'), read=()=>page.evaluate(()=>window.readKeel());
  const frames=[];
  // Sample the rendered canvas, excluding all captions and HTML controls.
  const opticalSample=()=>canvas.evaluate(el=>{
    const proxy=document.createElement('canvas');proxy.width=48;proxy.height=32;
    const c=proxy.getContext('2d');c.drawImage(el,0,0,48,32);
    return [...c.getImageData(0,0,48,32).data].filter((_,i)=>i%4!==3);
  });
  const samples=[];
  let minimumDelta=255;
  for(const [i,v] of views.entries()){
    await page.locator('[data-index="'+i+'"]').click();
    await page.locator('section[data-view="'+v.id+'"]').waitFor();
    assert.deepEqual(await read(),{...v,index:i,closed:false});
    assert.equal(await page.locator('#ratio').textContent(),
      v.alt>0 ? shadowRatio(v.alt).toFixed(2)+' ×':'无直射光');
    const file=await capture('0'+(i+1)+'-'+v.id+'.png');
    const sample=await opticalSample();
    assert.ok(Math.max(...sample)-Math.min(...sample)>90);
    for(const prev of samples) {
      const delta=sample.reduce((a,x,j)=>a+Math.abs(x-prev[j]),0)/sample.length;
      assert.ok(delta>12,'Rendered scenes too similar');
      minimumDelta=Math.min(minimumDelta,delta);
    }
    samples.push(sample);
    frames.push({...file,id:v.id,nameZH:v.name,lon:v.lon,lat:v.lat,zoom:v.zoom,alt:v.alt,az:v.az,mode:v.mode});
    console.log('captured',file.name);
  }
  await canvas.focus();await page.keyboard.press('3');
  assert.equal((await read()).id,'summit');
  await page.locator('#alt').press('End');
  await page.waitForFunction(()=>window.readKeel().alt===90);
  await page.locator('output#ratio').getByText('0.00 ×').or(page.locator('#ratio:text-is("0.00 ×")')).first().waitFor();
  assert.notDeepEqual(await opticalSample(),samples[2]);
  await page.locator('#az').press('Home');assert.equal((await read()).az,0);
  await page.locator('[data-mode="1"]').click();assert.equal((await read()).mode,1);
  await page.locator('[data-command="reset"]').click();assert.equal((await read()).alt,7);
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+240,box.y+220);
  await page.mouse.down();await page.mouse.move(box.x+390,box.y+190,{steps:3});await page.mouse.up();
  const drift=(await read()).lon;
  assert.notEqual(drift,views[2].lon);
  await page.mouse.move(box.x+430,box.y+220);
  await page.mouse.wheel(0,-120);
  await page.waitForFunction(()=>window.readKeel().zoom>3.15);
  assert.equal((await read()).lon,drift);
  await page.locator('[data-command="help"]').click();await page.locator('dialog[open]').waitFor();
  await page.keyboard.press('Escape');await page.locator('dialog').waitFor({state:'hidden'});
  await root.waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#open').waitFor();
  assert.equal(await page.locator('canvas').count(),0);
  assert.equal((await read()).closed,true);
  await page.locator('#open').click();await root.waitFor();assert.equal((await read()).index,0);
  await page.setViewportSize({width:390,height:844});
  await page.locator('[data-index="6"]').click(); assert.equal((await read()).id,'polar');
  const layout=await root.evaluate(el=>({width:el.clientWidth,scrollWidth:el.scrollWidth,
    buttons:[...el.querySelectorAll('button')].filter(b=>b.offsetWidth&&b.scrollWidth>b.clientWidth+2).length}));
  assert.equal(layout.scrollWidth,layout.width);assert.equal(layout.buttons,0);
  await page.locator('[data-command="exit"]').click();await page.locator('#open').waitFor();
  assert.equal(await page.locator('canvas').count(),0);
  assert.deepEqual(meta.errors,[]);
  await record('component.json',{kind:'组件渲染',frozen:hash(await readFile(resolve(out,'frozen.html'))),
    frames,canvasCheck:'48x32 RGB, minimum pairwise mean absolute channel delta (0–255)',
    minimumDelta,verified:['eight views','illumination','zoom','drag/release','mode','reset','Esc closes help first',
      'exit via Esc','remount','390 x 844 CSS viewport only','exit button'],layout,...meta});
  console.log('PASS',minimumDelta,layout);
});
