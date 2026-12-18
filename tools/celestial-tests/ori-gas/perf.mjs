// Measures native UI event-to-next-two-RAF separately from steady fly / compare. No injection into the simulation.
import {chromium} from 'playwright';import {writeFileSync,mkdirSync} from 'node:fs';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {performance} from 'node:perf_hooks';
const [html,out]=process.argv.slice(2).map(s=>resolve(s));mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const context=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'zh-CN'});const page=await context.newPage();page.setDefaultTimeout(100000);
const errors=[],report={browser:browser.version(),viewport:[1280,800],DPR:1,device:'Chromium ANGLE/SwiftShader (not hardware)',errors,runs:[]};page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
const h=page.locator('[data-native-flight]'),action=k=>h.locator('[data-native-flight-action="'+k+'"]'),target=page.locator('.colony-item[data-body-id="ori-gas"] strong');
const wait=(n=2)=>page.evaluate(n=>new Promise(done=>{const f=()=>--n?requestAnimationFrame(f):done();requestAnimationFrame(f)}),n);
const measure=async fn=>{const t=performance.now();await fn();return Math.round((performance.now()-t)*10)/10;};
const frames=async n=>page.evaluate(n=>new Promise(done=>{const a=[];let prev;function next(t){if(prev!=null)a.push(+(t-prev).toFixed(2));prev=t;if(a.length<n)requestAnimationFrame(next);else{let s=[...a].sort((x,y)=>x-y);done({ms:a,n,p50:s[Math.ceil(.5*n)-1],p95:s[Math.ceil(.95*n)-1],max:s.at(-1),gt100:s.filter(x=>x>100).length,gt250:s.filter(x=>x>250).length})}}requestAnimationFrame(next)}),n);
const state=()=>page.evaluate(()=>({focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName,hidden:document.querySelector('[data-native-flight]').hidden,mode:document.querySelector('[data-native-flight]').dataset.mode,route:document.querySelector('[data-native-flight]').dataset.route,viewport:!!document.querySelector('canvas')?.getBoundingClientRect().width}));
try{for(const cycle of ['cold','warm']){
 const r={cycle};report.runs.push(r);r.startToSystem=await measure(async()=>{await page.goto(pathToFileURL(html).href+'?system=ancient-gate',{waitUntil:'domcontentloaded',timeout:240000});await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='ancient-gate',null,{timeout:240000})});
 if(!await target.isVisible())await page.locator('#btn-colony').click();r.selectToReady=await measure(async()=>{await target.click();await h.waitFor();await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.route==='deep-approach:ori-gas');await wait()});
 r.closedState=await state();r.defaultFlight=await frames(22);await page.screenshot({path:out+'/'+cycle+'-default.jpg',type:'jpeg',quality:72});
 r.gToFocus=await measure(async()=>{await page.keyboard.press('g');await page.waitForFunction(()=>document.activeElement.dataset.nativeFlightAction==='compare')});r.firstDrawAfterG=await measure(()=>wait());
 r.openState=await state();r.activeFlight=await frames(22);await action('hold').click();const sc=action('scrub');await sc.focus();await page.keyboard.press('Home');await page.keyboard.press('End');await page.keyboard.press('Home');for(let i=0;i<4;i++)await page.keyboard.press('PageUp');await wait(4);
 r.heldState=await state();r.heldFlight=await frames(14);r.compareClicks=[];
 for(let k=0;k<6;k++)r.compareClicks.push(await measure(async()=>{await action('compare').click();await wait()}));
 await page.screenshot({path:out+'/'+cycle+'-held.jpg',type:'jpeg',quality:72});await action('exit').click();await h.waitFor({state:'hidden'});r.exit=await state();
 console.log(cycle,JSON.stringify([r.selectToReady,r.gToFocus,r.defaultFlight.p95,r.activeFlight.p95,r.heldFlight.p95,r.compareClicks]));writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));
}}finally{writeFileSync(out+'/perf.json',JSON.stringify(report,null,2));await browser.close()}
