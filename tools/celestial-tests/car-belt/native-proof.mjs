// Real Explore input only; evaluations read state, never move the player,
// set the camera, inject a component or alter the clock or rendering.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { FIELDS } from '../../../src/celestial-observers/car-belt/model.js';
import { targetId as id, route } from '../../../src/celestial-observers/car-belt/index.js';

const [sourceCommit, dir, dest] = process.argv.slice(2);
assert(/^[a-f0-9]{40}([a-f0-9]{24})?$/.test(sourceCommit) && dir && dest,
  'node tools/celestial-tests/car-belt/native-proof.mjs SOURCE_COMMIT DIST NEW_OUTPUT');
const out = resolve(dest);
const names = ['atlas-drift.html','explore/atlas-explore.html'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const ref = file => ({file,sha256:sha(readFileSync(join(out,file)))});
mkdirSync(out); // A new proof cannot overwrite or mix old runs.
mkdirSync(join(out,'explore'));
mkdirSync(join(out,'frames'));
const products = {};
for (const name of names) {
  copyFileSync(resolve(dir,name),join(out,name));
  products[name] = ref(name);
}
const build = sha(names.map(n => n+' '+products[n].sha256+'\n').join(''));
console.log('Frozen build:',build);
const browser = await chromium.launch({
  executablePath:process.env.CHROMIUM || undefined, headless:true,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],
});
const viewport = {width:1280,height:850};
const page = await browser.newPage({viewport,deviceScaleFactor:1,locale:'zh-CN',offline:true});
const errors = [], frames = [], trace = [], readings = [];
page.setDefaultTimeout(150000);
page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
const guide = page.locator('.colony-panel');
const launch = guide.locator('button[data-survey="'+route+'"]');
const panel = page.locator('dialog[data-survey-panel="'+route+'"]');
const $ = selector => panel.locator(selector);
const key = k => page.keyboard.press(k);
const ready = () => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
});
async function read(tag) {
  const state = await page.evaluate(() => {
    const api = window.__ATLAS_EXPLORE__;
    const {systemId,cameraMode,lockedWonderId,intraWarp,wonderDiveBodyId,wonderDiveActive} = api.getStatus();
    const session = api.getSessionStatus();
    return {systemId,cameraMode,lockedWonderId,intraWarp,wonderDiveBodyId,wonderDiveActive,
      session:session.active,position:api.getFlightVector().position};
  });
  console.log(tag,JSON.stringify(state));
  assert.equal(state.systemId,'carina-pillars');
  assert.equal(state.session,false);
  trace.push({tag,...state});
  return state;
}
async function shot(label,caption) {
  await ready();
  const file = 'frames/'+String(frames.length+1).padStart(2,'0')+'-'+label+'.png';
  const png = await page.screenshot({path:join(out,file),type:'png',fullPage:false});
  frames.push({file,sha256:sha(png),caption,route,build,origin:'game-capture',
    captureScope:'viewport',viewport:[viewport.width,viewport.height]});
  console.log(file,caption);
}
async function toggle(open) {
  if (await guide.isVisible()!==open) await key('g');
  await guide.waitFor({state:open?'visible':'hidden'});
}
async function measure(tag) {
  await ready();
  const reading = await panel.evaluate(el => {
    const root = el.firstElementChild.shadowRoot;
    const get = s => root.querySelector(s);
    return {field:get('#name').textContent,km:get('#distance').textContent,
      details:get('#details').textContent,baseline:+get('#baseline').value,
      station:get('.stations [aria-pressed="true"]')?.id,
      diff:get('#diff').getAttribute('aria-pressed')==='true',disabled:get('#diff').disabled,
      focus:root.activeElement?.id || root.activeElement?.textContent || null};
  });
  readings.push({tag,...reading});
  return reading;
}
async function defaults(tag) {
  await panel.waitFor();
  const r = await measure(tag);
  assert.deepEqual([r.field,r.km,r.baseline,r.station,r.diff,r.disabled,r.focus],
    [FIELDS[0].name,'···',12,'left',false,true,'01']);
}
async function restored(tag) {
  await panel.waitFor({state:'detached'});
  assert(await guide.isVisible());
  const focused = await launch.evaluate(el => el===document.activeElement);
  const st = await read(tag);
  trace.at(-1).launchFocused = focused;
  assert(focused);
  assert.equal(st.cameraMode,'chase');
  assert.equal(st.lockedWonderId,id);
}
const gap = r => Number(r.details.match(/([\d.]+) px/)[1]);
try {
  await page.goto(pathToFileURL(join(out,names[1])).href+'?system=carina-pillars',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__ATLAS_EXPLORE__?.getStatus()?.systemId==='carina-pillars');
  assert.equal((await read('entry')).cameraMode,'system');
  await toggle(true);
  await guide.locator('.colony-filter-pill').filter({hasText:'天文现象'}).click();
  assert.equal(await launch.count(),1);
  assert.equal(await launch.evaluate(el=>el.previousElementSibling.dataset.bodyId),id);
  await guide.locator('[data-quick-warp="car-belt"]').click();
  const depart = await read('warp');
  assert.equal(depart.lockedWonderId,id);
  assert.equal(depart.intraWarp?.targetId,id);
  await toggle(false);
  await page.waitForFunction(() => !window.__ATLAS_EXPLORE__.getStatus().intraWarp,null,{timeout:420000});
  const arrival = await read('arrival');
  assert.equal(arrival.cameraMode,'chase');
  assert.equal(arrival.lockedWonderId,id);
  const [x,,z] = arrival.position;
  assert(Math.hypot(x,z+260)>1380 && Math.hypot(x,z+260)<1740);
  await shot('arrival','跃迁抵达 · 带内追尾视角');
  await toggle(true);
  await launch.scrollIntoViewIfNeeded();
  await shot('guide','G 导览 · 天文现象下的双站测距');
  await launch.click();
  await defaults('open');
  const hold = await read('observer-paused');
  await key('g'); await key('b'); await key('Shift+j');
  await ready();
  assert.deepEqual(await read('shortcuts-isolated'),hold);
  assert(await guide.isVisible());
  const canvas = await $('canvas').boundingBox();
  await shot('A','断脊 · A 站，等待第二次采样');
  await $('#right').click();
  const right = await measure('B-12');
  assert.equal(right.km,'72.0');
  assert(!right.disabled);
  await shot('B','断脊 · B 站，视差 '+gap(right)+' px');
  await $('#diff').click();
  const diff = await measure('A-B');
  assert(diff.diff);
  assert.equal(diff.km,right.km);
  await shot('diff','断脊 · 双站差分，远景抵消');
  for(let i=1;i<FIELDS.length;i++){
    await $('.fields button').nth(i).click();
    const reset = await measure('field-'+(i+1));
    assert.equal(reset.km,'···');
    assert(!reset.diff && reset.disabled);
    await $(i%2?'#left':'#right').click();
    const r = await measure('pair-'+(i+1));
    assert.equal(r.field,FIELDS[i].name);
    assert.equal(r.km,FIELDS[i].d.toFixed(1));
    await shot('field-'+(i+1),r.field+' · '+r.km+' km，视差 '+gap(r)+' px');
  }
  const short = readings.at(-1);
  await $('#baseline').press('End');
  const cleared = await measure('recalibrate');
  assert(cleared.baseline===18 && cleared.disabled && cleared.km==='···');
  await $('#right').click();
  const long = await measure('B-18');
  assert.equal(long.km,short.km);
  assert(Math.abs(gap(long)-gap(short)*1.5)<.15);
  await $('#help').click();
  assert(await $('#guide').isVisible());
  await key('Escape');
  assert(!await $('#guide').isVisible());
  assert.deepEqual(await read('before-exit'),hold);
  await key('Escape');
  await restored('escape');
  await toggle(false); await toggle(true);
  await launch.press('Enter');
  await defaults('reopen');
  await $('#exit').click();
  await restored('exit-button');
  await toggle(false);
  await key('b');
  assert.equal((await read('bridge')).cameraMode,'bridge');
  await key('c'); await key('c');
  assert.equal((await read('system')).cameraMode,'system');
  for (const body of [id,'car-comet']) {
    await toggle(true);
    await guide.locator('[data-body-id="'+body+'"] strong').click();
    const tour = await read(body+'-tour');
    assert.equal(tour.wonderDiveBodyId,body);
    assert(tour.wonderDiveActive);
    await toggle(false);
    await page.waitForFunction(start => {
      const api = window.__ATLAS_EXPLORE__;
      return api.getStatus().wonderDiveActive && api.getFlightVector().position.some((v,i)=>Math.abs(v-start[i])>2);
    }, tour.position);
    assert.equal((await read(body+'-moving')).wonderDiveBodyId,body);
    assert.equal(await panel.count(),0);
    await key('Escape');
    const exit = await read(body+'-return');
    assert(!exit.wonderDiveActive);
    assert.equal(exit.cameraMode,'chase');
  }
  assert.deepEqual(errors,[]);
  for (const name of names) assert.deepEqual(products[name],ref(name));
  const report = {id,route,build,sourceCommit,products,browser:browser.version(),canvas,viewport,trace,readings,errors};
  await browser.close();
  writeFileSync(join(out,'run-trace.json'),JSON.stringify({...report,frames},null,2)+'\n');
  const rec = {schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,frames};
  const reportPath = fileURLToPath(new URL('report.py',import.meta.url));
  const metrics = JSON.parse(execFileSync('python3',[reportPath,out],{input:JSON.stringify({frames,canvas,build}),encoding:'utf8'}));
  writeFileSync(join(out,'report.json'),JSON.stringify({...report,metrics},null,2)+'\n');
  rec.routes = {[route]:{
    kind:'native-instrument',entry:'Explore → carina-pillars → G → 天文现象 → 主带跃迁 → G → 双站测距',
    exit:'Esc 先关闭原理，再 Esc 回 G；重开后退出按钮回 G。G 收起 → B 舰桥 → C 两次回系统；标题巡礼移动后 Esc 接管。',
    reset:'切换末视场、基线调到 18 km；退出再 G 关闭并重开，Enter 进入，恢复断脊 A 站、12 km、待读数、差分禁用。',
    neighbor:'另点 car-comet 标题，确认其巡礼 ID、移动及 Esc 接管，没有打开主带观测仪。',
    focus:'首视场 01 获焦；G/B/Shift+J 不穿透；两种退出均回原 G 入口。',
    change:{action:'同一 B 站、断脊、12 km：按差分；比较无文字区域 RGB 像素 SHA-256（04 → 05）。',
      channel:'instrument-renderer',before:metrics.before,after:metrics.after},report:ref('report.json')}};
  rec.sheet = ref('sheet.png');
  writeFileSync(join(out,'native-proof.json'),JSON.stringify(rec,null,2)+'\n');
  console.log('Captured:',JSON.stringify(metrics));
} catch(error) {
  await page.screenshot({path:join(out,'diagnostic.png'),timeout:15000}).catch(()=>{});
  throw error;
} finally { await browser.close(); }
