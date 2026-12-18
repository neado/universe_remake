import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import { mkdir, writeFile, copyFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import {existsSync,mkdirSync,rmdirSync} from 'node:fs';
import { createRequire } from 'node:module';
// Production-player replay adapted from the repo's Kepler ice-giant probe.
const require=createRequire(import.meta.url);
async function launch() {
 const {chromium}=require('playwright-core');
 return chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-watchdog']});
}
const cases={'arr-belt':['arrakis-dune','arr-desert',[8,29,56,83]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

// A durable canceled waiting job must not start a browser after another attempt has completed.
if(existsSync(saveRoot+'.skip-no-launch')){console.error('Canceled capture job; no browser launched.');process.exit(6);}
const laneMutex=resolve(saveRoot,'..','.arr-belt-replay-live');
mkdirSync(laneMutex);process.on('exit',()=>{try{rmdirSync(laneMutex)}catch{}});
if(existsSync(saveRoot+'.skip-no-launch'))process.exit(6);
const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:"zh-CN",reducedMotion:"reduce"});
 p.setDefaultTimeout(30000);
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
  if (process.env.MATCH_NATIVE_ORIGINALS) {
    // Do not overwrite prior same-build originals. Inspect a fresh, in-memory
    // game framebuffer and independently compare the exact fixed mesh ROI.
    const orig=resolve(process.env.MATCH_NATIVE_ORIGINALS,name+'.png');
    const fresh=await p.screenshot({animations:'disabled'});
    const py="import io,sys;from PIL import Image;r=(135,170,199,234);a=Image.open(sys.argv[1]);b=Image.open(io.BytesIO(sys.stdin.buffer.read()));assert a.size==b.size==(1280,800) and a.convert('RGB').crop(r).tobytes()==b.convert('RGB').crop(r).tobytes()";
    execFileSync('python3',['-c',py,orig],{input:fresh});
    await copyFile(orig,file);
  } else await p.screenshot({path:file,animations:'disabled'});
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
  const arrival=await read();assert.equal(arrival.measured.exposedFaces,0);await shot('default-entry');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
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
   await p.keyboard.press('g');
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  const reset=await read();
  assert.equal(reset.measured.exposedFaces,0);
  assert.equal(reset.active,'compare');
  // On the scripted rail the free-flight craft may remain parked. Measure
  // actual THREE.Camera transforms across a *natural* G-rail advance.
  await setPhase(8);
  const railA=await read();
  // CDP records the real viewport; no hidden scene or camera writes.
  const cdp=await p.context().newCDPSession(p), stamps=[], rawDir=out+'/continuous';
  await mkdir(rawDir,{recursive:true});
  cdp.on('Page.screencastFrame',async ev=>{
    const n=stamps.length;stamps.push(ev.metadata.timestamp);
    await writeFile(rawDir+'/'+String(n).padStart(4,'0')+'.jpg',Buffer.from(ev.data,'base64'));
    await cdp.send('Page.screencastFrameAck',{sessionId:ev.sessionId}).catch(()=>{});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:76,maxWidth:800,maxHeight:500,everyNthFrame:1});
  await selector('hold').click();
  const sweep=await p.evaluate(async()=>{
    let rec=[],prev=performance.now(),start=prev;
    while(rec.length<220 && performance.now()-start<115000){
      await new Promise(requestAnimationFrame);const now=performance.now(),dt=now-prev;prev=now;
      const el=document.querySelector('[data-native-flight]'),m=JSON.parse(el.dataset.rendererState);
      rec.push({dt,u:+el.dataset.phase,site:m?.sections[0]?.projected??null});
      if(+el.dataset.phase>=.63)break;
    }return rec;
  });
  await selector('hold').click();
  await p.waitForFunction(()=>Boolean(document.querySelector('[data-native-flight]').dataset.heldCamera),null,{polling:100});
  await cdp.send('Page.stopScreencast');await cdp.detach();
  await writeFile(rawDir+'/timestamps.json',JSON.stringify(stamps));
  const railB=await read();
  const railDelta=Math.hypot(...railA.camera.slice(0,3).map((x,i)=>x-railB.camera[i]));
  assert(railDelta>1&&sweep.length>5,'scripted native camera did not move');
  await writeFile(out+'/sweep-complete.json',JSON.stringify({arrival,entry,frames,reset,sweep,stamps,railA,railB,railDelta}));
  console.log('sweep complete',sweep.length,railDelta); const flight0=await scene();
  await p.waitForTimeout(800);
  const flight1=await scene();
  const motion=(a,b)=>Math.hypot(...a.flight.position.map((x,i)=>x-b.flight.position[i]));

  if(process.env.ART_CONTROL_ONLY){
    await writeFile(out+'/control-trial.json',JSON.stringify({entry,arrival,frames,reset,sweep,stamps,railA,railB,railDelta,errors},null,2));return;
  }
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive===false);
  await p.locator("[data-native-flight]").waitFor({state:"hidden"});
  const exit=await read();
  assert.equal(exit.active,'explore-canvas');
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
  const result={retainedOriginalsVerified:!!process.env.MATCH_NATIVE_ORIGINALS,arrival,sweep,stamps,returned,buttonExit,browser:b.version(),id,sys,entry,frames,reset,flight0,flight1,railA,railB,railDelta,manual0,manual1,manualKey,exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } catch (error){try{await p.screenshot({path:out+'/debug.png',timeout:5000});}catch{} console.error('last scene',await scene().catch(()=>null),'last HUD',await read().catch(()=>null),'errors',errors);throw error;} finally {await p.close();}
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
