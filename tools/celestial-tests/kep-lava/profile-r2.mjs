// Real catalog, native default flight and an independent W takeover. No seeks,
// flight starts, camera writes, freeze calls or edited game artifacts here.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
const req=createRequire(resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'));
const sp=req('@sparticuz/chromium'),{chromium}=req('playwright-core');
const [product,dest,mode='flight']=process.argv.slice(2),root=resolve(dest);
await mkdir(root,{recursive:true}); const file=resolve(product,'dist/explore/atlas-explore.html'),url=pathToFileURL(file);
url.searchParams.set('system','kepler-oceanica');
const digest=createHash('sha256').update(await readFile(file)).digest('hex');
const browser=await chromium.launch({executablePath:await sp.executablePath(),headless:true,args:[...sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x)),'--enable-unsafe-swiftshader']});
const p=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FILE_NOT_FOUND'))errors.push(m.text())});
const ui=x=>p.locator('[data-native-flight-action="'+x+'"]');
const snap=()=>p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,e=document.querySelector('[data-native-flight]'),s=api.getStatus();
 return {t:performance.now(),sys:s.systemId,active:s.activeDiveActive,id:s.lockedWonderId,mode:s.wonderDiveMode,readout:e?.dataset.rendererState?JSON.parse(e.dataset.rendererState):null,controls:e?.querySelector('[data-native-flight-action="compare"]')?.hidden===false,focus:document.activeElement.id||document.activeElement.dataset.nativeFlightAction,flight:api.getFlightVector(),renderer:s.qualityMode};});
const motion=(a,b)=>Math.hypot(...b.flight.position.map((x,i)=>x-a.flight.position[i]));
async function openEntry(){const item=p.locator('button.colony-item[data-body-id="kep-lava"] strong');
 if(!await item.isVisible()){
   await p.waitForTimeout(450);if(await item.isVisible())return item;
   const btn=p.locator('#btn-colony');
   if(!await btn.isVisible()){await p.keyboard.press('1');await p.waitForTimeout(500)}
   if(!await item.isVisible()){if(await btn.isVisible())await btn.click();else await p.keyboard.press('Shift+g');}
   if(!await item.isVisible()){await p.waitForTimeout(500);if(!await item.isVisible()&&await btn.isVisible())await btn.click();}
 }await item.waitFor({timeout:20000});return item;}
const stats=x=>{let y=[...x].sort((a,b)=>a-b);return {n:y.length,medianMs:y[Math.floor(y.length/2)],p95Ms:y[Math.ceil(y.length*.95)-1],worstMs:y.at(-1)}};
try{
 if(mode==='timing')await p.addInitScript(()=>{
  window.btGL={bufferData:0,bufferSubData:0,createProgram:0,linkProgram:0};
  for(const proto of [globalThis.WebGLRenderingContext?.prototype,globalThis.WebGL2RenderingContext?.prototype]){
   if(!proto)continue;for(const key of Object.keys(window.btGL)){const original=proto[key];
   if(typeof original!=='function'||!Object.hasOwn(proto,key))continue;
   proto[key]=function(...args){window.btGL[key]++;return Reflect.apply(original,this,args);};}}
 });
 await p.goto(url.href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:220});
 if(mode==='timing'){
  const entries=[],toggles=[],gOpen=[],intervals=[],parked=[],counts=[],hardware=await p.evaluate(()=>{const gl=document.querySelector('#explore-canvas').getContext('webgl2');const ext=gl?.getExtension('WEBGL_debug_renderer_info');return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);});
  // Measure from the trusted DOM input event through two animation frames.
  const watchInput=()=>p.evaluate(()=>{window.btLog=[];const add=(kind)=>{const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>window.btLog.push({kind,ms:performance.now()-t})));};
   window.addEventListener('click',e=>{if(e.target.closest('button[data-body-id="kep-lava"]'))add('entry');
    if(e.target.closest('[data-native-flight-action="compare"]'))add('toggle');},true);
   window.addEventListener('keydown',e=>{if(e.code==='KeyG'&&window.__ATLAS_EXPLORE__.getStatus().activeDiveActive)add('g')},true);});
  const getMetric=async(kind,fn)=>{const n=await p.evaluate(()=>window.btLog.length);await fn();await p.waitForFunction(({kind,n})=>window.btLog.slice(n).some(x=>x.kind===kind),{kind,n},{timeout:45000,polling:60});return p.evaluate(({kind,n})=>window.btLog.slice(n).find(x=>x.kind===kind).ms,{kind,n});};
  for(let i=0;i<4;i++){
   // Start each entry from a fresh page and the same visible catalog; this
   // avoids a race between Escape handoff and a recovering HUD on software GL.
   if(i===1){await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:200});}
   if(i<2)await watchInput();const item=await openEntry();entries.push(await getMetric('entry',()=>item.click()));await ui('launch').waitFor();assert((await snap()).readout?.vents);
   console.log('entry',i,entries.at(-1));const dts=await p.evaluate(async()=>{const vals=[];let prior=await new Promise(requestAnimationFrame);for(let i=0;i<22;i++){const v=await new Promise(requestAnimationFrame);vals.push(v-prior);prior=v;}return vals;});intervals.push(...dts);
   gOpen.push(await getMetric('g',()=>p.keyboard.press('g')));await ui('compare').waitFor();await ui('hold').click();parked.push(...await p.evaluate(async()=>{let last=await new Promise(requestAnimationFrame);const a=[];for(let i=0;i<15;i++){const now=await new Promise(requestAnimationFrame);a.push(now-last);last=now;}return a;}));
   for(let j=0;j<4;j++){const b=await snap(),g0=await p.evaluate(()=>({...window.btGL}));toggles.push(await getMetric('toggle',()=>ui('compare').click()));const a=await snap(),g1=await p.evaluate(()=>({...window.btGL}));counts.push(Object.fromEntries(Object.keys(g1).map(k=>[k,g1[k]-g0[k]])));assert.notEqual(b.readout.mode,a.readout.mode);}
   await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
   await p.locator('[data-native-flight]').waitFor({state:'hidden'});await p.waitForTimeout(700);await p.keyboard.press('1');await p.waitForTimeout(350);
   await writeFile(root+'/progress.json',JSON.stringify({productSHA:digest,entries,toggles,gOpen,intervals,parked,hardware,counts,errors,completed:i+1}));
  }
  assert.equal(errors.length,0,errors.join('; '));await writeFile(root+'/timing.json',JSON.stringify({productSHA:digest,hardware,viewport:[960,540],entries,toggles,gOpen,intervals,parked,entryOrder:["fresh page","fresh reload, same browser","same-page reentry","same-page reentry"],comparisonGLCallDeltas:counts,summary:{entry:stats(entries),toggle:stats(toggles),g:stats(gOpen),flight:stats(intervals),hold:stats(parked)},errors},null,2));
 }else{
  const item=await openEntry();const seq=root+'/sequence';await mkdir(seq,{recursive:true});
  const cdp=await p.context().newCDPSession(p),frames=[],writes=[];
  cdp.on('Page.screencastFrame',e=>{const j=frames.length,name='f'+j+'.jpg';frames.push({name,t:e.metadata.timestamp});writes.push(writeFile(seq+'/'+name,Buffer.from(e.data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:80,maxWidth:960,maxHeight:540,everyNthFrame:1});
  await item.click();await ui('launch').waitFor();const entry=await snap();assert(entry.active&&!entry.controls&&entry.readout.vents);
  const positions=[entry];
  while(positions.at(-1).active&&positions.length<2100){await p.waitForTimeout(300);positions.push(await snap());if(positions.at(-1).t-entry.t>240000)throw Error('flight natural exit timeout');}
  await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(!positions.at(-1).active&&frames.length>=30&&positions.filter(x=>x.active).every(x=>!x.controls));
  const concat=frames.map((x,i)=>"file '"+seq+"/"+x.name+"'\n"+"duration "+(i+1<frames.length?Math.max(.001,frames[i+1].t-x.t):.05)).join('\n');await writeFile(root+'/concat.txt',concat+'\n');
  const end=positions.filter(x=>x.active).at(-1),pathLength=positions.slice(1,-1).reduce((n,x,i)=>n+motion(positions[i],x),0);
  await (await openEntry()).click();await ui('launch').waitFor();const preW=await snap();assert(preW.active&&!preW.controls);
  await p.keyboard.down('w');let takeover,manual;try{await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);takeover=await snap();
   await p.waitForFunction(pos=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((x,i)=>x-pos[i]))>.55,takeover.flight.position,{timeout:20000,polling:100});manual=await snap();}finally{await p.keyboard.up('w');}
  assert.equal(errors.length,0,errors.join('; '));const report={productSHA:digest,viewport:[960,540],defaultEntry:entry,naturalExit:positions.at(-1),finalActive:end,wallSeconds:(frames.at(-1).t-frames[0].t),realCDPFrames:frames.length,pathLength,firstToLastDisplacement:motion(entry,end),preW,takeover,manual,manualDisplacement:motion(takeover,manual),positions,frames,errors};await writeFile(root+'/flight.json',JSON.stringify(report,null,2));
 }
}finally{await browser.close();}
