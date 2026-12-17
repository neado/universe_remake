// Comparative plates only. Native WebGL view/projection uniforms observed, never edited.
// One normal catalog click; no optional comparison activation, camera write, or scene mutation.
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [oldProduct,newProduct,out]=process.argv.slice(2).map(x=>resolve(x));await mkdir(out,{recursive:true});
const epoch=new Date('2026-01-01T00:00:00Z'),report={route:'deep-approach:ori-comet',viewport:[1060,696],method:'Same deterministic display clock; player T ×3 to stop orbital time, then guide and one comet click. No second G. Normal uninterrupted real-time flyby recorded independently.',views:{}};
for(const [version,product] of [['v2',oldProduct],['v3',newProduct]]){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
 const pg=await b.newPage({viewport:{width:1060,height:696},deviceScaleFactor:1,locale:'zh-CN'});pg.setDefaultTimeout(90000);
 await pg.addInitScript(()=>{const names=new WeakMap(),mat={},p=WebGL2RenderingContext.prototype,loc=p.getUniformLocation,write=p.uniformMatrix4fv;Object.defineProperty(window,'__capturedCameraMatrices',{value:mat});
 p.getUniformLocation=function(pr,name){const l=loc.apply(this,arguments);if(l&&(name==='viewMatrix'||name==='projectionMatrix'))names.set(l,name);return l;};
 p.uniformMatrix4fv=function(l,transpose,data){const n=names.get(l);if(n)mat[n]=Array.from(data);return write.apply(this,arguments);};});
 await pg.clock.install({time:epoch});await pg.clock.pauseAt(new Date(+epoch+1500));
 await pg.goto(pathToFileURL(product).href+'?system=ancient-gate',{waitUntil:'domcontentloaded'});await pg.evaluate(()=>document.fonts.ready);await pg.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='ancient-gate',null,{polling:50});
 for(let i=0;i<3;i++)await pg.keyboard.press('t');assert.equal(await pg.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().timeScale),0);
 const tick=()=>pg.clock.fastForward(120);
 const click=async(sel,text)=>{let e=pg.locator(sel);if(text)e=e.filter({hasText:text});await e.evaluate(x=>x.scrollIntoView({block:'center',behavior:'instant'}));const box=await e.boundingBox();assert(box);assert(await e.evaluate(x=>{const r=x.getBoundingClientRect(),p=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return p===x||x.contains(p);}));await pg.mouse.click(box.x+box.width/2,box.y+box.height/2);};
 await tick();await pg.keyboard.press('g');await tick();await click('.colony-filter-pill','全部');await tick();await click('.colony-item[data-body-id="ori-comet"] strong');
 const v=report.views[version]={productSha:createHash('sha256').update(await readFile(product)).digest('hex'),shots:[]};
 for(let i=1;i<=80;i++){await tick();if(![12,46,80].includes(i))continue;
 const data=await pg.evaluate(()=>{const a=window.__ATLAS_EXPLORE__,h=document.querySelector('[data-native-flight]');return {route:h.dataset.route,open:!h.querySelector('[data-native-flight-action=compare]').hidden,reading:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,ship:a.getFlightVector().position,referenceProjection:a.getParallaxProbe(),matrices:window.__capturedCameraMatrices};});
 assert.equal(data.route,report.route);assert(!data.open);assert.equal(data.matrices.viewMatrix?.length,16);assert.equal(data.matrices.projectionMatrix?.length,16);
 if(version==='v2')assert.equal(data.reading,null);else assert(data.reading?.geometryMounted&&data.reading.mode===0&&data.reading.stockCoreHidden);
 const file=version+'-tick-'+i+'.png';await pg.screenshot({path:join(out,file)});v.shots.push({file,tick:i,...data});console.log(version,i,JSON.stringify(data.ship));}
 }finally{await b.close();}
}
for(let i=0;i<3;i++){const a=report.views.v2.shots[i],b=report.views.v3.shots[i];assert.deepEqual(a.ship,b.ship);assert.deepEqual(a.referenceProjection,b.referenceProjection);assert.deepEqual(a.matrices,b.matrices);}
await writeFile(join(out,'cold-controls.json'),JSON.stringify(report,null,2));console.log('Three no-second-G camera matches');
