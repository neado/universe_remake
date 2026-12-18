// Deterministic browser clock only for matched stills; real player input, no game
// setters, no private camera, exposure, material or scene overrides. Movie uses live clock.
import {createRequire} from 'node:module';import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.ATLAS_PLAYWRIGHT || 'playwright');
const [file,dir,which='new']=process.argv.slice(2),out=resolve(dir),route='deep-approach:vela-toxic';
mkdirSync(join(out,'frames'),{recursive:true});mkdirSync(join(out,'controls'),{recursive:true});
const br=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const pg=await br.newPage({viewport:{width:1120,height:720},deviceScaleFactor:1,locale:'zh-CN'}),cdp=await pg.context().newCDPSession(pg);
 const errors=[],log=[];pg.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});pg.on('console',m=>{if(/Shader Error|Error compiling|Native flight effect failed/.test(m.text())){console.error(m.text());errors.push(m.text());}});
 const fixed=which!=='movie';if(fixed){await pg.clock.install({time:new Date('2026-01-01T00:00:00Z')});await pg.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));}
 const frames=async n=>fixed?pg.clock.runFor(16*n):pg.evaluate(n=>new Promise(done=>{const tick=()=>--n?requestAnimationFrame(tick):done();requestAnimationFrame(tick);}),n);
 const settle=async()=>{if(fixed){await pg.clock.fastForward(850);await frames(3);}else await pg.waitForTimeout(870);};
 const hdr=pg.locator('[data-native-flight]'),action=k=>pg.locator('[data-native-flight-action="'+k+'"]'),item=id=>pg.locator('.colony-item[data-body-id="'+id+'"] strong');
 async function click(loc){await loc.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));const q=await loc.evaluate(e=>{const r=e.getBoundingClientRect();for(const f of [.12,.25,.5,.75,.90]){const x=r.left+r.width*f,y=r.top+r.height*.5,t=document.elementFromPoint(x,y);if(t&&(t===e||e.contains(t)))return [x,y];}return null;});assert.ok(q,'player hit target visible: '+await loc.textContent());await pg.mouse.click(...q);}
 async function guide(id){if(!await item(id).isVisible())await pg.keyboard.press('g');await frames(2);if(!await item(id).isVisible()){const all=pg.locator('.colony-filter-pill').filter({hasText:'全部'});await click(all.first());await frames(2);}assert.ok(await item(id).isVisible());}
 async function target(id){await click(item(id));await frames(2);if(await item(id).isVisible())await pg.keyboard.press('g');await frames(2);}
 async function state(label){const v=await pg.evaluate(()=>{const a=window.__ATLAS_EXPLORE__,s=a.getStatus(),h=document.querySelector('[data-native-flight]');return {system:s.systemId,id:s.wonderDiveBodyId,dive:s.wonderDiveActive,camera:s.cameraMode,quality:s.qualityMode,position:a.getFlightVector().position,probe:a.getParallaxProbe(),compareVisible:!h.querySelector("[data-native-flight-action=compare]").hidden,orbitRate:s.timeScale,route:h.dataset.route,readout:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,held:h.dataset.held,phase:h.dataset.phase,pose:h.dataset.heldCamera?JSON.parse(h.dataset.heldCamera):null,focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName};});log.push({label,...v});writeFileSync(join(out,'route-log.json'),JSON.stringify({notes:log,errors},null,2));console.log(label,v.phase,v.focus,v.pose?.slice(0,3)||'',v.readout?.actualProbeR??'');return v;}
 async function image(name,controls=false){const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});writeFileSync(join(out,controls?'controls':'frames',name+'.png'),Buffer.from(r.data,'base64'));}
 async function seek(i){const e=action('scrub'),b=await e.boundingBox();assert.ok(b);await pg.mouse.click(b.x+8+(b.width-16)*i/98,b.y+b.height/2);
    let got=+(await e.inputValue());for(;got<i;got++)await pg.keyboard.press('ArrowRight');for(;got>i;got--)await pg.keyboard.press('ArrowLeft');
    await frames(4);assert.equal(await e.inputValue(),String(i));}
 const startup=new URL(pathToFileURL(resolve(file)));startup.searchParams.set('system','vela-pulsar');
 // Public Atlas→Explore return bookmark: identical orbital epoch, balanced scale, unit zoom.
 // Holding orbital time does not pause the cinematic flight. The real-time movie plays at 1×.
 if(fixed)startup.hash='atlas='+encodeURIComponent(JSON.stringify([1,7,'vela-pulsar',null,null,null,{zoom:1},'readable','balanced',0,false]));
 await pg.goto(startup.href,{waitUntil:'load',timeout:150000});await frames(4);
 const stock=await state('stock-system');assert.equal(stock.system,'vela-pulsar');if(fixed)assert.equal(stock.orbitRate,0);
 await guide('vela-toxic');await image('01-guide');
 const stamps=[];if(which==='movie'){
  const d=join(out,'movie-frames');mkdirSync(d,{recursive:true});
  cdp.on('Page.screencastFrame',async x=>{const j=stamps.length;stamps.push(x.metadata.timestamp);writeFileSync(join(d,String(j).padStart(6,'0')+'.jpg'),Buffer.from(x.data,'base64'));await cdp.send('Page.screencastFrameAck',{sessionId:x.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:84,maxWidth:1120,maxHeight:720,everyNthFrame:1});
 }
 await click(item('vela-toxic'));await frames(3); // no second G or camera setter
 const cold=await state('cold-entry');assert.equal(cold.id,'vela-toxic');assert.ok(cold.dive);if(which!=='old'){assert.equal(cold.route,route);assert.equal(cold.readout?.deck,true);assert.ok(cold.readout.vertices>28000);assert.equal(cold.compareVisible,false);assert.equal(cold.focus,'CANVAS');}assert.equal(cold.readout?.mode??null,which==='old'?null:0);await image('02-cold');
 if(which==='movie'){
  const start=Date.now();for(;;){await pg.waitForTimeout(1400);const q=await state('continuous-no-G');if(!q.dive)break;assert.equal(q.compareVisible,false);assert.equal(q.readout.mode,0);if(Date.now()-start>500000)throw Error('flight did not automatically conclude');}
  await cdp.send('Page.stopScreencast');writeFileSync(join(out,'movie-times.json'),JSON.stringify(stamps));assert.ok(stamps.length>12);
 }else{
  for(let i=0;i<36;i++){await pg.clock.fastForward(90);if(i===17||i===35){const q=await state('cold-'+i);assert.ok(q.dive);if(which!=='old')assert.equal(q.compareVisible,false);await image(i===17?'03-mid':'04-pass');}}
  if(which==='new'){
   await pg.keyboard.press('g');await frames(3);let q=await state('open');assert.equal(q.readout.mode,0);assert.equal(q.focus,'compare');
   for (const [p,stem] of [[35,'05'],[54,'07']]){
    await seek(p);const a=await state('A'+p);assert.equal(a.readout.mode,0);await image(stem+'-front-at-zero');
    if(p===35){await frames(2);await image('noise',true);}
    await click(action('compare'));await settle();const b=await state('B'+p);assert.equal(b.readout.mode,1);assert.deepEqual(b.pose,a.pose);assert.notEqual(a.readout.actualProbeR,b.readout.actualProbeR);assert.notEqual(a.readout.geometryId,b.readout.geometryId);await image((p===35?'06':'08')+'-front-at-three');
    if(p===35){await click(action('compare'));await settle();const restored=await state('Restored35');assert.equal(restored.readout.actualProbeR,a.readout.actualProbeR);assert.equal(restored.readout.geometryId,a.readout.geometryId);assert.deepEqual(restored.pose,a.pose);await image('undo',true);}
   }
   await pg.keyboard.press('g');await frames(2);q=await state('G-close');assert.equal(q.readout.mode,0);assert.ok(q.dive&&!q.compareVisible);assert.equal(q.focus,'CANVAS');await image('09-default-again');
   await pg.keyboard.press('g');await frames(3);q=await state('reopen');assert.equal(q.readout.mode,0);assert.equal(q.focus,'compare');await seek(65);await state('leeward');await image('10a-leeward');await seek(72);await state('depart');await image('10-depart');
   await click(action('exit'));await frames(3);const ex=await state('exit');assert.ok(!ex.dive&&ex.readout===null);assert.equal(ex.focus,'CANVAS');assert.equal(ex.camera,'chase');
   await pg.keyboard.down('w');await frames(26);await pg.keyboard.up('w');const flown=await state('manual');assert.ok(Math.hypot(...flown.position.map((x,i)=>x-ex.position[i]))>.4);await image('11-manual');
   await guide('vela-moon');await target('vela-moon');q=await state('neighbor');assert.equal(q.id,'vela-moon');assert.notEqual(q.route,route);assert.equal(q.readout?.layer==='breaking cloud front',false);await image('12-neighbor');await pg.keyboard.press('Escape');await frames(3);assert.equal((await state('neighbor-exit')).dive,false);
   await guide('vela-toxic');await click(item('vela-toxic'));await frames(3);q=await state('fresh-visit');assert.equal(q.readout.mode,0);assert.equal(q.compareVisible,false);await pg.keyboard.press('Escape');await frames(3);const end=await state('escape-from-closed');assert.equal(end.readout,null);assert.equal(end.focus,'CANVAS');assert.equal(end.dive,false);
  }
 }
 assert.deepEqual(errors,[]);console.log('Complete:',which);
}finally{await br.close();}
