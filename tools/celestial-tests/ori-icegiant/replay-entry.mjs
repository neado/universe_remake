import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'));
const { chromium }=require('playwright');
const [buildRoot,dest,variant='new']=process.argv.slice(2);if(!buildRoot||!dest)throw Error('PRODUCTS OUTPUT [old|new]');
const out=resolve(dest),id='ori-icegiant',system='ancient-gate',r='deep-approach:'+id;
await mkdir(out,{recursive:true});
const b=await chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROMIUM,args:['--js-flags=--random-seed=7815','--no-sandbox','--disable-dev-shm-usage','--disable-gpu-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
const p=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,locale:'zh-CN'});
// Passive THREE observer: read scene/material identities, never change the game or its clock/camera here.
await p.addInitScript(()=>{const seen=[];const events=new EventTarget();window.__THREE_DEVTOOLS__=events;
 let cameraPose=null;
 events.addEventListener('observe',e=>{const o=e.detail;if(o.isScene)seen.push(o);
 else if(o.isWebGLRenderer){const draw=o.render;o.render=function(scene,camera){const ret=draw.apply(this,arguments);
 if(camera?.isPerspectiveCamera)cameraPose=[...camera.position.toArray(),...camera.quaternion.toArray(),camera.fov];return ret;}}});let planet;
 window.__readOrionScene=()=>{const shells=seen.map(s=>s.getObjectByName('OrionGateUpperCirrus')).filter(Boolean);if(shells[0])planet=shells[0].parent;
 const m=planet?.material,sh=shells[0];
 return {cameraPose,shells:shells.length,bodyUUID:planet?.uuid??null,gpuMaterial:m?.name??null,gpuUUID:m?.uuid??null,
 radiusRatio:sh?.scale.x??null,deepShifts:m?.uniforms?.shifts?.value.toArray()??null,
 highShifts:sh?.material.uniforms.shifts.value.toArray()??null};};});
const cdp=await p.context().newCDPSession(p);
const productHashes={};for(const rel of ['atlas-drift.html','explore/atlas-explore.html'])productHashes[rel]=createHash('sha256').update(await readFile(resolve(buildRoot,rel))).digest('hex');
const build=createHash('sha256').update(Object.entries(productHashes).map(([k,v])=>k+' '+v+'\n').join('')).digest('hex');console.log('PRODUCTS',productHashes,build);
const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FILE_NOT_FOUND/.test(m.text()))errors.push(m.text())});
const action=k=>p.locator('[data-native-flight-action="'+k+'"]');
const tick=async(t=64)=>{await p.clock.fastForward(t);await p.evaluate(()=>document.documentElement.clientWidth);};
const step=async(n=2,dt=64)=>{for(let i=0;i<n;i++)await tick(dt)};
async function wait(predicate,limit=125){for(let i=0;i<limit;i++){if(await predicate())return;await tick(64);}throw Error('state timeout '+predicate);}
const read=()=>p.locator('[data-native-flight]').evaluate(el=>({route:el.dataset.route??'',mode:el.dataset.mode,status:el.hidden?'hidden':el.querySelector('output').textContent,held:el.dataset.held,phase:el.dataset.phase,
active:document.activeElement?.dataset.nativeFlightAction||document.activeElement?.id,
camera:el.dataset.heldCamera?JSON.parse(el.dataset.heldCamera):null,
measured:el.dataset.rendererState?JSON.parse(el.dataset.rendererState):null,
observed:window.__readOrionScene(), parallax:window.__ATLAS_EXPLORE__.getParallaxProbe(), flight:window.__ATLAS_EXPLORE__.getFlightVector(),locked:window.__ATLAS_EXPLORE__.getStatus().lockedWonderId,
diving:window.__ATLAS_EXPLORE__.getStatus().activeDiveActive})); 
const press=async key=>{await p.keyboard.press(key);await step()};
const shot=async file=>{const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});await writeFile(out+'/'+file+'.png',Buffer.from(data,'base64'));};
async function sceneShot(name){await shot(name);return {name,state:await read()}}
async function click(loc){await loc.click({force:true,timeout:8000});await step();}
async function setPhase(v){
 const s=action('scrub'),box=await s.boundingBox();assert(box);
 await p.mouse.click(box.x+8+(box.width-16)*v/98,box.y+box.height/2);
 const diff=v-Number(await s.inputValue());
 for(let i=0;i<Math.abs(diff);i++)await s.press(diff<0?'ArrowLeft':'ArrowRight');
 await step(3);const d=await read();assert.equal(d.held,'true');assert(Math.abs(+d.phase-v/100)<1e-6);return d;
}
async function choose(t){await press('g');const q=p.locator('button.colony-item[data-body-id="'+t+'"] strong');await wait(()=>q.isVisible());await click(q);await wait(async()=>(await read()).locked===t)}
const posMove=(a,b)=>Math.hypot(...a.flight.position.map((v,i)=>v-b.flight.position[i]));
try{
 const epoch=new Date('2030-01-01T00:00:00.000Z');
 await p.clock.install({time:epoch});await p.clock.pauseAt(new Date(+epoch+2000));
 const url=pathToFileURL(resolve(buildRoot,'explore/atlas-explore.html'));url.searchParams.set('system',system);
 await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
 await step(36,64);assert(await p.evaluate(()=>!!window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done')),'fixed boot interval 2304ms');
 console.log('BOOT',variant);
 await choose(id);await wait(()=>action('launch').isVisible());
 const data={variant,build,productHashes,nativeErrors:errors},cold=await read();data.cold=cold;
 const isNew=variant==='new',assertOn=(s,h)=>{assert.equal(s.route,r);assert.equal(s.measured.hours,h);assert.equal(s.observed.shells,1);
 assert.equal(s.observed.radiusRatio,1.017);assert.match(s.observed.gpuMaterial,/tracked cloud trains/);
 assert.deepEqual(s.observed.deepShifts,s.observed.highShifts);assert.ok(s.observed.highShifts.every((v,i)=>v===s.measured.highCloudShiftRadians[i]));};
 assert.equal(await action('compare').isVisible(),false);if(isNew)assertOn(cold,0);else assert.equal(cold.observed.shells,0);
 await shot('cold'); console.log('COLD',variant,cold.observed);
 await mkdir(out+'/pass',{recursive:true});data.pass=[];
 for(let i=0;i<112;i++){await tick(100);const d=await read();assert(d.diving && d.locked===id);
   if(isNew){assertOn(d,0);const {data:buf}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:true,captureBeyondViewport:false});
     await writeFile(out+'/pass/'+String(i).padStart(3,'0')+'.jpg',Buffer.from(buf,'base64'))}
   data.pass.push({i,position:d.flight.position,cameraPose:d.observed.cameraPose,parallax:d.parallax,deepShifts:d.observed.deepShifts});
   if([15,45,75,105].includes(i))await shot('cold-'+i);
 }
 console.log('COLD PASS',variant,data.pass[0].position,data.pass.at(-1).position);
 if(isNew){
 await press('g');await wait(()=>action('compare').isVisible());data.open=await read();assert.equal(data.open.active,'compare');assertOn(data.open,0);
 assert.equal(data.open.observed.gpuUUID,cold.observed.gpuUUID);data.frames=[];
 for(const phase of [8,15,25,37]){
   const before=await setPhase(phase);assertOn(before,0);await shot(phase+'-a');
   await click(action('compare'));const after=await read();assert.deepEqual(after.camera,before.camera);assertOn(after,16);await shot(phase+'-b');
   await click(action('compare'));const restored=await read();assertOn(restored,0);assert.deepEqual(restored.camera,before.camera);await shot(phase+'-restored');
   data.frames.push({phase,before,after,restored});console.log('VIEW',phase);
 }
 await setPhase(20);await click(action('compare'));assertOn(await read(),16);await press('g');data.closed=await read();assertOn(data.closed,0);
 assert.equal(await action('compare').isVisible(),false);assert.equal(data.closed.active,'explore-canvas');assert.equal(data.closed.observed.gpuUUID,cold.observed.gpuUUID);await shot('closed');
 await press('g');data.reopen=await read();assertOn(data.reopen,0);assert.equal(data.reopen.active,'compare');
 await press('Escape');data.exit=await read();assert.equal(data.exit.observed.shells,0);assert.notEqual(data.exit.observed.gpuUUID,cold.observed.gpuUUID);
 assert.equal(data.exit.active,'explore-canvas');assert(!data.exit.diving);
 await step(14);data.manual0=await read();await p.keyboard.down('w');await step(14);await p.keyboard.up('w');data.manual1=await read();assert(posMove(data.manual0,data.manual1)>.10);
 await choose('ori-ice');data.neighbor=await read();assert.equal(data.neighbor.status,'hidden');assert.equal(data.neighbor.observed.shells,0);assert(!data.neighbor.route);
 }
 assert.equal(errors.length,0,errors.join('\n'));await writeFile(out+'/session.json',JSON.stringify(data,null,2));console.log('DONE',variant);
}catch(e){console.error(e,errors,await read().catch(()=>null));await shot('diagnostic').catch(()=>{});process.exitCode=1;}finally{await b.close()}
