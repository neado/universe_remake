import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { inspect, sha } from './browser.mjs';
import { observerId as id, routes } from '../../../src/celestial-observers/bh-lava/model.mjs';

const [, , src, dest] = process.argv;
assert(src && dest,'node .../replay.mjs <directory containing both frozen products> <new proof directory>');
const out = resolve(dest), route = routes[0], viewport = [1440,900];
const save = (name,obj) => writeFile(join(out,name),JSON.stringify(obj,null,2)+'\n');
const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const targets = JSON.parse(await readFile('coordination/targets.json','utf8')).targets;
assert.deepEqual(targets.find(t=>t.id===id)?.routes,routes);
const sourceCommit = process.env.ATLAS_FROZEN_COMMIT || git('rev-parse','HEAD');
assert.match(sourceCommit,/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/);
if (!process.env.ATLAS_FROZEN_COMMIT) {
  assert.equal(git('status','--porcelain','--','src','assets','tools','explore.html','index.html'),'',
    'Freeze from a committed trial, not an uncommitted worktree');
}
await mkdir(out);
const artifact = async file => ({file,sha256:sha(await readFile(join(out,file)))});
const keys = ['atlas-drift.html','explore/atlas-explore.html'],products = {};
for (const file of keys) {
  await mkdir(dirname(join(out,file)),{recursive:true});
  const bytes = await readFile(join(src,file));
  await writeFile(join(out,file),bytes);
  products[file] = await artifact(file);
  assert.equal(products[file].sha256,sha(bytes));
}
const build = sha(keys.map(p=>p+' '+products[p].sha256+'\n').join(''));
const frames = [], report = {id,sourceCommit,build,products,route,scope:'native-instrument',
  entryPoint:'src/explore/explore-app.js + src/celestial-observers/bh-lava/explore.mjs',
  flightSceneChange:false, viewport, steps:[], observations:{}};

await inspect(join(out,keys[1]),out,async(page,url,snap)=>{
  const guide = page.locator('[data-lava-guide="bh-lava"]');
  const tour = page.locator('[data-lava-tour="bh-lava"]');
  const panel = page.locator('dialog[open][data-lava-instrument="bh-lava"] [data-observer="bh-lava"]');
  const ui = selector=>panel.locator(selector);
  const canvas = ui('canvas[tabindex]'), radius = ui('#radius');
  const press = key=>page.keyboard.press(key);
  const site = i=>ui('[data-site="'+i+'"]').click();
  const mode = i=>ui('[data-mode="'+i+'"]').click();
  const status = async action=>{
    const record = await page.evaluate(()=>{
      const s = window.__ATLAS_EXPLORE__.getStatus();
      const {systemId,lockedWonderId,wonderDiveActive,wonderDiveBodyId,cameraMode,openingActive} = s;
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      return {systemId,lockedWonderId,wonderDiveActive,wonderDiveBodyId,cameraMode,openingActive,
        focus:el?.id || el?.dataset.lavaTour || el?.tagName || null,
        instrument:!!document.querySelector('dialog[open][data-lava-instrument="bh-lava"]')};
    });
    assert.equal(record.systemId,'gargantua-bh');
    report.steps.push({action,...record});
    console.log(action,JSON.stringify(record));
    return record;
  };
  const observation = () => panel.evaluate(frame=>{
    const q = s=>frame.shadowRoot.querySelector(s);
    const selected = key=>Number(q('[data-'+key+'][aria-pressed="true"]').getAttribute('data-'+key));
    const p = q('.spot').getBoundingClientRect();
    return {site:selected('site'),mode:selected('mode'),point:[p.x+p.width/2,p.y+p.height/2],
      name:q('#where').textContent,zoom:q('#zoom').textContent,
      radiusPx:Number(q('#radius').value),hotPct:parseFloat(q('#area').textContent),
      shortK:parseFloat(q('#short').textContent),longK:parseFloat(q('#long').textContent),
      pinned:q('#pin').getAttribute('aria-pressed'),delta:q('#delta').textContent,
      curtainPct:Number(q('#curtain').value),help:q('#help').getAttribute('aria-expanded')};
  });
  async function take(name,caption,station,band) {
    const record = await observation();
    assert.equal(record.site,station);assert.equal(record.mode,band);
    assert.ok(record.shortK>=record.longK && record.longK>=360 && record.shortK<=1470);
    const s=await status('capture '+name);
    assert.equal(s.wonderDiveBodyId,id);assert.equal(s.wonderDiveActive,true);assert.equal(s.instrument,true);
    await snap(name);
    report.observations[name]=record;
    frames.push({...await artifact(name+'.png'),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport});
    return record;
  }
  async function ready() {
    await canvas.waitFor({state:'visible'});
    await page.evaluate(()=>document.fonts.ready);
    const s = await status('instrument opened');
    assert.equal(s.wonderDiveActive,true);assert.equal(s.wonderDiveBodyId,id);
    assert.equal(s.lockedWonderId,id);assert.equal(s.cameraMode,'cruise');
    assert.equal(s.focus,'CANVAS');
    assert.equal(await panel.count(),1);
    assert.ok(await ui('section').evaluate(el=>el.clientWidth>=el.scrollWidth));
    return observation();
  }
  async function leave(action) {
    if (action==='Escape') await press('Escape');
    else await ui('#exit').click();
    await panel.waitFor({state:'detached'});
    const resume=await status(action+' → resume tour');
    assert.equal(resume.focus,id);assert.equal(resume.wonderDiveBodyId,id);
    assert.equal(resume.wonderDiveActive,true);assert.equal(resume.instrument,false);
    await press('Escape');
    await tour.waitFor({state:'detached'});
    const chase=await status('Escape → chase');
    assert.equal(chase.wonderDiveActive,false);assert.equal(chase.cameraMode,'chase');
    assert.equal(chase.focus,'btn-colony');
  }
  report.browser=page.context().browser().version();
  report.query='?system=gargantua-bh&quality=perf';
  await page.goto(url+report.query,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!window.__ATLAS_EXPLORE__?.getStatus());
  if ((await status('load Explore')).openingActive) await press('Escape');
  await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().openingActive);
  if (!await guide.isVisible()) await press('g');
  await guide.waitFor({state:'visible'});
  assert.equal(await guide.count(),1);
  assert.equal(await guide.evaluate(el=>el.previousElementSibling?.dataset.bodyId),id);
  assert.equal(await page.locator('[data-quick-warp="bh-lava"]').count(),1);
  await guide.click();
  const defaults=await ready();
  assert.equal(defaults.site,0);assert.equal(defaults.mode,0);assert.equal(defaults.radiusPx,23);
  assert.equal(defaults.pinned,'false');assert.equal(defaults.help,'false');
  await take('01-eclipse','星影 · 热壳与夜侧',0,0);
  await canvas.press('ArrowRight');
  assert.ok((await observation()).point[0]>defaults.point[0]);
  await canvas.press('ArrowLeft');
  assert.deepEqual(await observation(),defaults);
  await site(1); await take('02-rim','北缘 · 从星缘向内看',1,0);
  await site(2); await radius.press('Home');
  await take('03-fault','断谷 · 5 px 窄光圈',2,0);
  await site(3); await ui('#pin').click();
  const narrow=await take('04-pin','环湖 · 固定 5 px 对照',3,0);
  await radius.press('End');
  const wide=await take('05-expand','环湖 · 同心扩大至 80 px',3,0);
  assert.deepEqual(narrow.point,wide.point);
  assert.equal(narrow.zoom,wide.zoom);
  assert.equal(narrow.radiusPx,5);assert.equal(wide.radiusPx,80);
  assert.equal(wide.pinned,'true'); assert.notEqual(narrow.delta,wide.delta);
  assert.ok(narrow.shortK>wide.shortK && narrow.longK>wide.longK && narrow.hotPct>wide.hotPct);
  report.aperture={before:narrow,after:wide,
    deltaShortK:+(wide.shortK-narrow.shortK).toFixed(1),deltaLongK:+(wide.longK-narrow.longK).toFixed(1)};
  await mode(1);const short=await take('06-short','环湖 · 1.6 µm 热图',3,1);
  await mode(2);const long=await take('07-long','环湖 · 4.8 µm 热图',3,2);
  assert.deepEqual({...short,mode:2},long,'Changing colour channels must not change photometry');
  await ui('#pin').click();await radius.press('Home');await radius.press('PageUp');
  await site(4);await take('08-twin','叠陷 · 长波冷壳',4,2);
  await site(5);await mode(1);await take('09-edge','裂口 · 短波热边',5,1);
  await site(6);await mode(3);await ui('#curtain').press('PageUp');
  assert.ok((await observation()).curtainPct>50);
  await take('10-curtain','西盾 · 交互划屏对照',6,3);
  await ui('#help').click();assert.equal((await observation()).help,'true');
  await press('Escape');assert.equal((await observation()).help,'false');
  await leave('Escape');

  await press('g');await guide.click();
  assert.deepEqual(await ready(),defaults,'G direct reopening must reset station, channels, probe and pin');
  await site(7);await take('11-east','东弧 · 重开后转向东侧',7,0);
  await leave('button');

  await press('g');await page.locator('[data-body-id="bh-lava"] strong').click();
  await tour.waitFor({state:'visible'});
  const stock=await status('G → original bh-lava showcase');
  assert.equal(stock.instrument,false);assert.equal(stock.wonderDiveBodyId,id);
  await tour.click();assert.deepEqual(await ready(),defaults);
  await mode(3);await ui('#curtain').press('PageDown');
  assert.ok((await observation()).curtainPct<50);
  await take('12-disc','巡礼入口 · 全盘双波段拼接',0,3);
  await leave('button');

  await press('g');await page.locator('[data-body-id="bh-moon"] strong').click();
  await page.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='bh-moon');
  const neighbor=await status('G → bh-moon');
  assert.equal(neighbor.wonderDiveActive,true);assert.equal(neighbor.instrument,false);
  assert.equal(await tour.count(),0);assert.equal(await panel.count(),0);
  assert.equal(await guide.isVisible(),false);
  await press('Escape');await page.waitForFunction(()=>!window.__ATLAS_EXPLORE__.getStatus().wonderDiveActive);
  await status('leave neighbor');
});

// Compute a numeric difference directly from the two unmodified PNGs. Exclude
// labels, text, the aperture and the animated scene behind the instrument.
const rect = [440,260,240,220];
function readROI(file) {
  const [x,y,w,h]=rect;
  return execFileSync('convert',[join(out,file),'-crop',w+'x'+h+'+'+y,'+repage','-depth','8','rgb:-']);
}
const a = readROI('06-short.png'), b = readROI('07-long.png');
assert.equal(a.length,rect[2]*rect[3]*3);assert.equal(a.length,b.length);
let changes=0,absSum=0;
for(let i=0;i<a.length;i+=3) {
  const diff=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);
  if(diff) changes++;
  absSum+=diff;
}
report.colourDelta={before:'06-short.png',after:'07-long.png',roiXYWH:rect,beforeRGB:sha(a),afterRGB:sha(b),
  changedPixels:changes,totalPixels:a.length/3,meanAbsoluteRGB:+(absSum/a.length).toFixed(4)};
assert.ok(changes>1000 && absSum/a.length>1);
await save('telemetry.json',report);
const sheetFile='contact.png';
execFileSync('montage',['-font',process.env.CJK_FONT||'/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
  '-pointsize','17','-fill','#ffd5aa','-background','#080e19',
  ...frames.flatMap((f,i)=>['-label',String(i+1).padStart(2,'0')+'  '+f.caption,join(out,f.file)]),
  '-tile','3x4','-geometry','480x300+9+10',join(out,sheetFile)]);
const proof = {schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,
  routes:{[route]:{
    kind:'native-instrument',
    entry:'Explore / gargantua-bh / G → 穆斯塔法裂壳星 → 抵近并观测；另测原巡礼 → 双波段热测',
    exit:'Esc 先关科学说明；Esc 或退出按钮回同一巡礼；Esc 返回 chase',
    reset:'G 重开恢复星影、地貌合成、23 px、未固定、分隔线 50%，探针归位',
    neighbor:'G → bh-moon 进入该卫星巡礼，未出现熔岩仪器或仪器按钮',
    focus:'进入聚焦可键盘取样的画布，退出回巡礼热测按钮，结束巡礼回 btn-colony',
    report:await artifact('telemetry.json'),
    change:{action:'04 环湖保持原位，固定 5 px 后扩大至 80 px；4.8 µm 亮温 (K)',
      channel:'instrument-renderer',before:report.aperture.before.longK,after:report.aperture.after.longK}
  }},frames,sheet:await artifact(sheetFile)};
await save('native-proof.json',proof);
console.log(JSON.stringify({sourceCommit,build,aperture:report.aperture,colourDelta:report.colourDelta},null,2));
