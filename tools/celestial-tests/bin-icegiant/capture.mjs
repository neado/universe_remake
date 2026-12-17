// A real component render, not a synthetic native-game success.
// Serve the exact in-memory bundle via Playwright's local request routing.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build, version } from 'esbuild';
import { chromium } from 'playwright-core';

const record=process.argv.includes('--record');
const root=new URL('../../../',import.meta.url);
const out=new URL('docs/celestial/bin-icegiant/evidence/',root);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const result=await build({
  absWorkingDir:fileURLToPath(root),entryPoints:['src/celestial-observers/bin-icegiant/index.js'],
  bundle:true,write:false,metafile:true,charset:'utf8',format:'esm',target:'es2020',minify:true
});
const bytes=result.outputFiles[0].contents;
const buildSHA256=sha(bytes);
const inputs={};
for(const file of Object.keys(result.metafile.inputs).sort()) {
  assert.ok(file.startsWith('src/celestial-observers/bin-icegiant/'));
  inputs[file]=sha(readFileSync(new URL(file,root)));
}
if(!record) {
  const frozen=JSON.parse(readFileSync(new URL('manifest.json',out),'utf8'));
  assert.equal(buildSHA256,frozen.buildSHA256);
}
let options={executablePath:process.env.ICE_CHROME};
if(!options.executablePath) {
  const bin=(await import('@sparticuz/chromium')).default;
  options={executablePath:await bin.executablePath(),args:bin.args};
}
const browser=await chromium.launch(options);
try {
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1,hasTouch:true});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
  const files=[],frames=[];
  const host=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>组件验证</title>
    <body><script type="module">
      import {syncCygnusIce} from './ice.js';
      const scene = window.scene = {currentSystemId:'cygnus-binary',
        wonderDive:{systemId:'cygnus-binary',bodyId:'bin-icegiant',active:true,paused:false}};
      window.resets=0; window.leaks=0;
      window.addEventListener('keydown',()=>window.leaks++);
      window.sync=()=>syncCygnusIce(document,scene,()=>window.resets++);
    </script></body></html>`;
  await page.route('**/*',route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/ice.js') return route.fulfill({contentType:'text/javascript',body:Buffer.from(bytes)});
    if(pathname==='/') return route.fulfill({contentType:'text/html',body:host});
    return route.fulfill({status:204});
  });
  await page.goto('https://ice.test/');
  await page.waitForFunction(()=>typeof window.sync==='function');
  const el=sel=>page.locator(sel);
  const click=sel=>el(sel).click();
  const key=answer=>page.keyboard.press(answer);
  const settle=async()=>{
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));
    });
    assert.equal(await el('.error').isVisible(),false);
    assert.deepEqual(errors,[]);
  };
  const shot=async(file,action)=>{
    await settle();
    const [width,height]=await el('canvas').evaluate(c=>[c.width,c.height]);
    assert.deepEqual([width,height],Object.values(page.viewportSize()));
    const jpeg=await page.screenshot({type:'jpeg',quality:94,scale:'device'});
    assert.ok(jpeg.length>22000);
    console.log(file,jpeg.length); files.push([file,jpeg]);
    frames.push({file,width,height,action,sha256:sha(jpeg)});
  };
  const paused=()=>page.evaluate(()=>window.scene.wonderDive.paused);
  await page.evaluate(()=>{window.scene.wonderDive.bodyId='bin-moon';window.sync();});
  assert.equal(await el('.open').count(),0);
  await page.evaluate(()=>{window.scene.wonderDive.bodyId='bin-icegiant';window.sync();window.sync();});
  assert.equal(await el('.open').count(),1);
  await click('.open');
  assert.equal(await paused(),true);
  await shot('01-binary.jpg','双照 · 按钮进入，显示操控与模型角度');
  await click('[data-view="1"]'); await key('h');
  await shot('02-eyewall.jpg','风眼 · H 隐藏界面，两道逆向缠卷的伴云');
  await key('3');
  await shot('03-blade.jpg','薄刃 · 近共面观测，红蓝星芒在两侧');
  await page.mouse.click(420,300);
  assert.ok(await el('.hud').isVisible());
  await click('[data-view="3"]'); await click('#hide');
  await shot('04-polar.jpg','极冠 · 北极偏心光帘与环盘');
  await key('5');
  await shot('05-divisions.jpg','环隙 · 接近细环和低密度区');
  await key('6'); await key('h');
  await page.mouse.click(584,155);
  await settle();
  assert.match(await el('.read').textContent(),/蓝 0.84 · 1.56R.*红 0.66 · 不相交/);
  await shot('06-crossing.jpg','弧影 · 点按 (584,155)，蓝光在 1.56R 穿环，红光不交');
  await click('[data-light="1"]');
  await settle();
  const cloudPatch={clip:{x:810,y:240,width:340,height:365}};
  const blue=sha(await page.screenshot(cloudPatch));
  await click('[data-light="2"]');
  await settle();
  const red=sha(await page.screenshot(cloudPatch));
  assert.notEqual(blue,red);
  assert.doesNotMatch(await el('.read').textContent(),/蓝/);
  await key('l');
  assert.equal(await el('[data-light="0"]').getAttribute('aria-pressed'),'true');
  await click('[data-view="6"]'); await key('h');
  await shot('07-aurora.jpg','背照 · 夜侧冷色极光与两束星光');
  await key('8');
  await shot('08-distance.jpg','远望 · 行星在两侧环段投下不同颜色的影子');
  await key('h'); await click('#info');
  assert.equal(await el('aside a').count(),3);
  await key('Escape');
  assert.equal(await el('aside').isVisible(),false);
  assert.equal(await paused(),true);
  await page.mouse.move(805,411);
  const still=sha(await page.screenshot({clip:{x:380,y:170,width:780,height:520}}));
  await click('#play'); await settle();
  assert.equal(await el('#play').textContent(),'暂停');

  await page.waitForTimeout(260); await settle();

  await click('#play'); await settle();
  assert.notEqual(still,sha(await page.screenshot({clip:{x:380,y:170,width:780,height:520}})));
  await page.mouse.move(805,411); await page.mouse.wheel(0,-169); await settle();
  assert.match(await el('output').textContent(),/1\.26×/);
  await click('#reset'); await settle();
  assert.match(await el('output').textContent(),/1\.00×/);
  await key('Escape');
  assert.equal(await el('dialog').isVisible(),false);
  assert.equal(await paused(),false);
  assert.ok(await el('.open').evaluate(b=>b.getRootNode().activeElement===b));
  assert.equal(await page.evaluate(()=>window.leaks),0);
  await page.setViewportSize({width:390,height:844});
  await el('.open').tap(); await settle();
  assert.equal(await el('[data-view="0"]').getAttribute('aria-pressed'),'true');
  await el('[data-light="2"]').tap();
  await page.mouse.move(120,390);await page.mouse.down();
  await page.mouse.move(244,482,{steps:4});await page.mouse.up();await settle();
  assert.match(await el('output').textContent(),/50\.2°.*仅红星/);
  await shot('09-red.jpg','390×844 窄屏 · 重新进入，触控切到红星，拖动至仰角 50.2°');
  for(const [width,height] of [[320,568],[844,390],[1280,720]]) {
    await page.setViewportSize({width,height});await settle();
    const outside=await el('button:visible').evaluateAll(list=>list.filter(b=>{
      const rect=b.getBoundingClientRect();
      return rect.left<0||rect.right>innerWidth+.1||rect.top<0||rect.bottom>innerHeight+.1;
    }).map(b=>b.innerText));
    assert.deepEqual(outside,[]);
  }
  await click('#exit');
  assert.equal(await paused(),false);
  await page.evaluate(()=>{window.scene.wonderDive.paused=true;window.sync();});
  await click('.open'); await settle();
  await page.evaluate(()=>{window.scene.wonderDive.active=false;window.sync();});
  assert.equal(await el('[data-observer="bin-icegiant"]').count(),0);
  assert.equal(await paused(),true);
  assert.equal(await page.evaluate(()=>window.resets),6);
  assert.deepEqual(errors,[]);
  assert.equal(new Set(frames.map(f=>f.sha256)).size,frames.length);
  const manifest={id:'bin-icegiant',route:'deep-approach:bin-icegiant',scope:'component only; no native integration',
    build:'esbuild '+version+' ESM, ES2020, utf8, minified',buildSHA256,inputs,
    browser:'Chromium '+browser.version(),dpr:1,quality:94,frames};
  if(record) {
    mkdirSync(out,{recursive:true});
    for(const [file,raw] of files) writeFileSync(new URL(file,out),raw);
    writeFileSync(new URL('manifest.json',out),JSON.stringify(manifest,null,2)+'\n');
  }
  console.log('bin-icegiant component PASS',buildSHA256,browser.version(),frames.length,'JPEGs',errors.length,'errors');
} finally {await browser.close();}
