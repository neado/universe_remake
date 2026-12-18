import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
// Adapted from the repository's Kepler flight replay: inputs only through the
// player HUD. The game API is read only (camera/takeover proof).
const require=createRequire(import.meta.url);
async function launch() {
 const {chromium}=require('playwright');
 assert(process.env.ARR_ICE_CHROMIUM,'provide a separately unpacked, fixed-version Chromium');
 return chromium.launch({headless:true,executablePath:process.env.ARR_ICE_CHROMIUM,
  args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote','--ignore-gpu-blocklist','--enable-webgl','--disable-dev-shm-usage','--lang=zh-CN','--font-render-hinting=none']});
}
const cases={'arr-ice':['arrakis-dune',process.argv.includes('--terraces')?'arr-toxic':'arr-desert',[8,32,59,86]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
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
 const waitDraw=mode=>p.waitForFunction(n=>{
   const e=document.querySelector('[data-native-flight]');
   if(!e?.dataset.rendererState)return false;
   const v=JSON.parse(e.dataset.rendererState);
   return v.mode===n && v.drawnMode===n && v.draws>0 && v.frostUniform===n;
 },mode,{polling:120,timeout:45000});
 const scene=()=>p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus();return {
  sys:s.systemId,id:s.lockedWonderId,active:s.activeDiveActive,flight:api.getFlightVector(),cam:s.cameraMode,
 }});
 const selector=act=>p.locator('[data-native-flight-action="'+act+'"]');
 const settled=()=>p.waitForTimeout(550);
 async function select(target) {
   const row=p.locator('button.colony-item[data-body-id="'+target+'"] strong');
   if(!await row.isVisible()){
      const guide=p.locator('#btn-colony');if(await guide.isVisible())await guide.click();else await p.keyboard.press('g');
   }
   await row.click({timeout:12000});
   await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,target);
 }
 async function setPhase(value) {
   const slider=selector('scrub');
   // Freeze with the explicit public hold button before reading transient slider state.
   const hud=p.locator('[data-native-flight]');
   if(await hud.getAttribute('data-held')!=='true'){
     await selector('hold').click();
     await p.waitForFunction(()=>document.querySelector('[data-native-flight]')?.dataset.held==='true',undefined,{timeout:8000});
   }
   if(process.argv.includes('--comparison-only')||process.argv.includes('--terraces')){
     await slider.press('Home');await slider.press('ArrowRight');await slider.press('Home');
     await p.waitForFunction(()=>Number(document.querySelector('[data-native-flight]').dataset.phase)===0,undefined,{timeout:8000});
   }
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
  await waitDraw(0);const plainEntry=await read();assert(plainEntry.measured.draws>0 && await selector('compare').isHidden());
  await shot('default-entry');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  const cdp=await p.context().newCDPSession(p);await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const {root}=await cdp.send('DOM.getDocument');const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-native-flight] output'});
  const fonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId})).fonts;
  assert(fonts.some(f=>/Noto.*CJK/.test(f.familyName)),JSON.stringify(fonts));
  console.log('Actual HUD fonts',fonts);
  async function track(){
  const framesMotion=await p.evaluate(async()=>{const hud=document.querySelector('[data-native-flight]'),api=window.__ATLAS_EXPLORE__,rows=[];
    while(Number(hud.dataset.phase)<.86 && rows.length<900){
     const now=await new Promise(r=>requestAnimationFrame(r));
     rows.push([now,Number(hud.dataset.phase),...api.getFlightVector().position]);if(!api.getStatus().activeDiveActive)break;
    }return {preset:api.getStatus().qualityMode,rows};});
  assert(framesMotion.rows.at(-1)[1]>=.85,JSON.stringify(framesMotion.rows.at(-1)));
  await writeFile(out+'/flight-track.json',JSON.stringify(framesMotion));
  console.log('continuous native movement',framesMotion.preset,framesMotion.rows.length,framesMotion.rows.at(-1)[1]);

return framesMotion;

  }
  if(process.argv.includes('--comparison-only')){
    const views=[];
    for(const phase of [8,32,59,86]){await setPhase(phase);await waitDraw(0);const fixed=await read();await shot(phase+'-a');views.push({phase,fixed});}
    await setPhase(8);await selector('hold').click();await track();
    await writeFile(out+'/baseline.json',JSON.stringify({plainEntry,views,fonts,system:sys,errors},null,2));assert.equal(errors.length,0);return;
  }
  const frames=[];
  for (const phase of phases) {
   await setPhase(phase);
   await waitDraw(0);
   const poseA=await scene(), before=await read();
   const pathA=await shot(`${phase}-a`);
   await selector('compare').click();

   await settled();
   await waitDraw(1);
   const poseB=await scene(), after=await read();
   const pathB=await shot(`${phase}-b`);
   assert.notEqual(before.mode,after.mode); assert(after.measured.draws>0); assert.equal(after.measured.drawnMode,1); assert(after.measured.sampleRadius>before.measured.sampleRadius+.14);
   assert.equal(before.phase,after.phase);
   assert(before.camera?.length===8 && after.camera?.length===8,'record actual held camera');
   assert.deepEqual(before.camera,after.camera,'same real camera transform before/after');
   await selector('compare').click();await settled();
   await waitDraw(0);
   const restore=await read();assert.deepEqual(before.camera,restore.camera);
   const control=out+'/'+phase+'-restored.png'; await p.screenshot({path:control,animations:'disabled'});
   const diff={}; frames.push({phase,before,after,restore,pathA,pathB,control,flightA:poseA.flight,flightB:poseB.flight});
   console.log(JSON.stringify({id,phase,mode:after.mode,sampleHeight:after.measured.sampleRadius}));
   await selector('compare').click();await waitDraw(1);
   await p.keyboard.press('g');await waitDraw(0);
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  const reset=await read();
  // Identical preset and flight/exposure on both sides. No telemetry call changes gameplay.
  await setPhase(8);
  const film=out+'/film',filmRows=[],filmWrites=[];
  const recording=process.argv.includes('--film');
  if(recording){
    await mkdir(film,{recursive:true});
    cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
      const i=filmRows.length;filmRows.push({i,t:metadata.timestamp});
      filmWrites.push(writeFile(film+'/img'+i+'.jpg',Buffer.from(data,'base64')));
      void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:74,maxWidth:800,maxHeight:500,everyNthFrame:1});
  }
  await selector('hold').click();
  const movement=await track();
  if(recording){
    await cdp.send('Page.stopScreencast');await Promise.all(filmWrites);
    assert(filmRows.length>14);
    await writeFile(film+'/sequence.json',JSON.stringify({rows:filmRows,trace:movement.rows},null,1));
    await writeFile(film+'/frames.txt',filmRows.flatMap((r,i)=>["file 'img"+i+".jpg'",'duration '+Math.max(.001,(filmRows[i+1]?.t??(r.t+.08))-r.t)]).join('\n')+'\n');
  }

  const flight0=await scene();
  await p.waitForFunction(pos=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((x,i)=>x-pos[i]))>.04,flight0.flight.position,{timeout:18000,polling:250});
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
      },start.flight.position,{timeout:18000,polling:250});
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
  await writeFile(out+'/pre-return.json',JSON.stringify({plainEntry,entry,frames,reset,flight0,flight1,manual0,manual1,manualKey,exit,nonTarget,neighbor}));
  if((await scene()).active){await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);}
  await select(id);await selector('launch').waitFor();await waitDraw(0);
  await selector('launch').click();await selector('compare').click();await waitDraw(1);
  await selector('exit').click();await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  const buttonExit=await read();assert.equal(buttonExit.active,'explore-canvas');
  assert.equal(errors.length,0,errors.join('\n'));
  const result={browser:b.version(),fonts,id,sys,entry,plainEntry,buttonExit,frames,reset,flight0,flight1,manual0,manual1,manualKey,exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } catch(e) { await p.screenshot({path:out+'/failure.png',timeout:12000}).catch(()=>{});throw e; } finally { await p.close(); }
}
try { for(const id of Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
