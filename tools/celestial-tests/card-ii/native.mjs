// Only the frozen, unmodified native game is served. No injected game state or hidden test hooks.
import { readFile, readdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import assert from 'node:assert/strict';
import { run, hash, save } from './browser.mjs';
const root = process.env.NATIVE_DIST;
assert(root, 'Set NATIVE_DIST to the original dist directory');
const product = {};
for (const item of (await readdir(root,{recursive:true,withFileTypes:true})).filter(x=>x.isFile())) {
  const file = join(item.parentPath,item.name);
  const rel = file.slice(root.length+1).replaceAll('\\','/');
  product[rel] = hash(await readFile(file));
}
const tree = Object.keys(product).sort().map(p=>product[p]+'  '+p+'\n').join('');
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const http = createServer(async (req,res)=>{
  const key = req.url.slice(1).split('?')[0];
  if(!Object.hasOwn(product,key)) return res.writeHead(404).end();
  const buf = await readFile(join(root,key));
  if(hash(buf)!==product[key]) return res.writeHead(409).end();
  res.writeHead(200, {'Content-Type':mime[extname(key)] || 'application/octet-stream'}).end(buf);
});
await new Promise(r=>http.listen(0,'127.0.0.1',r));
try {
  const origin='http://127.0.0.1:'+http.address().port;
  console.log('loopback', http.address(), 'process', process.pid);
  await run({width:1280,height:800},async ({page,report,snap,fonts})=>{
    Object.assign(report,{route:'atlas-orbit:card-ii',kind:'native-baseline',integrated:false,
      entry:'moon:carina:card-ii', nativeManifestSha256:hash(tree), product});
    await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
    console.log('native:', await page.title());
    await page.locator('#voyage-open').waitFor({state:'attached'});
    if(await page.locator('#light-chase').isVisible()) await page.keyboard.press('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill('card-ii');
    await page.locator('#voyage-results button').filter({hasText:/Argos II(?!I)/}).click();
    const selected = page.locator('.solar-mode [data-moon="card-ii"][aria-pressed="true"]');
    const state = () => page.evaluate(()=>({
      site:document.querySelector('#location').textContent,
      moon:document.querySelector('[data-moon][aria-pressed="true"]')?.dataset.moon,
      telemetry:document.querySelector('#mission-meta').textContent,
      mode:document.querySelector('#app').className
    }));
    await selected.waitFor();
    const before = await state();
    assert.match(before.site,/船底座.*Argos II(?!I)/);
    assert.match(await page.locator('#planet-detail').textContent(),/Carina d/);
    report.fonts = await fonts('location');
    assert(report.fonts.some(f=>/CJK/.test(f.familyName) && f.glyphCount>0));
    report.selected = before;
    async function enter() {
      await page.locator('[data-view="orbit"]').click();
      await page.locator('#app.flight-mode').waitFor();
      await page.waitForFunction(()=>/Argos II(?!I).*近轨/.test(document.querySelector('#location')?.textContent));
      const s = await state();
      assert.equal(s.moon, 'card-ii'); return s;
    }
    async function exit() {
      await page.keyboard.press('x');
      await selected.waitFor();
      const s = await state();
      assert.equal(s.site,before.site); assert.equal(s.moon,'card-ii');
      assert(!s.mode.includes('flight-mode'));return s;
    }
    const first = await enter();
    assert.match(first.telemetry,/第一视角/);
    await snap('09-native-entry',first);
    await page.keyboard.press('v');
    await page.waitForFunction(()=>document.querySelector('#mission-meta').textContent.includes('星舰追尾'));
    const chase = await state();
    assert.equal(chase.moon, 'card-ii');
    await snap('10-native-observe',chase);
    const returned = await exit();
    await snap('11-native-return',returned);
    report.reentry = await enter();
    report.secondExit = await exit();
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(hash(Object.keys(product).sort().map(p=>product[p]+'  '+p+'\n').join('')),report.nativeManifestSha256);
    await save('native.json',report);
  });
} finally { http.closeAllConnections(); http.close(); }
