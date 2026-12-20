// Real catalog, native default flight and an independent W takeover. No seeks,
// flight starts, camera writes, freeze calls or edited game artifacts here.
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';import {createHash} from 'node:crypto';
const req=createRequire(resolve(process.env.ATLAS_BROWSER_DEPS,'package.json'));
const sp=req('@sparticuz/chromium'),{chromium}=req('playwright-core');
const [product,dest,mode='flight']=process.argv.slice(2),root=resolve(dest);
await mkdir(root,{recursive:true}); const file=resolve(product,'dist/explore/atlas-explore.html'),url=pathToFileURL(file);
url.searchParams.set('system','vela-pulsar');
const digest=createHash('sha256').update(await readFile(file)).digest('hex');
const browser=await chromium.launch({executablePath:await sp.executablePath(),headless:true,args:[...sp.args.filter(x=>!['--single-process','--disable-web-security','--hide-scrollbars'].includes(x)),'--enable-unsafe-swiftshader']});
const p=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('ERR_FILE_NOT_FOUND'))errors.push(m.text())});
const ui=x=>p.locator('[data-native-flight-action="'+x+'"]');
const snap=()=>p.evaluate(()=>{const api=window.__ATLAS_EXPLORE__,e=document.querySelector('[data-native-flight]'),s=api.getStatus();
 return {t:performance.now(),sys:s.systemId,active:s.activeDiveActive,id:s.lockedWonderId,mode:s.wonderDiveMode,readout:e?.dataset.rendererState?JSON.parse(e.dataset.rendererState):null,controls:e?.querySelector('[data-native-flight-action="compare"]')?.hidden===false,focus:document.activeElement.id||document.activeElement.dataset.nativeFlightAction,draws:{...window.iceDraw},flight:api.getFlightVector(),renderer:s.qualityMode};});
const motion=(a,b)=>Math.hypot(...b.flight.position.map((x,i)=>x-a.flight.position[i]));
async function openEntry(){const item=p.locator('button.colony-item[data-body-id="vela-ice"] strong');
 if(!await item.isVisible()){
   await p.waitForTimeout(450);if(await item.isVisible())return item;
   const btn=p.locator('#btn-colony');
   if(!await btn.isVisible()){await p.keyboard.press('1');await p.waitForTimeout(500)}
   if(!await item.isVisible()){if(await btn.isVisible())await btn.click();else await p.keyboard.press('Shift+g');}
   if(!await item.isVisible()){await p.waitForTimeout(500);if(!await item.isVisible()&&await btn.isVisible())await btn.click();}
 }await item.waitFor({timeout:20000});return item;}
const stats=x=>{let y=[...x].sort((a,b)=>a-b);return {n:y.length,medianMs:y[Math.floor(y.length/2)],p95Ms:y[Math.ceil(y.length*.95)-1],worstMs:y.at(-1)}};
try{
 await p.addInitScript(()=>{
 window.iceDraw={detail:0,light:0,last:0};
 for(const C of [globalThis.WebGL2RenderingContext,globalThis.WebGLRenderingContext]){
 if(!C)continue;const proto=C.prototype;if(!Object.hasOwn(proto,'drawElements'))continue;
 const src=proto.shaderSource, attach=proto.attachShader, use=proto.useProgram, draw=proto.drawElements;
 const shades=new WeakSet(),progs=new WeakSet();let relevant=false;
 proto.shaderSource=function(k,s){if(s.includes('attribute vec3 shut,shutN,unit'))shades.add(k);return Reflect.apply(src,this,arguments)};
 proto.attachShader=function(p,s){if(shades.has(s))progs.add(p);return Reflect.apply(attach,this,arguments)};
 proto.useProgram=function(p){relevant=p!==null&&progs.has(p);return Reflect.apply(use,this,arguments)};
 proto.drawElements=function(m,n){if(relevant){window.iceDraw[n>60000?'detail':'light']++;window.iceDraw.last=n}return Reflect.apply(draw,this,arguments)};
 }});
 await p.goto(url.href,{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__ATLAS_EXPLORE__&&document.querySelector('#atlas-boot-veil')?.classList.contains('is-done'),null,{timeout:120000,polling:220});
  const item=await openEntry();const seq=root+'/sequence';await mkdir(seq,{recursive:true});
  const cdp=await p.context().newCDPSession(p),frames=[],writes=[];
  cdp.on('Page.screencastFrame',e=>{const j=frames.length,name='f'+j+'.jpg';frames.push({name,t:e.metadata.timestamp});writes.push(writeFile(seq+'/'+name,Buffer.from(e.data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});});
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:80,maxWidth:960,maxHeight:540,everyNthFrame:1});
  await item.click();await ui('launch').waitFor();const entry=await snap();assert(entry.active&&!entry.controls&&entry.readout.arcs);
  const positions=[entry];
  while(positions.at(-1).active&&positions.length<2100){await p.waitForTimeout(300);positions.push(await snap());if(positions.at(-1).t-entry.t>240000)throw Error('flight natural exit timeout');}
  await cdp.send('Page.stopScreencast');await Promise.all(writes);assert(!positions.at(-1).active&&frames.length>=30&&positions.filter(x=>x.active).every(x=>!x.controls));
  const concat=frames.map((x,i)=>"file '"+seq+"/"+x.name+"'\n"+"duration "+(i+1<frames.length?Math.max(.001,frames[i+1].t-x.t):.05)).join('\n');await writeFile(root+'/concat.txt',concat+'\n');
  await p.waitForTimeout(700); const postExit=await snap();await writeFile(root+'/natural-return.png',Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data,'base64'));
 const end=positions.filter(x=>x.active).at(-1),pathLength=positions.slice(1,-1).reduce((n,x,i)=>n+motion(positions[i],x),0);
  await (await openEntry()).click();await ui('launch').waitFor();const entryFile=root+'/default-entry.png';await writeFile(entryFile,Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data,'base64'));const preW=await snap();assert(preW.active&&!preW.controls);
  await p.keyboard.down('w');let takeover,manual;try{await p.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().activeDiveActive);takeover=await snap();
   await p.waitForFunction(pos=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((x,i)=>x-pos[i]))>.55,takeover.flight.position,{timeout:20000,polling:100});manual=await snap();}finally{await p.keyboard.up('w');}
  assert.equal(errors.length,0,errors.join('; '));const report={productSHA:digest,viewport:[960,540],defaultEntry:entry,postExit,naturalExit:positions.at(-1),finalActive:end,wallSeconds:(frames.at(-1).t-frames[0].t),realCDPFrames:frames.length,pathLength,firstToLastDisplacement:motion(entry,end),preW,takeover,manual,manualDisplacement:motion(takeover,manual),positions,frames,errors};await writeFile(root+'/flight.json',JSON.stringify(report,null,2));
}finally{await browser.close();}
