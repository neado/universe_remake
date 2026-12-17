// Replay only the frozen Explore product. All actions are buttons, keys or visible canvas picks.
import assert from 'node:assert/strict';
import {resolve, join} from 'node:path';
import {mkdir, readFile, writeFile, copyFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {inspect,sha,digest} from './host.mjs';

const root=resolve(process.env.OUTPUT || '');
assert(process.env.OUTPUT,'Set OUTPUT to a new private replay directory.');
const frozen=resolve(process.argv[2] || 'dist');
assert.notEqual(root,frozen);
const sourceCommit=process.env.SOURCE_COMMIT || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit));
const id='car-toxic', route='deep-approach:car-toxic', viewport=[1440,920];
const names=['atlas-drift.html','explore/atlas-explore.html'];
const artifact=async file=>({file,sha256:await sha(join(root,file))});
const products={};
await mkdir(join(root,'explore'),{recursive:true});
for(const name of names){
  await copyFile(join(frozen,name),join(root,name));
  products[name]=await artifact(name);
}
const build=digest(names.map(name=>name+' '+products[name].sha256+'\n').join(''));
const frames=[], readings=[], states=[];
const game=join(root,names[1]);
let roi, camera, before, after;
const report={id,route,sourceCommit,build,products,states,readings,viewport};
const save=async(file,data)=>writeFile(join(root,file), JSON.stringify(data,null,2)+'\n');
console.log('source',sourceCommit,'build',build);

await inspect(game,async(page,url,shoot)=>{
  report.chromium=page.context().browser().version();
  await page.goto(url+'?system=carina-pillars');
  await page.waitForFunction(()=>!!window.__ATLAS_EXPLORE__);
  const key=k=>page.keyboard.press(k);
  const status=async label=>{
    const s=await page.evaluate(()=>{
      const {systemId,cameraMode,wonderDiveActive,wonderDiveBodyId,lockedWonderId,wonderDiveName,orbitalState}=
        window.__ATLAS_EXPLORE__.getStatus();
      return {systemId,cameraMode,wonderDiveActive,wonderDiveBodyId,lockedWonderId,wonderDiveName,orbitalState};
    });
    states.push({label,...s});
    assert.equal(s.systemId,'carina-pillars');
    console.log(label,s.cameraMode,s.wonderDiveBodyId,s.lockedWonderId);
    return s;
  };
  const guide=page.locator('[data-car-toxic-entry="guide"]'), dive=page.locator('[data-car-toxic-entry="dive"]');
  const title=page.locator('[data-body-id="car-toxic"] strong');
  const modal=page.locator('dialog[data-car-toxic][open]');
  const child=s=>modal.locator(s);
  const click=s=>child(s).click();
  const frame=async expected=>{
    await child('canvas[data-frame="'+expected+'"]').waitFor({state:'visible'});
    const elapsed=await child('#elapsed').inputValue();
    assert.equal(elapsed,expected.split('/')[2]);
  };
  const read=async()=>Object.fromEntries(await Promise.all(['lat','arc','lon','value','time'].map(async k=>[k,await child('#'+k).innerText()])));
  const shot=async(name,caption,expected,legacy)=>{
    if(expected){
      await frame(expected);
      readings.push({file:name+'.png',expected,...await read()});
    }
    await shoot(name);
    const file=name+'.png';
    const pixels=await readFile(join(root,file));
    assert.deepEqual([pixels.readUInt32BE(16),pixels.readUInt32BE(20)],viewport);
    frames.push({...await artifact(file),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport,legacy});
  };
  const focus=async (button,label)=>{
    assert.equal(await modal.count(),0);
    await button.waitFor({state:'visible'});
    const focused=await button.evaluate(el=>el===document.activeElement);
    states.push({label,focused,entry:await button.innerText()});
    assert(focused,label);
  };
  const enter=async(button,expected)=>{
    await button.click();
    await modal.waitFor({state:'visible'});
    assert.equal(await modal.getAttribute('data-car-toxic'),expected);
    assert(await child('#exit').evaluate(el=>el.matches(':focus')));
    await frame('disk/amber/6/0/true');
    assert.equal((await read()).value,'77.8');
  };
  const start=await status('Explore launch');
  assert.equal(start.cameraMode,'system');
  assert.equal(start.orbitalState,'FREE');
  await key('g');
  await guide.waitFor({state:'visible'});
  await guide.scrollIntoViewIfNeeded();
  assert.equal(await title.innerText(),'琥珀毒雾外行星');
  assert.equal(await page.locator('[data-body-id="car-toxic"] + [data-car-toxic-entry="guide"]').count(),1);
  assert.equal(await guide.count(),1);
  await shot('01-guide','G 导览 · 目标行与独立观测按钮');
  await title.click();
  await key('Shift+g');
  await dive.waitFor({state:'visible'});
  const locked=await status('Target approach');
  assert(locked.wonderDiveActive);
  assert.equal(locked.wonderDiveBodyId,id);
  assert.equal(locked.lockedWonderId,id);
  assert.equal(await page.locator('#scan-title').textContent(),locked.wonderDiveName);
  await shot('02-approach','原滑翔 · 琥珀毒雾专属入口');
  await enter(dive,'dive');
  await shot('03-amber','琥珀眼 · 6 h 默认观测','disk/amber/6/0/true','01-amber.png');
  await click('#marks');
  await click('#start');
  await frame('disk/amber/0/0/false');
  before=await read();
  assert.equal(before.arc,'0 km');
  assert.equal(before.value,'待比较');
  camera=await child('canvas').boundingBox();
  assert(camera.width>300 && camera.height>300);
  roi={x:Math.round(camera.x+camera.width/2)-128,y:Math.round(camera.y+camera.height/2)-128,width:256,height:256};
  await shot('04-start','同机位 · 隐藏标记，起点 0 h','disk/amber/0/0/false');
  await click('#end');
  await frame('disk/amber/12/0/false');
  after=await read();
  assert.equal(after.arc,'3362 km');
  assert.equal(after.value,'77.8');
  assert.notEqual(before.lon,after.lon);
  assert.deepEqual(camera,await child('canvas').boundingBox());
  await shot('05-end','同机位 · 隐藏标记，12 h 后','disk/amber/12/0/false');
  await key('g'); await key('Shift+j'); await key('2');
  await frame('disk/amber/12/0/false');
  assert.deepEqual(await status('Instrument isolates G, Shift+J, 2'),locked);
  await key('Escape');
  await focus(dive,'Esc restores approach action');
  assert.deepEqual(await status('Resume approach'),locked);
  await key('Escape');
  await dive.waitFor({state:'detached'});
  assert.equal((await status('Cancel approach')).wonderDiveActive,false);
  await key('2');
  const home=await status('Return to system');
  assert.equal(home.cameraMode,'system');
  await key('g');
  await enter(guide,'guide');
  await click('[data-view="eye"]'); await click('#start');
  await shot('06-core','风眼近观 · 起点不报告速度','eye/amber/0/0/true','02-core.png');
  await click('[data-view="pole"]'); await click('[data-mark="1"]'); await click('[data-band="uv"]'); await click('#end');
  await shot('07-north','模拟紫外 · 北极冠 12 h','pole/uv/12/1/true','03-violet.png');
  assert.equal((await read()).value,'8.6');
  await click('#reset'); await click('[data-view="night"]'); await click('#marks');
  await shot('08-limb','暮弧 · 云层与晨昏交界','night/amber/6/0/false','04-crescent.png');
  await click('[data-view="chart"]'); await click('[data-band="diff"]');
  await frame('chart/diff/6/0/false'); await click('canvas');
  await shot('09-delta','展开 · 自由取点与时差图','chart/diff/6/-1/true','05-delta.png');
  assert.match((await read()).lat,/自由取点/);
  await click('[data-view="pair"]'); await click('[data-mark="2"]'); await click('[data-band="amber"]'); await click('#end');
  await shot('10-pair','南风带 · 双时相对照','pair/amber/12/2/true','06-south-wind.png');
  assert.equal((await read()).value,'40.6');
  await click('[data-view="eye"]'); await click('[data-band="diff"]');
  const slider=child('#elapsed');
  await slider.press('Home');
  for(let i=0;i<7;i++) await slider.press('ArrowRight');
  await shot('11-shear','近观时差 · 方向键调至 3.5 h','eye/diff/3.5/2/true','07-shear.png');
  await click('[data-view="south"]'); await click('[data-band="uv"]'); await click('#end');
  await shot('12-south','模拟紫外 · 南极 12 h','south/uv/12/2/true','08-south-pole.png');
  await click('#exit');
  await focus(guide,'Exit button restores guide action');
  assert.deepEqual(await status('After exit'),home);
  await key('g'); await guide.waitFor({state:'hidden'});
  await key('g'); await enter(guide,'guide');
  states.push({label:'G reopen, reset to disk/amber/6/0/true',...await read()});
  await key('Escape');
  await focus(guide,'Esc restores guide action on reopen');
  assert.deepEqual(await status('After G reopen and Esc'),home);
  const neighbor=page.locator('[data-body-id="car-icegiant"] strong');
  assert.equal(await page.locator('[data-body-id="car-icegiant"] + [data-car-toxic-entry]').count(),0);
  await neighbor.click();
  const adjacent=await status('Adjacent car-icegiant');
  assert.equal(adjacent.wonderDiveBodyId,'car-icegiant');
  assert.equal(adjacent.lockedWonderId,'car-icegiant');
  assert.equal(await dive.count(),0);
  assert.equal(await modal.count(),0);
  await key('Escape');
  await key('2');
  const returned=await status('Neighbor exit and return');
  assert.equal(returned.cameraMode,'system');
  assert.equal(returned.wonderDiveActive,false);
},...viewport);
for(const name of names) assert.equal(products[name].sha256,await sha(join(root,name)));
const script=fileURLToPath(new URL('./native-sheet.py',import.meta.url));
const measured=JSON.parse(execFileSync('python3',[script,root],{input:JSON.stringify({frames,roi,build}),encoding:'utf8'}));
report.control={action:'全景、琥珀光、琥珀眼、标记关闭：起点 → 12 小时后',camera,roi,before,after,
  beforeFrame:'04-start.png',afterFrame:'05-end.png',encoding:'RGB8 row-major, no alpha',...measured};
console.log('observed',report.control);
await save('replay.json',report);
const routes={[route]:{
  kind:'native-instrument',
  entry:'Explore ?system=carina-pillars → G → 琥珀毒雾外行星 → Shift+G 收起导览 → 琥珀毒雾 · 云迹测风；另测 G 导览目标行下同名按钮。',
  exit:'Esc 回到同一滑翔，Esc 终止滑翔，2 返回星系；导览仪器的退出观测按钮回原导览。',
  reset:'切至南极、模拟紫外、南风带、12 h 后退出，G 关闭再 G 重开，观测恢复全景、琥珀光、琥珀眼、6 h、标记打开。',
  neighbor:'点同星系 car-icegiant，检查锁定和滑翔 ID、无串入的测风按钮或仪器，再 Esc、2 返回。',
  focus:'检查打开后焦点在退出按钮，关闭后原发起按钮持焦；复测 G、Shift+J、2 不触发宿主。',
  report:await artifact('replay.json'),
  change:{action:report.control.action+'，同区域无标记云纹及沿纬圈东移读数',channel:'instrument-renderer',before:before.arc,after:after.arc}
}};
await save('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,
  frames:frames.map(({legacy,...native})=>native),sheet:await artifact('contact.png')});
