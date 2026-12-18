import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.ATLAS_BROWSER_DEPS?resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'):import.meta.url);
async function launch() {
  const sp=require('@sparticuz/chromium'), {chromium}=require('playwright');
  const args=sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x));
  return chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROME_BIN || await sp.executablePath(),args:[...args,'--enable-unsafe-swiftshader']});
}

const cases = {'arr-comet':['arrakis-dune','arr-gas',[26,39,52,65,78]]};
const buildRoot=resolve(process.argv[2] || process.cwd());
const saveRoot=resolve(process.argv[3] || 'native-flight-captures');

const issues=[];
const b = await launch();
async function run(id) {
 const [sys, suggestedNeighbor, phases]=cases[id];
 const out=saveRoot+'/'+id;
 await mkdir(out,{recursive:true});
 const p=await b.newPage({viewport:{width:1200,height:760},deviceScaleFactor:1});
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
   await p.keyboard.press('g');
   await p.locator('button.colony-item[data-body-id="'+target+'"] strong').click();
   await p.waitForFunction(t=>window.__ATLAS_EXPLORE__.getStatus().lockedWonderId===t,target);
 }
 async function setPhase(value) {
   const slider=selector('scrub');
   if ((await p.locator('[data-native-flight]').getAttribute('data-held'))!=='true') { await selector('hold').click(); await p.waitForFunction(()=>document.querySelector('[data-native-flight]')?.dataset.held==='true'); }
   await slider.press('Home');await slider.press('ArrowRight');await slider.press('Home');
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
  await p.screenshot({path:file,timeout:90000});
  return file;
 }
 try {
  const entryUrl=pathToFileURL(resolve(buildRoot,'dist/explore/atlas-explore.html'));
  entryUrl.searchParams.set('system',sys);
  entryUrl.searchParams.set('quality','perf');
  // Public orbit-time setting; set on API availability before its next animation frame
  // for the two isolated builds. The native camera route still runs at normal speed.
  await p.addInitScript(()=>{let api;Object.defineProperty(window,'__ATLAS_EXPLORE__',{configurable:true,get:()=>api,set:value=>{api=value;api.setTimeScale(0);}});});
  // Read actual WebGL program uniforms; never change the drawn scene.
  await p.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype,draw=proto.drawArrays;
    proto.drawArrays=function(mode,first,count){
      if(window.__readVentDraw && mode===this.POINTS && count===20500){
        const prog=this.getParameter(this.CURRENT_PROGRAM),get=n=>{
          const loc=this.getUniformLocation(prog,n);if(loc===null)return null;
          const x=this.getUniform(prog,loc);return typeof x==='number'?x:[...x];
        };const roots=[0,1,2].map(i=>get('roots['+i+']'));if(roots.every(Boolean)){
          const ends=[0,1,2].map(i=>get('ends['+i+']')),modelView=get('modelViewMatrix'),proj=get('projectionMatrix');
          const mul=(m,v)=>[0,1,2,3].map(i=>m[i]*v[0]+m[4+i]*v[1]+m[8+i]*v[2]+m[12+i]*v[3]);
          const pix=r=>{const clip=mul(proj,mul(modelView,[...r,1]));return [(clip[0]/clip[3]*.5+.5)*innerWidth,(-clip[1]/clip[3]*.5+.5)*innerHeight];};
          const age=get('age');window.__ventDraw={count,age,roots,ends,away:get('away'),dustDir:get('dustDir'),rootPixels:roots.map(pix),frontPixels:ends.map(r=>pix(r.map(x=>x*age))),modelView,proj};window.__readVentDraw=false;
        }
      }return draw.call(this,mode,first,count);
    };
  });
  await p.goto(entryUrl.href,{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>Boolean(window.__ATLAS_EXPLORE__)&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:250});
  await select(id);
  await selector('launch').waitFor();
  assert.equal((await scene()).active,true);
  const defaultFrame=await read();assert.equal(defaultFrame.mode,'0');await shot('default-entry');
  await p.keyboard.press('g');
  await selector('compare').waitFor();
  const entry=await read();
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('DOM.enable');await cdp.send('CSS.enable');
  const root=(await cdp.send('DOM.getDocument')).root.nodeId;
  const node=(await cdp.send('DOM.querySelector',{nodeId:root,selector:'[data-native-flight] output'})).nodeId;
  const fonts=(await cdp.send('CSS.getPlatformFontsForNode',{nodeId:node})).fonts;
  assert(fonts.some(f=>/CJK/i.test(f.familyName)&&f.glyphCount>0),'Chinese font absent: '+JSON.stringify(fonts));await cdp.detach();
  assert.equal(entry.route,'deep-approach:'+id);
  assert.equal(entry.active,'compare');
  assert(await selector('instrument').isHidden());
  assert.equal(Number(entry.mode),0);

  await setPhase(52);
  async function measure(){await p.evaluate(()=>{window.__readVentDraw=true;});await p.waitForFunction(()=>!window.__readVentDraw,null,{polling:'raf',timeout:15000});return await p.evaluate(()=>window.__ventDraw);}
  const A=await measure();await selector('compare').click();await settled();const B=await measure();
  await selector('compare').click();await settled();const back=await measure();
  assert.equal(A.age,1);assert(B.age>1.7);assert.deepEqual(A,back);
  assert.deepEqual(A.rootPixels,B.rootPixels);assert.notDeepEqual(A.frontPixels,B.frontPixels);
  await writeFile(out+'/draw.json',JSON.stringify({scope:'actual submitted WebGL POINTS draw, CSS pixels from live viewport matrices',viewport:[1200,760],A,B,back},null,2));
 } finally {await p.close();}
}
const legacy=process.argv[4]==='legacy';
try {await run('arr-comet');} finally{await b.close();}
