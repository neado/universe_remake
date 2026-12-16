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
  ['01-visible-disc.jpg','disk','白光全貌','矿物色盘、光向和全盘尘缘'],
  ['02-rift-close.jpg','rift','裂谷近景','局部脊谷和细沙纹'],
  ['03-high-latitude.jpg','pole','北部台地','高纬撞击构造和极侧坡面'],
  ['04-terminator.jpg','dawn','晨昏线','斜入射光及昼夜过渡'],
  ['05-night-crescent.jpg','night','夜侧薄弧','低照度夜侧和受照薄缘'],
  ['06-height-palette.jpg','relief','相对高程','程序高程假色、等值线和图例'],
  ['07-irradiance-proxy.jpg','thermal','辐照代理','入射角的定性假色，不是实测温度'],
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
    const reuse = process.env.SIRIUS_REUSE_DESKTOP === '1' && file !== '08-narrow-touch.jpg';
    const bytes = reuse ? await readFile(resolve(output,file))
      : await p.screenshot({path:resolve(output,file),quality:87,type:'jpeg',animations:'disabled',timeout:120_000});
    assert.equal(bytes.readUInt16BE(0), 0xffd8);
    assert.equal(bytes.readUInt16BE(bytes.length-2), 0xffd9);
    captures.push({file,type:'component-render',route,description,viewport:p.viewportSize(),view:await getView(p),sha256:sha256(bytes),reusedOriginal:reuse});
  }
  const mobile = await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const phone = await mobile.newPage();
  track(phone);
  await phone.goto(url);
  await phone.getByRole('button',{name:'进入天狼星 II'}).tap();
  await expectView(phone,'disk');
  await phone.locator('button[data-view="dawn"]').tap();
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),390);
  await capture(phone,'08-narrow-touch.jpg','dawn','窄屏触控模拟：进入后切换晨昏线并检验布局，非手机真机');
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
  const desktop = await browser.newContext({viewport:{width:1120,height:668},deviceScaleFactor:1});
  const page = await desktop.newPage();
  track(page);
  await page.goto(url);
  assert.equal(await page.getByRole('button',{name:'进入天狼星 II'}).getAttribute('data-route'),route);
  await page.getByRole('button',{name:'进入天狼星 II'}).click();
  await expectView(page,'disk');
  await awaitFrame(page);
  assert.equal(await page.locator('.error').isVisible(),false,'WebGL2 must initialize');
  const pixels = await page.locator('canvas').evaluate(canvas => {
    const gl = canvas.getContext('webgl2');
    const pixel = new Uint8Array(4), off = new Uint8Array(4);
    gl.readPixels(canvas.width >> 1, canvas.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    gl.readPixels(6, 6, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, off);
    return { center: Array.from(pixel), corner: Array.from(off) };
  });
  assert.ok(pixels.center[0]>75 && pixels.corner[0]<45,JSON.stringify(pixels)); checks.push('desktop enter / target route / rendered WebGL pixel');
  for(const [file,key,button,description] of notes){
    await page.locator('button[data-view="'+key+'"]').click();
    await expectView(page,key);
    assert.equal(await page.locator('h2').textContent(),button);
    assert.ok((await page.locator('h2').boundingBox())?.height>0,'mode heading must render');
    assert.equal(await page.locator('button[data-view="'+key+'"]').getAttribute('aria-pressed'),'true');
    await capture(page,file,key,description);
  }
  checks.push('seven independently captured mode / viewpoint states');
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
  assert.equal(new Set(captures.map(x=>x.sha256)).size,8);
  const files=await Promise.all(sourceFiles.map(async path=>({path,sha256:sha256(await readFile(resolve(root,path)))})));
  const product={kind:'component-source-build-manifest', inputs:files, sha256:sha256(files.map(x=>x.sha256+'  '+x.path+'\n').join(''))};
  const manifest = { route, evidenceType:'component-render', nativeRoute:'not exercised by this harness', engine:await browser.version(), checks, product, captures:captures.sort((a,b)=>a.file.localeCompare(b.file)) };
  await writeFile(resolve(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({route,checks,product:product.sha256,pictures:captures.length,native:'not tested'},null,2));
} finally {
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}
