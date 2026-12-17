import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {existsSync,readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright');
const {PNG}=require('pngjs');
const digest=data=>createHash('sha256').update(data).digest('hex');
assert(process.env.OUTPUT,'Give a fresh private OUTPUT directory');
const out=resolve(process.env.OUTPUT);
const productRoot=resolve(process.env.PRODUCTS || 'dist');
const viewport=[1440,900],route='deep-approach:bh-belt';
const products={};
const ID='bh-belt',SYSTEM='gargantua-bh';
const sourceCommit=process.env.SOURCE_COMMIT||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
for(const name of ['atlas-drift.html','explore/atlas-explore.html']){
  const file='products/'+name, dst=resolve(out,file);
  assert(!existsSync(dst),'Do not overwrite an existing product');
  mkdirSync(dirname(dst),{recursive:true});
  copyFileSync(resolve(productRoot,name),dst);
  products[name]={file,sha256:digest(readFileSync(dst))};
}
const build=digest(Object.entries(products).map(([k,v])=>k+' '+v.sha256+'\n').join(''));
if(process.env.EXPECT_BUILD)assert.equal(build,process.env.EXPECT_BUILD);
const record={sourceCommit,build,products,id:ID,viewport,route,actions:[],frames:[],errors:[],comparisons:[]};
const game=pathToFileURL(resolve(out,products['explore/atlas-explore.html'].file)).href+'?system='+SYSTEM;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM || undefined,
  args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
record.chromium=browser.version();
const page=await browser.newPage({viewport:{width:viewport[0],height:viewport[1]},locale:'zh-CN',offline:true,deviceScaleFactor:1,reducedMotion:'no-preference'});
page.setDefaultTimeout(60000);
page.on('pageerror',e=>record.errors.push(e.message));
page.on('crash',()=>record.errors.push('page crash'));
page.on('console',m=>{if(m.type()==='error')record.errors.push(m.text());});
const dialog=page.locator('dialog[data-bh-survey="bh-belt"]');
const button=id=>dialog.locator('#'+id);
const flight=page.locator('[data-bh-tidal="flight"]'), guide=page.locator('[data-bh-tidal="guide"]');
const row=id=>page.locator('.colony-item[data-body-id="'+id+'"] strong');
const press=key=>page.keyboard.press(key);
const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
async function check(action){
  const snapshot=await page.evaluate(()=>{
    const g=window.__ATLAS_EXPLORE__,s=g.getStatus();
    const active=document.activeElement;
    const host=document.querySelector('dialog[data-bh-survey] > div')?.shadowRoot;
    const el=s=>host.querySelector(s);
    return {
      system:s.systemId, mode:s.cameraMode, atlas:g.getSessionStatus().active, locked:s.lockedWonderId,
      body:s.wonderDiveBodyId,dive:s.wonderDiveActive,position:g.getFlightVector().position,
      focus:active?.shadowRoot?.activeElement?.id||active?.shadowRoot?.activeElement?.tagName||
        active?.dataset?.bhTidal||active?.id||active?.tagName,
      launcher:!!document.querySelector('[data-bh-tidal="flight"]'),
      guideVisible:!document.querySelector('.colony-panel')?.hidden,
      instrument:host?{plate:el('h2').textContent,r:Number(el('#r').value),reading:el('output').textContent,
        vector:el('#vector').ariaPressed,phase:Number(el('canvas').dataset.flight),fly:el('#fly').textContent,
        source:!el('#source').hidden}:null,
    };
  });
  record.actions.push({action,...snapshot});
  console.log(action,JSON.stringify(snapshot));
  return snapshot;
}
const instrument=async(action,options={})=>{
  const state=await check(action);
  assert.equal(state.system,SYSTEM);assert.equal(state.mode,'cruise');assert.equal(state.locked,ID);assert.equal(state.body,ID);
  assert(state.dive && state.instrument);
  assert.equal(state.atlas,false);
  const p=state.instrument;
  assert.equal(p.reading,((920/p.r)**3).toFixed(2)+'×');
  for(const [k,v] of Object.entries(options))assert.equal(p[k],v,k);
  return state;
};
async function frame(name,caption){
  await page.evaluate(()=>document.fonts.ready.then(()=>true));
  const file=name+'.png',bytes=await page.screenshot({path:resolve(out,file),fullPage:false});
  const f={file,caption,sha256:digest(bytes),origin:'game-capture',captureScope:'viewport',viewport,route,build};
  assert(!record.frames.some(x=>x.sha256===f.sha256),'Duplicate screen');
  record.frames.push(f);
  return f;
}
function compare(action,a,b,roi){
  const [x,y,w,h]=roi;
  const digestRGBA=f=>{
    const {width,height,data}=PNG.sync.read(readFileSync(resolve(out,f.file)));
    assert.deepEqual([width,height],viewport);
    const pixels=Buffer.alloc(w*h*4);
    for(let j=0;j<h;++j)data.copy(pixels,j*w*4,((y+j)*width+x)*4,((y+j)*width+x+w)*4);
    return pixels;
  };
  const p=digestRGBA(a),q=digestRGBA(b);
  let sum=0,changed=0,strong=0;
  for(let i=0;i<p.length;i+=4){
    const d=[0,1,2].map(k=>Math.abs(p[i+k]-q[i+k]));
    const peak=Math.max(...d);
    sum+=d[0]+d[1]+d[2];
    if(peak>0)changed++;
    if(peak>=8)strong++;
  }
  const comparison={action,beforeFile:a.file,afterFile:b.file,roiXYWH:roi,channel:'instrument-renderer',
    before:digest(p),after:digest(q),pixels:w*h,changed,peakRGBDeltaAtLeast8:strong,
    meanAbsoluteRGB:Number((sum/(w*h*3)).toFixed(5))};
  record.comparisons.push(comparison);
  assert(strong>300,'No visible renderer change');
  return comparison;
}
const openGuide=async()=>{
  await press('g');
  await page.locator('.colony-panel').waitFor({state:'visible'});
  await page.locator('.colony-filter-pill').filter({hasText:'天文现象'}).click();
  await guide.waitFor({state:'visible'});
  assert.equal(await guide.count(),1);
  assert.equal(await guide.evaluate(b=>b.previousElementSibling.dataset.bodyId),ID);
};
const moved=prior=>page.waitForFunction(p=>Math.hypot(...window.__ATLAS_EXPLORE__.getFlightVector().position.map((v,i)=>v-p[i]))>1,prior.position);
const release=async()=>{
  await press('Escape');
  await flight.waitFor({state:'detached'});
  await wait();
  const st=await check('Esc / take control');
  assert.equal(st.dive,false);assert.equal(st.mode,'chase');
  assert.equal(st.focus,'btn-colony');
};
try{
  await page.goto(game,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__ATLAS_EXPLORE__?.getStatus().systemId==='gargantua-bh');
  await openGuide();
  assert.equal(await row(ID).innerText(),'洛希碎岩陨石带');
  await check('G / 天文现象');
  await frame('01-guide','G 导览 · 洛希带独立观测入口与原巡礼并列');
  await row(ID).click();
  await flight.waitFor({state:'visible'});
  const before=await check('Click target title / stock cruise');
  assert.equal(before.body,ID);assert.equal(before.instrument,null);
  await moved(before);
  await check('Ship moves on original trajectory');
  const surveyRect=await flight.boundingBox(),settingsRect=await page.locator('#ribbon-settings summary').boundingBox();
  assert(surveyRect && settingsRect && surveyRect.x+surveyRect.width<settingsRect.x,'Keep survey left of ribbon-settings');
  record.flightControls={surveyRect,settingsRect};
  await frame('02-cruise','正常巡礼 · 飞行中仍可打开潮差观测仪');
  await flight.click();
  await dialog.waitFor({state:'visible'});
  const initial={plate:'外缘巡弋',r:920,reading:'1.00×',vector:'false',phase:0,fly:'掠飞',source:false};
  const start=await instrument('Open in-flight instrument',initial);
  assert.equal(start.focus,'MAIN');
  const base=await frame('03-drift','外缘巡弋 · 920 u 参考读数 1.00×');
  for(const key of ['g','w','2','Shift+j'])await press(key);
  const isolation=await instrument('G W 2 Shift+J stay inside instrument',initial);
  assert.deepEqual(isolation.position,start.position);
  assert.equal(isolation.focus,'MAIN');assert.equal(isolation.guideVisible,false);
  // An overloaded software GPU can skip the entire 2.2 s animation.
  // Prefer native keyboard activation of the focused button to an extra
  // two-frame stability wait; if it already finished, retry from rest.
  let held;
  for(const threshold of [.40,.28,.20]){
    await button('fly').click();
    await page.waitForFunction(t=>Number(document.querySelector('dialog[data-bh-survey] > div').shadowRoot.querySelector('canvas').dataset.flight)>t,threshold);
    await press('Enter');
    held=await instrument('Flyby / freeze',{r:920});
    assert.equal(held.focus,'fly');
    if(held.instrument.phase>threshold && held.instrument.phase<1 && held.instrument.fly==='回位')break;
    if(held.instrument.fly==='回位')await button('fly').click();
    await instrument('Flyby / retry from rest',initial);
  }
  assert(held.instrument.phase>.20 && held.instrument.phase<1 && held.instrument.fly==='回位');
  await wait();
  const frozen=await instrument('Frozen after two frames');
  assert.deepEqual(frozen.instrument,held.instrument);
  const pass=await frame('04-flyby','掠飞定格 · 近岩掠过尘道，外缘读数保持不变');
  compare('外缘巡弋 · 掠飞并定格',base,pass,[50,180,930,440]);
  await button('fly').click();
  await instrument('Flyby / restore',initial);
  const views=[
    ['掠过暗影',875,'05-shadow','掠过暗影 · 岩屑剪影截断亮弧'],
    ['尘脊侧视',845,'06-edge','尘脊侧视 · 低曝光盘光与双层碎岩'],
    ['岩壁近照',815,'07-scarp','岩壁近照 · 侧光下的撞击坑与断面'],
    ['潮差取样',790,'08-axes','潮差取样 · 790 u 参照岩周围的径向及横向差分'],
    ['内弧俯巡',750,'11-trace','内弧俯巡 · 弯曲尘道与岩屑堆叠'],
    ['断面逆光',715,'12-backlight','断面逆光 · 从重叠剪影辨认前后层次'],
    ['内缘复测',680,'13-inner','内缘复测 · 相对外缘 2.48× 的牛顿推演'],
  ];
  for(const [plate,r,name,caption] of views){
    await button('next').click();
    const state=await instrument('Next / '+plate,{plate,r});
    assert.deepEqual(state.position,start.position);
    const original=await frame(name,caption);
    if(r===790){
      await button('vector').click();
      await instrument('Same sightline / arrows off',{plate,r,vector:'false'});
      const noArrows=await frame('09-no-axes','同机位关箭头 · 岩石、半径和盘光不变');
      compare('潮差取样 · 790 u 同机位关箭头',original,noArrows,[400,193,530,446]);
      await button('vector').click();
      await button('r').press('Home');
      await instrument('Same sightline / move sample to inner radius',{plate,r:680,vector:'true',reading:'2.48×'});
      const inner=await frame('10-sample','同机位改为 680 u · 更长的向量与更大潮差');
      compare('潮差取样 · 790 → 680 u，箭头均开',original,inner,[140,167,900,460]);
      await button('r').press('End');
      await instrument('Outer radius recheck',{plate,r:920,reading:'1.00×'});
    }
  }
  await button('info').click();
  await instrument('Source card',{source:true});
  await press('Escape');
  await instrument('Esc only dismisses source card',{source:false});
  await press('Escape');
  await dialog.waitFor({state:'detached'});
  const exited=await check('Esc restores the same cruise and launcher focus');
  assert.equal(exited.focus,'flight');assert.equal(exited.body,ID);assert(exited.dive);
  await moved(exited);
  await release();
  await openGuide();
  await guide.click();
  await dialog.waitFor({state:'visible'});
  const reopened=await instrument('G / 抵近并观测 opens a fresh survey',initial);
  assert.equal(reopened.focus,'MAIN');
  await button('prev').click();
  await instrument('Previous wraps',{plate:'内缘复测',r:680});
  await button('exit').click();
  await dialog.waitFor({state:'detached'});
  const exited2=await check('Return button / cruise');
  assert.equal(exited2.focus,'flight');assert.equal(exited2.body,ID);
  await release();
  await openGuide();
  await row('bh-outer-belt').click();
  await page.waitForFunction(()=>window.__ATLAS_EXPLORE__.getStatus().wonderDiveBodyId==='bh-outer-belt');
  await wait();
  const other=await check('Neighbour bh-outer-belt has no tidal controls');
  assert(!other.launcher && !other.instrument);
  assert(!await guide.isVisible());
  await press('Escape');await wait();
  assert.equal((await check('Neighbour handoff')).mode,'chase');
  await press('2');await wait();
  assert.equal((await check('Return to system view')).mode,'system');
  assert.deepEqual(record.errors,[]);
  assert.equal(record.frames.length,13);
  record.complete=true;
}catch(e){
  await check('Failed action').catch(()=>{});
  await page.screenshot({path:resolve(out,'failure.png'),timeout:10000}).catch(()=>{});
  record.failure=String(e);
  throw e;
}finally{
  writeFileSync(resolve(out,'trial.json'),JSON.stringify(record,null,2)+'\n');
  await browser.close();
}
