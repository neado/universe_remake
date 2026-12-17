// Deterministic browser clock only for matched stills; real player input, no game
// setters, no private camera, exposure, material or scene overrides. Movie uses live clock.
import {createRequire} from 'node:module';import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const [file,dir,which='new']=process.argv.slice(2),out=resolve(dir),route='deep-approach:ori-desert';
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
 async function guide(id){if(!await item(id).isVisible())await pg.keyboard.press('g');await frames(2);assert.ok(await item(id).isVisible());}
 async function target(id){await click(item(id));await frames(2);if(await item(id).isVisible())await pg.keyboard.press('g');await frames(2);}
 async function state(label){const v=await pg.evaluate(()=>{const a=window.__ATLAS_EXPLORE__,s=a.getStatus(),h=document.querySelector('[data-native-flight]');return {system:s.systemId,id:s.wonderDiveBodyId,dive:s.wonderDiveActive,camera:s.cameraMode,quality:s.qualityMode,position:a.getFlightVector().position,orbitRate:s.timeScale,route:h.dataset.route,readout:h.dataset.rendererState?JSON.parse(h.dataset.rendererState):null,held:h.dataset.held,phase:h.dataset.phase,pose:h.dataset.heldCamera?JSON.parse(h.dataset.heldCamera):null,focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName};});log.push({label,...v});writeFileSync(join(out,'route-log.json'),JSON.stringify({notes:log,errors},null,2));console.log(label,v.phase,v.focus,v.pose?.slice(0,3)||'',v.readout?.deepDepositAreaPct??'');return v;}
 async function image(name,controls=false){const r=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});writeFileSync(join(out,controls?'controls':'frames',name+'.png'),Buffer.from(r.data,'base64'));}
 async function seek(i){const e=action('scrub'),b=await e.boundingBox();assert.ok(b);await pg.mouse.click(b.x+8+(b.width-16)*i/98,b.y+b.height/2);
    let got=+(await e.inputValue());for(;got<i;got++)await pg.keyboard.press('ArrowRight');for(;got>i;got--)await pg.keyboard.press('ArrowLeft');
    await frames(4);assert.equal(await e.inputValue(),String(i));}
 const startup=new URL(pathToFileURL(resolve(file)));startup.searchParams.set('system','ancient-gate');
 // Public Atlas→Explore return bookmark: identical orbital epoch, balanced scale, unit zoom.
 // Holding orbital time does not pause the cinematic flight. The real-time movie plays at 1×.
 if(fixed)startup.hash='atlas='+encodeURIComponent(JSON.stringify([1,7,'ancient-gate',null,null,null,{zoom:1},'readable','balanced',0,false]));
 await pg.goto(startup.href,{waitUntil:'load',timeout:150000});await frames(4);
 const stock=await state('stock-system');assert.equal(stock.system,'ancient-gate');if(fixed)assert.equal(stock.orbitRate,0);
 await guide('ori-desert');await image('01-guide');await target('ori-desert');assert.equal((await state('guide-entry')).route,route);
 await pg.keyboard.press('g');await frames(3);let e=await state('G-open');assert.equal(e.readout.mode,0);assert.equal(e.focus,'compare');
 if(which==='movie'){
   // CDP supplies every available compositor screencast frame in order. Keep uncut
   // native wall time; separate frame metadata allows independent cadence checks.
   const dir=join(out,'movie-frames');mkdirSync(dir,{recursive:true});const stamps=[];
   cdp.on('Page.screencastFrame',async x=>{const j=stamps.length;stamps.push(x.metadata.timestamp);writeFileSync(join(dir,String(j).padStart(6,'0')+'.jpg'),Buffer.from(x.data,'base64'));await cdp.send('Page.screencastFrameAck',{sessionId:x.sessionId}).catch(()=>{});});
   await seek(0);await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:1120,maxHeight:720,everyNthFrame:1});await click(action('hold'));await frames(2);
   const t=Date.now();for(;;){await pg.waitForTimeout(1200);const s=await state('uninterrupted-flight');if(!s.dive)break;if(Date.now()-t>600000)throw Error('flythrough did not finish');}
   await cdp.send('Page.stopScreencast');writeFileSync(join(out,'movie-times.json'),JSON.stringify(stamps));assert.ok(stamps.length>12);
 }else{
   for(const [p,label,f] of [[3,'entry','02-entry'],[22,'middle','03-middle'],[33,'near','05-near']]){
     await seek(p);const q=await state(label+'-covered');assert.equal(q.phase,(p/100).toFixed(5));assert.equal(q.readout.mode,0);assert.equal(q.quality,'high');await image(f+'-covered');
     if(which==='new'&&p!==3){
       if(p===22){await frames(2);await image('noise-middle',true);}
       await click(action('compare'));if(p===22){await pg.clock.fastForward(340);await frames(2);const mid=await state('middle-transition-372ms');assert.deepEqual(mid.pose,q.pose);await image('03b-middle-transition');}await settle();const a=await state(label+'-exposed');assert.deepEqual(a.pose,q.pose);assert.equal(a.readout.mode,1);assert.ok(q.readout.meanMantlePctR>a.readout.meanMantlePctR);await image(p===22?'04-middle-exposed':'06-near-exposed');
       await click(action('compare'));await settle();const u=await state(label+'-undo');assert.deepEqual(u.readout,q.readout);if(p===22)await image('undo-middle',true);
     }
   }
   if(which==='new'){
    await seek(73);await state('polar-departure');await image('07-departure');
    await click(action('launch'));await frames(2);assert.equal((await state('close-button')).readout,null);
    await pg.keyboard.press('g');await frames(2);const r=await state('G-reopen');assert.equal(r.readout.mode,0);assert.equal(r.focus,'compare');
    await click(action('exit'));await frames(3);const ex=await state('exit-and-handoff');assert.equal(ex.dive,false);assert.equal(ex.camera,'chase');assert.equal(ex.focus,'CANVAS');
    await pg.keyboard.down('w');await frames(26);await pg.keyboard.up('w');const flown=await state('W-manual');assert.ok(Math.hypot(...flown.position.map((v,i)=>v-ex.position[i]))>.4);await image('08-manual');
    await guide('ori-moon');await target('ori-moon');const n=await state('neighbor');assert.equal(n.id,'ori-moon');assert.notEqual(n.route,route);assert.equal(n.readout,null);await image('09-neighbor');
    await pg.keyboard.press('Escape');await frames(3);assert.equal((await state('neighbor-esc')).dive,false);
    await guide('ori-desert');await target('ori-desert');await click(action('launch'));await frames(3);const re=await state('new-visit');assert.equal(re.readout.mode,0);assert.equal(re.focus,'compare');
    await pg.keyboard.press('Escape');await frames(3);const last=await state('Escape-canvas');assert.equal(last.dive,false);assert.equal(last.focus,'CANVAS');
   }
 }
 assert.deepEqual(errors,[]);console.log('Complete:',which);
}finally{await br.close();}
