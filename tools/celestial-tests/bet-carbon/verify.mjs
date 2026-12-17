// Usage from repository root: node tools/celestial-tests/bet-carbon/verify.mjs [new-output-dir]
// The server only serves the frozen allowlist below, not the repository.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {ID,SYSTEM,ROUTE,ANGLE,stations,lenses,project} from '../../../src/celestial-observers/bet-carbon/model.mjs';
import {isCarbonApproach} from '../../../src/celestial-observers/bet-carbon/index.mjs';
import {chromium} from 'playwright-core';

const src='src/celestial-observers/bet-carbon/';
const tests='tools/celestial-tests/bet-carbon/';
const share=['src/explore/explore-systems-catalog.js','src/explore/flight-controller.js','src/data/trappist-observation.js'];
const files=['index.mjs','model.mjs','optics.mjs','style.mjs'].map(x=>src+x);
const base=process.env.ATLAS_BASE||'.';
const out=process.argv[2]?resolve(process.argv[2]):await mkdtemp(join(tmpdir(),'bet-carbon-'));
if(process.argv[2])await mkdir(out);
console.log('Evidence:',out);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const frozen={};
for(const p of [...files,...share,tests+'fixture.html',tests+'verify.mjs'].sort())
  frozen[p]=await readFile(join(share.includes(p)?base:'.',p));
const hashes=Object.fromEntries(Object.entries(frozen).map(([p,b])=>[p,sha(b)]));
const digest=names=>sha([...names].sort().map(k=>hashes[k]+'  '+k+'\n').join(''));
const served=[...files,...share,tests+'fixture.html'];
const report={id:ID,route:ROUTE,type:'isolated component, original flight controller + catalogue, fixture scene',
  files:hashes,build:digest(served),source:digest(files),captures:[],checks:[],errors:[]};
const check=label=>{report.checks.push(label);console.log('OK',label);};
assert.equal(ROUTE,'deep-approach:bet-carbon');
assert.equal(SYSTEM,'betelgeuse-supergiant');
assert.equal(stations.length,6);
assert.equal(lenses.length,4);
assert(Math.abs(ANGLE-21.83)<.1);
for(const [i,v] of stations.entries()){
  const p=project(i,1600,900,v.spin,0);
  assert(Math.abs(Math.hypot(...p.star)-Math.hypot(1240,12,420)/14.5)<1e-8);
  assert(Math.abs(p.focal*2/(v.range+Math.sqrt(v.range**2-1))-v.radius)<1e-8);
}
const valid={currentSystemId:SYSTEM,warpState:'idle',lockedWonderId:ID,
  wonderMeshes:[{spec:{id:ID,planetType:'obsidian',planetVariant:1}}],
  flightController:{autopilot:{active:false,arrived:true,targetId:ID}}};
assert(isCarbonApproach(valid));
for(const change of [{currentSystemId:'carina-pillars'},{lockedWonderId:'bet-star'},{warpState:'warp'},
  {wonderMeshes:[]},{flightController:{autopilot:{active:true,targetId:'bet-icegiant'}}}])
  assert(!isCarbonApproach({...valid,...change}));
check('exact identity, arrival, negative gates, scale and projection');

const server=createServer((req,res)=>{
  const key=req.url.slice(1)||tests+'fixture.html';
  if(!served.includes(key)){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':key.endsWith('html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','cache-control':'no-store'});
  res.end(frozen[key]);
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
let browser;
try{
  const args=['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  let executablePath=process.env.CHROME_BIN;
  if(!executablePath){
    const {default:c}=await import('@sparticuz/chromium');
    executablePath=await c.executablePath();
    args.unshift(...c.args);
  }
  browser=await chromium.launch({executablePath,args,headless:true});
  report.chromium=browser.version();
  report.viewport={width:1600,height:900,deviceScaleFactor:1};
  report.quality=94;
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,hasTouch:true});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('requestfailed',r=>report.errors.push('request: '+r.url()));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
  await page.goto(url);
  await page.waitForFunction(()=>window.fixture);
  assert.equal(await page.title(),'黑曜碳晶行星 · 组件回归');
  const open=page.locator('[data-bet-carbon="open"]'),dialog=page.locator('dialog[data-bet-carbon="view"]');
  const canvas=dialog.locator('canvas'),views=dialog.locator('.views button'),filters=dialog.locator('.lens button');
  const press=k=>page.keyboard.press(k);
  const tick=async()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  async function settle(){
    await tick();
    await page.waitForFunction(()=>['ready','failed'].includes(document.querySelector('dialog')?.dataset.state));
    assert.equal(await dialog.getAttribute('data-state'),'ready',await dialog.locator('.error').textContent());
    await tick();
  }
  async function drag(x,y,dx,dy){
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:3});await page.mouse.up();
    await settle();
  }
  async function shot(name,station,lens,quiet=false){
    if(quiet)await press('h');
    await page.mouse.move(1,1);
    await settle();
    const state=await dialog.evaluate(el=>({...el.dataset}));
    assert.equal(Number(state.station),station);
    assert.equal(Number(state.lens),lens);
    assert.equal(await dialog.locator('.hud').isHidden(),quiet);
    const pixels=await canvas.evaluate(el=>[el.width,el.height,devicePixelRatio]);
    assert.deepEqual(pixels,[1600,900,1]);
    const bytes=await page.screenshot({type:'jpeg',quality:94,path:join(out,name+'.jpg')});
    report.captures.push({file:name+'.jpg',station,lens,quiet,spin:state.pose,zoom:state.zoom,sha256:sha(bytes),bytes:bytes.length});
    console.log(name,bytes.length,state.pose);
    if(quiet){await page.mouse.click(782,439);assert(await dialog.locator('.hud').isVisible());}
  }

  assert.equal(await open.count(),0);
  await page.evaluate(()=>fixture.engage('bet-hotjup'));
  assert.equal(await open.count(),0);
  await page.click('#approach');
  await page.evaluate(()=>{fixture.tick();fixture.tick();});
  assert.equal(await open.count(),1);
  assert.equal(await page.evaluate(()=>fixture.scene.flightController.getTelemetry().autopilotTargetId),ID);
  const start=Date.now();
  await open.click();await settle();
  report.openToReadyMs=Date.now()-start;
  report.renderer=await canvas.evaluate(el=>{
    const g=el.getContext('webgl2'),dbg=g.getExtension('WEBGL_debug_renderer_info');
    return dbg?g.getParameter(dbg.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER);
  });
  assert.equal(await views.count(),6);
  assert.equal(await filters.count(),4);
  check('engage original AP, no neighbour activation, enter unique observer');
  await shot('01-occultation',0,0);
  await views.nth(1).click();await filters.nth(1).click();
  await shot('02-return',1,1);
  await filters.nth(0).click();await press('3');
  await shot('03-horizon',2,0,true);
  await press('4');await shot('04-folds',3,0,true);
  await views.nth(4).click();await shot('05-cleavage',4,0,true);
  await views.nth(5).click();await shot('06-night',5,0);
  await press('2');await filters.nth(2).click();await settle();
  const before=await dialog.getAttribute('data-pose');
  await drag(740,439,384,-184);
  assert.notEqual(await dialog.getAttribute('data-pose'),before);
  await page.mouse.wheel(0,-80);
  await page.waitForFunction(()=>Number(document.querySelector('dialog').dataset.zoom)>1);
  await shot('07-heat',1,2);
  await press('4');await filters.nth(3).click();await drag(840,408,-266,116);
  await shot('08-relief',3,3);
  await press('r');
  await filters.nth(0).click();await press('1');await press('ArrowLeft');await press('+');await press('+');await settle();
  await drag(815,402,-442,-114);await press('i');
  assert(await dialog.locator('.article').isVisible());
  assert.equal(await dialog.locator('.article a').count(),2);
  await shot('09-boundary',0,0);
  assert.equal(new Set(report.captures.map(c=>c.sha256)).size,9);
  check('6 cameras, 4 channels, pointer drag, wheel, clean view, science and keys');
  await press('Escape');
  assert(await dialog.locator('.article').isHidden());
  await press('Escape');
  assert.equal(await dialog.count(),0);
  assert(await open.evaluate(el=>document.activeElement===el));
  assert.equal(await page.evaluate(()=>fixture.flightKeys),0);
  assert.equal(await page.evaluate(()=>fixture.resets),2);
  await open.press('Enter');await settle();
  assert.equal(await dialog.getAttribute('data-station'),'0');
  await dialog.locator('nav button').last().click();
  assert.equal(await dialog.count(),0);
  await page.click('#release');
  assert.equal(await open.count(),0);
  check('Escape, focus restore, keyboard reentry, button exit, AP disengage');
  await page.setViewportSize({width:390,height:844});
  await page.tap('#approach');await open.tap();await settle();
  await views.nth(4).tap();await filters.nth(3).tap();await settle();
  const frame=await dialog.boundingBox();
  for(const b of await dialog.locator('button:visible').all()){
    const box=await b.boundingBox();
    assert(box.x>=0&&box.y>=0&&box.x+box.width<=frame.width+1&&box.y+box.height<=frame.height+1);
  }
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y}]:[]});
  const portrait=await dialog.getAttribute('data-pose');
  await touch('touchStart',196,333);await touch('touchMove',220,395);await touch('touchCancel');await settle();
  const released=await dialog.getAttribute('data-pose');
  assert.notEqual(released,portrait);
  await page.mouse.move(144,270);await tick();
  assert.equal(await dialog.getAttribute('data-pose'),released);
  await dialog.locator('nav button').first().tap();
  await dialog.locator('.article button').tap();
  assert(await dialog.locator('.article').isHidden());
  await page.setViewportSize({width:844,height:390});await settle();
  await views.nth(5).tap();await settle();
  await page.evaluate(()=>{fixture.scene.currentSystemId='cygnus-x1';fixture.tick();});
  assert.equal(await dialog.count(),0);
  assert.equal(await open.count(),0);
  check('390 × 844 synthetic touch, cancel, article end, 844 × 390 tap, live route teardown');
  await page.evaluate(()=>{fixture.scene.currentSystemId='betelgeuse-supergiant';fixture.tick();});
  await page.evaluate(()=>{
    const native=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(t,...rest){return t==='webgl2'?null:native.call(this,t,...rest);};
  });
  await open.click();
  assert.equal(await dialog.getAttribute('data-state'),'failed');
  assert(await dialog.locator('.error').isVisible());
  await press('Escape');
  assert.equal(await dialog.count(),0);
  check('WebGL2 unavailable: visible failure and usable exit');
  assert.deepEqual(report.errors,[]);
  for(const [p,buf] of Object.entries(frozen))assert.equal(sha(await readFile(join(share.includes(p)?base:'.',p))),sha(buf));
  check('no browser errors or failed requests; frozen inputs unchanged');
  await writeFile(join(out,'capture.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Build SHA-256:',report.build);
}finally{
  if(browser)await browser.close();
  server.close();
}
