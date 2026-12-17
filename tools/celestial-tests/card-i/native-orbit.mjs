// Frozen Atlas only. No DOM writes, state injection, imported game code or preview.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const hash=b=>createHash('sha256').update(b).digest('hex');
const [sourceDir,sourceCommit,destination]=process.argv.slice(2);
assert(sourceDir && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit) && destination,
  'usage: node native-orbit.mjs FROZEN_DIR SOURCE_COMMIT NEW_EVIDENCE_DIR');
const out=resolve(destination), route='atlas-orbit:card-i';
await mkdir(out,{mode:0o700});
const read=f=>readFile(join(out,f));
const artifact=async file=>({file,sha256:hash(await read(file))});
const save=async(file,data)=>writeFile(join(out,file),JSON.stringify(data,null,2)+'\n');
await mkdir(join(out,'explore'));
const products={};
for(const name of ['atlas-drift.html','explore/atlas-explore.html']){
  await copyFile(join(sourceDir,name),join(out,name));
  products[name]=await artifact(name);
  assert.equal(products[name].sha256,hash(await readFile(join(sourceDir,name))));
}
const build=hash(Object.entries(products).map(([k,v])=>k+' '+v.sha256+'\n').join(''));
const viewport={width:1240,height:760};
const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
  '--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--disable-extensions'];
const browser=await chromium.launch({headless:true,executablePath:process.env.CARD_BROWSER,args});
const errors=[],steps=[],frames=[];
const trial={id:'card-i',route,sourceCommit,build,products,kind:'native-instrument',
  browser:browser.version(),viewport,dpr:1,locale:'zh-CN',motion:'reduce',steps,errors};
const page=await browser.newPage({viewport,locale:'zh-CN',deviceScaleFactor:1,reducedMotion:'reduce'});
page.setDefaultTimeout(90000);
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const launch='[data-atlas-observation="card-i"]', dialog='dialog[data-atlas-observation-panel="card-i"]';
const panel=page.locator(dialog), host=panel.locator('[data-atlas6-host="card-i"]');
const game=page.locator('#app'), key=k=>page.keyboard.press(k);
async function settle(){
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))});
}
async function inspect(step){
  const observation=await page.evaluate(()=>{
    const $=s=>document.querySelector(s);
    const panel=$('dialog[data-atlas-observation-panel="card-i"][open]');
    const opener=$('[data-atlas-observation="card-i"]');
    const root=panel?.querySelector('[data-atlas6-host="card-i"] [data-ready]')?.shadowRoot;
    let focus=document.activeElement;
    while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
    return {location:$('#location')?.textContent, camera:$('#mission-meta')?.textContent,
      system:$('[data-system-branch][aria-pressed=true]')?.dataset.systemBranch,
      planet:$('[data-system-planet][aria-pressed=true]')?.dataset.systemPlanet,
      moon:$('[data-moon][aria-pressed=true]')?.dataset.moon,mode:$('[data-view][aria-pressed=true]')?.dataset.view,
      available:[...document.querySelectorAll('[data-atlas-observation]')].filter(e=>e.getClientRects().length>0).map(e=>e.dataset.atlasObservation),
      focus:focus===opener?'opener':focus?.getAttribute('aria-label')||focus?.id||focus?.tagName,
      warpOpen:!$('#atlas-warp-popover')?.hidden,panelOpen:!!panel,
      inside:panel?.contains(document.activeElement)||false,
      instrument:root?{title:root.querySelector('h2').textContent, phase:root.querySelector('#light').valueAsNumber,
        reading:root.querySelector('.measure').value, relief:root.querySelector('.relief').getAttribute('aria-pressed'),
        extent:root.querySelector('.extent').textContent, angle:root.querySelector('[data-i][aria-pressed=true]').textContent,
        canvas:root.querySelector('canvas')===focus}:null};
  });
  console.log(step,observation.location,observation.focus,observation.instrument?.title||'',observation.instrument?.reading||'');
  steps.push({step,...observation});
  return observation;
}
async function capture(name,caption){
  await settle();
  const state=await inspect(name);
  if(state.panelOpen)assert(state.instrument && state.inside);
  const file=String(frames.length+1).padStart(2,'0')+'-'+name+'.png';
  const raw=await page.screenshot({type:'png',fullPage:false,path:join(out,file)});
  assert.equal(raw.readUInt32BE(16),viewport.width);assert.equal(raw.readUInt32BE(20),viewport.height);
  frames.push({file,sha256:hash(raw),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[viewport.width,viewport.height]});
  return state;
}
async function warp(id){
  await key('g');
  const item=page.locator('[data-warp-mode="intra"][data-warp-id="'+id+'"]');
  await item.waitFor();
  steps.push({step:'G target',id,caption:await item.innerText()});
  await item.click();
  await game.and(page.locator('.flight-mode:not(.warp-cinema)')).waitFor({state:'attached'});
  await page.locator('[data-atlas-observation="'+id+'"]').waitFor({state:'visible'});
  await settle();
  const found=await inspect('G arrived '+id);
  assert.deepEqual(found.available,[id]);
  assert.equal(found.mode,'orbit');
  assert(!found.panelOpen&&!found.warpOpen);
  assert(found.location.includes(id==='card-i'?'Argos I':'Argos II'));
}
async function open(){
  await page.locator(launch).click();
  await host.locator('[data-ready=true][data-view="0"]').waitFor();
  await settle();
  const s=await inspect('open');
  assert(s.inside&&s.instrument?.canvas);
  assert.equal(s.instrument.reading,'56°');
  assert.equal(s.instrument.angle,'01');
  assert.equal(s.instrument.relief,'false');
  assert.match(s.instrument.extent,/345°.*1\.00×/);
  assert.equal(s.instrument.title,'双环之间');
  const box=await host.locator('canvas').boundingBox();
  if(!trial.canvas)trial.canvas=box;else assert.deepEqual(box,trial.canvas);
  return s;
}
async function close(how){
  if(how==='Esc')await key('Escape');
  else if(how==='host')await panel.locator('[data-atlas-observation-close=card-i]').click();
  else await host.locator('button.close').click();
  await panel.waitFor({state:'hidden'});
  await settle();
  const state=await inspect('close: '+how);
  assert.equal(state.mode,'orbit');
  assert.equal(state.focus,'opener');
  assert.equal(state.panelOpen,false);
  assert.deepEqual(state.available,['card-i']);
  assert(!state.warpOpen);
  return state;
}
async function back(){
  await key('x');
  await page.locator('#app.solar-mode').waitFor({state:'attached'});
  await page.locator('[data-moon="card-i"][aria-pressed=true]').first().waitFor({state:'attached'});
  await settle();
  const s=await inspect('X return');
  assert.deepEqual([s.mode,s.system,s.planet,s.moon],['solar','carina','carina-d','card-i']);
  assert(!s.available.includes('card-i') && !s.panelOpen);
}
async function choose(i){
  await host.locator('[data-i="'+(i-1)+'"]').click();
  await host.locator('[data-ready=true][data-view="'+(i-1)+'"]').waitFor();
}
try {
  await page.goto(pathToFileURL(join(out,'atlas-drift.html')).href);
  await page.locator('#boot-splash').waitFor({state:'hidden'});
  await page.locator('[data-lc="map"]').click();
  await key('Slash');
  await page.locator('#voyage-query').fill('Keel I');
  await page.locator('#voyage-results button').filter({has:page.locator('b',{hasText:/^Keel I$/})}).click();
  await page.locator('[data-moon="carc-i"][aria-pressed=true]').first().waitFor({state:'attached'});
  const initial=await inspect('map: Keel I');
  assert.deepEqual([initial.system,initial.planet,initial.moon],['carina','carina-c','carc-i']);
  await warp('card-i');
  const entry=await capture('orbit','近轨入口 · 从 Keel I 经 G 跃迁至 Argos I');
  const defaults=(await open()).instrument;
  await capture('ridge','01 双环之间 · 赤道脊与母星环，56°');
  for(const k of ['g','v','x','4','Shift+Tab','Tab']) {
    await key(k);await settle();
    const s=await inspect('input barrier: '+k);
    assert(s.inside&&s.panelOpen&&!s.warpOpen&&s.mode==='orbit');
    assert.equal(s.camera,entry.camera);
    assert.equal(s.instrument.title,defaults.title);
  }
  await key('ArrowRight');
  await host.locator('[data-view="1"]').waitFor();
  const edge=(await capture('edge','02 赤道侧影 · 脊缘与坑壁，85°')).instrument;
  const {x,y,width:w,height:h}=trial.canvas;
  await page.mouse.move(x+w*.69,y+h*.47);
  await page.mouse.down();
  await page.mouse.move(x+w*.59,y+h*.54,{steps:5});
  await page.mouse.up();
  const turn=(await capture('turn','02 拖转 · 保持相位角，脊线投影改变')).instrument;
  assert.notEqual(turn.extent,edge.extent);assert.equal(turn.phase,edge.phase);
  await host.locator('button.reset').click();
  await settle();
  assert.equal((await inspect('reset pose')).instrument.extent,edge.extent);
  await choose(3);
  await capture('polar','03 北极盆地 · 高纬度坑群，42°');
  await choose(4);
  const crater=(await capture('crater','04 撞击坑壁 · 近景原倍率，83°')).instrument;
  await page.mouse.move(x+w*.72,y+h*.5);
  await page.mouse.wheel(0,-180);
  await host.locator('.extent').filter({hasText:'1.26×'}).waitFor();
  const zoom=(await capture('zoom','04 滚轮推进 · 同一组坑壁放大至 1.26×')).instrument;
  assert.notEqual(zoom.extent,crater.extent);assert.equal(zoom.phase,crater.phase);
  await choose(5);
  const dusk=(await capture('dusk','05 掠过晨昏线 · 原始相位 123°')).instrument;
  const slider=host.locator('#light');
  // Keyboard on the actual range control; Home changes the light, not the pose.
  await slider.press('Home');
  await host.locator('.measure').filter({hasText:/^0°$/}).waitFor();
  const noon=(await capture('noon','05 滑块 Home · 同机位正照 0°')).instrument;
  assert.equal(dusk.phase,123);assert.equal(noon.phase,0);
  assert.equal(noon.extent,dusk.extent);assert.equal(noon.relief,dusk.relief);
  await choose(6);
  const relief=(await capture('height','06 高程开 · 青橙表示相对地势，61°')).instrument;
  await host.locator('button.relief').click();
  const rock=(await capture('stone','06 高程关 · 同机位同相位的原材质')).instrument;
  assert.equal(relief.relief,'true');assert.equal(rock.relief,'false');
  assert.equal(relief.extent,rock.extent);assert.equal(relief.phase,rock.phase);
  await choose(7);
  await capture('transit','07 环前凌越 · 前景暗月与背景环隙，149°');
  await choose(8);
  await capture('south','08 南侧远眺 · 南半球长脊，27°');
  const closed=await close('Esc');
  assert.equal(closed.camera,entry.camera);
  await key('g');
  await page.locator('[data-warp-id="card-i"].is-current').waitFor();
  await key('Escape');
  await page.locator('#atlas-warp-popover').waitFor({state:'hidden'});
  await warp('card-ii');
  assert(!await page.locator(launch).isVisible());
  await warp('card-i');
  const restored=await open();
  assert.deepEqual(restored.instrument,defaults);
  await host.locator('button.relief').click();
  await settle();
  assert.equal((await inspect('toggle after G')).instrument.relief,'true');
  await close('button');
  await back();
  await capture('return','X 返回星图 · Carina d 与 Argos I 保持选中');
  await key('4');
  await page.locator(launch).waitFor({state:'visible'});
  assert.deepEqual((await open()).instrument,defaults);
  await close('host');
  await back();
  assert.deepEqual(errors,[]);
} catch(error){
  console.error(await inspect('failure').catch(()=>null),errors);
  await save('failure.json',trial);
  await page.screenshot({path:join(out,'failure.png'),timeout:6000}).catch(()=>{});
  throw error;
} finally {await browser.close()}
await save('trial.json',{...trial,frames});
execFileSync(process.env.PYTHON||'python3',[fileURLToPath(new URL('analyze-native.py',import.meta.url)),out],{stdio:'inherit'});
const report=JSON.parse(await read('report.json'));
const phase=report.comparisons.find(t=>t.effect==='phase');
await save('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id:trial.id,sourceCommit,build,products,
  routes:{[route]:{kind:trial.kind,
    entry:'星图 → / 检索 Keel I → G 精确选择 Argos I → 近轨观测按钮 → 01 双环之间。',
    exit:'Esc、退出观测与返回近轨按钮均回 Argos I 近轨；X 退回 Carina d / Argos I。再按 4 可复入。',
    reset:'08 退出后 G 到 Argos II 再 G 回 Argos I，重开 01、56°、高程关、345° / 1.00×。4 再入同样复位。',
    neighbor:'从 Carina c / Keel I 跨母星 G 到 Argos I；再到 Argos II，仅显示相应 ID 的观测按钮。',
    focus:'初始焦点为观测画布；Tab 与 Shift+Tab 不穿透，G/V/X/4 不影响底层；Esc 和按钮均还焦近轨入口。',
    report:await artifact('report.json'),change:{action:'05 掠过晨昏线：相位角滑块 Home，123° → 0°；对照月面固定区域 RGB SHA-256。',
      channel:'instrument-renderer',before:phase.before.rgbSha256,after:phase.after.rgbSha256}}},
  frames,sheet:await artifact('sheet.png')});
console.log('Native candidate',build,frames.length,route);
