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
flight:window.__ATLAS_EXPLORE__.getFlightVector(),locked:window.__ATLAS_EXPLORE__.getStatus().lockedWonderId,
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
 await choose(id);await wait(()=>action('launch').isVisible());await press('g');await wait(()=>action('compare').isVisible());
 const entry=await read();assert.equal(entry.route,r);assert.equal(entry.active,'compare');assert.equal(entry.measured.shearDeg,0);
 const frames=[];
 const checkpoint=async()=>writeFile(out+'/partial.json',JSON.stringify({incomplete:true,variant,entry,frames,build,productHashes}));
 for(const phase of [8,15,25,37]){
   const before=await setPhase(phase);await shot(phase+'-a');
   console.log(variant,phase,'A',before.camera);
   if(variant==='old'){await step(4);frames.push({phase,before});await checkpoint();continue;}
   await click(action('compare'));const after=await read();assert.deepEqual(after.camera,before.camera);assert.equal(after.measured.shearDeg,33.6);await shot(phase+'-b');
   await click(action('compare'));const restored=await read();assert.equal(restored.measured.shearDeg,0);assert.deepEqual(restored.camera,before.camera);await shot(phase+'-restored');
   frames.push({phase,before,after,restored});await checkpoint();
 }
 const saved={variant,entry,frames,errors,build,productHashes};
 if(variant!=='old'){
  await setPhase(15);await click(action('compare'));await press('g');saved.closed=await read();assert.equal(saved.closed.active,'explore-canvas');
  await press('g');saved.reopen=await read();assert.equal(saved.reopen.active,'compare');assert.equal(saved.reopen.measured.shearDeg,0);
  await setPhase(15);await click(action('hold'));await mkdir(out+'/pass',{recursive:true});
  saved.pass=[];for(let i=0;i<34;i++){await tick(100);const d=await read();assert(d.diving);saved.pass.push({index:i,phase:Number(d.phase),position:d.flight.position});await shot('pass/'+String(i).padStart(3,'0'));}
  assert(saved.pass.at(-1).phase>saved.pass[0].phase+.06);
  await press('Escape');saved.exit=await read();assert.equal(saved.exit.active,'explore-canvas');assert(!saved.exit.diving);await step(14);
  saved.manual0=await read();await p.keyboard.down('w');await step(14);await p.keyboard.up('w');saved.manual1=await read();assert(posMove(saved.manual0,saved.manual1)>.10);
  await choose('ori-ice');saved.neighbor=await read();assert.equal(saved.neighbor.status,'hidden');assert(!saved.neighbor.route);assert.equal(saved.neighbor.locked,'ori-ice');
 }
 assert.equal(errors.length,0,errors.join('\n'));await writeFile(out+'/session.json',JSON.stringify(saved,null,2));console.log('DONE',variant);
}catch(e){console.error(e,errors,await read().catch(()=>null));await shot('diagnostic').catch(()=>{});process.exitCode=1;}finally{await b.close()}
