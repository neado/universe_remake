import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const fixture=await readFile(new URL('./component.html',import.meta.url),'utf8');
const source=await readFile(new URL('../../../src/celestial-observers/cygd-ii/index.mjs',import.meta.url),'utf8');
if(!process.argv[2])throw Error('Use an unused output directory');
const dir=resolve(process.argv[2]);
await mkdir(dir);
const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,args:['--disable-background-networking','--no-zygote','--disable-gpu']});
const shots=[], errors=[], tests=[];
try {
 const fixturePage=async(width,height)=>{
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  p.on('pageerror',error=>errors.push(error.message));
  await p.route('**/*',r=>{
   const url=new URL(r.request().url());
   if(url.origin!=='https://cygd-ii.test')return r.abort();
   if(url.pathname.endsWith('/component.html'))return r.fulfill({contentType:'text/html; charset=utf-8',body:fixture});
   if(url.pathname==='/src/celestial-observers/cygd-ii/index.mjs')return r.fulfill({contentType:'text/javascript; charset=utf-8',body:source});
   return r.fulfill({status:404});
  });
  await p.goto('https://cygd-ii.test/tools/celestial-tests/cygd-ii/component.html');
  await p.getByRole('button',{name:'进入 Cygnus M2'}).click();
  await p.getByRole('img').first().waitFor();
  return p;
 };
 const snap=async(p,file,note)=>{
  await p.evaluate(()=>document.fonts.ready);
  const [kind,t]=await Promise.all([p.locator('[data-kind]').textContent(),p.locator('[data-transmit]').textContent()]);
  const bytes=await p.screenshot({type:'jpeg',quality:95,path:join(dir,file),fullPage:true,animations:'disabled'});
  shots.push({file,note,kind,transmission:t,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 };
 const station=async(p,name)=>p.getByRole('button',{name,exact:true}).click();
 const kind=async(p,k)=>assert.equal(await p.locator('[data-kind]').textContent(),k);
 const tx=async p=>Number.parseFloat(await p.locator('[data-transmit]').textContent());
 const first=await fixturePage(1280,980);
 assert.equal(await first.getByRole('img').count(),2);
 assert.equal(await first.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
 await kind(first,'环粒子衰减');
 const baseTransmission=await tx(first);
 const pixels=await first.locator('canvas').first().evaluate(c=>{
   const g=c.getContext('2d');return [[85,345],[585,220],[970,35]].map(([x,y])=>Array.from(g.getImageData(x,y,1,1).data).join(','));
 });
 assert.equal(new Set(pixels).size,3);assert.ok(pixels.every(p=>p.endsWith(',255')));
 await snap(first,'01-dense-ring.jpg','Desktop initial light scan at the dense ring');
 tests.push('Mount reduced-motion component; both Canvas surfaces and a nonuniform rendered scene');
 await station(first,'环外校准');await kind(first,'无环阻挡');assert.equal(await tx(first),100);
 await snap(first,'02-outside-calibration.jpg','100% signal outside the modeled ring');
 await station(first,'外环薄幕');await station(first,'14°');const low=await tx(first);await station(first,'60°');assert.ok(await tx(first)>low);
 await station(first,'14°');await snap(first,'03-low-angle-veil.jpg','Low viewing angle increases extinction through the outer veil');
 await station(first,'60°');await station(first,'狭缝');await kind(first,'低光深环隙');assert.ok(await tx(first)>baseTransmission);
 await snap(first,'04-gap-recovery.jpg','High-angle recovery in the low-density gap');
 tests.push('Stations traverse off-ring, outer veil and transparent gap; elevation changes transmission');
 await station(first,'母星遮挡');await station(first,'几何校准');await kind(first,'母星不透明遮挡');
 assert.equal(await tx(first),0);assert.equal(await first.locator('[data-depth]').textContent(),'—');
 await snap(first,'05-opaque-disk-geometry.jpg','Opaque disk blocks the source; separate geometry trace');
 await station(first,'密环');await station(first,'法向光深');await kind(first,'环粒子衰减');
 await snap(first,'06-optical-depth.jpg','Dense ring resolved by normal optical-depth channel');
 await station(first,'出掩');await station(first,'透过率');await kind(first,'环粒子衰减');
 await snap(first,'07-egress.jpg','Reappearance of the source on the other side of the disk');
 const slider=first.getByRole('slider');
 await station(first,'34°');
 await station(first,'净景');
 const at=async(value)=>slider.evaluate((el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input',{bubbles:true}))},value);
 const raster=()=>first.locator('canvas').first().evaluate(el=>el.toDataURL());
 await at(48);const blocked=await raster();await at(51);assert.equal(await raster(),blocked,'Complete extinction must not leave any stellar glow on the disk');
 await at(19);assert.notEqual(await raster(),blocked,'The source reappears through the gap');
 await first.mouse.move(20,5);
 await snap(first,'09-clean-gap.jpg','Unobstructed clean view, sky HUD hidden, source revealed through the gap');
 await station(first,'净景');
 const field=await first.locator('canvas').first().boundingBox();
 const point=await first.evaluate(async()=>{
   const {sightline}=await import('/src/celestial-observers/cygd-ii/index.mjs');
   const {x,y}=sightline(76,34);return {x:x/1440,y:y/768};
 });
 await first.mouse.click(field.x+point.x*field.width,field.y+point.y*field.height);
 assert.equal(await slider.inputValue(),'76');
 await station(first,'连续扫星');
 await first.waitForFunction(()=>Number(document.querySelector('#test-fixture section').shadowRoot.querySelector('input').value)>77);
 await station(first,'暂停扫星');const paused=await slider.inputValue();await first.waitForTimeout(200);
 assert.equal(await slider.inputValue(),paused);
 await station(first,'14°');await station(first,'环外校准');await station(first,'净景');
 await first.mouse.move(20,5);
 await snap(first,'10-clean-grazing.jpg','14 degree opening and unobstructed calibration star; foreground M2 terrain at lower left');
 await station(first,'净景');
 tests.push('Identical hidden-star pixels across two chord positions; recovery in gap; field pointer projection; opt-in scan and pause');
 
 await slider.press('Home');await kind(first,'无环阻挡');
 await slider.press('ArrowRight');assert.match(await slider.getAttribute('aria-valuetext'),/^1%/);
 await slider.press('End');await kind(first,'无环阻挡');assert.match(await slider.getAttribute('aria-valuetext'),/^100%/);
 await station(first,'复位仪器');assert.match(await slider.getAttribute('aria-valuetext'),/^25%/);
 tests.push('Body and depth data kept separate; plot modes, slider Home/ArrowRight/End and reset');
 await station(first,'连续扫星');
 await slider.press('Escape');
 const opener=first.getByRole('button',{name:'进入 Cygnus M2'});
 await opener.waitFor();assert.equal(await first.getByRole('img').count(),0);
 assert.equal(await opener.evaluate(e=>e===document.activeElement),true);
 await opener.click();await first.getByRole('button',{name:/退出观测/}).click();assert.equal(await first.getByRole('img').count(),0);
 await opener.click();
 const outside=first.getByRole('button',{name:'切换到宿主控件'});
 await outside.click();assert.equal(await first.getByRole('img').count(),0);assert.equal(await outside.evaluate(e=>e===document.activeElement),true);
 tests.push('Escape/reset/explicit exit, reopening, route teardown preserves external focus');
 const narrow=await fixturePage(390,844);await station(narrow,'狭缝');await station(narrow,'法向光深');
 assert.equal(await narrow.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true);
 await snap(narrow,'08-narrow-survey.jpg','390px Chromium emulated narrow viewport, not a physical phone');
 tests.push('Readable 390px emulated narrow viewport without page overflow');
 if(process.env.M2_PREVIOUS_SOURCE){
  const previous=await readFile(process.env.M2_PREVIOUS_SOURCE,'utf8');
  const compare=await browser.newPage({viewport:{width:2048,height:430},deviceScaleFactor:1});
  compare.on('pageerror',error=>errors.push(error.message));
  await compare.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='https://cygd-ii.test')return r.abort();
   if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0;display:flex;background:#060d14}canvas{width:50%;height:auto;display:block}</style><body></body>'});
   if(u.pathname==='/old.mjs'||u.pathname==='/new.mjs')return r.fulfill({contentType:'text/javascript; charset=utf-8',body:u.pathname==='/old.mjs'?previous:source});
   return r.fulfill({status:404});
  });
  await compare.goto('https://cygd-ii.test/');
  await compare.evaluate(async()=>{
   for(const url of ['/old.mjs','/new.mjs']){
    const {mountCygnusM2}=await import(url), host=document.createElement('div');
    const {element}=mountCygnusM2(host,{focus:false});
    element.shadowRoot.querySelector('[data-wide]')?.click();
    const c=element.shadowRoot.querySelector('canvas');
    if(c.width!==1024||c.height!==430)throw Error('Expected matched view geometry');
    document.body.append(c);
   }
  });
  for(const [width,height,file] of [[2048,430,'11-paired-wide.jpg'],[512,108,'12-paired-quarter.jpg']]){
    await compare.setViewportSize({width,height});
    const bytes=await compare.screenshot({type:'jpeg',quality:97,path:join(dir,file)});
    shots.push({file,note:'Browser A/B of original vs revised wide canvas; same camera and M2 dense station 25%, 34°; no wrapper UI',
       beforeSourceSha256:createHash('sha256').update(previous).digest('hex'),bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  await compare.close();tests.push('Camera-matched wide and quarter browser comparison, previous left and revised right');
 }
 const perf=await first.evaluate(async()=>{
  const mod=await import('/src/celestial-observers/cygd-ii/index.mjs');
  const host=document.createElement('div');document.body.append(host);
  const warmStart=performance.now(),preload=mod.prepareCygnusM2(document),bakeMs=performance.now()-warmStart;
  const beforeTransfer=performance.now(),loaded=mod.mountCygnusM2(host,{focus:false,preload}),transferMs=performance.now()-beforeTransfer;
  const firstBytes=loaded.element.shadowRoot.querySelector('canvas').toDataURL(),transferredRebuilds=loaded.diagnostics().skyRebuilds;
  loaded.dispose();preload.release();
  const t0=performance.now(),h=mod.mountCygnusM2(host,{focus:false}),shadow=h.element.shadowRoot,mountMs=performance.now()-t0;
  const slider=shadow.querySelector('[type=range]'), angle1=shadow.querySelector('[data-angle="14"]'),angle2=shadow.querySelector('[data-angle="60"]');
  const time=(run,n)=>{const all=[];for(let i=0;i<n+8;i++){const t=performance.now();run(i);if(i>=8)all.push(performance.now()-t)}all.sort((a,b)=>a-b);
     return {n,p50:all[Math.ceil(n*.5)-1],p95:all[Math.ceil(n*.95)-1]}};
  try{
   const start=h.diagnostics().plotRebuilds, skyCold=h.diagnostics().skyRebuilds;
   const identicalPrewarm=shadow.querySelector('canvas').toDataURL()===firstBytes;
   await new Promise(r=>setTimeout(r,130));const idle=h.diagnostics().plotRebuilds-start;
   const cursor=time(i=>{slider.value=String((i*17)%101);slider.dispatchEvent(new Event('input',{bubbles:true}))},64);
   const same=h.diagnostics().plotRebuilds-start;
   const sameSky=h.diagnostics().skyRebuilds-skyCold;
   const replot=time(i=>(i%2?angle1:angle2).click(),32);
   return {mountMs,bakeMs,transferMs,transferredRebuilds,identicalPrewarm,cursor,replot,skyCursorRebuilds:sameSky,skyDistinctLayers:h.diagnostics().skyRebuilds,cursorStaticRebuilds:same,replotRebuilds:h.diagnostics().plotRebuilds-start-same,idleRebuilds:idle};
  }finally{h.dispose();host.remove()}
 });
 assert.equal(perf.transferredRebuilds,0);assert.equal(perf.identicalPrewarm,true);
 assert.equal(perf.skyCursorRebuilds,0);assert.equal(perf.skyDistinctLayers,3);
 assert.equal(perf.cursorStaticRebuilds,0);assert.equal(perf.idleRebuilds,0);assert.equal(perf.replotRebuilds,40);
 assert.equal(new Set(shots.map(x=>x.sha256)).size,process.env.M2_PREVIOUS_SOURCE?12:10);assert.deepEqual(errors,[]);
 const out={scope:'Actual Chromium component screenshots; separate from native game or astronomical observations',browser:browser.version(),sourceSha256:createHash('sha256').update(source).digest('hex'),tests,performance:perf,pageErrors:errors,shots};
 await writeFile(join(dir,'capture.json'),JSON.stringify(out,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify(out));
}finally{await browser.close()}

