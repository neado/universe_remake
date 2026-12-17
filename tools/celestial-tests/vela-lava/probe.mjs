import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
// Player controls drive navigation, the scene status API and HUD telemetry are read-only.
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve,basename } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
async function launch() {
  const sp=require('@sparticuz/chromium'), {chromium}=require('playwright-core');
  const args=sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x));
  return chromium.launch({headless:true,executablePath:(process.env.BROWSER_EXECUTABLE || await sp.executablePath()),args:[...args,'--enable-unsafe-swiftshader']});
}

const cases = {'vela-lava':['vela-pulsar','vela-toxic',[9,30,56,84]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1200,height:760},deviceScaleFactor:1});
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
   await p.keyboard.press('g');
   await p.locator('button.colony-item[data-body-id="'+target+'"] strong').click();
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
 async function rendered(mode) {
   // HUD samples a real Mesh.onAfterRender at 0.2 simulated seconds, not on click.
   await p.waitForFunction(m=>{const s=JSON.parse(document.querySelector('[data-native-flight]').dataset.rendererState||'null');return s?.mode===m && s?.drawnMode===m && s.draws>0;},mode,{polling:200,timeout:60000});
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
   await rendered(0);
   const poseA=await scene(), before=await read();
   console.log(id,'capture A',phase,JSON.stringify(before));const pathA=await shot(`${phase}-a`);
   await selector('compare').click();
   
   await settled();
   await rendered(1);
   const poseB=await scene(), after=await read();
   const pathB=await shot(`${phase}-b`);
   assert.equal(before.measured.drawnMode,0); assert.equal(after.measured.drawnMode,1); assert(after.measured.draws>before.measured.draws); assert.notEqual(before.mode,after.mode);
   assert.equal(before.phase,after.phase);
   assert(before.camera?.length===8 && after.camera?.length===8,'record actual held camera');
   assert.deepEqual(before.camera,after.camera,'same real camera transform before/after');
   await selector('compare').click();await settled();
   await rendered(0);
   const restore=await read();assert.equal(restore.measured.drawnMode,0);assert.deepEqual(before.camera,restore.camera);
   const control=out+'/'+phase+'-restored.png'; await p.screenshot({path:control,animations:'disabled'});
   frames.push({phase,before,after,restore,pathA:basename(pathA),pathB:basename(pathB),control:basename(control),flightA:poseA.flight,flightB:poseB.flight});
   console.log(JSON.stringify({id,phase,mode:after.mode,openingFactor:after.measured.apertureFactor}));
   await p.keyboard.press('g');
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  const reset=await read();
  const flight0=await scene();
  await p.waitForTimeout(800);
  const flight1=await scene();
  const motion=(a,b)=>Math.hypot(...a.flight.position.map((x,i)=>x-b.flight.position[i]));
  assert(motion(flight0,flight1)>0.03,'scripted flight did not move');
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
      },start.flight.position,{timeout:2500,polling:100});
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
  assert.notEqual(nonTarget.route,'deep-approach:'+id); assert(!nonTarget.measured || nonTarget.measured.id!==id);
  assert.equal(errors.length,0,errors.join('\n'));
  const result={id,sys,entry,frames,reset,flight0,flight1,manual0,manual1,manualKey,exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
