import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
async function launch() {
  const sp=require('@sparticuz/chromium'), {chromium}=require('playwright');
  const args=sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x));
  return chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROME_BIN || await sp.executablePath(),args:[...args,'--enable-unsafe-swiftshader']});
}

const cases = {'arr-comet':['arrakis-dune','arr-gas',[26,39,52,65,78]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1200,height:760},deviceScaleFactor:1});
 p.setDefaultTimeout(90000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(id,'pageerror',String(e));});
 p.on('console',m=>{ if (m.type()==='error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) errors.push(m.text()); });
 const read=()=>p.locator('[data-native-flight]').evaluate(el=>({
  route:el.dataset.route, mode:el.dataset.mode, phase:el.dataset.phase,
  active:document.activeElement?.dataset.nativeFlightAction || document.activeElement?.id,
  camera:el.dataset.heldCamera ? JSON.parse(el.dataset.heldCamera) : null,
  measured:el.dataset.rendererState ? JSON.parse(el.dataset.rendererState):null,
  status:el.hidden?'hidden':el.querySelector('output').textContent,
 }));
 const scene=()=>p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus();return {
  sys:s.systemId,id:s.lockedWonderId,active:s.activeDiveActive,flight:api.getFlightVector(),cam:s.cameraMode,
 }});
 const selector=act=>p.locator('[data-native-flight-action="'+act+'"]');
 const settled=()=>p.waitForTimeout(550);
 async function select(target) {
   await p.keyboard.press('g');
   await p.locator('button.colony-item[data-body-id="'+target+'"] strong').click();
   await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,target);
 }
 async function setPhase(value) {
   const slider=selector('scrub');
   if ((await p.locator('[data-native-flight]').getAttribute('data-held'))!=='true') { await selector('hold').click(); await p.waitForFunction(()=>document.querySelector('[data-native-flight]')?.dataset.held==='true'); }
   await slider.press('Home');await slider.press('ArrowRight');await slider.press('Home');
   const box=await slider.boundingBox();
   assert(box&&box.width>35);
   await slider.click({position:{x:8+(box.width-16)*value/98,y:box.height/2}});
   const got=Number(await slider.inputValue());
   const delta=value-got;
   for(let i=0;i<Math.abs(delta);i++) await slider.press(delta<0?'ArrowLeft':'ArrowRight');
   await p.waitForFunction(v=>{
     const e=document.querySelector('[data-native-flight]');
     return e?.dataset.held === 'true' && Math.abs(Number(e.dataset.phase)-v/100)<0.00001;
   },value,{polling:100,timeout:30000});
   assert.equal(Number(await slider.inputValue()),value);
   await settled();
 }
 async function shot(name) {
  const file=out+'/'+name+'.png';
  await p.screenshot({path:file,timeout:90000});
  return file;
 }
 try {
  const entryUrl=pathToFileURL(resolve(buildRoot,'dist/explore/atlas-explore.html'));
  entryUrl.searchParams.set('system',sys);
  entryUrl.searchParams.set('quality','perf');
  // Public orbit-time setting; set on API availability before its next animation frame
  // for the two isolated builds. The native camera route still runs at normal speed.
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__ATLAS_EXPLORE__',{configurable:true,get:()=>api,set:value=>{api=value;api.setTimeScale(0);}});});
  await p.goto(entryUrl.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:250});
  await select(id);
  await selector('launch').waitFor();
  assert.equal((await scene()).active,true);
  const defaultFrame=await read();assert.equal(defaultFrame.mode,'0');await shot('default-entry');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const root=(await cdp.send('DOM.getDocument')).root.nodeId;
  const node=(await cdp.send('DOM.querySelector',{nodeId:root,selector:'[data-native-flight] output'})).nodeId;
  const fonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId:node})).fonts;
  assert(fonts.some(f=>/CJK/i.test(f.familyName)&&f.glyphCount>0),'Chinese font absent: '+JSON.stringify(fonts));await cdp.detach();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);

  const pause=selector('hold');
  const frames=[];
  for (const phase of (legacy?[10,31,52]:[10,31,52,72,88])) {
    await setPhase(phase); await p.waitForTimeout(500);
    const before=await read(); const pathA=await shot(phase+'-a');
    if(legacy){frames.push({phase,before});continue;}
    await selector('compare').click(); await settled();const after=await read();
    assert(after.measured.outerFront>before.measured.outerFront && after.measured.outerColumn<before.measured.outerColumn);
    assert.deepEqual(before.camera,after.camera);
    await shot(phase+'-b'); await selector('compare').click();await settled();
    await shot(phase+'-restored');
    const restored=await read();assert.deepEqual(before.camera,restored.camera);
    frames.push({phase,before,after,restored});
  }
  await setPhase(10);const perf=await p.evaluate(async()=>{const t=[];for(let i=0;i<30;i++)t.push(await new Promise(requestAnimationFrame));return t.slice(1).map((v,i)=>v-t[i]);});
  await writeFile(out+'/frames.json',JSON.stringify({frames,perf,errors,entry,fonts,defaultFrame,quality:'perf',exposure:1,defaultModeMounted:defaultFrame.measured?.mode===0},null,2));
  assert.equal(errors.length,0);
  if(legacy)return;
  await setPhase(4);const rec=[];
  const stream=await p.context().newCDPSession(p);await mkdir(out+'/flight',{recursive:true});
  const pending=[];stream.on('Page.screencastFrame',async ev=>{await stream.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{});if(rec.length>=90)return;const i=rec.length;rec.push(ev.metadata.timestamp);
    pending.push(writeFile(out+'/flight/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(ev.data,'base64')));});
  await stream.send('Page.startScreencast',{format:'jpeg',quality:78,maxWidth:900,maxHeight:570,everyNthFrame:3});
  await pause.click();
  const traj=await p.evaluate(async()=>{const list=[];let last=performance.now();const end=last+100000;
   while(performance.now()<end&&list.length<400){const tm=await new Promise(requestAnimationFrame),api=window.__ATLAS_EXPLORE__,e=document.querySelector('[data-native-flight]');
    const phase=Number(e.dataset.phase);list.push({dt:tm-last,phase,time:tm,position:api.getFlightVector().position});
    last=tm;if(phase>.87)break;}return list;});
  await stream.send('Page.stopScreencast');await Promise.all(pending);await stream.detach();
  await writeFile(out+'/flight.json',JSON.stringify({traj,frameTimes:rec},null,2));assert(traj.at(-1).phase>.82,'flight did not advance');
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  await p.locator('[data-native-flight]').waitFor({state:'hidden'});await p.waitForFunction(()=>document.activeElement?.id==='explore-canvas',null,{timeout:12000});const exit=await read();assert.equal(exit.active,'explore-canvas');
  await writeFile(out+'/esc.json',JSON.stringify(exit));assert.equal(errors.length,0,errors.join(';'));
 } finally {await p.close();}
}
const legacy=process.argv[4]==='legacy';
try {await run('arr-comet');} finally{await b.close();}
