/** Freeze builds first, then pass the exact Explore HTML and output folder. No game state injection. */
import {createRequire} from 'node:module';import {resolve,join} from 'node:path';import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');const [file,out]=process.argv.slice(2).map(x=>resolve(x));mkdirSync(out,{recursive:true});
const capture={},errors=[],stats={exploreSHA256:createHash('sha256').update(readFileSync(file)).digest('hex'),screens:capture,errors};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1180,height:760},deviceScaleFactor:1,locale:'zh-CN'});
page.setDefaultTimeout(120000);page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,600));});page.on('crash',()=>console.error('renderer crashed'));
const hud=page.locator('[data-native-flight]'),control=k=>hud.locator('[data-native-flight-action="'+k+'"]');
const pauseFrames=(n=2)=>page.evaluate(n=>new Promise(done=>{const loop=()=>--n?requestAnimationFrame(loop):done();requestAnimationFrame(loop);}),n);
const state=()=>page.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus(),h=document.querySelector('[data-native-flight]');return {system:s.systemId,camera:s.cameraMode,body:s.wonderDiveBodyId,active:s.wonderDiveActive,pos:api.getFlightVector().position,attitude:s.attitude,focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName,route:h.dataset.route,hidden:h.hidden,held:h.dataset.held==='true',pose:h.dataset.heldCamera?JSON.parse(h.dataset.heldCamera):null,phase:h.dataset.phase,reading:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null};});
const snap=async(name)=>{await pauseFrames(2);capture[name]=await state();await page.screenshot({path:join(out,name+'.png'),timeout:120000});console.log(name,JSON.stringify({p:capture[name].phase,h:capture[name].reading?.elapsedModelHours}));};
const openGuide=async(id)=>{const card=page.locator('.colony-item[data-body-id="'+id+'"] strong');if(!await card.isVisible())await page.locator('#btn-colony').click();await card.waitFor();return card;};
const enter=async()=>{await(await openGuide('ori-gas')).click();await hud.waitFor();await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.route==='deep-approach:ori-gas');return state();};
const mode=async(n)=>{await page.waitForFunction(n=>document.querySelector('[data-native-flight]').dataset.mode===String(n),n);await pauseFrames(2);};
const scrub=async(percent)=>{const field=control('scrub'),b=await field.boundingBox();await page.mouse.click(b.x+8+(b.width-16)*percent/98,b.y+b.height/2);await pauseFrames(3);};
try{
 await page.goto(pathToFileURL(file).href+'?system=ancient-gate',{waitUntil:'domcontentloaded',timeout:240000});await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='ancient-gate',null,{timeout:240000});
 stats.browser=browser.version();stats.entry=await enter();assert.equal(stats.entry.body,'ori-gas');await snap('01-approach');
 await control('launch').click();await mode(0);stats.firstFocus=(await state()).focus;assert.equal(stats.firstFocus,'compare');
 await control('hold').click();await scrub(12);await snap('02-first-sweep');
 await scrub(34);await snap('03-fix-t0');await control('compare').click();await mode(1);await snap('04-fix-t12');await control('compare').click();await mode(2);await snap('05-fix-t36');
 await control('compare').click();await mode(0);await snap('calibration-return');
 for(const k of ['04-fix-t12','05-fix-t36','calibration-return'])assert.deepEqual(capture['03-fix-t0'].pose,capture[k].pose);
 await scrub(58);await snap('06-crossing');await control('compare').click();await mode(1);await scrub(77);await snap('07-far-side');
 await control('compare').click();await mode(2);await scrub(92);await snap('08-egress');
 await control('launch').click();await pauseFrames(2);stats.close=await state();assert.equal(stats.close.reading,null);assert.equal(stats.close.focus,'launch');
 await page.keyboard.press('g');await mode(0);stats.reopen=await state();assert.equal(stats.reopen.reading.elapsedModelHours,0);
 await control('exit').click();await hud.waitFor({state:'hidden'});stats.exit=await state();assert.equal(stats.exit.focus,'CANVAS');assert.ok(!stats.exit.active);
 const before=await state();await page.keyboard.down('w');await pauseFrames(14);await page.keyboard.up('w');const after=await state();
 stats.takeover={before,after,delta:Math.hypot(...after.pos.map((v,i)=>v-before.pos[i]))};assert.ok(stats.takeover.delta>0.0001);await snap('09-free-flight');
 const near=await openGuide('ori-icegiant');await near.click();await pauseFrames(3);stats.neighbor=await state();assert.equal(stats.neighbor.body,'ori-icegiant');assert.equal(stats.neighbor.hidden,true);assert.notEqual(stats.neighbor.route,'deep-approach:ori-gas');assert.equal(stats.neighbor.reading,null);
 if(await page.locator('.colony-item[data-body-id="ori-icegiant"] strong').isVisible())await page.locator('#btn-colony').click();
 await page.keyboard.press('Escape');await pauseFrames(2);await enter();await control('launch').click();await mode(0);stats.routeReentry=await state();assert.equal(stats.routeReentry.reading.northDegrees,0);
 await page.keyboard.press('Escape');await hud.waitFor({state:'hidden'});stats.escExit=await state();assert.equal(stats.escExit.focus,'CANVAS');
 assert.ok(!errors.some(e=>/shader|context lost|material|GL_INVALID/i.test(e)),JSON.stringify(errors));stats.complete=true;
} catch(e){console.error(String(e));console.error(await state().catch(()=>null));await page.screenshot({path:join(out,'error.png'),timeout:12000}).catch(()=>{});throw e;}
finally{writeFileSync(join(out,'telemetry.json'),JSON.stringify(stats,null,2));await browser.close();}

