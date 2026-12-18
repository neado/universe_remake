import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import {existsSync} from 'node:fs';
import { createRequire } from 'node:module';
// Production-player replay adapted from the repo's Kepler ice-giant probe.
const require=createRequire(import.meta.url);
async function launch() {
 const {chromium}=require('playwright-core');
 return chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog']});
}
const cases={'arr-belt':['arrakis-dune','arr-desert',[8,35,37,56,83]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

// A durable canceled waiting job must not start a browser after another attempt has completed.
if(existsSync(saveRoot+'.skip-no-launch')){console.error('Canceled capture job; no browser launched.');process.exit(6);}
const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:"zh-CN",reducedMotion:"reduce"});
 // Three's official, read-only inspector observes existing scene and renderer objects.
 await p.addInitScript(()=>{window.__THREE_DEVTOOLS__=new EventTarget();let scenes=[],rend;
 __THREE_DEVTOOLS__.addEventListener('observe',e=>{let o=e.detail;if(o.isScene)scenes.push(o);if(o.isWebGLRenderer||o.toneMappingExposure!==undefined)rend=o;});
 window.inspectBelt=()=>{let layer;for(const s of scenes){layer=s.getObjectByName('arr-belt:quarry-transect');if(layer)break;}return layer?{rotationY:layer.parent.rotation.y,exposure:rend?.toneMappingExposure,site:layer.children[0]?.position.toArray()}:null;};});
 p.setDefaultTimeout(50000);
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
 const settled=()=>p.waitForTimeout(850);
 async function select(target, catalogKey='g') {
   await p.keyboard.press(catalogKey);
   await p.locator('button.colony-item[data-body-id="'+target+'"] strong').click();
   await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,target);
 }
 async function setPhase(value) {
   const slider=selector('scrub');
   if(await p.locator('[data-native-flight]').getAttribute('data-held')!=='true'){
     await selector('hold').click();await p.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='true');
   }
   // Pausing at 7.891% displays 8 even though the timeline is not 0.08000.
   // First generate an actual Home keyboard input before choosing the requested thumb value.
   await slider.press('End');await slider.press('Home');
   await p.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.phase==='0.00000',undefined,{timeout:5000});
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
  await p.screenshot({path:file,animations:'disabled'});
  return file;
 }
 try {
  const entryUrl=pathToFileURL(resolve(buildRoot,'dist/explore/atlas-explore.html'));
  entryUrl.searchParams.set('system',sys);
  await p.goto(entryUrl.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:250});
  await select(id);
  await selector('launch').waitFor();
  assert.equal((await scene()).active,true);
  const arrival=await read();assert.equal(arrival.measured.exposedFaces,0);
  if(process.env.BELT_PASS==='drive'){
    await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
    await p.locator('[data-native-flight]').waitFor({state:'hidden'});
    const raf=n=>p.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)},n);
    const dist=(a,b)=>Math.hypot(...a.flight.position.map((x,i)=>x-b.flight.position[i]));
    await raf(110);const before=await scene();await raf(12);const atDown=await scene();await p.keyboard.down('w');
    let onKey;try{await raf(12);onKey=await scene();}finally{await p.keyboard.up('w');}
    const zeroDelta=dist(before,atDown),keyDelta=dist(atDown,onKey);assert(keyDelta>zeroDelta+.1);
    assert.equal((await read()).active,'explore-canvas');assert(!errors.length);
    await writeFile(out+'/takeover.json',JSON.stringify({before,atDown,onKey,zeroDelta,keyDelta,epochs:'12 native RAF intervals idle vs 12 with W held',focus:(await read()).active,errors}));console.log('W takeover idle→pressed',zeroDelta,keyDelta);return;
  }
  if(process.env.BELT_PASS==='default'){
    const rawDir=out+'/continuous';await mkdir(rawDir,{recursive:true});const stamps=[],writes=[],cdp=await p.context().newCDPSession(p);
    cdp.on('Page.screencastFrame',e=>{const i=stamps.length;stamps.push(e.metadata.timestamp);
      writes.push(writeFile(rawDir+'/'+String(i).padStart(4,'0')+'.jpg',Buffer.from(e.data,'base64')));
      cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:86,maxWidth:960,maxHeight:600,everyNthFrame:1});
    const trace=await p.evaluate(async()=>{const rec=[],t=performance.now();let prev=t,limit=t+200000;
      while(window.__ATLAS_EXPLORE__.getStatus().activeDiveActive&&performance.now()<limit){
       await new Promise(requestAnimationFrame);const now=performance.now(),el=document.querySelector('[data-native-flight]'),state=el.dataset.rendererState;
       rec.push({t:now-t,dt:now-prev,inspection:window.inspectBelt(),mode:el.dataset.mode,site:state?JSON.parse(state).sections[0]?.projected:null});prev=now;
      }return {rec,naturallyExited:!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive};});
    await cdp.send('Page.stopScreencast');await cdp.detach();await Promise.all(writes);
    assert(trace.naturallyExited&&trace.rec.length>20&&stamps.length>15);assert(trace.rec.every(row=>row.mode==='0'||row.mode===''));
    assert(!errors.length,errors.join(';'));await writeFile(out+'/default-route.json',JSON.stringify({trace,stamps,arrival,errors,browser:b.version()}));
    console.log('completed default uninterrupted',trace.rec.length,'samples,',trace.rec.at(-1).t.toFixed(0),'ms,',stamps.length,'recorded frames');return;
  }
  await p.keyboard.press('g');await selector('compare').waitFor();
  // Wait for the real, rotating belt (never assign transforms or time). One native hold lasts
  // for the whole comparison flight, including all its camera scrub settings.
  await selector('hold').focus();await p.waitForFunction(()=>window.inspectBelt()?.rotationY>=-.0025);
  await p.keyboard.press('Enter');await p.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='true');
  const inspection=await p.evaluate(()=>window.inspectBelt());console.log('frozen belt',JSON.stringify(inspection));
  assert.equal(inspection.exposure,1);assert(Math.abs(inspection.rotationY)<.009);
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'hold');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  const frames=[];
  for (const phase of phases) {
   await setPhase(phase);
   console.log('phase held',phase);
   const poseA=await scene(), before=await read();
   await shot(`${phase}-a`);
   await selector('compare').click();
   assert.equal(before.measured.exposedFaces,0);
   await settled();
   const poseB=await scene(), after=await read();
   await shot(`${phase}-b`);
   assert.notEqual(before.mode,after.mode);assert.equal(after.measured.exposedFaces,10);
   assert.equal(before.phase,after.phase);
   assert(before.camera?.length===8 && after.camera?.length===8,'record actual held camera');
   assert.deepEqual(before.camera,after.camera,'same real camera transform before/after');
   await selector('compare').click();await settled();
   const restore=await read();assert.deepEqual(before.camera,restore.camera);
   await shot(phase+'-restored');
   frames.push({phase,before,after,restore,fileA:phase+'-a.png',fileB:phase+'-b.png',controlFile:phase+'-restored.png',flightA:poseA.flight,flightB:poseB.flight});
   await writeFile(out+'/pairs-in-progress.json',JSON.stringify(frames));
   console.log(JSON.stringify({id,phase,mode:after.mode,exposed:after.measured.exposedFaces}));
  }
  await p.keyboard.press('g');await p.keyboard.press('g');await selector('compare').waitFor();
  const reset=await read();assert.equal(reset.measured.exposedFaces,0);assert.equal(reset.active,'compare');
  const common={arrival,entry,frames,reset,inspection,browser:b.version(),errors};await writeFile(out+'/pairs.json',JSON.stringify(common));
  if(process.env.BELT_PASS==='control')return;
  await p.keyboard.press('Escape');await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive===false);
  await p.locator('[data-native-flight]').waitFor({state:'hidden'});const exit=await read();assert.equal(exit.active,'explore-canvas');
  const motion=(a,b)=>Math.hypot(...a.flight.position.map((x,i)=>x-b.flight.position[i]));
  const manual0=await scene();
  // Give the post-dive transition time to release control at low frame rates.
  await p.evaluate(async()=>{for(let i=0;i<110;i++)await new Promise(requestAnimationFrame)});
  let manual1=await scene(), manualKey=null;
  for (const key of ['w','d']) {
    const start=await scene();
    await p.keyboard.down(key);
    try {
      await p.waitForFunction(pos=>{
        const now=window.__ATLAS_EXPLORE__.getFlightVector().position;
        return Math.hypot(...now.map((x,i)=>x-pos[i]))>.1;
      },start.flight.position,{timeout:9000,polling:100});
      manualKey=key;
    } catch {} finally { await p.keyboard.up(key); }
    manual1=await scene();
    if (manualKey) break;
  }
  console.log('free-pilot input',manualKey,motion(manual0,manual1));
  assert(manualKey && motion(manual0,manual1)>0.03,'pilot input did not move ship after takeover');
  await p.keyboard.press('g');
  const allowed=await p.locator('button.colony-item').evaluateAll(els=>els.map(el=>el.dataset.bodyId));
  const neighbor=allowed.includes(suggestedNeighbor)?suggestedNeighbor:allowed.find(x=>x!==id);
  assert(neighbor);
  await p.locator('button.colony-item[data-body-id="'+neighbor+'"] strong').click();
  await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,neighbor);
  // Non-native neighbor hides the entire guide toolbar in cinematic mode.
  // Check the route itself, then actually leave its dive before using the guide.
  await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t && !document.querySelector('[data-native-flight]').dataset.route,neighbor);
  console.log('entered neighbor',neighbor);const nonTarget=await read();
  assert.equal(neighbor,suggestedNeighbor);
  assert(!nonTarget.route && nonTarget.status==='hidden');
  assert.equal(errors.length,0,errors.join('\n'));
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive===false);
  const guide=p.locator('.colony-panel');
  const targetLink=p.locator('button.colony-item[data-body-id="arr-belt"] strong');
  await p.waitForFunction(()=>!document.body.classList.contains('is-cinematic-dive'),undefined,{timeout:12000});
  if(!(await targetLink.isVisible())) await p.keyboard.press('g');
  await targetLink.waitFor({state:'visible',timeout:12000});
  await p.locator('button.colony-item[data-body-id="arr-belt"] strong').click();
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId==='arr-belt');
  await selector('launch').waitFor();
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const returned=await read();assert.equal(returned.route,'deep-approach:'+id);assert.equal(returned.measured.exposedFaces,0);assert.equal(returned.active,'compare');
  await selector('exit').click();
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive===false);
  await p.locator('[data-native-flight]').waitFor({state:'hidden'});
  const buttonExit=await read();assert.equal(buttonExit.active,'explore-canvas');
  assert.equal(errors.length,0);
  const result={...common,returned,buttonExit,id,sys,manual0,manual1,manualKey,exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } catch (error){try{await p.screenshot({path:out+'/debug.png',timeout:5000});}catch{} console.error('last scene',await scene().catch(()=>null),'last HUD',await read().catch(()=>null),'errors',errors);throw error;} finally {await p.close();}
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
