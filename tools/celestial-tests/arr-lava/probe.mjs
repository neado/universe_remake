import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {buildSync, version as esbuild} from 'esbuild';
import {chromium} from 'playwright-core';
import {relativeFlux, route} from '../../../src/celestial-observers/arr-lava/index.mjs';

const root = process.cwd();
const source = process.env.ATLAS_REFERENCE || root;
const src = 'src/celestial-observers/arr-lava';
const dir = process.argv[2];
const sha = content => createHash('sha256').update(content).digest('hex');
const inputs = {};
function read(path,base=root){
  const bytes = readFileSync(resolve(base,path));
  inputs[path] = sha(bytes);
  return bytes.toString();
}
for(const file of ['index','panel','survey','relief']) read(src+'/'+file+'.mjs');
for(const path of ['src/data/trappist-observation.js','src/explore/explore-systems-catalog.js','src/explore/flight-controller.js'])
  read(path,source);
const scene = read('src/explore/explore-scene.js',source);
read('tools/celestial-tests/arr-lava/probe.mjs');
const methods = scene.slice(scene.indexOf('  approachWonder(wonderId = null) {'), scene.indexOf('  getFlightTelemetry() {'));
assert.ok(methods.includes('  stopApproach() {') && methods.length < 3000);
assert.equal(route,'deep-approach:arr-lava');
for (const t of [600,1200,2300]) {
  const peak = 2897.77/t;
  assert.ok(relativeFlux(peak,t) > relativeFlux(peak+.1,t));
  assert.ok(relativeFlux(peak,t) > relativeFlux(peak-.1,t));
}
assert.ok(relativeFlux(2,2300)/relativeFlux(2,800) > relativeFlux(4.5,2300)/relativeFlux(4.5,800));

// The real catalogue, approach/stop methods and FlightController run against
// a static mesh fixture. This intentionally does not impersonate the full app.
const harness = `
import * as THREE from 'three';
import { STAR_SYSTEMS } from 'reference/explore/explore-systems-catalog.js';
import { FlightController } from 'reference/explore/flight-controller.js';
import { syncArrLava, arrived, system, target } from './${src}/index.mjs';
class Fixture {
  ${methods}
  canSteerShip(){return this.warpState==='idle' && this.cameraMode==='chase'}
}
const s=new Fixture();
const catalogue=STAR_SYSTEMS.find(star=>star.id===system);
const spec=catalogue.wonders.find(w=>w.id===target);
const mesh=new THREE.Object3D();
mesh.position.fromArray(spec.pos);
Object.assign(s,{cameraMode:'chase',warpState:'idle',undockState:{},currentSystemId:system,
  wonderMeshes:[{spec,mesh}],flightController:new FlightController(),shipPos:mesh.position.clone()});
s.shipPos.z+=150;
let resetCount=0, leaks=0;
const reset=()=>resetCount++;
const sync=()=>syncArrLava(document,s,reset);
window.addEventListener('keydown',()=>leaks++);
window.fixture={
  engage(){ const info=s.approachWonder(target);sync();return info; },
  stop(){const result=s.stopApproach();sync();return result;},
  approach(){
    const state={position:s.shipPos,velocity:new THREE.Vector3(),yaw:0,pitch:0,roll:0};
    const env={bodies:[{...mesh.position,radius:spec.radius,name:spec.name}]};
    for(let i=0;i<1800;i++) {
      const result=s.flightController.step(1/60,state,{},env);
      if(result.autopilotArrived) {
        sync();sync();
        return {steps:i+1,distance:mesh.position.distanceTo(s.shipPos),arrived:arrived(s)};
      }
    }
    throw Error('arrival did not finish');
  },
  routes(){
    const original=s.shipPos.clone();
    const fails=[];
    s.currentSystemId='imperial-core';fails.push(arrived(s));s.currentSystemId=system;
    s.lockedWonderId='arr-moon';fails.push(arrived(s));s.lockedWonderId=target;
    s.warpState='jump';fails.push(arrived(s));s.warpState='idle';
    s.shipPos.z+=170;fails.push(arrived(s));s.shipPos.copy(original);
    return fails;
  },
  away(){s.lockedWonderId='arr-desert';sync();return {resetCount,leaks}},
};
`;
const js=buildSync({
  stdin:{contents:harness,sourcefile:'arr-lava-test.mjs',resolveDir:root},
  alias:{reference:resolve(source,'src')},bundle:true,minify:true,write:false,
  platform:'browser',target:'es2022',legalComments:'none',charset:'utf8'
}).outputFiles[0].text;
const product=buildSync({entryPoints:[src+'/index.mjs'],bundle:true,minify:true,write:false,format:'esm',
  platform:'browser',target:'es2022',legalComments:'none',charset:'utf8'}).outputFiles[0].contents;
const report={route,kind:'component on isolated approach fixture; not native gameplay',inputs,
  sha256:{componentBundle:sha(product),executedFixtureBundle:sha(js)},esbuild,frames:[]};
if(dir) mkdirSync(dir,{recursive:true});
if(dir && existsSync(join(dir,'manifest.json'))) throw Error('Use an empty evidence directory');
let launch={headless:true};
if(process.env.CHROME_BIN) launch.executablePath=process.env.CHROME_BIN;
else {
  const c=(await import('@sparticuz/chromium')).default;
  launch={...launch,executablePath:await c.executablePath(),args:[...c.args],env:{...process.env}};
}
launch.args=[...(launch.args||[]),'--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
const browser=await chromium.launch(launch);
const errors=[];
try {
  report.chromium=browser.version();
  const page=await browser.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.setContent('<!doctype html><html lang="zh"><meta charset="utf-8"><body></body></html>');
  await page.addScriptTag({content:js});
  const open=page.locator('.open'), modal=page.locator('dialog'), canvas=page.locator('canvas');
  const button=name=>page.getByRole('button',{name,exact:true});
  const click=name=>button(name).click();
  const capture=async(name,description)=>{
    await page.mouse.move(1,1);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('.warning').isVisible(),false);
    assert.equal(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth && el.scrollHeight<=el.clientHeight),true);
    if(await page.locator('.aside').isVisible()) {
      const text=page.locator('.aside strong');
      assert.equal(await text.isVisible(),true);
      assert.ok((await text.boundingBox()).width>40);
    }
    const image=await page.screenshot({type:'jpeg',quality:94,animations:'disabled'});
    const entry={name:name+'.jpg',description,...page.viewportSize(),dpr:1,sha256:sha(image),bytes:image.length};
    assert.ok(image.length>30000 && !report.frames.some(f=>f.sha256===entry.sha256));
    if(dir) writeFileSync(join(dir,entry.name),image);
    report.frames.push(entry);
    console.log(entry.name,entry.bytes,entry.sha256.slice(0,12));
  };
  assert.equal((await page.evaluate(()=>fixture.engage())).id,'arr-lava');
  assert.equal(await open.count(),0);
  assert.equal(await page.evaluate(()=>fixture.stop()),true);
  assert.equal(await open.count(),0);
  await page.evaluate(()=>fixture.engage());
  report.arrival=await page.evaluate(()=>fixture.approach());
  assert.equal(report.arrival.arrived,true);
  assert.deepEqual(await page.evaluate(()=>fixture.routes()),[false,false,false,false]);
  assert.equal(await open.count(),1);
  await open.click();
  await capture('01-first-light','日出断崖 · 模型地平线遮挡恒星');
  await page.keyboard.press('ArrowRight');
  await click('2 μm');
  await canvas.click({position:{x:916,y:516}});
  report.short=await page.locator('.aside strong').textContent();
  assert.match(report.short,/K/);
  await capture('02-shortwave','赤道潮沟 · 2 μm 黑体相对辐亮度及所选像元曲线');
  await click('合成光');
  await click('下一机位');
  await click('净景');
  await capture('03-rafts','凝壳群岛 · 净景近掠，亮流中的冷却浮筏');
  await click('显示仪表');
  await click('下一机位');
  await capture('04-occultation','薄暮弧 · 掩星时背光半球与发亮的裂隙');
  await page.keyboard.press('ArrowRight');
  await click('4.5 μm');
  await canvas.click({position:{x:736,y:530}});
  report.long=await page.locator('.aside strong').textContent();
  assert.match(report.long,/K/);
  await capture('05-longwave','旧陆边界 · 4.5 μm 长波伪色及局部热谱');
  await click('合成光');
  await click('下一机位');
  const dragStart=await modal.getAttribute('data-frame');
  await page.mouse.move(780,470);
  await page.mouse.down();
  await page.mouse.move(620,545,{steps:4});
  await page.mouse.up();
  await page.waitForFunction(n=>document.querySelector('[data-atlas-observer]').shadowRoot.querySelector('dialog').dataset.frame!==n,dragStart);
  await capture('06-ridge','夜侧裂隙 · 拖动后低角度观察山脊与后方支流');
  await click('下一机位');
  await click('热阈');
  const slider=page.getByRole('slider');
  await slider.focus();
  const beforeCut=await modal.getAttribute('data-frame');
  await page.keyboard.press('ArrowRight');
  assert.equal(await slider.inputValue(),'1650');
  await page.waitForFunction(()=>document.querySelector('[data-atlas-observer]').shadowRoot.querySelector('.value').textContent==='1650 K');
  await page.waitForFunction(n=>document.querySelector('[data-atlas-observer]').shadowRoot.querySelector('dialog').dataset.frame!==n,beforeCut);
  await canvas.click({position:{x:912,y:496}});
  await capture('07-isotherm','熔池中脊 · 1650 K 模型热阈，非熔点');
  await click('下一机位');
  await click('合成光');
  await capture('08-terminator','反照半球 · 掠射侧光下的绳状褶皱');
  await click('依据');
  assert.equal(await page.locator('.notes').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.notes').isVisible(),false);
  await page.keyboard.press('Escape');
  assert.equal(await modal.isVisible(),false);
  assert.equal(await open.evaluate(b=>b.matches(':focus')),true);
  await page.setViewportSize({width:390,height:844});
  await open.press('Enter');
  assert.equal(await page.locator('h2').textContent(),'日出断崖');
  await click('上一机位');
  await click('2 μm');
  await canvas.click({position:{x:198,y:465}});
  await capture('09-narrow','390×844 模拟窄屏 · 重开后侧照半球短波读数，非手机真机');
  await page.locator('.exit').click();
  assert.equal(await modal.isVisible(),false);
  await open.click();
  report.exit=await page.evaluate(()=>fixture.away());
  assert.equal(report.exit.leaks,0);
  assert.equal(report.exit.resetCount,6);
  assert.equal(await modal.count(),0);
  assert.equal(await open.count(),0);
  assert.deepEqual(errors,[]);
  if(dir)writeFileSync(join(dir,'manifest.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS',report.arrival,report.short,report.long,report.exit,report.sha256);
} finally { await browser.close(); }
