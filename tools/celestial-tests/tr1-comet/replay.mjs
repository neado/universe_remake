// Observes read-only flight telemetry and DOM; all changes use player keys/buttons.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {mkdir,writeFile,readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const {chromium}=createRequire(process.env.ATLAS_BROWSER_PACKAGE || import.meta.url)('playwright'), product=resolve(process.argv[2]),out=resolve(process.argv[3]);
await mkdir(out,{recursive:true});const errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1060,height:696},locale:'zh-CN',deviceScaleFactor:1});
page.setDefaultTimeout(90000);page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.message);});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE',m.text().slice(0,350));}});
const hud=page.locator('[data-native-flight]'),button=(k)=>page.locator('[data-native-flight-action="'+k+'"]');
const read=()=>page.evaluate(()=>{const h=document.querySelector('[data-native-flight]'),a=window.__ATLAS_EXPLORE__,s=a.getStatus(),d=h.dataset;return {system:s.systemId,id:s.wonderDiveBodyId,active:s.wonderDiveActive,cameraMode:s.cameraMode,flight:a.getFlightVector(),route:d.route,hidden:h.hidden,reading:d.rendererState?JSON.parse(d.rendererState):null,phase:d.phase,held:d.held,camera:d.heldCamera?JSON.parse(d.heldCamera):null,comparisonOpen:!h.hidden&&!h.querySelector('[data-native-flight-action=compare]').hidden,focus:document.activeElement.dataset.nativeFlightAction||document.activeElement.tagName};});
const go=async id=>{const tile=page.locator('.colony-item[data-body-id="'+id+'"]');if(!await tile.isVisible()){await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);await page.keyboard.press('g');await page.locator('.colony-filter-pill').first().waitFor();await page.locator('.colony-filter-pill').filter({hasText:'全部'}).click();}
 await tile.locator('strong').click();await page.waitForFunction(id=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId===id,id);};
const settle=async()=>{let last='',n=0;for(let i=0;i<56;i++){const d=await read();const s=JSON.stringify(d.camera);if(d.held==='true'&&d.camera&&last===s){if(++n>=2)return d;}else n=0;last=s;await page.waitForTimeout(230);}throw Error('Camera did not settle');};
const scrub=async percent=>{const e=button('scrub');const b=await e.boundingBox();assert(b);await e.click({position:{x:Math.round(8+(b.width-16)*percent/98),y:Math.floor(b.height/2)},force:true});await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.held==='true');return settle();};
const report={productSha:createHash('sha256').update(await readFile(product)).digest('hex'),route:'deep-approach:tr1-comet',frames:[],errors};
const shot=async(file,caption)=>{const r=await settle();await page.screenshot({path:join(out,file)});report.frames.push({file,caption,...r});console.log(file,r.phase,r.reading?.mode,r.reading?.detachedEdgeR);return r;};
try{
 await page.goto(pathToFileURL(product).href+'?system=trappist-seven',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='trappist-seven');
 report.start=await read();await go('tr1-comet');await button('launch').waitFor();report.entry=await read();
 assert(report.entry.reading?.geometryMounted && report.entry.reading.stockCoreHidden && report.entry.reading.nucleusVertices>1000);assert.equal(report.entry.reading.mode,0);assert(!report.entry.comparisonOpen);
 await page.waitForTimeout(1450);
 async function freeShot(file,caption){const o=await read();assert(o.active&&o.reading?.geometryMounted&&!o.comparisonOpen);await page.screenshot({path:join(out,file)});report.frames.push({file,caption,...o});}
 await freeShot('00-default.png','普通导览首次入场：未开面板，等离子尾与尘扇已在主景');
 await page.keyboard.press('g');await button('compare').waitFor();report.open=await read();assert.equal(report.open.focus,'compare');assert.equal(report.open.route,report.route);assert.equal(report.open.reading.mode,0);
 await scrub(16);await shot('01-inbound.png','入场：红色彗核、蓝绿色离子尾和暖色尘扇');
 await scrub(32);await shot('02-folds.png','绕向侧面：离子束与弯曲尘扇分叉');
 await scrub(49);const a=await shot('03-narrow.png','同机位 A：连续等离子尾；暖尘扇作参照');
 await button('compare').click();const b=await shot('04-wide.png','同机位 B：离子尾断口与偏折的远端；尘扇保持');
 assert.deepEqual(a.camera,b.camera);assert.equal(a.phase,b.phase);assert(b.reading.detachedEdgeR>a.reading.detachedEdgeR);
 await button('compare').click();const ret=await settle();assert.deepEqual(a.camera,ret.camera);assert.deepEqual(a.reading,ret.reading);report.matched={before:a,after:b,restored:ret};
 await page.screenshot({path:join(out,'control-restored.png')}); // diagnostic only; not counted in manifest
 await scrub(59);await shot('05-nucleus.png','掠过彗核：暖色尘扇在上浮等离子体后分开');
 await scrub(70);await button('compare').click();await shot('06-sunward.png','断尾侧视：行星际风暴后的两段尾束');
 await scrub(83);await shot('07-oblique.png','斜视：断开的等离子包向下游偏移');
 await scrub(95);await button('compare').click();await shot('08-outbound.png','离场远景：恢复连续离子尾与较宽的尘扇');
 await scrub(38); // Return to midpass before exercising closure so the natural 100% exit cannot outrun the tester.
 await button('compare').click();assert.equal((await read()).reading.mode,1);await button('launch').click();report.closed=await read();console.log('closed',report.closed.reading?.mode);assert.equal(report.closed.reading.mode,0);assert(report.closed.reading.geometryMounted && report.closed.reading.stockCoreHidden && !report.closed.comparisonOpen);await freeShot('09-closed.png','关闭对照后继续飞行：默认主景保留，离子尾恢复连续');
 await button('launch').focus();await page.keyboard.press('g');await button('compare').waitFor();report.reopen=await read();assert.equal(report.reopen.reading.mode,0);assert.equal(report.reopen.focus,'compare');
 await button('exit').click();await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);report.exit=await read();console.log('exit',report.exit.focus);assert.equal(report.exit.focus,'CANVAS');assert(!report.exit.reading);
 const pos=report.exit.flight.position;await page.keyboard.down('w');await page.waitForTimeout(1050);await page.keyboard.up('w');report.moved=await read();assert(Math.hypot(...report.moved.flight.position.map((n,i)=>n-pos[i]))>.01);
 await go('tr1-h');await page.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='tr1-h'&&!document.querySelector('[data-native-flight]').dataset.route);report.neighbor=await read();assert.equal(report.neighbor.id,'tr1-h');assert.notEqual(report.neighbor.route,report.route);assert.notEqual(report.neighbor.reading?.id,'tr1-comet');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);report.neighborExit=await read();
 await go('tr1-comet');await button('launch').waitFor();report.reenterDefault=await read();assert.equal(report.reenterDefault.reading.mode,0);assert(report.reenterDefault.reading.geometryMounted&&!report.reenterDefault.comparisonOpen);await button('launch').click();report.reenter=await read();assert.equal(report.reenter.reading.mode,0);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await page.waitForFunction(()=>document.activeElement.tagName==='CANVAS'&&!document.querySelector('[data-native-flight]').dataset.route);report.keyboardExit=await read();assert.equal(report.keyboardExit.focus,'CANVAS');await go('tr1-comet');await button('launch').waitFor();assert(!(await read()).comparisonOpen);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);report.closedPanelRouteExit=await read();assert.equal(report.closedPanelRouteExit.focus,'CANVAS');assert(!report.closedPanelRouteExit.reading);
 assert(!errors.some(x=>/shader error|VALIDATE_STATUS|Native flight effect failed|THREE.WebGLProgram/i.test(x)));
 await writeFile(join(out,'replay.json'),JSON.stringify(report,null,2));console.log('REPLAY COMPLETE',report.frames.length);
}catch(error){await writeFile(join(out,'partial.json'),JSON.stringify({...report,error:String(error),latest:await read().catch(()=>null)},null,2));await page.screenshot({path:join(out,'diagnostic.png')}).catch(()=>{});throw error;}
finally{await browser.close();}

