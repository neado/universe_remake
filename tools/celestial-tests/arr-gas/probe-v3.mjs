import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
// Adapted from the repository's Kepler native flight replay. Input actions
// are genuine keys/buttons. Game API and HUD are read-only telemetry.
async function launch() {
 const {chromium}=require('playwright');
 return chromium.launch({headless:true,executablePath:process.env.ARR_GAS_BROWSER,
   args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage','--disable-background-networking']});
}
const cases={'arr-gas':['arrakis-dune','arr-toxic',[12,35,62,85]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const reference=process.env.ARR_GAS_REFERENCE==='1';
const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1320,height:820},deviceScaleFactor:1,locale:"zh-CN",reducedMotion:"reduce"});
 p.setDefaultTimeout(90000);
 const errors=[];
 p.on('pageerror',e=>{errors.push(String(e));console.error(id,'pageerror',String(e));});
 p.on('console',m=>{ if (m.type()==='error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) {errors.push(m.text());console.error('console',m.text());} });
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
   const row=p.locator('button.colony-item[data-body-id="'+target+'"] strong'),nav=p.locator('#btn-colony');
   await nav.waitFor({state:'visible',timeout:18000});
   if(!await nav.evaluate(n=>n.classList.contains('btn-colony-on'))) await nav.click();
   await row.click({timeout:18000});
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
   },value,{polling:100,timeout:75000});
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
  if(process.env.ARR_GAS_TAKEOVER)await p.addInitScript(()=>{
   // Match the concrete production shader, not a button or route name. No
   // uniforms, draws, camera, program or material are modified in this probe.
   window.__gasDrawUse=0;
   for(const proto of [globalThis.WebGLRenderingContext?.prototype,globalThis.WebGL2RenderingContext?.prototype].filter(Boolean)){
    const current=new WeakMap(),known=new WeakMap(),use=proto.useProgram;
    proto.useProgram=function(pg){const res=use.call(this,pg);
     if(pg && !known.has(pg))known.set(pg,!!(this.getUniformLocation(pg,'highShell')&&this.getUniformLocation(pg,'lead')&&this.getUniformLocation(pg,'weather')));
     current.set(this,pg?known.get(pg):false);return res;};
    for(const k of ['drawElements','drawArrays']){const op=proto[k];proto[k]=function(...args){if(current.get(this))window.__gasDrawUse++;return op.apply(this,args);};}
   }
  });
  if(process.env.ARR_GAS_LAYER_DIAGNOSTIC)await p.addInitScript(()=>{
    window.__arrGasDiag={off:false,counts:[0,0],last:[]};
    for(const proto of [globalThis.WebGLRenderingContext?.prototype,globalThis.WebGL2RenderingContext?.prototype].filter(Boolean)){
     for(const op of ['drawElements','drawArrays']){
      const orig=proto[op], lookup=new WeakMap();
      proto[op]=function(...args){
        const d=window.__arrGasDiag,pg=this.getParameter(this.CURRENT_PROGRAM);
        if(pg){
         if(!lookup.has(pg))lookup.set(pg,this.getUniformLocation(pg,'highShell'));
         const loc=lookup.get(pg);
         if(loc){const k=Math.round(this.getUniform(pg,loc));d.counts[k]++;const ul=this.getUniformLocation(pg,'lead');d.last[k]=this.getUniform(pg,ul);
          if(d.off && k===1)return;}
        }
        return orig.apply(this,args);
      };
     }
    }
  });
  if(!process.env.ARR_GAS_DEFAULT && !process.env.ARR_GAS_DEFAULT_STILLS)await p.addInitScript(()=>{let api;Object.defineProperty(window,'__ATLAS_EXPLORE__',{configurable:true,get:()=>api,set:value=>{api=value;api.setTimeScale(0);}});});
  await p.goto(entryUrl.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:150000,polling:250});
  if(process.env.ARR_GAS_DEFAULT_STILLS){
   // Native closed panel exposes no scrub value. Distances below come from
   // the independently recorded no-input 244-unit 3D survey.
   await select(id);const info=[];await p.evaluate(()=>{let last=null;window.__flightCoverage={arc:0};
    function obs(){const s=window.__ATLAS_EXPLORE__.getStatus(),pos=window.__ATLAS_EXPLORE__.getFlightVector().position;
     if(last)window.__flightCoverage.arc+=Math.hypot(...pos.map((v,i)=>v-last[i]));
     last=pos;Object.assign(window.__flightCoverage,{active:s.activeDiveActive,pos,time:performance.now()});
     if(s.activeDiveActive)requestAnimationFrame(obs);}requestAnimationFrame(obs);});
   for(const arc of [25,96,169]){
    await p.waitForFunction(k=>window.__flightCoverage.arc>=k,arc,{timeout:150000,polling:100});
    assert(await selector('compare').isHidden());assert((await scene()).active);const before=await p.evaluate(()=>({...window.__flightCoverage}));
    await shot('default-'+arc);const after=await p.evaluate(()=>({...window.__flightCoverage}));info.push({arc,before,after});
   }
   await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive,null,{timeout:160000,polling:200});
   await writeFile(out+'/stills.json',JSON.stringify({info,last:await scene(),errors},null,2));assert(!errors.length);return;
  }
  if(process.env.ARR_GAS_DEFAULT){
  const cdp=await p.context().newCDPSession(p),movie=out+'/stream';await mkdir(movie,{recursive:true});
  const stream=[],pending=[];let recording=true;
  cdp.on('Page.screencastFrame',({data,metadata,sessionId})=>{
    void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
    if(!recording)return;
    const name=String(stream.length).padStart(4,'0')+'.jpg';stream.push({name,t:metadata.timestamp});
    pending.push(writeFile(movie+'/'+name,Buffer.from(data,'base64')));
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:78,maxWidth:792,maxHeight:492,everyNthFrame:1});
  await select(id);
  const travel=await p.evaluate(async()=>new Promise((resolve,reject)=>{
   const samples=[],start=performance.now(),e=document.querySelector('[data-native-flight]');
   function frame(t){
    const phase=Number(e.dataset.phase),f=window.__ATLAS_EXPLORE__.getFlightVector();samples.push({t,phase,pos:f.position});
    if(!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive && samples.length>30)return resolve(samples);
    if(t-start>300000)return reject(Error("flight ended before 81%"));
    requestAnimationFrame(frame);
   }requestAnimationFrame(frame);
  }));
  recording=false;await cdp.send('Page.stopScreencast');await Promise.all(pending);await writeFile(movie+'/timing.json',JSON.stringify(stream));
  assert(travel.length>35 && stream.length>=10);await writeFile(out+'/travel.json',JSON.stringify(travel));
  await writeFile(out+'/complete.json',JSON.stringify({last:await scene(),errors}));assert(!errors.length);return;
  }
  await select(id);
  await selector('launch').waitFor();
  assert.equal((await scene()).active,true);
  const first=await read();assert(first.measured && first.measured.forecastHours===0);assert(await selector('compare').isHidden());
  await shot('arrival');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  if(process.env.ARR_GAS_HOLD_PERF){
   await setPhase(62);const view=(await read()).camera;
   const records=await p.evaluate(()=>new Promise(resolve=>{const times=[];function frame(t){times.push(t);if(times.length>=39)resolve(times);else requestAnimationFrame(frame);}requestAnimationFrame(frame);}));
   await writeFile(out+'/frame-times.json',JSON.stringify({records:records.slice(6),warmup:6,pose:view,phase:.62,errors},null,2));
   assert(!errors.length);return;
  }
  if(process.env.ARR_GAS_TAKEOVER){
   const mode=process.env.ARR_GAS_TAKEOVER;assert(['control','w'].includes(mode));
   await setPhase(55);const exitStart=await p.evaluate(()=>performance.now());await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
   await p.locator('[data-native-flight]').waitFor({state:'hidden',timeout:7500});
   const focusDelay=await p.evaluate(t=>performance.now()-t,exitStart);assert.equal((await read()).active,'explore-canvas');
   await p.evaluate(()=>new Promise(resolve=>{let i=0;function frame(){if(++i>=18)resolve();else requestAnimationFrame(frame);}requestAnimationFrame(frame);}));
   await p.evaluate(()=>{const pts=[],read=()=>window.__ATLAS_EXPLORE__.getFlightVector().position;window.__takeSamples=pts;
    function tick(t){pts.push({t,pos:read()});if(pts.length<13)requestAnimationFrame(tick);}
    // Both trials start the same sampling window from an actual trusted keydown.
    addEventListener('keydown',e=>{if(e.isTrusted&&['KeyW','F16'].includes(e.code))requestAnimationFrame(tick);},{once:true,capture:true});
   });
   const key=mode==='w'?'w':'F16',client=await p.context().newCDPSession(p);
   const inert=type=>client.send('Input.dispatchKeyEvent',{type,key:'F16',code:'F16',windowsVirtualKeyCode:127});
   if(mode==='w')await p.keyboard.down(key);else await inert('rawKeyDown');
   try{await p.waitForFunction(()=>window.__takeSamples.length===13,null,{polling:50});}finally{if(mode==='w')await p.keyboard.up(key);else await inert('keyUp');}
   const samples=await p.evaluate(()=>window.__takeSamples);const displacement=Math.hypot(...samples[0].pos.map((v,i)=>v-samples.at(-1).pos[i]));
   let neighborDraws;
   if(mode==='control'){
    const count=()=>p.evaluate(()=>new Promise(resolve=>{const b=window.__gasDrawUse;let i=0;function frame(){if(++i>=9)resolve(window.__gasDrawUse-b);else requestAnimationFrame(frame);}requestAnimationFrame(frame);}));
    const leave=async()=>{await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);await p.locator('[data-native-flight]').waitFor({state:'hidden',timeout:7500});};
    await select(id);await selector('launch').waitFor();const target=await count();await leave();
    await select(suggestedNeighbor);await p.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);const adjacent=await count();await leave();
    await select(id);await selector('launch').waitFor();const returned=await count();
    neighborDraws={target:id,adjacentId:suggestedNeighbor,intervals:8,targetDraws:target,adjacentDraws:adjacent,returnedDraws:returned};
    assert(target>0 && adjacent===0 && returned>0,JSON.stringify(neighborDraws));
   }
   await writeFile(out+'/takeover.json',JSON.stringify({mode,key,phase:.55,exitFocusMS:focusDelay,postExitWaitFrames:18,intervals:12,samples,displacement,neighborDraws,errors},null,2));return;
  }
  if(process.env.ARR_GAS_LAYER_DIAGNOSTIC){
   const diagnostics=[];
   for(const ph of [12,62,85]){
    await setPhase(ph);
    for(const mode of ['a','b']){
     if(mode==='b'){await selector('compare').click();await settled();}
     const before=await read();await shot(ph+'-'+mode);
     await p.evaluate(()=>window.__arrGasDiag.off=true);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));await shot(ph+'-'+mode+'-deck');
     await p.evaluate(()=>window.__arrGasDiag.off=false);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));await shot(ph+'-'+mode+'-on');
     const after=await read();assert.deepEqual(before.camera,after.camera);
     const draw=await p.evaluate(()=>window.__arrGasDiag);assert(draw.counts[1]>0 && draw.counts[0]>0);diagnostics.push({ph,mode,camera:before.camera,draw});
    }
    await selector('compare').click();await settled();
   }
   await writeFile(out+'/draw.json',JSON.stringify(diagnostics,null,2));assert.equal(errors.length,0);return;
  }
  const frames=[];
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
   console.log(JSON.stringify({id,phase,mode:after.mode,drift:after.measured.equatorialDriftDeg}));
   await selector('compare').click();await settled();assert.equal((await read()).mode,'1');
   await p.keyboard.press('g');
   await selector('launch').waitFor();const closed=await read();assert.equal(closed.mode,'0');assert(await selector('compare').isHidden());
   await p.keyboard.press('g');
   await selector('compare').waitFor();
   assert.equal(Number((await read()).mode),0,'G must reset the visual mode');
  }
  // Continuous route: actual input to unpause, then hands off. Measure rAF
  // on the same route segment, preset and screencast settings in both builds.
  const travel=Array(0),stream=Array(0);
  if(reference){
    assert.equal(errors.length,0,errors.join('\n'));
    await writeFile(out+'/trial.json',JSON.stringify({id,sys,reference:true,first,entry,frames,travelFrames:travel.length,streamFrames:stream.length,browser:b.version(),viewport:[1320,820],errors},null,2));
    return;
  }
  await setPhase(55);await selector('hold').click();await settled();const reset=await read();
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
  const manual0=await scene();console.log('exit',exit.active);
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
  assert(!nonTarget.route && nonTarget.status==='hidden');
  await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  console.log('neighbor released');await select(id);await selector('launch').waitFor();const back=await read();assert.equal(back.mode,'0');assert(await selector('compare').isHidden());
  await selector('launch').click();await selector('exit').click();await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  const buttonExit=await read();assert.equal(buttonExit.active,'explore-canvas');
  assert.equal(errors.length,0,errors.join('\n'));
  const result={first,back,buttonExit,travelFrames:travel.length,streamFrames:stream.length,id,sys,browser:b.version(),viewport:[1320,820],entry,frames,reset,flight0,flight1,manual0,manual1,manualKey,exit,neighbor,nonTarget,errors};
  await writeFile(out+'/trial.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({id,ok:true,regions:frames.map(f=>f.phase),exit,neighbor,errors}));
 } catch(err){console.error('failure-state',await scene(),await read(),await p.locator('.colony-panel').getAttribute('hidden').catch(()=>null));await shot('diagnostic-failure');throw err;} finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
