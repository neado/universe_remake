'use strict';
// Separate recovery harness. No production callbacks, direct state assignment, injected input, or deterministic clock.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict'),{createHash}=require('node:crypto'),{pathToFileURL}=require('node:url');
const [trial,id]=process.argv.slice(2);
assert(/^[\w-]+$/.test(trial)&&/^[a-z0-9-]+$/.test(id),'Usage: node capture.cjs <fresh-trial-dir> <id>');
const sha=b=>createHash('sha256').update(b).digest('hex'),hash=p=>sha(fs.readFileSync(p)),read=p=>JSON.parse(fs.readFileSync(p,'utf8')),here=(...s)=>path.join(__dirname,...s);
const plan=require(here(id+'.cjs')),freeze=read(here('freeze.json')),{sourceCommit,build}=freeze;
const scope=require(here('scope.cjs')),target=scope.targets[id],flight=!!target.inline;
assert.equal(target.neighbor,plan.neighbor);assert.equal(target.name,plan.names[id]);
assert.equal(scope.sourceCommit,sourceCommit);assert.equal(scope.build,build);assert.deepEqual(scope.products,freeze.products);
const frozen=process.env.ATLAS_PRODUCTS||'dist',queue=read('coordination/targets.json').targets.find(t=>t.id===id),route='atlas-orbit:'+id;
const snapshot=read(process.env.ATLAS_SOURCE_RECEIPT);
assert.equal(snapshot.sourceCommit,sourceCommit);assert.equal(sourceCommit,process.env.ATLAS_SOURCE_COMMIT);
assert.equal(snapshot.verifiedProductionFiles,true);assert.equal(snapshot.verifiedTreeFiles,682);
assert.equal(hash('coordination/NATIVE_ACCEPTANCE.md'),snapshot.specSha256);
assert.equal(hash('coordination/targets.json'),snapshot.ledgerTargetsSha256);
assert.equal(hash('coordination/READY.json'),scope.readyBytes);
assert.equal(process.env.ATLAS_OUTER_EXCLUSIVE,'cloud-sampled:'+build);
const ready=read('coordination/READY.json');assert.equal(ready.signal,'ATLAS-DOT-READY v2');assert.equal(ready.state,'OPEN');
assert.equal(queue.system,target.system);assert.deepEqual(queue.routes,[route]);assert.deepEqual(Object.keys(freeze.products),['atlas-drift.html','explore/atlas-explore.html']);
assert.equal(sha(Object.entries(freeze.products).map(([file,digest])=>file+' '+digest+'\n').join('')),build);
for(const [file,digest] of Object.entries(freeze.products))assert.equal(hash(path.join(frozen,file)),digest);
assert.equal(process.env.ATLAS_NATIVE_GPU,'exclusive:'+build,'Obtain the exclusive native GPU window before capture');
const dependency=require('node:module').createRequire(process.env.ATLAS_TEST_PACKAGE);
const {chromium}=dependency('playwright-core'),sharp=dependency('sharp');
const root=here(trial),f=(...s)=>path.join(root,...s),artifact=file=>({file,sha256:hash(f(file))});
fs.mkdirSync(root);for(const folder of ['explore','frames','checks','test'])fs.mkdirSync(f(folder));
fs.copyFileSync(process.env.ATLAS_SOURCE_RECEIPT,f('test','source-receipt.json'));
const products={};
for(const [file,digest] of Object.entries(freeze.products)){
 fs.copyFileSync(path.join(frozen,file),f(file));products[file]=artifact(file);assert.equal(products[file].sha256,digest)
}
for(const file of ['capture.cjs','outer.test.mjs','scope.cjs',id+'.cjs','freeze.json','pack.cjs'])fs.copyFileSync(here(file),f('test',file));
assert(!flight);assert.equal(process.env.ATLAS_INSTRUMENT_PROTOCOL,"reverse-replay-v1");
const viewport={width:1536,height:864},frames=[],report={protocol:"independent-instrument-reverse-replay-v1",id,route,sourceCommit,build,products,queue,kind:target.kind,scientificScope:plan.science,sourceWiring:plan.wiring||[...(flight?['src/main.js:2657-2659','src/scene.js:3000-3002,3015-3017']:['src/main.js:2653']),'src/celestial-observers/_coordinatorAtlas6/sync.mjs','src/celestial-observers/_coordinatorAtlas6/identity.mjs',...plan.files],trial,viewport,platform:'Dot Cloud Linux',rendering:'Native offline game, ANGLE/Vulkan SwiftShader WebGL (not Windows GPU); Canvas 2D for M2 and Inner Relay instruments',clock:'natural; offline game; passive DOM reads & trusted key/pointer actions only; no app state, time, or RAF overrides',process:process.pid,started:new Date(),processes:[],inputs:[],samples:[],frames,console:[],errors:[],warnings:[]};
const save=()=>fs.writeFileSync(f('report.json'),JSON.stringify(report,null,2)+'\n');
let browser,session,ctx,page;
async function pids(){if(!session)return;for(const {id,type} of (await session.send('SystemInfo.getProcessInfo')).processInfo)if(!report.processes.some(p=>p.id===id))report.processes.push({id,type});save()}
function state(){
 const $=s=>document.querySelector(s),a=document.activeElement,dlg=$('dialog[open][data-atlas-observation-panel]');let focus=a;while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
 const panels=[...document.querySelectorAll('[data-remnant-orbit],[data-cygd-i],[data-dg-orbit]')];
 const inline=panels.map(p=>p.dataset.remnantOrbit||p.dataset.cygdI||p.dataset.dgOrbit);
 const speed=$('#mission-meta')?.textContent;
 const hud={text:speed,speed:Number(speed?.match(/速度\s*(-?\d+)/)?.[1]),throttle:Number(speed?.match(/油门\s*(-?\d+)%/)?.[1]),camera:speed?.split(' · ').at(-1)};
 return {inline,hud,connected:a?.isConnected,focusInline:panels.some(p=>p.contains(a)),focusControl:a?.textContent?.slice(0,32),t:performance.now(),location:$('#location')?.textContent,grand:$('#enter-grand-orbit-btn')?.textContent,view:$('[data-view][aria-pressed=true]')?.dataset.view,warp:!$('#atlas-warp-banner')?.hidden,menu:!$('#atlas-warp-popover')?.hidden,settings:!$('#settings-overlay')?.hidden,parent:$('#planet-list [data-system-planet][aria-pressed=true]')?.dataset.systemPlanet,moon:$('#planet-list [data-moon][aria-pressed=true]')?.dataset.moon,launches:[...document.querySelectorAll('[data-atlas-observation]')].map(b=>b.dataset.atlasObservation),dialog:dlg?.dataset.atlasObservationPanel,host:dlg?.querySelector('[data-atlas6-host]')?.dataset.atlas6Host,dialogTitle:dlg?.querySelector('h2')?.textContent,reference:dlg?.querySelector('a')?.href,focus:focus?.tagName+'#'+focus?.id+'.'+focus?.className,focusLaunch:a?.dataset.atlasObservation,focusInside:!!dlg?.contains(a),size:[innerWidth,innerHeight,devicePixelRatio]};
}
const wait=ms=>page.waitForTimeout(ms),key=k=>page.keyboard.press(k),button=x=>'[data-atlas-observation="'+x+'"]',dialog=x=>page.locator('dialog[open][data-atlas-observation-panel="'+x+'"]'),panel=s=>page.locator(target.panel).locator(s),click=s=>panel(s).click();
async function sample(tag,shot=false){
 assert(/^[\w-]+$/.test(tag)&&!report.samples.some(r=>r.tag===tag),'duplicate or invalid receipt tag '+tag);
 const s={tag,...await page.evaluate(state)};assert.deepEqual(s.size,[viewport.width,viewport.height,1]);
 if(shot){const file='checks/'+tag+'.png';await page.screenshot({path:f(file)});s.capture=artifact(file)}
 report.samples.push(s);save();console.log(tag,s.view,s.location,s.dialog,s.focusLaunch||s.focus);return s;
}
async function snap(slug,caption,reading){
 const n=frames.length+1,file='frames/'+String(n).padStart(2,'0')+'-'+slug+'.png';
 const s=await sample(slug);assert.equal(s.view,'orbit');sameTarget(s);
 assert.equal(await panel('[role=alert]:visible,.fallback:visible').count(),0,'visible instrument error');
 const canvas=flight?page.locator('#scene'):panel(id==='cygd-ii'?'.sky canvas':id==='ghalo-ii'?'.stage canvas':'canvas[data-plate]');
 const c=await canvas.evaluate(c=>{const b=c.getBoundingClientRect();return {size:[c.width,c.height],display:[b.left,b.top,b.width,b.height],connected:c.isConnected}});
 assert(c.connected&&c.size.every(q=>q>64)&&c.display[2]>240&&c.display[3]>180,'target canvas is not rendered');
 if(flight){assert(c.display[2]>=viewport.width&&c.display[3]>=viewport.height,'missing main canvas');}
 if(id==='ghalo-ii')assert.equal(await panel('.stage').getAttribute('data-render'),'ready');
 s.rendererCanvas=c;
 const bytes=await page.screenshot({path:f(file)});const current=await page.evaluate(state);
 sameTarget(current);assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[viewport.width,viewport.height]);assert(!frames.some(r=>r.sha256===sha(bytes)),'duplicate frame');
 const rec={...artifact(file),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[viewport.width,viewport.height],slug,reading};frames.push(rec);save();return rec
}
async function compare(a,b,rect,action,before,after,camera){
 assert.notDeepEqual(before,after);const [left,top,width,height]=rect;
 assert(rect.every(Number.isInteger)&&left>=0&&top>=0&&width>0&&height>0&&left+width<=viewport.width&&top+height<=viewport.height,'ROI falls outside viewport');
 const box=report.samples.find(s=>s.tag===a.slug).rendererCanvas.display;
 assert.deepEqual(box,report.samples.find(s=>s.tag===b.slug).rendererCanvas.display,'renderer canvas shifted');
 assert(left>=box[0]&&top>=box[1]&&left+width<=box[0]+box[2]&&top+height<=box[1]+box[3],'ROI outside target canvas');
 if(flight){
   const hudHits=await page.evaluate(([x,y,w,h])=>{
     const blockers=[];
     for(const e of document.querySelectorAll('button,output,dialog[open],input,[data-dg-reticle],[data-remnant-orbit],[data-dg-orbit],[data-cygd-i]')){
       const b=e.getBoundingClientRect(),s=getComputedStyle(e);
       if(!b.width||!b.height||s.visibility==='hidden'||s.display==='none'||s.opacity==='0'||b.right<=x||b.bottom<=y||b.left>=x+w||b.top>=y+h)continue;
       if(e.checkVisibility&& !e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})) continue;
       blockers.push([e.tagName,e.id,e.className].join(' '));
     }
     return blockers;
   },rect);
   assert.deepEqual(hudHits,[],'control or HUD overlaps scene measurement');
 }
 async function load(r){return sharp(f(r.file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer()}
 const A=await load(a),B=await load(b);let total=0,max=0,count=0,L0=0,L1=0;
 const lum=(v,i)=>v[i]*.2126+v[i+1]*.7152+v[i+2]*.0722;
 for(let i=0;i<A.length;i+=3){let d=0;for(let j=0;j<3;j++){const v=Math.abs(B[i+j]-A[i+j]);total+=v;d=Math.max(d,v)}if(d>=8)count++;max=Math.max(max,d);L0+=lum(A,i);L1+=lum(B,i)}
 const n=width*height,metrics={action,channel:target.channel,before,after,camera,files:[a.file,b.file],rect,rectOrder:'x,y,width,height in the original 1536x864 viewport, top left; target renderer only; excludes controls',shaRGB:[sha(A),sha(B)],pixels:n,changedMaxChannelAtLeast8:count,rgbMAE:total/(3*n),maxChannelDifference:max,meanLuma709:[L0/n,L1/n],meanLumaDelta:(L1-L0)/n};
 if(flight){
  const get=r=>report.samples.find(s=>s.tag===r.slug);
  assert.deepEqual(get(a).hud,get(b).hud,'pilot or camera change during exposure');
  assert.equal(get(a).hud.speed,0,'moving during material comparison');
  assert(get(a).focusInline && get(b).focusInline,'main control lost focus');
  metrics.camera.hud=get(a).hud;
 }
 console.log(camera.motion?'instrument motion':'same camera',metrics);metrics.measurementUnits='pixel coordinates, 8-bit RGB MAE and Y709 weighted luma; threshold max channel delta >= 8';
 (report.comparisons??=[]).push(metrics);
 if(!report.change)report.change=metrics;
 save();assert(metrics.rgbMAE>1&&count>n*.01,'No substantial renderer change');
}
async function mapReceipt(tag){
 const result=await sample(tag,true);
 const chosen=target.parent?'[data-moon="'+id+'"]':'[data-system-planet="'+id+'"]';
 const row=page.locator('#planet-list '+chosen+'[aria-pressed=true]');
 const approach=page.locator('#enter-grand-orbit-btn');
 assert.equal(result.view,'solar');assert.equal(result.moon??result.parent,id,'wrong map selection');
 assert.equal(result.parent,target.parent??id,'wrong map parent');
 assert(result.connected&&!result.inline.length&&!result.dialog&&!result.launches.length&&!result.settings&&!result.menu);
 assert.equal(await row.count(),1);
 assert(await row.isVisible(),'catalog target not visible');
 assert(await approach.isVisible(),'approach action not visible');
 assert(await approach.isEnabled(),'approach action disabled');
 const title=await row.locator('span').innerText(), approachText=await approach.innerText();
 assert(title.includes(plan.names[id])&&approachText.includes(plan.names[id]),'visible map target mismatch');
 (report.maps??={})[tag]={selected:result.moon??result.parent,title,approachText,visible:true};
 save();
}
function sameTarget(s){
 assert.equal(s.view,'orbit');assert(!s.menu&&!s.settings&&!s.warp&&s.connected);assert(s.location.includes(plan.names[id]));
 if(flight){assert.deepEqual(s.inline,[id]);assert(!s.launches.length&&!s.dialog)}
 else {assert.equal(s.dialog,id);assert.equal(s.host,id);assert(s.focusInside&&!s.inline.length)}
}
async function control(a) {
 const rec=await sample('A-restored',true);sameTarget(rec);assert.equal(a.file,report.change.files[0]);
 const [left,top,width,height]=report.change.rect,roi=file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
 const old=await roi(a.file),fresh=await roi(rec.capture.file);
 let d=0;for(let i=0;i<old.length;i++)d+=Math.abs(old[i]-fresh[i]);
 report.control={file:rec.capture.file,shaRGB:sha(fresh),rgbMAE:d/old.length};
 assert(report.control.rgbMAE<report.change.rgbMAE*.5,'A→B not distinct enough from A→A restoration drift');
}
async function controlMore(a,tag,change){
 const r=await sample(tag,true);sameTarget(r);assert.equal(a.file,change.files[0]);
 const [left,top,width,height]=change.rect,roi=file=>sharp(f(file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
 const [old,fresh]=await Promise.all([roi(a.file),roi(r.capture.file)]);
 let d=0;for(let i=0;i<old.length;i++)d+=Math.abs(old[i]-fresh[i]);
 (report.extraRecovery??=[]).push({file:r.capture.file,shaRGB:sha(fresh),rgbMAE:d/old.length,reference:a.file,rect:change.rect});
 save();assert(d/old.length<change.rgbMAE*.25,'inverse rotation failed to restore expected region');
}
async function stableArea(a,b,rect,caption){
 assert.equal(id,'dyson-relay-inner');
 const [left,top,width,height]=rect;
 const canvas=report.samples.find(s=>s.tag===a.slug).rendererCanvas.display;
 assert.deepEqual(canvas,report.samples.find(s=>s.tag===b.slug).rendererCanvas.display);
 assert(left>=canvas[0]&&top>=canvas[1]&&left+width<=canvas[0]+canvas[2]&&top+height<=canvas[1]+canvas[3]);
 const roi=r=>sharp(f(r.file)).extract({left,top,width,height}).removeAlpha().raw().toBuffer();
 const [x,y]=await Promise.all([a,b].map(roi));
 const rgb= [sha(x),sha(y)];
 report.stableArea={caption,rect,rectOrder:'x,y,width,height viewport pixels',files:[a.file,b.file],shaRGB:rgb};
 save();assert.equal(rgb[0],rgb[1],'Foreground changed when only collectors should move');
}
async function pilot(){
 const a=await sample('pilot-before',true);sameTarget(a);
 assert.equal(a.hud.speed,0);assert.equal(a.hud.throttle,0);
 await page.keyboard.down('w');try{
   await wait(1160);await page.waitForFunction(()=>{const msg=document.querySelector('#mission-meta')?.textContent;return Number(msg?.match(/速度\s*(-?\d+)/)?.[1])>0&&Number(msg?.match(/油门\s*(-?\d+)%/)?.[1])>0},null,{timeout:12000,polling:200})
 }finally{await page.keyboard.up('w')}
 await wait(250);const b=await sample('pilot-after',true);sameTarget(b);
 assert(b.hud.speed>a.hud.speed&&b.hud.throttle>a.hud.throttle,'W did not change both speed and throttle');
 assert(report.inputs.some(e=>e.type==='keydown'&&e.code==='KeyW'&&e.trusted));
 assert(report.inputs.some(e=>e.type==='keyup'&&e.code==='KeyW'&&e.trusted));
 report.pilot={before:a.hud,after:b.hud,speedDelta:b.hud.speed-a.hud.speed,throttleDelta:b.hud.throttle-a.hud.throttle};
}
async function view(mode,x){
 await page.waitForFunction(({mode,x})=>{const $=s=>document.querySelector(s);return $('[data-view][aria-pressed=true]')?.dataset.view===mode&&$('#atlas-warp-banner')?.hidden&&$('#settings-overlay')?.hidden&&$('#location')?.textContent.includes(x)&&(mode!=='solar'||$('#enter-grand-orbit-btn')?.textContent.includes(x))},{mode,x},{timeout:75000,polling:160})
}
async function orbit(x,tag){
 await view('orbit',plan.names[x]);await page.locator(x===id?target.launcher:button(x)).waitFor({state:'visible'});await wait(300);
 const s=await sample(tag,true);assert.deepEqual(s.launches,x===id&&flight?[]:[x]);assert.deepEqual(s.inline,x===id&&flight?[id]:[]);assert(!s.dialog&&!s.settings&&!s.warp&&!s.menu)
}
async function jump(x,tag){
 await key('g');const card=page.locator('#atlas-warp-list button[data-warp-mode="intra"][data-warp-id="'+x+'"]');await card.waitFor({state:'visible'});assert.equal((await card.locator('strong').innerText()).trim(),plan.names[x]);await card.scrollIntoViewIfNeeded();await sample(tag+'-G',true);await card.click();await orbit(x,tag+'-orbit')
}
async function open(x,tag){
 if(flight&&x===id){const s=await sample(tag);sameTarget(s);return}
 await page.locator(button(x)).click();await dialog(x).waitFor({state:'visible'});await wait(400);const s=await sample(tag);assert.equal(s.dialog,x);if(x===id||s.host!=null)assert.equal(s.host,x);assert(!s.inline.length&&s.focusInside);assert.deepEqual(s.launches,[x]);assert(!s.settings&&!s.menu)
}
async function close(x,tag,escape){
 if(escape)await key('Escape');else await dialog(x).locator('[data-atlas-observation-close="'+x+'"]').click();
 await dialog(x).waitFor({state:'detached'});await wait(300);const s=await sample(tag,true);assert.equal(s.focusLaunch,x);assert.equal(s.view,'orbit');assert(!s.settings&&!s.menu&&!s.dialog);assert.deepEqual(s.launches,[x])
}
async function run(){
 save();
 try{
  browser=await chromium.launch({executablePath:process.env.ATLAS_BROWSER,headless:true,timeout:70000,args:['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-extensions','--no-first-run','--disable-background-networking']});session=await browser.newBrowserCDPSession();await pids();
  report.gpu=(await session.send('SystemInfo.getInfo')).gpu.auxAttributes?.glRenderer;report.browser=browser.version();assert(/ANGLE.*SwiftShader/.test(report.gpu),report.gpu);
  ctx=await browser.newContext({offline:true,locale:'zh-CN',serviceWorkers:'block',viewport,deviceScaleFactor:1});
  page=await ctx.newPage();page.setDefaultTimeout(75000);const cdp=await ctx.newCDPSession(page);
  const log=(level,text)=>{report.console.push({level,text});if(level==='warning')report.warnings.push(text);if(level==='error'||/glGetProgramiv|GL_INVALID|context lost|shader error|WebGLProgram:/i.test(text))report.errors.push(text)};
  cdp.on('Log.entryAdded',({entry:e})=>log(e.level,e.text));await cdp.send('Log.enable');
  page.on('console',m=>{if(m.text().startsWith('proof-input:'))report.inputs.push(JSON.parse(m.text().slice(12)));else log(m.type(),m.text().slice(0,800))});
  page.on('pageerror',e=>report.errors.push(String(e)));page.on('crash',()=>report.errors.push('page crashed'));page.on('requestfailed',r=>report.errors.push([r.url().slice(0,140),r.failure()]));
  await page.addInitScript(()=>{for(const type of ['click','keydown','keyup','pointerdown','input','change'])window.addEventListener(type,e=>{
    const raw=e.composedPath()[0],n=raw.closest?.('button,input,a')||raw;
    console.debug('proof-input:'+JSON.stringify({t:performance.now(),type,code:e.code,trusted:e.isTrusted,id:n.id,tag:n.tagName,cls:String(n.className).slice(0,70),label:n.getAttribute?.('aria-label')||n.textContent?.trim().slice(0,70),value:n.value,data:{...n.dataset},xy:[e.clientX,e.clientY]}))
  },true)});
  await page.goto(pathToFileURL(f('atlas-drift.html')).href,{waitUntil:'domcontentloaded',timeout:60000});await pids();
  await page.locator('#light-chase [data-lc=map]').click({timeout:55000});
  await page.locator('#voyage-open').click();await page.locator('#voyage-query').click();await page.keyboard.type(id);
  const result=page.locator('#voyage-results button').filter({has:page.getByText(plan.names[id],{exact:true})});
  report.matches=await page.locator('#voyage-results b').allTextContents();await result.click();await view('solar',plan.names[id]);await mapReceipt('catalog');
  await key('4');await orbit(id,'first-orbit');await open(id,'entry');
  const api={panel,click,key,wait,page,sample,snap,compare,control,controlMore,stableArea,report,assert};const initial=await plan.run(api);
  if(flight)await pilot();else await close(id,'escape',true);await jump(plan.neighbor,'neighbor');await open(plan.neighbor,'isolation');await wait(1200);await sample('neighbor-instrument',true);await close(plan.neighbor,'neighbor-close',false);
  await jump(id,'return');await open(id,'reopen');const again=await plan.read(api);report.reset={initial,again};await sample('reset',true);assert.deepEqual(again,initial,'G reopen failed to restore defaults');
  await close(id,'button-close',false);await key('x');await view('solar',plan.names[id]);await mapReceipt('return-map');
  await key('4');await orbit(id,'map-reenter-orbit');await open(id,'map-reopen');const afterMap=await plan.read(api);
  assert.deepEqual(afterMap,initial,'X→4 reopen failed to restore defaults');report.reset.afterMap=afterMap;
  await close(id,'map-reopen-escape',true);await key('x');await view('solar',plan.names[id]);await mapReceipt('return-map-again');
  for(const k of ['Digit4','KeyG',flight?'KeyW':'Escape','KeyX'])assert(report.inputs.some(e=>e.type==='keydown'&&e.trusted&&e.code===k));
  assert.equal(report.inputs.filter(e=>e.trusted&&e.type==='click'&&e.data.warpId===id).length,1);
  if(!flight)assert.equal(report.inputs.filter(e=>e.trusted&&e.type==='click'&&e.data.atlasObservation===id).length,3);
  // Only catalog query letters are disambiguated. Escape from a focused range is valid and required.
  for(const k of ['Digit4','KeyX','KeyG','Escape'])assert.equal(report.inputs.filter(e=>e.type==='keydown'&&e.trusted&&e.code===k&&(k!=='KeyG'||e.tag!=='INPUT')).length,2,k);
  if(id==='dyson-relay-inner'){
    const esc=report.inputs.filter(e=>e.type==='keydown'&&e.code==='Escape'&&e.trusted);
    assert(esc[0].tag==='INPUT'&&Object.hasOwn(esc[0].data,'relayPhase'),'First Escape must test the focused phase slider');
    const receipt=tag=>report.samples.find(s=>s.tag===tag);
    assert(esc[0].t<receipt('escape').t&&receipt('map-reopen').t<esc[1].t&&esc[1].t<receipt('map-reopen-escape').t,'Escape evidence must match both closure receipts');
  }
  assert(report.inputs.some(e=>e.trusted&&e.type==='click'&&e.data.warpId===plan.neighbor));
  assert(report.inputs.length>0&&report.inputs.every(e=>e.trusted),'non-player input detected');
  assert(report.change);assert(frames.length>=8&&frames.length<=16);assert.deepEqual(report.errors,[]);assert.deepEqual(report.warnings,[]);
  report.completed=true
 }catch(e){
  report.failure=String(e.stack??e);console.error(report.failure);process.exitCode=1;try{await sample('unexpected',true)}catch{}
 }finally{
  try{await pids()}catch{}try{if(ctx)await ctx.close()}finally{if(browser){await browser.close();report.closed=true}report.ended=new Date();save();console.log('release',report.process,report.closed,'errors',report.errors,'warnings',report.warnings)}
 }
}
run();
