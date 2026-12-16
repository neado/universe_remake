import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { GLACIES, SITES, createGlaciesGlobe } from '../../../src/celestial-observers/t1g-i/glacies.mjs';

const require=createRequire(import.meta.url);
const depRequire=process.env.GLACIES_NODE_PATH ? createRequire(resolve(process.env.GLACIES_NODE_PATH,'package.json')) : require;
const THREE=depRequire('three');
const {chromium}=require('playwright');
const sha=b=>createHash('sha256').update(b).digest('hex');
const built=await readFile(resolve(process.argv[2]));
const dest=resolve(process.argv[3]);
await mkdir(dest,{recursive:true});
assert.deepEqual(await readdir(dest),[],'Evidence capture dir must be empty.');
assert.equal(GLACIES.route,'atlas-orbit:t1g-i');
assert.equal(SITES.length,4);
assert.throws(()=>createGlaciesGlobe(THREE,-1),RangeError);
const g=createGlaciesGlobe(THREE,1.7);
const gRelief=createGlaciesGlobe(THREE,1.7,{mode:'relief'});
assert.equal(g.isMesh,true);
assert.equal(g.geometry.parameters.radius,1.7);
assert.equal(g.material.map.source.data.width,512);
assert.equal(g.material.map.source.data.height,256);
assert.equal(g.material.map.colorSpace,THREE.SRGBColorSpace);
assert.ok(g.material.bumpScale>0);
assert.equal(g.userData.glacies.id,GLACIES.id);
assert.notEqual(sha(g.material.map.source.data.data),sha(gRelief.material.map.source.data.data));
for(const mesh of [g,gRelief]) {mesh.geometry.dispose();mesh.material.map.dispose();mesh.material.bumpMap.dispose();mesh.material.dispose();}

const names=['approach','terminator','north-crown','far-hemisphere','near-relief','southern-pass','high-latitude','dark-pass'];
const captions=[
  'Initial approach; Harrow Basin and stylized parent.',
  'Oblique terminator and Glass Meridian.',
  'High northern look at Blue Crown.',
  'Far-side view centered on Far Rim.',
  'Near approach, false-color relief of Harrow Basin.',
  'High southern view in false-color relief.',
  'High-latitude wide-angle visible pass.',
  'Dark oblique approach in false-color relief.',
  'Narrow viewport; cabin instrument layout, not a phone.',
  'Returned to route selection after pressing Exit orbit.',
];
const rows=[];
const errors=[];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:924,height:680},deviceScaleFactor:1,reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('http://glacies.test/**',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:built}));
  await page.goto('http://glacies.test/?route=atlas-orbit%3At1e-i');
  assert.equal(await page.getByRole('button',{name:'Enter Glacies orbit'}).isDisabled(),true);
  await page.goto('http://glacies.test/?route=atlas-orbit%3At1g-i');
  const enter=page.getByRole('button',{name:'Enter Glacies orbit'});
  await enter.click();
  const canvas=page.locator('canvas');
  const instrument=page.getByRole('region',{name:'Glacies orbit observer'});
  await instrument.waitFor();
  assert.equal(await canvas.evaluate(e=>e===e.ownerDocument.activeElement),true);
  const pose=()=>canvas.getAttribute('data-pose');
  const initial=await pose();
  await canvas.press('ArrowRight');
  assert.notEqual(await pose(),initial);
  const beforeDrag=await pose();
  const box=await canvas.boundingBox();
  await page.mouse.move(box.x+450,box.y+217);await page.mouse.down();await page.mouse.move(box.x+514,box.y+234,{steps:5});await page.mouse.up();
  assert.notEqual(await pose(),beforeDrag);
  const beforeWheel=await pose();
  await page.mouse.wheel(0,-153);
  await page.waitForFunction(p=>document.querySelector('canvas').dataset.pose!==p,beforeWheel);
  await page.getByRole('button',{name:'Channel: Visible'}).click();
  assert.equal(await canvas.getAttribute('data-channel'),'relief');
  await canvas.press('m');
  assert.equal(await canvas.getAttribute('data-channel'),'visible');
  await canvas.press('Escape');
  assert.equal(await canvas.count(),0);
  assert.equal(await enter.evaluate(e=>e===e.ownerDocument.activeElement),true);
  await enter.click();
  assert.equal(await pose(),initial,'Re-entry resets pose');
  async function shot(name, label) {
    await page.evaluate(()=>document.fonts.ready.then(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))));
    const bytes=await page.screenshot({path:resolve(dest,name+'.png'),animations:'disabled'});
    const dim=page.viewportSize();
    rows.push({file:name+'.png',kind:'component-render',label,width:dim.width,height:dim.height,bytes:bytes.length,sha256:sha(bytes)});
  }
  const selection=page.getByLabel('Observation program');
  for(let i=0;i<names.length;i++){
    await selection.selectOption(String(i));
    assert.equal(await canvas.getAttribute('data-channel'),[4,5,7].includes(i)?'relief':'visible');
    await shot(String(i+1).padStart(2,'0')+'-'+names[i],captions[i]);
  }
  await page.setViewportSize({width:412,height:713});
  await selection.selectOption('1');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth),true,'No horizontal overflow on narrow view.');
  await shot('09-narrow-terminator',captions[8]);
  await page.setViewportSize({width:924,height:680});
  await page.getByRole('button',{name:'Exit orbit'}).click();
  assert.equal(await canvas.count(),0);
  assert.match(await page.getByRole('status').textContent(),/Returned/);
  assert.equal(await enter.evaluate(e=>e===e.ownerDocument.activeElement),true);
  await shot('10-orbit-exit',captions[9]);
}finally{await browser.close();}
assert.deepEqual(errors,[]);
assert.equal(new Set(rows.map(r=>r.sha256)).size,rows.length);
const version=THREE.REVISION;
await writeFile(resolve(dest,'index.json'),JSON.stringify({
  schemaVersion:1, target:GLACIES.id, route:GLACIES.route,
  classification:'Real Chromium component harness screenshots, not native game or astronomical imagery; narrow viewport, not physical device.',
  product:'esbuild 0.24.2 standalone inline HTML (build.mjs)',
  productSHA256:sha(built), evidence:rows,
},null,2)+'\n');
console.log(JSON.stringify({productSHA256:sha(built),three:version, chromium:browser.version(), screenshots:rows.length,
  tests:['route refusal','entry and focus','keyboard rotation','pointer-drag rotation','wheel zoom','channel toggle and hotkey','Escape and exit button','teardown + focus restore','reset on re-entry','all eight modes','narrow fit','native mesh factory data textures','no browser errors','unique original PNG SHA-256']}));
