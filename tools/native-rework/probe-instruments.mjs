import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch } from './launch.mjs';

const systems={'bin-icegiant':'cygnus-binary','ori-belt':'ancient-gate','arr-lava':'arrakis-dune',
  'vela-comet':'vela-pulsar','bet-carbon':'betelgeuse-supergiant','kep-gas-moon':'kepler-oceanica'};
const repo=resolve(process.argv[2] || process.cwd());
const dest=resolve(process.argv[3] || 'native-instrument-captures');
const ids=process.argv.length>4?process.argv.slice(4):Object.keys(systems);
const comparePixels=fileURLToPath(new URL('change.py',import.meta.url));
const failures=[];
const b=await launch();
try {
 for (const id of ids) {
  const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  const err=[];
  p.on('pageerror',e=>err.push(String(e)));
  p.on('console',m=>{if(m.type()==='error' && !/ERR_FILE_NOT_FOUND/.test(m.text()))err.push(m.text());});
  p.setDefaultTimeout(30000);
  const modal=p.locator('dialog:modal');
  const control=p.locator('[data-native-flight-action="instrument"]');
  const where=resolve(dest,id); await mkdir(where,{recursive:true});
  let before,after,action,caseReport={};
  const idle=()=>p.waitForTimeout(900);
  const text=(sel)=>modal.locator(sel).innerText();
  const capture=(suffix)=>p.screenshot({type:'png',path:resolve(where,`${id}-${suffix}.png`),animations:'disabled'});
  const choose=(name)=>modal.getByRole('button',{name,exact:true}).click();
  const active=()=>p.evaluate(()=>document.activeElement?.dataset.nativeFlightAction);
  async function pair(reader, operate) {
    await idle();before=await reader();await capture('instrument-before');
    await operate();await idle();after=await reader();await capture('instrument-after');
    assert.notDeepEqual(before,after,'actual instrument control must change its result');
  }
  try {
   const url=pathToFileURL(resolve(repo,'dist/explore/atlas-explore.html'));
   url.searchParams.set('system',systems[id]);
   await p.goto(url.href,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:250});
   await p.keyboard.press('g');
   await p.locator(`button.colony-item[data-body-id="${id}"] strong`).click();
   await control.click(); await modal.waitFor();
   const ship=()=>p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId);
   assert.equal(await ship(),id);
   if(id==='bin-icegiant'){
     action='选穿环机位，点同一个像素取样，再切红光';
     await modal.locator('[data-view="5"]').click();
     const canvas=modal.locator('canvas'); await idle();
     await canvas.click({position:{x:584,y:155}});
     await pair(()=>text('.read'),()=>modal.locator('[data-light="2"]').click());
     caseReport={position:[584,155],station:6};
   }else if(id==='ori-belt'){
     action='同一俯瞰镜头切大块筛选';
     await choose('俯瞰');
     await pair(async()=> (await modal.innerText()).split('\n').filter(s=>/8,?802|782|碎块/.test(s)).slice(-9).join('\n'),()=>choose('大块筛选'));
   }else if(id==='arr-lava'){
     action='同一机位与取样点对比 2 与 4.5 μm，再操作热阈';
     const mode=modal.locator('.modes button');
     await mode.nth(1).click();await idle();
     await modal.locator('canvas').click({position:{x:790,y:473}});
     const read=async()=>({draw:await modal.getAttribute('data-drawn-mode'),point:await text('.aside strong'),
       peak:await text('.peak'),shape:await modal.locator('.curve').getAttribute('d')});
     await pair(read,()=>mode.nth(2).click());
     await mode.nth(3).click();
     const range=modal.locator('input[type=range]').first();
     await range.press('Home');await idle();
     const k0=await text('.value');
     await range.press('End');await idle();
     const k1=await text('.value');
     assert.notEqual(k0,k1);caseReport={thresholds:[k0,k1]};
     await capture('instrument-threshold');
   }else if(id==='vela-comet'){
     action='固定测角仪机位：8U → 12U';
     await modal.locator('[data-view="angle"]').click();
     await pair(async()=> [await text('#angle'),await text('#units')],()=>modal.locator('#range').press('End'));
     assert.match(before[0],/31[.,]6/);assert.match(after[0],/41[.,]3/);
     await modal.locator('#flow').click();await idle();
     await capture('instrument-enhanced-flow');
   }else if(id==='bet-carbon'){
     action='固定近掠站，从反光切热脉再到高程，读取已经渲染的通道';
     const lenses=modal.locator('.lens button');
     await modal.locator('.views button').nth(4).click();
     await lenses.nth(1).click();
     const read=async()=> ({view:await modal.getAttribute('data-rendered-station'),lens:await modal.getAttribute('data-rendered-lens')});
     await pair(read,()=>lenses.nth(2).click());
     assert.equal(before.view,after.view);
     await lenses.nth(3).click();await idle();
     const relief=await read();assert.notEqual(relief.lens,after.lens);caseReport={relief};
     await capture('instrument-relief');
   }else if(id==='kep-gas-moon'){
     action='固定机位相位对照：逆光→侧光，源线投影不变';
     await modal.locator('[data-observer="kep-gas-moon"][data-state="ready"]').waitFor({timeout:90000});
     await modal.locator('[data-index="2"]').click();
     await modal.locator('[data-adjust]').click();
     const read=async()=>({gain:await text('[data-gain]'),phase:await modal.locator('[data-field=phase]').inputValue(),
       trace:await modal.locator('figure path').first().getAttribute('d')});
     await pair(read,()=>modal.locator('[data-light]').click());
     assert.notEqual(before.gain,after.gain);assert.equal(before.trace,after.trace);
   }
   const delta=JSON.parse(execFileSync('python',[comparePixels,
    resolve(where,id+'-instrument-before.png'),resolve(where,id+'-instrument-after.png')],{encoding:'utf8'}));
   assert(delta.pixelsOver16>100,'instrument visual contrast not demonstrated');
   await p.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
   const focus=await active();assert.equal(focus,'instrument');
   assert.equal(await ship(),id);
   await p.keyboard.press('Enter');await modal.waitFor();
   await p.keyboard.press('Escape');await modal.waitFor({state:'hidden'});
   const report={id,route:'deep-approach:'+id,category:'native-instrument',action,before,after,caseReport,
     pixelDelta:delta,focus,errors:err};
   await writeFile(resolve(where,'instrument-trial.json'),JSON.stringify(report,null,2));
   console.log(JSON.stringify({id,ok:!err.length,action,before,after,pixelsOver16:delta.pixelsOver16,focus,errors:err}));
  } catch(e){failures.push(id);console.error(id,e);}
  finally{await p.close();}
 }
} finally {await b.close();}
if(failures.length)process.exitCode=1;
