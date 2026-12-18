import assert from 'node:assert/strict';
import {mkdirSync,openSync,closeSync,unlinkSync,existsSync} from 'node:fs';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
async function launch() {
  const sp=require('@sparticuz/chromium'), {chromium}=require('playwright-core');
  const args=sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x));
  return chromium.launch({headless:true,executablePath:await sp.executablePath(),args:[...args,'--enable-unsafe-swiftshader']});
}

const cases = {'vela-icegiant':['vela-pulsar','vela-toxic',[8,32,59,86]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

// Do not race a second capture process against the same evidence directory.
mkdirSync(saveRoot,{recursive:true});const lock=resolve(saveRoot,'.capture-in-progress');
if(existsSync(resolve(saveRoot,'.superseded'))||existsSync(resolve(saveRoot,'vela-icegiant','trial.json')))process.exit(0);
try{closeSync(openSync(lock,'wx'));}catch(e){if(e.code==='EEXIST')process.exit(0);throw e;}
process.once('exit',()=>{try{unlinkSync(lock)}catch{}});
const {createHash}=await import('node:crypto');
const productSHA=createHash('sha256').update(await readFile(resolve(buildRoot,'dist/explore/atlas-explore.html'))).digest('hex');
const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
 p.setDefaultTimeout(25000);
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
   const item=p.locator('button.colony-item[data-body-id="'+target+'"] strong');if(!await item.isVisible())await p.keyboard.press('g');
   await item.click();
   await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,target);
 }
 async function setPhase(value) {
   const slider=selector('scrub');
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
  if(process.env.VELA_MATCH_EPOCH){
    // The game exposes its own orbital-time control. Prepare identical catalog
    // epoch for cross-build art references only. Do not use this as route proof.
    for(let j=0;j<4 && (await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().timeScale))!==0;j++) await p.keyboard.press('t');
    const st=await p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__;return api.loadSystemImmediate("vela-pulsar")});
    assert.equal(st.timeScale,0);await p.waitForTimeout(900);
  }
  await select(id);
  await selector('launch').waitFor();
  const defaultOnArrival=await read();assert.equal(Number(defaultOnArrival.mode),0);assert(process.env.VELA_OLD_REFERENCE || (defaultOnArrival.measured?.physicalLayer && defaultOnArrival.measured.ridges===8),'default needs physical model before pressing G');
  assert.equal((await scene()).active,true);
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  const frames=[];
  // Old comparison is a separate frozen product: same HUD, trajectory,
  // viewport, and preset, with the original globe material and stock shell restored.
  if(process.env.VELA_OLD_REFERENCE){
    const comp=[];for(const phase of phases){await setPhase(phase);const state=await read();await shot('old-'+phase);const status=await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus());comp.push({phase,camera:state.camera,mode:state.mode,route:state.route,quality:status.qualityMode,timeScale:status.timeScale,productSHA});}
    await writeFile(out+'/matched-old.json',JSON.stringify(comp,null,2));return;
  }
  if(process.env.VELA_CONTINUOUS){
    await setPhase(35);
    const client=await p.context().newCDPSession(p);const samples=[];
    await mkdir(out+'/sequence',{recursive:true});
    const writes=[];
    client.on('Page.screencastFrame',e=>{const k=samples.length;samples.push({file:'f'+k+'.jpg',t:e.metadata.timestamp});writes.push(writeFile(out+'/sequence/f'+k+'.jpg',Buffer.from(e.data,'base64')));void client.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
    await client.send('Page.startScreencast',{format:'jpeg',quality:84,maxWidth:1120,maxHeight:630,everyNthFrame:1});
    await selector('hold').click();const v0=await scene();const first=await read();
    await p.waitForFunction(()=>Number(document.querySelector('[data-native-flight]').dataset.phase)>.49,null,{polling:150,timeout:140000});
    const v1=await scene(),last=await read();await client.send('Page.stopScreencast');await Promise.all(writes);
    const abs=out+'/sequence/';const concat=samples.map((z,i)=>"file '"+abs+z.file+"'\n"+"duration "+(i+1<samples.length?Math.max(.001,samples[i+1].t-z.t):.04)).join('\n');
    await writeFile(out+'/concat.txt',concat+"\n");
    assert(samples.length>=8&&v0.active&&v1.active);
    await writeFile(out+'/continuous.json',JSON.stringify({samples,first,last,v0,v1,errors,defaultOnArrival,productSHA},null,2));return;
  }
  for (const phase of phases) {
   await setPhase(phase);
   const poseA=await scene(), before=await read();
   const pathA=await shot(`${phase}-a`);
   await selector('compare').click();
   await settled();
   const poseB=await scene(), after=await read();
   const pathB=await shot(`${phase}-b`);
   assert.notEqual(before.mode,after.mode);
   assert.equal(before.phase,after.phase);
   assert(before.camera?.length===8 && after.camera?.length===8,'record actual held camera');
   assert.deepEqual(before.camera,after.camera,'same real camera transform before/after');
   await selector('compare').click();await settled();
   const restore=await read();assert.deepEqual(before.camera,restore.camera);
   const control=out+'/'+phase+'-restored.png'; await p.screenshot({path:control,animations:'disabled'});
   const diff={}; frames.push({phase,before,after,restore,pathA,pathB,control,flightA:poseA.flight,flightB:poseB.flight});
   console.log(JSON.stringify({id,phase,mode:after.mode,ref:after.measured.cloudReliefRatio}));
   await selector('compare').click();await p.keyboard.press('g');
   const hidden=await read();assert.equal(Number(hidden.mode),0);assert.equal(hidden.measured?.physicalLayer,true,'main scene must survive closing G');
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  const reset=await read();await writeFile(out+'/capture-state.json',JSON.stringify({entry,frames,reset},null,2));
  const flight0=await scene();
  // A held render costs several software frames. Wait for a real flight-vector sample;
  // rendering time is not a substitute for displacement. Retain a zero autoplay
  // reading when the camera, not the player craft, is moved at this sample.
  await p.waitForFunction(pos=>{const a=window.__ATLAS_EXPLORE__.getFlightVector().position;return Math.hypot(...a.map((v,i)=>v-pos[i]))>.03},flight0.flight.position,{timeout:7000,polling:200}).catch(()=>{});
  const flight1=await scene();
  const motion=(a,b)=>Math.hypot(...a.flight.position.map((x,i)=>x-b.flight.position[i]));
  const autoDisplacement=motion(flight0,flight1);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive===false);
  await p.locator("[data-native-flight]").waitFor({state:"hidden"});
  const exit=await read();
  assert.equal(exit.active,'explore-canvas');
  const manual0=await scene();
  // Give the post-dive transition time to release control at low frame rates.
  await p.waitForTimeout(1250);
  let manual1=await scene(), manualKey=null;
  for (const key of ['w','d']) {
    const start=await scene();
    await p.keyboard.down(key);
    try {
      await p.waitForFunction(pos=>{
        const now=window.__ATLAS_EXPLORE__.getFlightVector().position;
        return Math.hypot(...now.map((x,i)=>x-pos[i]))>.1;
      },start.flight.position,{timeout:10000,polling:100});
      manualKey=key;
    } catch {} finally { await p.keyboard.up(key); }
    manual1=await scene();
    if (manualKey) break;
  }
  assert(manualKey && motion(manual0,manual1)>0.03,'pilot input did not move ship after takeover');
  await p.keyboard.press('g');
  const allowed=await p.locator('button.colony-item').evaluateAll(els=>els.map(el=>el.dataset.bodyId));
  const neighbor=allowed.includes(suggestedNeighbor)?suggestedNeighbor:allowed.find(x=>x!==id);
  assert(neighbor);
  await p.locator('button.colony-item[data-body-id="'+neighbor+'"] strong').click();
  await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,neighbor);
  await p.waitForTimeout(400);
  const nonTarget=await read();
  assert(!nonTarget.route && nonTarget.status==='hidden');
  assert.equal(errors.length,0,errors.join('\n'));
  for(let k=0;k<3&&(await scene()).active;k++){await p.keyboard.press('Escape');await p.waitForTimeout(180);}await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);await select(id);await selector('launch').waitFor();const returnVisit=await read();assert(Number(returnVisit.mode)===0&&returnVisit.measured.physicalLayer);await p.keyboard.press('g');await selector('compare').waitFor();assert.equal((await read()).active,'compare');await p.keyboard.press('Escape');
  const result={id,sys,returnVisit,defaultOnArrival,productSHA,entry,frames,reset,flight0,flight1,manual0,manual1,manualKey,autoDisplacement,manualDisplacement:motion(manual0,manual1),exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
