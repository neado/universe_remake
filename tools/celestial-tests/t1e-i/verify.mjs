// node tools/celestial-tests/t1e-i/verify.mjs [--capture]
// Playwright supplied by verifier. Optional CHROMIUM_PATH selects its browser.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {target,mountEosObserver} from '../../../src/celestial-observers/t1e-i/index.mjs';
import {model} from '../../../src/celestial-observers/t1e-i/scene.mjs';
import {makeRelief} from '../../../src/celestial-observers/t1e-i/relief.mjs';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const prefix='src/celestial-observers/t1e-i/';
const entry='tools/celestial-tests/t1e-i/preview.html';
const paths=['index','relief','scene','prepare','sky','terrain','fallback'].map(name=>prefix+name+'.mjs');
paths.push(entry);
const dest=root+'docs/celestial/t1e-i/evidence/';
const capture=process.argv.includes('--capture');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const sources=new Map();
for (const path of paths) sources.set('/'+path,await readFile(root+path));
const buildHash=digest(Buffer.concat([...sources.values()]));
const build={sha256:buildHash,method:'SHA-256 of exact module and harness bytes concatenated in listed order, no separators',inputs:paths.map(path=>({path,sha256:digest(sources.get('/'+path))}))};
assert.equal(target.route,'atlas-orbit:t1e-i');
assert.equal(target.key,'moon:trappist-1:t1e-i');
assert.throws(()=>mountEosObserver(null,{route:'atlas-orbit:t1g-i'}),RangeError);
assert.throws(()=>model(NaN),RangeError);
assert.throws(()=>model(66),RangeError);
assert.equal(model(39).zone,'inner');assert.equal(model(40).zone,'edge');
assert.equal(model(45).zone,'edge');assert.equal(model(46).zone,'outer');
assert.ok(model(34).hill>85000&&model(34).hill<88000);
assert.ok(Math.abs(model(50).hours/model(25).hours-Math.sqrt(8)) < 1e-12);
const a=makeRelief(256), b=makeRelief(256);
assert.deepEqual(a.h,b.h);
for(const data of [a.h,a.east,a.north,a.dust])assert.ok(data.every(Number.isFinite));

const require=createRequire(import.meta.url);
let playwright;
try {playwright=require('playwright-core');} catch {playwright=require('playwright');}
const {chromium}=playwright;
const server=createServer((req,res)=>{
  const bytes=sources.get(req.url);
  if(!bytes){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':req.url.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store'});
  res.end(bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
const screenshots=[],errors=[];
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,hasTouch:true});
  page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{console.error(e);errors.push(e.message);});
  page.on('requestfailed',req=>errors.push(req.url()));
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+entry);
  const viewer=page.locator('[data-observer="t1e-i"]');
  const canvas=viewer.locator('canvas');
  const launch=page.locator('#launch');
  const btn=s=>page.getByRole('button',{name:s,exact:true});
  const rendered=()=>page.waitForFunction(()=>{
    const n=document.querySelector('[data-observer="t1e-i"]');
    if(!n?.dataset.rendered)return false;
    const r=n.shadowRoot,s=JSON.parse(n.dataset.rendered);
    return r.querySelector('canvas').width===innerWidth&&r.querySelector('canvas').height===innerHeight&&r.querySelector('[aria-pressed="true"]').dataset.view===s.view&&[...r.querySelectorAll('input')].every(i=>s[i.dataset.key]===+i.value);
  });
  const snapshot=async()=>{await rendered();return JSON.parse(await viewer.getAttribute('data-rendered'));};
  async function adjust(key,value) {
    const el=page.locator('[data-key="'+key+'"]');
    assert.equal(await el.isVisible(),true);
    await el.fill(String(value));
    assert.equal(Number(await el.inputValue()),value);
  }
  async function record(file,description) {
    const state=await snapshot();
    await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(r));});
    const overflow=await viewer.evaluate(n=>{
      const r=n.shadowRoot;
      return [...r.querySelectorAll('button,input,output,p,h1,nav,.stats,.notice,.scale')].filter(el=>{
        const b=el.getBoundingClientRect();
        return b.width&&(b.left < -1 || b.right>innerWidth+1 || b.top< -1 || b.bottom>innerHeight+1);
      }).map(el=>el.textContent||el.dataset.key);
    });
    assert.deepEqual(overflow,[]);
    const engine=await canvas.getAttribute('data-engine');
    assert.equal(engine,state.view==='map'?'map':state.view==='orbit'?'diagram':'mesh');
    const hud=await viewer.locator('nav').isVisible();
    if (hud) await canvas.click({position:{x:2,y:2}});
    const bytes=await page.screenshot({type:'jpeg',quality:95,scale:'css'});
    assert.ok(bytes.length>12500,'empty screenshot');
    if(capture){await mkdir(dest,{recursive:true});await writeFile(dest+file,bytes);}
    screenshots.push({file,description,engine,hud,sha256:digest(bytes),bytes:bytes.length,state,...page.viewportSize()});
    console.log(file,bytes.length);
  }
  await launch.click();
  assert.deepEqual(await snapshot(),{view:'image',light:-73,longitude:13,zoom:1.3,percent:34});
  const clean=page.locator('.clean');
  await clean.hover(); await clean.click(); assert.equal(await viewer.locator('nav').isVisible(),false);
  await record('01-eos.jpg','目视全貌，母星与双坑同框');
  await canvas.click({position:{x:760,y:300}});assert.equal(await viewer.locator('nav').isVisible(),true);
  await btn('掠地').click();
  await canvas.press('h');assert.equal(await viewer.locator('nav').isVisible(),false);
  await record('02-saddle.jpg','双坑边缘与鞍部，掠射光近察');
  await canvas.press('h');
  await adjust('longitude',122);await adjust('light',62);await adjust('zoom',1.75);
  await record('09-scarp.jpg','掠地模式 · 背面掠光山脊与孤坑');
  await btn('目视').click();
  await adjust('longitude',-19);await adjust('zoom',1.7);await adjust('light',64);
  await record('10-eyewall.jpg','目视模式 · 反向照明下的年轻坑缘与射纹');
  await btn('高程').click();await adjust('zoom',1.2);await adjust('longitude',117);
  await record('03-far-basin.jpg','背面孤坑的相对高程与等值线');
  await btn('全图').click();await adjust('longitude',12);
  await record('04-map.jpg','全域展开，南部双沟与多个撞击坑');
  await btn('受光').click();await adjust('longitude',-42);await adjust('light',68);await adjust('zoom',.9);
  await record('05-incidence.jpg','坡面入射权重，假色而非温度');
  await btn('轨道').click();await adjust('percent',52);
  assert.match(await page.locator('.stats').textContent(),/超出参考外缘/);
  await record('06-trial.jpg','卫星轨道试算，半径超出顺行参考外缘');
  await adjust('percent',35);assert.match(await page.locator('.stats').textContent(),/参考外缘以内/);
  await btn('记录').click();await btn('离开观测').click();
  assert.equal(await viewer.count(),0);assert.equal(await launch.evaluate(e=>e===document.activeElement),true);
  assert.match(await page.locator('#log').textContent(),/atlas-orbit:t1e-i · 已退出 · orbit/);
  await launch.click();assert.equal((await snapshot()).percent,35);assert.equal((await snapshot()).view,'orbit');
  await btn('重置视角').click();await rendered();
  await page.mouse.move(940,350);await page.mouse.down();await page.mouse.move(1130,350,{steps:2});await page.mouse.up();
  const dragState=await snapshot();assert.ok(dragState.longitude < -62,JSON.stringify(dragState));
  await canvas.press('ArrowRight');assert.equal((await snapshot()).longitude,dragState.longitude+6);
  await adjust('light',123);await adjust('zoom',1.1);
  await record('07-limb.jpg','拖转至西侧，暖色窄光缘');
  await page.setViewportSize({width:390,height:844});
  await btn('高程').tap();await adjust('longitude',-3);await adjust('zoom',1.05);
  await record('08-portrait.jpg','窄屏触控模拟，双坑地形对照');
  await btn('更新记录').tap();await canvas.press('Escape');
  assert.equal(await viewer.count(),0);
  await launch.tap();assert.equal((await snapshot()).view,'relief');
  await clean.tap();assert.equal(await viewer.locator('nav').isVisible(),false);
  await canvas.tap();assert.equal(await viewer.locator('nav').isVisible(),true);
  await btn('离开观测').tap();assert.equal(await viewer.count(),0);
  assert.equal(await launch.evaluate(e=>e===document.activeElement),true);
  assert.deepEqual(errors,[]);
  assert.equal(new Set(screenshots.map(s=>s.sha256)).size,10);
  const result={target,kind:'component only / Chromium / narrow viewport is not a phone',browser:browser.version(),build,screenshots,componentChecks:['target identity & rejection','finite deterministic relief','model limits','enter + controls + record + exit + restore','drag + keyboard + touch emulation + Escape','hover + clean mode + canvas return + H + touch restore','oblique flyby + relief + sun + chart + cylindrical map; mesh path verified','visible controls fit viewport; no page errors'],nativeIntegration:'not tested by this harness'};
  if(capture)await writeFile(dest+'index.json',JSON.stringify(result,null,2)+'\n');
  else {
    const checked=JSON.parse(await readFile(dest+'index.json','utf8'));
    assert.deepEqual(checked.build,build);
    assert.equal(checked.screenshots.length,screenshots.length);
    for(const [i,s] of checked.screenshots.entries()){
      assert.equal(s.file,screenshots[i].file);assert.deepEqual(s.state,screenshots[i].state);
      assert.equal(s.hud,screenshots[i].hud);assert.equal(s.engine,screenshots[i].engine);
      assert.equal(digest(await readFile(dest+s.file)),s.sha256);
    }
  }
  console.log('PASS component only',buildHash,'Chromium',browser.version());
} finally {await browser?.close();server.close();}
