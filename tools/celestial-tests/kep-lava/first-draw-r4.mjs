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
 await p.addInitScript(()=>{
  const tagged=new WeakSet, programs=new WeakSet,current=new WeakMap;
  window.entryDraw=[];let pending=null;
  window.addEventListener('click',e=>{if(e.target.closest('button[data-body-id="kep-lava"]'))pending={input:performance.now()};},true);
  for(const proto of [globalThis.WebGLRenderingContext?.prototype,globalThis.WebGL2RenderingContext?.prototype]){
   if(!proto)continue;
   for(const [key,observe] of Object.entries({
    shaderSource(sh,src){if(src.includes('attribute float altitude;varying float h;'))tagged.add(sh);},
    attachShader(pg,sh){if(tagged.has(sh))programs.add(pg);},
    useProgram(pg){current.set(this,pg);},
    drawElements(mode,count,type,offset){if(pending&&programs.has(current.get(this))){window.entryDraw.push({...pending,ms:performance.now()-pending.input,count,mode,type,offset});pending=null;}}
   })){if(!Object.hasOwn(proto,key))continue;const original=proto[key];proto[key]=function(...args){observe.apply(this,args);return Reflect.apply(original,this,args);};}
  }
 });
 await p.goto(url.href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:220});

 const hardware=await p.evaluate(()=>{const gl=document.querySelector('#explore-canvas').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info');return e&&gl.getParameter(e.UNMASKED_RENDERER_WEBGL);});
 const results=[];
 for(let j=0;j<2;j++){
  const item=await openEntry();await item.click();await ui('launch').waitFor();await p.waitForFunction(n=>window.entryDraw.length>n,j,{timeout:45000});
  const draw=await p.evaluate(i=>window.entryDraw[i],j);
  const sample=async len=>p.evaluate(async n=>{let t=await new Promise(requestAnimationFrame),a=[];while(a.length<n){const x=await new Promise(requestAnimationFrame);a.push(x-t);t=x;}return a;},len);
  const flight=await sample(32);assert((await snap()).active);
  await p.keyboard.press('g');await ui('compare').waitFor();await ui('hold').click();let toggles=[];
  for(let i=0;i<4;i++){const old=(await snap()).readout.mode;
   await p.evaluate(()=>{window.tT=null;document.querySelector('[data-native-flight-action="compare"]').addEventListener('click',()=>{const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>window.tT=performance.now()-t));},{once:true,capture:true});});await ui('compare').click();await p.waitForFunction(()=>window.tT!==null);assert.notEqual((await snap()).readout.mode,old);toggles.push(await p.evaluate(()=>window.tT));}
  const held=await sample(12);await p.keyboard.press('Escape');await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);
  await p.locator('[data-native-flight]').waitFor({state:'hidden'});await p.waitForTimeout(700);
  results.push({entry:j?'warm revisit':'fresh browser page',draw,flight,toggles,held});
  await p.keyboard.press('1');await p.waitForTimeout(350);
 }
 assert.equal(errors.length,0);await writeFile(root+'/timing.json',JSON.stringify({digest,hardware,results,errors},null,2));
}finally{await browser.close();}
