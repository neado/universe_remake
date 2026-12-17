// Observes read-only flight telemetry and DOM; all changes use player keys/buttons.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolve,join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';
import {mkdir,writeFile,readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)('playwright'), product=resolve(process.argv[2]),out=resolve(process.argv[3]);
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
const report={productSha:createHash('sha256').update(await readFile(product)).digest('hex'),route:'deep-approach:ori-comet',frames:[],errors};
const shot=async(file,caption)=>{const r=await settle();await page.screenshot({path:join(out,file)});report.frames.push({file,caption,...r});console.log(file,r.phase,r.reading?.mode,r.reading?.vertexRadius);return r;};
try{
 await page.goto(pathToFileURL(product).href+'?system=ancient-gate',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='ancient-gate');
 report.start=await read();await go('ori-comet');await button('launch').waitFor();report.entry=await read();
 assert(report.entry.reading?.geometryMounted && report.entry.reading.stockCoreHidden && report.entry.reading.nucleusVertices>1000);assert.equal(report.entry.reading.mode,0);assert(!report.entry.comparisonOpen);
 await page.waitForTimeout(1450);
 async function freeShot(file,caption){const o=await read();assert(o.active&&o.reading?.geometryMounted&&!o.comparisonOpen);await page.screenshot({path:join(out,file)});report.frames.push({file,caption,...o});}
 await freeShot('00-default.png','普通导览首次入场：未开面板，默认彗核与喷流已在飞行主景');
 await page.keyboard.press('g');await button('compare').waitFor();report.open=await read();assert.equal(report.open.focus,'compare');assert.equal(report.open.route,report.route);assert.equal(report.open.reading.mode,0);
 await scrub(16);await shot('01-inbound.png','入场全貌：从彗核发散的局部喷流与远尾');
 await scrub(32);await shot('02-folds.png','中景：向阳喷口、稀薄外弧与弥散尘幕');
 await scrub(49);const a=await shot('03-narrow.png','同机位对照 A：24 m/s，近核致密的多股窄喷束');
 await button('compare').click();const b=await shot('04-wide.png','同机位对照 B：42 m/s，宽展的断续尘幕');
 assert.deepEqual(a.camera,b.camera);assert.equal(a.phase,b.phase);assert(b.reading.vertexRadius>a.reading.vertexRadius);
 await button('compare').click();const ret=await settle();assert.deepEqual(a.camera,ret.camera);assert.deepEqual(a.reading,ret.reading);report.matched={before:a,after:b,restored:ret};
 await page.screenshot({path:join(out,'control-restored.png')}); // diagnostic only; not counted in manifest
 await scrub(59);await shot('05-nucleus.png','掠越彗核：颗粒群与喷口根部的遮挡');
 await scrub(70);await button('compare').click();await shot('06-sunward.png','侧逆光：颗粒与扇状尘幕的透视厚度');
 await scrub(83);await shot('07-oblique.png','反向斜视：局部扇形喷口与尾迹纵深');
 await scrub(95);await button('compare').click();await shot('08-outbound.png','飞离：分离的喷口、稀薄尾迹与原生离子尾');
 await scrub(38); // Return to midpass before exercising closure so the natural 100% exit cannot outrun the tester.
 await button('compare').click();assert.equal((await read()).reading.mode,1);await button('launch').click();report.closed=await read();console.log('closed',report.closed.reading?.mode);assert.equal(report.closed.reading.mode,0);assert(report.closed.reading.geometryMounted && report.closed.reading.stockCoreHidden && !report.closed.comparisonOpen);await freeShot('09-closed.png','关闭速度对照后续飞：彗核与局部喷流保留，24 m/s 已恢复');
 await button('launch').focus();await page.keyboard.press('g');await button('compare').waitFor();report.reopen=await read();assert.equal(report.reopen.reading.mode,0);assert.equal(report.reopen.focus,'compare');
 await button('exit').click();await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);report.exit=await read();console.log('exit',report.exit.focus);assert.equal(report.exit.focus,'CANVAS');assert(!report.exit.reading);
 const pos=report.exit.flight.position;await page.keyboard.down('w');await page.waitForTimeout(1050);await page.keyboard.up('w');report.moved=await read();assert(Math.hypot(...report.moved.flight.position.map((n,i)=>n-pos[i]))>.01);
 await go('ori-belt');await page.waitForFunction(()=>document.querySelector('[data-native-flight]').dataset.route==='deep-approach:ori-belt');report.neighbor=await read();assert.equal(report.neighbor.id,'ori-belt');assert.notEqual(report.neighbor.route,report.route);assert.notEqual(report.neighbor.reading?.id,'ori-comet');
 await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);report.neighborExit=await read();
 await go('ori-comet');await button('launch').waitFor();report.reenterDefault=await read();assert.equal(report.reenterDefault.reading.mode,0);assert(report.reenterDefault.reading.geometryMounted&&!report.reenterDefault.comparisonOpen);await button('launch').click();report.reenter=await read();assert.equal(report.reenter.reading.mode,0);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);await page.waitForFunction(()=>document.activeElement.tagName==='CANVAS'&&!document.querySelector('[data-native-flight]').dataset.route);report.keyboardExit=await read();assert.equal(report.keyboardExit.focus,'CANVAS');await go('ori-comet');await button('launch').waitFor();assert(!(await read()).comparisonOpen);await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive&&!document.querySelector('[data-native-flight]').dataset.route);report.closedPanelRouteExit=await read();assert.equal(report.closedPanelRouteExit.focus,'CANVAS');assert(!report.closedPanelRouteExit.reading);
 assert(!errors.some(x=>/shader error|VALIDATE_STATUS|Native flight effect failed|THREE.WebGLProgram/i.test(x)));
 await writeFile(join(out,'replay.json'),JSON.stringify(report,null,2));console.log('REPLAY COMPLETE',report.frames.length);
}catch(error){await writeFile(join(out,'partial.json'),JSON.stringify({...report,error:String(error),latest:await read().catch(()=>null)},null,2));await page.screenshot({path:join(out,'diagnostic.png')}).catch(()=>{});throw error;}
finally{await browser.close();}

