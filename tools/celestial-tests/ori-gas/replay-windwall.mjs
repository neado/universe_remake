/** Pure read-only telemetry; every route and mode change goes through a real catalog row, keyboard key or control. */
import {chromium} from 'playwright';import {resolve,join} from 'node:path';import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';import {pathToFileURL} from 'node:url';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';
const [raw,dest,kind='new']=process.argv.slice(2),html=resolve(raw),out=resolve(dest);mkdirSync(out,{recursive:true});const reports={},errors=[],r={explore:createHash('sha256').update(readFileSync(html)).digest('hex'),kind,viewport:[1280,800],reports,errors};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,locale:'zh-CN'});page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))});
const h=page.locator('[data-native-flight]'),a=k=>h.locator('[data-native-flight-action="'+k+'"]'),raf=n=>page.evaluate(n=>new Promise(done=>{const go=()=>--n?requestAnimationFrame(go):done();requestAnimationFrame(go)}),n);
const state=()=>page.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,s=api.getStatus(),el=document.querySelector('[data-native-flight]');return{system:s.systemId,body:s.wonderDiveBodyId,active:s.wonderDiveActive,camera:s.cameraMode,ship:api.getFlightVector().position,focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName,hidden:el.hidden,route:el.dataset.route,held:el.dataset.held,pose:JSON.parse(el.dataset.heldCamera||'null'),phase:el.dataset.phase,reading:JSON.parse(el.dataset.rendererState||'null')};});
const snap=async key=>{await raf(3);reports[key]=await state();await page.screenshot({path:out+'/'+key+'.png',timeout:120000});console.log(key,reports[key].phase,reports[key].reading?.elapsedModelHours)};
const enter=async id=>{const row=page.locator('.colony-item[data-body-id="'+id+'"] strong');if(!await row.isVisible())await page.locator('#btn-colony').click();await row.click();await page.waitForFunction(x=>document.querySelector('[data-native-flight]').dataset.route==='deep-approach:'+x,id);await raf(3);};
const mode=async n=>{await page.waitForFunction(n=>document.querySelector('[data-native-flight]').dataset.mode===String(n),n);await raf(3)};
const scrub=async pct=>{const b=await a('scrub').boundingBox();await page.mouse.click(b.x+8+(b.width-16)*pct/98,b.y+b.height/2);await raf(6);};
const nextProof=kind==='new'||kind==='recover';let video=null;
try{
 await page.goto(pathToFileURL(html).href+'?system=ancient-gate',{waitUntil:'domcontentloaded',timeout:240000});await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='ancient-gate',null,{timeout:240000});r.browser=browser.version();
 if(kind==='new'){
 const cdp=await page.context().newCDPSession(page);const clips=out+'/flight-frames';mkdirSync(clips,{recursive:true});const times=[];let next=0;
 cdp.on('Page.screencastFrame',e=>{const file=(++next).toString().padStart(4,'0')+'.jpg';writeFileSync(join(clips,file),Buffer.from(e.data,'base64'));times.push({file,t:e.metadata.timestamp});cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})});
 await cdp.send('Page.startScreencast',{format:'jpeg',quality:84,maxWidth:1280,maxHeight:800,everyNthFrame:1});
 video=async()=>{await cdp.send('Page.stopScreencast');writeFileSync(join(clips,'timeline.json'),JSON.stringify(times));r.clip={frames:times.length,seconds:times.at(-1).t-times[0].t};};
 }
 if(kind==='recover'){const old=JSON.parse(readFileSync(out+'/replay.json','utf8'));Object.assign(reports,old.reports);r.clip=old.clip;r.kind='new';}
 await enter('ori-gas');assert.equal((await state()).reading.mode,0);
 if(kind==='new'){
  await page.waitForFunction(()=>JSON.parse(document.querySelector('[data-native-flight]').dataset.rendererState).cloudDeckReady);await snap('01-default-no-g');assert.equal(await a('compare').isVisible(),false);
  await raf(30);await snap('02-day-side');await raf(36);await snap('03-follow-front');await raf(28);await snap('04-wall-approach');await video();video=null;
  if((await state()).active){await page.keyboard.press('Escape');await raf(4);}await enter('ori-gas');
 }
 await a('launch').click();await mode(0);r.open=await state();assert.equal(r.open.focus,'compare');await a('hold').click();
 await scrub(12);await snap('05-fixed-far');
 if(nextProof||kind==='rings'){await a('compare').click();await mode(1);await snap('12-ring-trace-t12');await a('compare').click();await mode(2);await a('compare').click();await mode(0);await snap('13-ring-calibration');assert.deepEqual(reports['05-fixed-far'].pose,reports['12-ring-trace-t12'].pose);}
 await scrub(33);await snap('06-fixed-medium');await scrub(50);await snap('07-fixed-close');
 if(nextProof){
 await a('compare').click();await mode(1);await snap('08-fixed-t12');await a('compare').click();await mode(2);await snap('09-fixed-t36');
 await a('compare').click();await mode(0);await snap('10-fixed-return');for(const k of ['08-fixed-t12','09-fixed-t36','10-fixed-return'])assert.deepEqual(reports[k].pose,reports['07-fixed-close'].pose);
 await scrub(78);await snap('11-egress');await a('launch').click();await raf(3);r.close=await state();assert.equal(r.close.reading.mode,0);assert.equal(r.close.focus,'launch');
 await page.keyboard.press('g');await mode(0);r.reopen=await state();assert.equal(r.reopen.focus,'compare');await a('exit').click();await h.waitFor({state:'hidden'});r.exit=await state();assert.equal(r.exit.focus,'CANVAS');assert.equal(r.exit.active,false);
 const before=await state();await page.keyboard.down('w');await raf(12);await page.keyboard.up('w');const after=await state();r.takeover={before,after,displacement:Math.hypot(...after.ship.map((v,i)=>v-before.ship[i]))};assert.ok(r.takeover.displacement>.0001);
 await enter('ori-icegiant');r.neighbor=await state();assert.equal(r.neighbor.body,'ori-icegiant');assert.notEqual(r.neighbor.reading?.material,r.open.reading.material);assert.notEqual(r.neighbor.route,r.open.route);
 await page.keyboard.press('Escape');await raf(3);await enter('ori-gas');r.reentered=await state();assert.equal(r.reentered.reading.mode,0);await page.keyboard.press('g');await mode(0);await page.keyboard.press('Escape');await h.waitFor({state:'hidden'});r.escape=await state();assert.equal(r.escape.focus,'CANVAS');
 }
 assert.ok(!errors.some(e=>/shader|context lost|material|GL_INVALID|TypeError/i.test(e)));r.finished=true;
}catch(e){console.error(String(e));console.error(await state().catch(()=>null));await page.screenshot({path:out+'/error.png',timeout:15000}).catch(()=>{});throw e}
finally{if(video)await video().catch(()=>{});writeFileSync(out+'/replay.json',JSON.stringify(r,null,2));await browser.close()}
