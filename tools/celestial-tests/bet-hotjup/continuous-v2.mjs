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
 const p=await b.newPage({viewport:{width:896,height:504},deviceScaleFactor:1});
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
  const exploreSHA256=fileSha(resolve(buildRoot,'dist/explore/atlas-explore.html'));const clipStart=await scene();
  const clip= await p.evaluate(async()=>{
   const canvas=document.querySelector('#explore-canvas'),stream=canvas.captureStream(15);
   if(!MediaRecorder.isTypeSupported('video/webm;codecs=vp8'))throw Error('VP8 capture unavailable');
   const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1100000});
   const chunks=[];rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   const finish=new Promise(resolve=>rec.onstop=resolve);rec.start(500);
   await new Promise(r=>setTimeout(r,20000));rec.stop();await finish;stream.getTracks().forEach(t=>t.stop());
   const data=new Blob(chunks,{type:'video/webm'});return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(data);});
  });
  await writeFile(out+'/uninterrupted.webm',Buffer.from(clip,'base64'));const clipEnd=await scene();
  assert.equal(errors.length,0); await writeFile(out+'/clip.json',JSON.stringify({exploreSHA256,clipStart,clipEnd,viewport:[896,504],errors},null,2));
 } finally { await p.close(); }
}
try { for(const id of process.argv.slice(4).length?process.argv.slice(4):Object.keys(cases)) {
  try { await run(id); } catch(e){ issues.push({id,error:String(e)});console.error(id,e); }
} } finally {await b.close();}
if(issues.length)process.exitCode=1;
