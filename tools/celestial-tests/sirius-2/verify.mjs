import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const output = resolve(root, 'docs/celestial/sirius-2/evidence');
const sha256 = data => createHash('sha256').update(data).digest('hex');
const route = 'atlas-orbit:sirius-2';
const sourceFiles = [
  'src/celestial-observers/sirius-2/index.mjs',
  'src/celestial-observers/sirius-2/planet.mjs',
  'src/celestial-observers/sirius-2/style.mjs',
  'tools/celestial-tests/sirius-2/harness.html',
  'tools/celestial-tests/sirius-2/verify.mjs',
];
const captures = [];
const checks = [];
const faults = [];
const notes = [
  ['01-visible-disc.jpg','disk','炽漠岩星','近轨全貌：夜侧、山脊、断层和被山体分割的尘涡'],
  ['02-rift-close.jpg','rift','赤焰断层','H 隐藏界面：近看谷地内断续的局部热源和两侧岩层'],
  ['03-high-latitude.jpg','pole','北境环山','北部高纬撞击坑内的自遮挡与阴影'],
  ['04-terminator.jpg','dawn','晨光掠境','切向掠地镜头：白色恒星辉光与起伏的地平线'],
  ['05-night-crescent.jpg','night','残月弧','逆光下的尘缘与局部炽热裂隙'],
  ['06-height-palette.jpg','relief','高程图','与 01 同一地形、同一视角，去除尘层和发光后的相对高程'],
  ['07-irradiance-proxy.jpg','thermal','入射图','坡度与自遮挡入射代理，不是实测温度'],
  ['09-dust-plume.jpg','storm','硅尘涡','硅尘涡、地形和断层的相对位置'],
];
const endpoints = new Set(sourceFiles.map(path => '/' + path));
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (path === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (!endpoints.has(path)) { res.writeHead(404); res.end('Not found'); return; }
    const bytes = await readFile(resolve(root,path.slice(1)));
    res.setHeader('Content-Type', path.endsWith('.mjs') ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8');
    res.end(bytes);
  } catch { res.writeHead(500); res.end('Failed'); }
});
await new Promise((ok,reject) => { server.on('error',reject); server.listen(0,'127.0.0.1',ok); });
const url = 'http://127.0.0.1:' + server.address().port + '/tools/celestial-tests/sirius-2/harness.html';
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
    headless: true, args: ['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
  });
  await mkdir(output,{recursive:true});
  function track(p) {
    p.on('pageerror',e=>faults.push(e.message));
    p.on('console',msg=>{ if(msg.type()==='error') faults.push(msg.text()); });
  }
  const expectView = (p,key) => p.waitForFunction(k=>window.siriusHarness.view?.selected===k,key);
  const getView = p => p.evaluate(()=>window.siriusHarness.view);
  async function awaitFrame(p) {
    await p.evaluate(async()=>{ await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); });
  }
  async function capture(p,file,key,description) {
    await expectView(p,key);
    await awaitFrame(p);
    const surface = await p.locator('canvas').evaluate(c => {
      const gl = c.getContext('webgl2');
      const data = new Uint8Array(c.width*c.height*4);
      gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,data);
      let high=0,low=0,sampled=0;
      for(let i=0; i<data.length; i+=4*137) {
        const l = (data[i]+data[i+1]+data[i+2])/3;
        if(l>65)high++;
        if(l<49)low++;
        sampled++;
      }
      return {width:c.width,height:c.height,high,low,sampled,error:gl.getError()};
    });
    assert.equal(surface.error,0);
    assert.ok(surface.high/surface.sampled>.008 && surface.low/surface.sampled>.01,JSON.stringify(surface));
    assert.equal(surface.width,p.viewportSize().width);
    assert.equal(surface.height,p.viewportSize().height);
    assert.equal(await p.locator('.error').isVisible(),false);
    const bytes = await p.screenshot({path:resolve(output,file),quality:94,type:'jpeg',animations:'disabled',timeout:120_000});
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length-2), 0xffd9);
    captures.push({file,type:'component-render',route,description,viewport:p.viewportSize(),view:await getView(p),sha256:sha256(bytes),surface,deviceScaleFactor:1});
  }
  const mobile = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const phone = await mobile.newPage();
  track(phone);
  await phone.goto(url);
  await phone.getByRole('button',{name:'进入天狼星 II'}).tap();
  await expectView(phone,'disk');
  await phone.locator('button[data-view="disk"]').tap();
  await phone.getByRole('button',{name:'隐藏界面'}).tap();
  assert.equal((await getView(phone)).quiet,true);
  await phone.locator('canvas').tap();
  assert.equal((await getView(phone)).quiet,false);
  await phone.locator('button[data-view="night"]').tap();
  await phone.locator('button[data-view="disk"]').tap();
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
  await capture(phone,'08-narrow-touch.jpg','disk','390×844 触控模拟，隐藏与恢复界面，残月弧切回全貌；非真机');
  await phone.getByRole('button',{name:/退出观测/}).tap();
  assert.equal(await phone.evaluate(()=>window.siriusHarness.exits),1);
  checks.push('touch-emulated narrow enter / observe / exit; no horizontal overflow');
  const fallbackPage = await mobile.newPage();
  track(fallbackPage);
  await fallbackPage.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type,...args) {
      return type==='webgl2' ? null : native.call(this,type,...args);
    };
  });
  await fallbackPage.goto(url);
  await fallbackPage.getByRole('button',{name:'进入天狼星 II'}).tap();
  assert.match(await fallbackPage.getByRole('alert').textContent(),/无法启动 WebGL/);
  await fallbackPage.getByRole('button',{name:/退出观测/}).tap();
  assert.equal(await fallbackPage.evaluate(()=>window.siriusHarness.exits),1);
  checks.push('WebGL unavailable: visible failure and exit recovery');
  await mobile.close();
  console.log('PASS: narrow touch and fallback; mobile context closed');
  const desktop = await browser.newContext({viewport:{width:1600,height:900},deviceScaleFactor:1});
  const page = await desktop.newPage();
  track(page);
  await page.goto(url);
  assert.equal(await page.getByRole('button',{name:'进入天狼星 II'}).getAttribute('data-route'),route);
  await page.getByRole('button',{name:'进入天狼星 II'}).click();
  await expectView(page,'disk');
  await awaitFrame(page);
  assert.equal(await page.locator('.error').isVisible(),false,'WebGL2 must initialize');
  checks.push('desktop entered atlas-orbit:sirius-2 in component host; WebGL initialization passed');
  for(const [file,key,button,description] of notes){
    await page.locator('button[data-view="'+key+'"]').click();
    await expectView(page,key);
    assert.equal(await page.locator('h2').textContent(),button);
    assert.ok((await page.locator('h2').boundingBox())?.height>0,'mode heading must render');
    assert.equal(await page.locator('button[data-view="'+key+'"]').getAttribute('aria-pressed'),'true');
    if(key==='rift') await page.keyboard.press('h');
    await capture(page,file,key,description);
    if(key==='rift') await page.keyboard.press('h');
  }
  checks.push('eight view buttons, headings, rendering and selection; 1600 × 900 DPR 1');
  await page.locator('[data-view="disk"]').click();
  const origin = await getView(page);
  await page.locator('.motion').click();
  await page.waitForFunction(a=>window.siriusHarness.view.flying && Math.abs(window.siriusHarness.view.yaw-a)>.03,origin.yaw);
  await page.locator('.motion').click();
  assert.equal((await getView(page)).flying,false);
  await page.locator('.reset').click();
  assert.deepEqual(await getView(page),origin);
  checks.push('flight advances longitude, pauses and resets to preset');
  await page.locator('#azimuth').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  assert.ok(Math.abs((await getView(page)).phase-Math.PI/180)<1e-6);
  await page.locator('#azimuth').fill('103');
  assert.ok(Math.abs((await getView(page)).phase-103*Math.PI/180)<1e-6);
  await page.locator('canvas').focus();
  for(let i=0;i<3;i++)await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('=');
  await page.keyboard.press('h');
  assert.equal((await getView(page)).quiet,true);
  assert.equal(await page.locator('header').isVisible(),false);
  await capture(page,'10-quiet-globe.jpg','disk','净屏自由镜头：偏西转动并放大，光向角 103°，侧看尘缘和夜侧断层');
  await page.keyboard.press('h');
  assert.equal((await getView(page)).quiet,false);
  checks.push('solar direction slider and keyboard + H clean framing and restoration');
  await page.locator('[data-view="disk"]').click();
  await page.locator('canvas').focus();
  const before = await getView(page);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('=');
  const after = await getView(page);
  assert.ok(before.yaw !== after.yaw && before.zoom < after.zoom);
  const canvas = await page.locator('canvas').boundingBox();
  await page.mouse.move(canvas.x+canvas.width/2,canvas.y+canvas.height/2);
  await page.mouse.down();
  await page.mouse.move(canvas.x+canvas.width/2+81,canvas.y+canvas.height/2+24,{steps:4});
  await page.mouse.up();
  const moved = await getView(page);
  assert.ok(moved.yaw !== after.yaw && moved.pitch !== after.pitch);
  await page.mouse.wheel(0,-95);
  await page.waitForFunction(v=>window.siriusHarness.view.zoom>v,moved.zoom);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('status').textContent(),'已退出观测');
  assert.equal(await page.locator('[data-observer=sirius-2]').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'enter');
  assert.equal(await page.evaluate(()=>window.siriusHarness.exits),1);
  await page.getByRole('button',{name:'进入天狼星 II'}).click();
  await expectView(page,'disk');
  await page.getByRole('button',{name:/退出观测/}).click();
  assert.equal(await page.evaluate(()=>window.siriusHarness.exits),2);
  checks.push('keyboard, drag, wheel, Escape / button exit, focus recovery, clean re-entry');
  await desktop.close();
  console.log('PASS: desktop rendering and input lifecycle');
  assert.deepEqual(faults,[]);
  assert.equal(new Set(captures.map(x=>x.sha256)).size,10);
  const files=await Promise.all(sourceFiles.map(async path=>({path,sha256:sha256(await readFile(resolve(root,path)))})));
  const product={kind:'component-source-build-manifest', inputs:files, sha256:sha256(files.map(x=>x.sha256+'  '+x.path+'\n').join(''))};
  const manifest = { route,buildScope:'frozen standalone component + test harness; not a native game build', evidenceType:'component-render', nativeRoute:'not exercised by this harness', engine:await browser.version(), checks, product, captures:captures.sort((a,b)=>a.file.localeCompare(b.file)) };
  await writeFile(resolve(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({route,checks,product:product.sha256,pictures:captures.length,native:'not tested'},null,2));
} finally {
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}
