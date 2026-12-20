import assert from 'node:assert/strict';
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

const cases = {'vela-ice':['vela-pulsar','vela-icegiant',[8,32,59,86]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const {createHash}=await import('node:crypto');
const productSHA=createHash('sha256').update(await readFile(resolve(buildRoot,'dist/explore/atlas-explore.html'))).digest('hex');
const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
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
   const choice=p.locator('button.colony-item[data-body-id="'+target+'"] strong');
   for(let j=0;j<3&&!await choice.isVisible();j++){
    await p.waitForTimeout(450);if(await choice.isVisible())break;
    const menu=p.locator('#btn-colony');if(j>0||!await menu.isVisible()){await p.keyboard.press('1');await p.waitForTimeout(500)}
    if(!await choice.isVisible()){if(await menu.isVisible())await menu.click();else await p.keyboard.press('Shift+g');}
    await p.waitForTimeout(550);
   }await choice.waitFor({state:'visible',timeout:15000});await choice.click();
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
 const client=await p.context().newCDPSession(p);const take=async(file)=>writeFile(file,Buffer.from((await client.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data,'base64'));
 async function shot(name) {
  const file=out+'/'+name+'.png';
  await take(file);console.log('saved',name);
  return file;
 }
 try {
  const entryUrl=pathToFileURL(resolve(buildRoot,'dist/explore/atlas-explore.html'));
  entryUrl.searchParams.set('system',sys);
  await p.goto(entryUrl.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:250});
  if(process.env.ICE_MATCH_EPOCH){
    // The game exposes its own orbital-time control. Prepare identical catalog
    // epoch for cross-build art references only. Do not use this as route proof.
    for(let j=0;j<4 && (await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().timeScale))!==0;j++) await p.keyboard.press('t');
    const st=await p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__;return api.loadSystemImmediate("vela-pulsar")});
    assert.equal(st.timeScale,0);await p.waitForTimeout(900);
  }
  await select(id);
  await selector('launch').waitFor();
  const defaultOnArrival=await read();assert.equal(Number(defaultOnArrival.mode),0);assert(process.env.ICE_OLD_REFERENCE?defaultOnArrival.measured?.stock:defaultOnArrival.measured?.arcs>0,'default needs physical model before pressing G');
  assert.equal((await scene()).active,true);if(!process.env.ICE_OLD_REFERENCE)assert.equal(defaultOnArrival.measured.stockVents,3,'all stock vents and their descendants must traverse');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  let frames=[];
  // Old comparison is a separate frozen product: same HUD, trajectory,
  // viewport, and preset, with the original stock globe restored.
  if(process.env.ICE_OLD_REFERENCE||process.env.ICE_PREVIEW){
    const comp=[];for(const phase of phases){await setPhase(phase);const state=await read();await shot('old-'+phase);const status=await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus());comp.push({phase,camera:state.camera,mode:state.mode,route:state.route,quality:status.qualityMode,timeScale:status.timeScale,productSHA});}
    await writeFile(out+'/matched-old.json',JSON.stringify(comp,null,2));return;
  }
  if(process.env.ICE_ROUTE_FROM){const data=JSON.parse(await readFile(resolve(process.env.ICE_ROUTE_FROM,'vela-ice/capture-state.json'),'utf8'));assert.equal(data.productSHA,productSHA);assert.equal(data.frames.length,phases.length);frames=data.frames;await setPhase(59);await selector('compare').click();await settled();await p.keyboard.press('g');assert.equal((await read()).measured.mode,0);await p.keyboard.press('g');await selector('compare').waitFor();}
  else   for (const phase of phases) {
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
   const control=out+'/'+phase+'-restored.png'; await take(control);
   const diff={}; frames.push({phase,before,after,restore,pathA,pathB,control,flightA:poseA.flight,flightB:poseB.flight});
   console.log(JSON.stringify({id,phase,mode:after.mode,ref:after.measured.arcs}));
   await selector('compare').click();
   await p.keyboard.press('g');
   const closed=await read();assert.equal(closed.measured.mode,0);assert(closed.measured.arcs>0);frames.at(-1).closed=closed;
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  const reset=await read();await writeFile(out+'/capture-state.json',JSON.stringify({productSHA,entry,frames,reset},null,2));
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
  await select(neighbor);
  await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,neighbor);
  await p.waitForTimeout(400);
  const nonTarget=await read();
  assert.notEqual(nonTarget.route,'deep-approach:'+id);assert(!nonTarget.measured?.arcs);assert.equal((await scene()).id,neighbor);
  await p.keyboard.press('Escape');
  await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  await select(id);await selector('launch').waitFor();
  const reentered=await read();assert.equal(reentered.route,'deep-approach:'+id);assert.equal(reentered.measured.mode,0);assert(reentered.measured.arcs>0);
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  assert.equal(errors.length,0,errors.join('\n'));
  const result={id,sys,defaultOnArrival,productSHA,entry,frames,reset,flight0,flight1,manual0,manual1,manualKey,autoDisplacement,manualDisplacement:motion(manual0,manual1),exit,neighbor,nonTarget,reentered,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
