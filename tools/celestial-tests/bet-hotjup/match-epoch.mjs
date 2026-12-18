import {createHash} from 'node:crypto';import {readFileSync} from 'node:fs';
const fileSha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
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

const cases = {'bet-hotjup':['betelgeuse-supergiant','bet-icegiant',[8,32,59,86]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
 p.setDefaultTimeout(25000);
 await p.addInitScript(()=>{
  const api=globalThis.WebGL2RenderingContext?.prototype;if(!api)return;
  const names=new WeakMap(),s=window.__windGL={bufferData:0,bufferSubData:0,createProgram:0,linkProgram:0,extensionUniform:0};
  for(const fn of ['bufferData','bufferSubData','createProgram','linkProgram']){const f=api[fn];api[fn]=function(...args){s[fn]++;return f.apply(this,args)};}
  const loc=api.getUniformLocation;api.getUniformLocation=function(prog,name){const u=loc.call(this,prog,name);if(u)names.set(u,name);return u};
  const one=api.uniform1f;api.uniform1f=function(u,x){if(names.get(u)==='extension')s.extensionUniform++;return one.call(this,u,x)};
 });
 const gpu=()=>p.evaluate(()=>Object.assign({},window.__windGL));
 const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(n=>[n,b[n]-a[n]]));
 const candidate=process.env.EXPECT_NEW==="1"||saveRoot.includes("new-capture");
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
   const item=p.locator('button.colony-item[data-body-id="'+target+'"] strong');
   // Some neighbouring catalogue rows lock the object without starting a dive.
   // Read the actual catalogue state rather than toggling an already-open list closed.
   for(let attempt=0;attempt<4 && !(await item.isVisible());attempt++){
     const status=await scene();
     if(status.active){await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);}
     if(!(await item.isVisible()))await p.keyboard.press('g');
     await p.waitForTimeout(250);
   }
   if(!(await item.isVisible())){await p.screenshot({path:out+'/catalog-diagnostic.png'});throw Error('Catalogue did not open for '+target+' '+JSON.stringify(await scene()));}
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
  // Comparison reference only: freeze via the public player time control,
  // then reset the game system to its catalogue epoch. The separate ordinary
  // replay never calls loadSystemImmediate and is the actual input/flight test.
  for(let j=0;j<7 && (await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().timeScale))!==0;j++)await p.keyboard.press('t');
  const st=await p.evaluate(sys=>window.__ATLAS_EXPLORE__.loadSystemImmediate(sys),sys);
  assert.equal(st.timeScale,0);await p.waitForTimeout(900);
  await select(id);
  await selector('launch').waitFor();
  assert.equal((await scene()).active,true);
  const exploreSHA256=fileSha(resolve(buildRoot,'dist/explore/atlas-explore.html'));const firstView=await read();if(candidate){assert.equal(firstView.measured?.tipRp,1.8);assert(await selector("compare").isHidden());}
  await shot("stock-entry");
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);
  const rows=[];await selector('compare').click();await settled();
  for(const phase of phases){await setPhase(phase);const state=await read(),engine=await p.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus());
   assert.equal(state.measured?.tipRp,5.4);assert.equal(engine.timeScale,0);await shot(phase+'-extended');
   rows.push({phase,camera:state.camera,mode:state.mode,quality:engine.qualityMode,epoch:engine.timeScale,route:state.route,exploreSHA256});}
  assert.equal(errors.length,0,errors.join('\n'));await writeFile(out+'/fixed.json',JSON.stringify(rows,null,2));
 } finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
