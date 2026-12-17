// Two unmodified, fully playable frozen game products in succession. Playwright's
// virtual display clock is used ONLY for these OLD/NEW matched plates; never write
// game state, camera, renderer settings or shaders. The normal-speed replay is separate.
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';import {writeFile,readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [oldProduct,newProduct,output]=process.argv.slice(2).map(x=>resolve(x));await mkdir(output,{recursive:true});
const epoch=new Date('2026-01-01T00:00:00Z'), route='deep-approach:ori-comet';
const report={route,viewport:[1060,696],operations:'Player T ×3 pauses orbital motion; stock G guide, native G, mouse on native camera slider; deterministic browser clock and identical native control sequence.',views:{}};
for(const [label,product] of [['old',oldProduct],['new',newProduct]]){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
 const page=await b.newPage({viewport:{width:1060,height:696},locale:'zh-CN',deviceScaleFactor:1});
 await page.clock.install({time:epoch});await page.clock.pauseAt(new Date(+epoch+2000));
 await page.goto(pathToFileURL(product).href+'?system=ancient-gate',{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);
 await page.waitForFunction(()=>!!window.__ATLAS_EXPLORE__,null,{polling:50,timeout:120000});
 // Freeze the native orbital ephemeris BEFORE the first timed RAF. At 1× this
 // otherwise advances by a renderer-dependent fraction of a frame between builds.
 for(let i=0;i<3;i++)await page.keyboard.press('t');
 assert.equal(await page.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus().timeScale),0);
 const tick=t=>page.clock.runFor(t);
 const click=async(sel,txt=null)=>{let a=page.locator(sel);if(txt)a=a.filter({hasText:txt});await a.first().evaluate(e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));const c=await a.first().boundingBox();assert(c,sel);const hit=await a.first().evaluate(e=>{const z=e.getBoundingClientRect(),hit=document.elementFromPoint(z.x+z.width/2,z.y+z.height/2);return hit===e||e.contains(hit);});assert(hit,'Not a clickable onscreen player control: '+sel);await page.mouse.click(c.x+c.width/2,c.y+c.height/2);};
 await tick(128);await page.keyboard.press('g');await tick(48);await click('.colony-filter-pill','全部');await tick(32);
 await click('.colony-item[data-body-id="ori-comet"] strong');await tick(256);const st=await page.evaluate(()=>window.__ATLAS_EXPLORE__.getStatus());console.log(label,'selection',st.wonderDiveBodyId,st.wonderDiveActive);assert.equal(st.wonderDiveBodyId,'ori-comet');await page.keyboard.press('g');await tick(192);
 const h=page.locator('[data-native-flight]');assert.equal(await h.getAttribute('data-route'),route);
 const thumb=page.locator('[data-native-flight-action="scrub"]'),box=await thumb.boundingBox();assert(box);
 const meta=report.views[label]={sha256:createHash('sha256').update(await readFile(product)).digest('hex'),captures:[]};
 for(const [stage,n] of [['entry',16],['structure',32],['near',49]]){
   await page.mouse.click(box.x+Math.round(8+(box.width-16)*n/98),box.y+box.height/2);await tick(160);
   const snap=()=>h.evaluate(e=>({pose:JSON.parse(e.dataset.heldCamera),phase:e.dataset.phase,readout:JSON.parse(e.dataset.rendererState),held:e.dataset.held,route:e.dataset.route}));
   const x=await snap();await tick(48);const y=await snap();assert.deepEqual(x.pose,y.pose);assert.equal(x.phase,(n/100).toFixed(5));assert.equal(x.readout.mode,0);
   const file=label+'-'+stage+'.png';await page.screenshot({path:join(output,file)});meta.captures.push({stage,file,...x});console.log(label,stage,x.pose);
 }
 await writeFile(join(output,'paired-poses.json'),JSON.stringify(report,null,2));
 }finally{await b.close();}
}
for(let i=0;i<3;i++){const a=report.views.old.captures[i],z=report.views.new.captures[i];assert.deepEqual(a.pose,z.pose,'Camera poses must match, not just percentages');}
console.log('MATCHED',3,'native poses including FOV');
