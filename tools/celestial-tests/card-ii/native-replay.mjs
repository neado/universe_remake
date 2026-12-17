// Replay the packaged game. Only visible UI input changes state; no preview,
// programmatic control values, imported model, scene mutation or test hooks.
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { run, out, hash, save } from './browser.mjs';
import { compare, sheet } from './native-metrics.mjs';

const { CARD_BUILD_DIR: source, CARD_SOURCE_COMMIT: sourceCommit } = process.env;
assert(source && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit), 'Specify build directory and source commit');
const id='card-ii', route='atlas-orbit:'+id, kind='native-instrument';
const viewport={width:1360,height:860}, products={}, productBytes=new Map();
await mkdir(out,{recursive:true});
assert.deepEqual(await readdir(out),[], 'Use a fresh CARD_OUTPUT');
await mkdir(join(out,'frozen/explore'),{recursive:true});
for(const name of ['atlas-drift.html','explore/atlas-explore.html']){
  const bytes=await readFile(join(source,name)), file='frozen/'+name;
  assert(bytes.length>100000);
  productBytes.set('/'+name,bytes);
  products[name]={file,sha256:hash(bytes)};
  await writeFile(join(out,file),bytes);
}
const build=hash(Object.entries(products).map(([p,v])=>p+' '+v.sha256+'\n').join(''));
if(process.env.CARD_EXPECT_BUILD)assert.equal(build,process.env.CARD_EXPECT_BUILD);
const http=createServer((req,res)=>{
  if(req.url==='/favicon.ico')return res.writeHead(204).end();
  const bytes=productBytes.get(req.url);
  if(!bytes)return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':bytes.length,'X-Atlas-SHA256':hash(bytes)}).end(bytes);
});
await new Promise(done=>http.listen(0,'127.0.0.1',done));
let trial;
try{
  await run(viewport,async ({page,report,snap,fonts})=>{
    trial=report;
    Object.assign(report,{id,route,kind,build,products,sourceCommit,events:[]});
    const response=await page.goto('http://127.0.0.1:'+http.address().port+'/atlas-drift.html',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    report.servedAtlasSha256=await response.headerValue('x-atlas-sha256');
    const mirror=await page.request.get(response.url());
    report.independentGetSha256=hash(await mirror.body());
    assert.equal(report.independentGetSha256,report.servedAtlasSha256);
    assert.equal(report.servedAtlasSha256,products['atlas-drift.html'].sha256);
    const q=s=>page.locator(s), press=key=>page.keyboard.press(key);
    const launcher=key=>'[data-atlas-observation="'+key+'"]';
    const launch=q(launcher(id)), outer=q('dialog[data-atlas-observation-panel="card-ii"]');
    const host=outer.locator('[data-atlas6-host="card-ii"] [data-observer="card-ii"]');
    const inner=s=>host.locator(s), canvas=inner('canvas');
    const event=async (action,details={})=>{
      const state=await page.evaluate(()=>({
        location:document.querySelector('#location').textContent.trim(),
        selected:document.querySelector('.solar-mode [data-moon][aria-pressed="true"]')?.dataset.moon,
        classes:document.querySelector('#app').className,
        launches:[...document.querySelectorAll('[data-atlas-observation]')].map(b=>b.dataset.atlasObservation),
        panels:[...document.querySelectorAll('[data-atlas-observation-panel][open]')].map(b=>b.dataset.atlasObservationPanel),
        launcherFocused:document.activeElement?.dataset.atlasObservation,
        warpMenu:!document.querySelector('#atlas-warp-popover').hidden
      }));
      report.events.push({action,...state,...details});console.log(action,state.location);
      return state;
    };
    const inOrbit=async key=>{
      await q('#app.flight-mode').waitFor();
      await q(launcher(key)).waitFor({timeout:120000});
      const state=await event('orbit '+key);
      // The hidden solar list is not refreshed while flying. Verify the live
      // orbit HUD and exact selector, then check the G menu's current ID.
      assert(state.location.startsWith(({ 'card-i':'Argos I ', 'card-ii':'Argos II ', 'card-iii':'Argos III ' })[key]));
      assert.deepEqual(state.launches,[key]);
      assert.deepEqual(state.panels,[]);assert.match(state.location,/近轨/);
      return state;
    };
    const warp=async (key,from)=>{
      await press('g');
      if(from){
        const current=q('#atlas-warp-popover .is-current[data-warp-id]');
        await current.waitFor();
        const currentId=await current.getAttribute('data-warp-id');
        assert.equal(currentId,from);
        await event('G: exact origin',{currentId});
      }
      const item=q('#atlas-warp-popover [data-warp-mode="intra"][data-warp-id="'+key+'"]');
      await item.waitFor();
      await event('G → '+key,{item:await item.innerText()});
      await item.click();
      await inOrbit(key);
    };
    const read=()=>host.evaluate(wrapper=>{
      const root=wrapper.shadowRoot, get=s=>root.querySelector(s);
      const rect=s=>{
        const {x,y,width,height}=get(s).getBoundingClientRect();
        return [x,y,width,height].map(Math.round);
      };
      return {
        stop:+get('[data-stop][aria-current="true"]').dataset.stop+1,title:get('h2').textContent,
        mode:get('[data-mode][aria-pressed="true"]').textContent,phase:get('#phase').textContent,
        openingDeg:+get('#opening').value,shiftR:+get('#shift').value/100,
        TPercent:+get('#trans').textContent,tau:+get('#tau').textContent,flux:+get('#flux').textContent,
        marker:rect('.mark'),canvas:rect('canvas'),plot:rect('.read'),values:rect('.values')
      };
    });
    async function ready(){
      await outer.locator('[data-observer="card-ii"][data-ready="true"]').waitFor({timeout:25000});
      assert(!await inner('.fault').isVisible());
      return read();
    }
    async function open(byKeyboard=false){
      if(byKeyboard)await press('Enter');else await launch.click();
      await outer.waitFor({timeout:20000});
      const reading=await ready();
      const focus=await host.evaluate(w=>({
        shell:w.closest('dialog').matches(':modal'),
        modalCount:document.querySelectorAll('dialog:modal').length,
        embedded:!w.shadowRoot.querySelector('dialog').matches(':modal'),
        inside:document.activeElement===w,
        control:w.shadowRoot.activeElement?.getAttribute('aria-label')
      }));
      assert.deepEqual(focus,{shell:true,modalCount:1,embedded:true,inside:true,control:'退出观测'});
      const state=await event(byKeyboard?'Enter → instrument':'click → instrument',{focus,reading});
      assert.deepEqual(state.panels,[id]);
      return reading;
    }
    async function exit(how){
      if(how==='Esc')await press('Escape');
      else if(how==='outer return')await outer.locator('[data-atlas-observation-close="card-ii"]').click();
      else await inner('.exit').click();
      await outer.waitFor({state:'detached',timeout:12000});
      await page.waitForFunction(()=>document.activeElement?.dataset.atlasObservation==='card-ii',null,{timeout:12000});
      const state=await event(how);
      assert.equal(state.launcherFocused,id);assert(state.location.startsWith('Argos II '));
      assert.deepEqual(state.panels,[]);assert.match(state.classes,/flight-mode/);
      assert.equal(await q('[data-observer="card-ii"]').count(),0);
    }
    const selected=q('.solar-mode [data-moon="card-ii"][aria-pressed="true"]');
    const back=async ()=>{
      await press('x');await selected.waitFor();
      const state=await event('X → map');
      assert.equal(state.selected,id);assert.equal(state.location,initial.location);
      assert.deepEqual(state.launches,[]);assert.deepEqual(state.panels,[]);
    };
    await q('#boot-splash').waitFor({state:'hidden',timeout:120000});
    if(await q('[data-lc="map"]').isVisible())await q('[data-lc="map"]').click();
    await press('Slash');
    await q('#voyage-query').fill(id);
    await q('#voyage-results button').filter({hasText:/Argos II(?!I)/}).click();
    await selected.waitFor();
    const initial=await event('navigation → card-ii');
    assert.match(initial.location,/船底座.*Argos II(?!I)/);
    assert.match(await q('#planet-detail').textContent(),/Carina d/);
    await q('[data-view="orbit"]').click();await inOrbit(id);
    report.locationFonts=await fonts('location');
    await snap('01-orbit',{caption:'近轨 · Argos II 的原生测光入口'});
    const first=await open();
    assert.equal(first.stop,1);assert.equal(first.mode,'地貌');
    assert.equal(first.openingDeg,28);assert.equal(first.shiftR,-.14);
    report.titleFonts=await fonts('title');
    for(const samples of [report.locationFonts,report.titleFonts]){
      assert(samples.some(f=>f.familyName.includes('CJK') && f.glyphCount>0));
      assert(samples.some(f=>!f.familyName.includes('CJK') && f.glyphCount>0));
    }
    // Only the instrument is allowed to receive those shortcuts here.
    for(const key of ['g','x','/','Control+k'])await press(key);
    const isolated=await event('instrument: G X / Ctrl+K');
    assert(!isolated.warpMenu && !await q('#voyage-query').isVisible());
    assert.deepEqual(isolated.panels,[id]);assert.deepEqual(await ready(),first);
    const record=async (name,stop,caption)=>{
      const reading=await ready();assert.equal(reading.stop,stop);
      await snap(name,{caption,reading});return reading;
    };
    const choose=n=>inner('[data-stop="'+(n-1)+'"]').click();
    const reset=async original=>{
      await inner('.reset').click();assert.deepEqual(await ready(),original);
      await event('reset '+original.stop,{reading:original});
    };
    await record('02-base',1,'01 地貌 · 开角 28°，偏移 −0.14 R');
    await inner('#opening').press('End');
    const raised=await record('03-opening',1,'只改开角至 80° · 固定探针');
    assert.equal(raised.openingDeg,80);assert.equal(raised.tau,first.tau);
    assert(raised.TPercent-first.TPercent>20 && raised.flux>first.flux);
    await reset(first);await inner('#shift').press('End');
    const clear=await record('04-shift',1,'只改偏移至 +1.60 R · 移出环影');
    assert.equal(clear.shiftR,1.6);assert.equal(clear.TPercent,100);assert.equal(clear.tau,0);
    await reset(first);await inner('[data-mode="1"]').click();
    const color=await record('05-color',1,'只换透光率伪彩 · 读值不变');
    assert.equal(color.mode,'透光率');assert.equal(color.TPercent,first.TPercent);
    await inner('[data-mode="0"]').click();assert.deepEqual(await ready(),first);
    await choose(2);await record('06-fringe',2,'02 西缘 · 低开角下的细环');
    await choose(3);await record('07-band',3,'03 主带 · 暗区仍有环境光');
    await choose(4);
    const bright=await record('08-gap',4,'04 明隙 · 探针在金色亮窗');
    assert.equal(bright.TPercent,100);
    for(let k=0;k<16 && !await canvas.evaluate(c=>c.matches(':focus'));k++)await press('Shift+Tab');
    assert(await canvas.evaluate(c=>c.matches(':focus')));
    for(let k=0;k<2;k++)await press('Shift+ArrowUp');
    const dark=await record('09-dark',4,'向上移动探针两步 · 进入暗带');
    assert(dark.TPercent<10 && dark.flux<bright.flux && dark.tau>bright.tau);
    await reset(bright);
    await choose(5);
    const night=await record('10-night',5,'05 夜侧 · 环可透光，直射为零');
    assert(night.TPercent>80 && night.flux===0);
    const box=await canvas.boundingBox(), r=.385*Math.min(box.width,box.height);
    const point={x:Math.round(box.width*.53+.85*r),y:Math.round(box.height*.48-.05*r)};
    await canvas.click({position:point});
    await event('click sunlit surface',{point});
    const day=await record('11-day',5,'同视点点击向阳面 · 恢复直射');
    assert(day.TPercent>95 && day.flux>.3);
    await choose(6);await record('12-scarp',6,'06 断崖 · 掠射光下的合成裂隙');
    await choose(7);await record('13-polar',7,'07 南极 · 透光率窄峰');
    await choose(8);await record('14-egress',8,'08 离影 · 无遮挡向阳面');
    await exit('instrument exit');
    await press('g');
    const current=q('.warp-target-item.is-current[data-warp-id="card-ii"]');
    await current.waitFor();await current.scrollIntoViewIfNeeded();
    await event('G → current',{item:await current.innerText()});
    await snap('15-current',{caption:'退出观测 · G 确认当前近轨'});
    await press('Escape');await back();
    await snap('16-return',{caption:'X 返回星图 · 仍选中 Argos II'});
    await warp(id);assert.deepEqual(await open(),first);
    await choose(7);await ready();await exit('Esc');
    assert.deepEqual(await open(true),first);await exit('outer return');
    await warp('card-i',id);await warp('card-iii','card-i');await warp(id,'card-iii');
    assert.deepEqual(await open(),first);await exit('Esc');await back();
    assert.deepEqual(report.errors,[]);
  });
}finally{http.closeAllConnections();http.close();}
const frames=trial.frames.map(({file,sha256,caption,width,height})=>({
  file,sha256,caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[width,height]
}));
trial.pairs=await compare(out,trial.frames);
const change={
  action:trial.pairs[0].action,channel:'instrument-renderer',
  before:trial.pairs[0].before.TPercent,after:trial.pairs[0].after.TPercent
};
await save('trial.json',trial);
await sheet(out,frames,build);
const artifact=async file=>({file,sha256:hash(await readFile(join(out,file)))});
const details={
  kind,entry:'导航 card-ii 精确选择 Argos II → 轨道 → 环影测光；另走 G 系内跃迁。',
  exit:'仪器退出、Esc、外壳返回分别回到同一近轨；X 返回原选中卫星。',
  reset:'视点 08 退出，X 返回后 G 再跃迁；视点 07 Esc 后 Enter 再开。均恢复 01、地貌、28°、−0.14 R、默认探针与读数。',
  neighbor:'G 跳转 Argos I、III，仅有各自入口；回到 II 再次检查默认值。',
  focus:'打开聚焦退出观测，模态内 G/X/搜索不穿透；三种关闭方式均恢复当前近轨启动按钮。',
  report:await artifact('trial.json'),change
};
await save('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes:{[route]:details},frames,sheet:await artifact('contact.png')});
console.log(JSON.stringify({sourceCommit,products,build,change},null,2));
