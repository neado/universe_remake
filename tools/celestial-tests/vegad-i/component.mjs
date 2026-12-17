// Run against the exact standalone build preserved beside the screenshots.
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { openPage, sha256 } from './browser.mjs';
import { stations, illuminated } from '../../../src/celestial-observers/vegad-i/terrain.js';
const dir=resolve(process.argv[2]??'docs/celestial/vegad-i/evidence');
const file=join(dir,'vegad-i.html');
const { browser, page, errors }=await openPage();
const report={type:'component',build:await sha256(file),browser:browser.version(),frames:[],tests:[]};
const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
const at = sel=>page.locator(sel);
const expectText = async (sel,pattern)=>assert.match(await at(sel).textContent(),pattern,sel);
const enter=async()=>{
  await at('body>button').click();
  await at('[data-ready=true]').waitFor({timeout:16000});
  await page.evaluate(()=>document.fonts.ready);
};
try{
  await page.goto(pathToFileURL(file).href);
  await enter();
  await at('#guide').click();
  await expectText('dialog',/观测.*|碎屑盘/);
  await page.keyboard.press('Escape');
  await at('dialog').waitFor({state:'hidden'});
  report.tests.push('science / simulation boundaries, dismiss without leaving');
  report.gpu=await at('canvas').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2');
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  });
  for(const [i,s] of stations.entries()){
    await at('[data-site="'+i+'"]').click();
    await page.mouse.move(12,12);
    await frame();
    assert.equal(await at('h1').textContent(),s.title);
    assert.equal(await at('#phase').inputValue(),String(s.phase));
    await expectText('#light',new RegExp(Math.round(illuminated(s.phase)*100)+'%'));
    const name='0'+(i+1)+'-field.png';
    await page.screenshot({path:join(dir,name)});
    report.frames.push({name,title:s.title,phase:s.phase,lon:s.lon,lat:s.lat,zoom:s.zoom,sha256:await sha256(join(dir,name))});
    await at('#sample').click();
    await at('#sample').click();
    await expectText('#hint',/30°/);
    await at('#phase').press(s.phase<90?'End':'Home');
    await at('#sample').click();
    const saved=JSON.parse(await at('main').getAttribute('data-sample'));
    assert.equal(saved.station,i);
    assert.ok(Math.abs(saved.phase-saved.comparison)>=30);
    await expectText('#hint',/已对照/);
    await at('#sample').click();
    assert.equal(Number(await at('#phase').inputValue()),saved.phase);
    await at('#sample').click();
    assert.equal(Number(await at('#phase').inputValue()),saved.comparison);
  }
  assert.equal(new Set(report.frames.map(x=>x.sha256)).size,8);
  await expectText('#count',/08 \/ 08/);
  report.tests.push('eight presets, illuminated fraction, two samples >= 30° apart, duplicate rejection, session count');
  await page.keyboard.press('1');
  await at('#again').click();
  await at('#sample').click();
  const c=at('.coordinates'), before=await c.textContent();
  await page.mouse.move(830,320);
  await page.mouse.down(); await page.mouse.move(920,440,{steps:8}); await page.mouse.up();
  assert.notEqual(await c.textContent(),before);
  await expectText('#sample',/返回机位/);
  await at('#sample').click();
  assert.equal(await c.textContent(),before);
  await page.mouse.move(870,350);
  await page.mouse.wheel(0,-200);await frame();await expectText('#zoom',/1\.4/);
  await at('#reset').click();
  await expectText('#zoom',/1\.0/);
  await at('canvas').press('ArrowUp');
  assert.notEqual(await c.textContent(),before);
  await page.keyboard.press('Escape');
  assert.equal(await at('canvas').count(),0);
  await enter();
  await expectText('#count',/00 \/ 08/);
  report.tests.push('rotation, original camera recovery, wheel zoom, reset, keyboard, Escape and clean re-entry');
  for(const [width,height] of [[390,844],[844,390]]){
    await page.setViewportSize({width,height});
    await at('[data-site="6"]').tap();
    await at('#plus').tap();
    await frame();
    await expectText('h1',/七珠/);
    await expectText('#zoom',/5\.2/);
    for(const target of ['.exit','#light','#phase','#sample','#plus','#reset','[data-site="7"]']){
      const r=await at(target).boundingBox();
      assert.ok(r&&r.x>=0&&r.y>=0&&r.x+r.width<=width+1&&r.y+r.height<=height+1,target);
    }
    if(process.env.LAYOUT_OUT)await page.screenshot({path:join(process.env.LAYOUT_OUT,'layout-'+width+'.png')});
  }
  await at('.exit').tap();
  await at('body>button').waitFor({state:'visible'});
  report.tests.push('simulated touch portrait/landscape: preset, zoom, control bounds, exit');
  await at('body>button').click();
  await at('.exit').click();
  await at('body>button').waitFor({state:'visible'});
  report.tests.push('close during initialisation / immediate exit');
  assert.deepEqual(errors,[]);
  report.ok=true;
} finally {
  await browser.close();
  report.errors=errors;
  await writeFile(join(dir,'component.json'),JSON.stringify(report,null,2)+'\n');
  console.log(report.tests,errors);
}
