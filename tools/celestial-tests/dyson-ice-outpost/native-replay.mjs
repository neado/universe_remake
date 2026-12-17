// Native Atlas only. Exercise controls through the player UI. Never inject or
// postprocess a scene, use snapshots as input or mount anything from this test.
import { exercise, sha, report } from './browser.mjs';
import { createRequire } from 'node:module';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const sharp=require('sharp');
const {PNG}=require('pngjs');
const id='dyson-ice-outpost', route='atlas-orbit:'+id;
const DIST=resolve(process.env.NATIVE_DIST||'dist');
const root=resolve(process.env.OUTPUT);
const filepath=file=>resolve(root,file);
const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.match(sourceCommit,/^([0-9a-f]{40}|[0-9a-f]{64})$/);
const artifact=async file=>({file,sha256:sha(await readFile(filepath(file)))});
const products={};
for(const file of ['atlas-drift.html','explore/atlas-explore.html']){
  const dest='products/'+file;
  await mkdir(dirname(filepath(dest)),{recursive:true});
  await copyFile(resolve(DIST,file),filepath(dest));
  products[file]=await artifact(dest);
}
const build=sha(Object.entries(products).map(([p,v])=>p+' '+v.sha256+'\n').join(''));
if(process.env.EXPECT_BUILD)assert.equal(build,process.env.EXPECT_BUILD);
const log={id,route,build,sourceCommit,products,application:'atlas-drift.html',instrumentOnly:true,events:[]};
const frames=[];
const record=(action,data)=>{log.events.push({action,...data});console.log(action,JSON.stringify(data))};
const names=['双弧初见','环影','极光帘','失联侧','掠环','风眼','中继站','冰冠'];
const tags=['double-arc','shadow','aurora','occultation','grazing','storm','relay','polar'];
const descriptions=['冰巨星与中继站的双弧','环影投射到南半球云顶','北极夜侧的发光帘','背光侧与被截断的脉冲','沿环平面看冰粒分带','放大云带中的风眼','跟踪双弧中继站','北极冰冠 · 103° 掠过球面'];
const oldOrigin=process.env.OLD_EVIDENCE;
if(oldOrigin)log.previousComponent=JSON.parse(await readFile(resolve(oldOrigin,'component.json'),'utf8')).views.map(({name,sha256,view,phase,reading})=>({name,sha256,view,phase,reading}));
const sample=async(file,rect)=>{
  const image=PNG.sync.read(await readFile(filepath(file)));
  const [x,y,w,h]=rect;
  assert(x>=0&&y>=0&&x+w<=image.width&&y+h<=image.height);
  const buf=Buffer.alloc(w*h*3);
  let k=0;
  for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
    const p=(yy*image.width+xx)*4;
    for(let c=0;c<3;c++)buf[k++]=image.data[p+c];
  }
  return buf;
};
async function compare(a,b,rect){
  const [p,q]=await Promise.all([sample(a,rect),sample(b,rect)]);
  let changed=0,delta=0,max=0;
  for(let i=0;i<p.length;i+=3){
    let largest=0;
    for(let j=0;j<3;j++){const d=Math.abs(p[i+j]-q[i+j]);delta+=d;largest=Math.max(largest,d)}
    if(largest>=8)changed++;
    max=Math.max(max,largest);
  }
  assert(changed>80,'No measurable change in the instrument field');
  return {frames:[a,b],roiXYWH:rect,threshold:'max(R,G,B) absolute difference >= 8/255',
          changed,pixels:p.length/3,meanAbsoluteChannelDelta:delta/p.length,maxChannelDelta:max,hashBefore:sha(p),hashAfter:sha(q)};
}
await exercise(filepath('products'),async({open,capture,errors,browser})=>{
  const page=await open(1366,840,false,'atlas-drift.html');
  log.browser=browser;
  log.reducedMotion=await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const press=k=>page.keyboard.press(k);
  const q=s=>page.locator(s);
  const location=()=>q('#location').textContent();
  const meta=()=>q('#mission-meta').textContent();
  const launch=q('[data-atlas-observation="'+id+'"]');
  const dialog=q('dialog[data-atlas6="'+id+'"]');
  const instrument=s=>dialog.locator(s);
  const phase=instrument('#phase');
  const field=instrument('#field');
  const reading=()=>instrument('#reading').innerText();
  const view=()=>field.getAttribute('data-view');
  const focus=()=>page.evaluate(()=>{const a=document.activeElement;return {tag:a?.tagName,observation:a?.dataset.atlasObservation||null,inner:a?.shadowRoot?.activeElement?.getAttribute('aria-label')||null};});
  const scene=async(i)=>{
    await instrument('#field[data-view^="'+i+'/"]').waitFor();
    assert.equal(await instrument('#scene').innerText(),names[i]);
  };
  async function shoot(file,caption,extra={}){
    await page.mouse.move(704,504);
    const snap=await capture(page,file);
    const frame={file,sha256:snap.sha256,caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[snap.viewport.width,snap.viewport.height]};
    frames.push(frame);
    record(file,{caption,...extra});return file;
  }
  const pulse=async()=>{
    await instrument('#send').click();
    await instrument('#send:enabled').waitFor();
    return {phase:Number(await phase.inputValue()),reading:await reading(),status:await instrument('#status').innerText(),view:await view()};
  };
  async function enter(){
    await launch.click();
    await scene(0);
    assert.equal(await phase.inputValue(),'18');
    assert.match(await reading(),/km$/);
    const focused=await focus();
    assert.equal(focused.inner,'寒冰中继星测距仪');
    return {phase:Number(await phase.inputValue()),reading:await reading(),view:await view(),focus:focused};
  }
  async function closed(){
    await dialog.waitFor({state:'detached'});
    await launch.waitFor();
    const focused=await focus();
    assert.equal(focused.observation,id);
    assert.equal(await location(),log.orbit);
    assert.match(await meta(),/第一视角/);
    return {focus:focused,location:await location(),mode:await meta()};
  }
  async function warpMenu(){
    await press('g');
    await q('#atlas-warp-popover').waitFor({timeout:15000});
    assert.equal(await q('#atlas-warp-btn').getAttribute('aria-expanded'),'true');
    const tab=await q('#atlas-warp-popover [data-warp-tab][aria-selected=true]').getAttribute('data-warp-tab',{timeout:10000});
    await press('Escape');await q('#atlas-warp-popover').waitFor({state:'hidden',timeout:15000});
    await launch.waitFor();
    return {tab,location:await location()};
  }
  async function selected(key){
    await q('#planet-list [data-system-planet="'+key+'"][aria-pressed=true]').waitFor();
    assert.equal(await q('#planet-list [data-moon][aria-pressed=true]').count(),0);
  }
  async function orbit(){
    await q('[data-view="orbit"]').click();
    await q('#app.flight-mode:not(.warp-cinema)').waitFor();
  }
  try {
    await q('#boot-splash').waitFor({state:'hidden'});
    await press('Escape');
    await q('#voyage-open').click();
    await q('#voyage-query').fill(id);
    await q('#voyage-results button[title^="戴森外轨 · 寒冰中继星 · 戴森阵列 · 行星"]').click();
    await selected(id);
    log.catalog=await location();
    assert.match(log.catalog,/戴森阵列.*寒冰中继星/);
    assert.equal(await launch.count(),0);
    await orbit();
    await launch.waitFor();
    log.orbit=await location();
    assert.match(log.orbit,/寒冰中继星.*近轨/);
    log.entry=await launch.innerText();
    assert.equal(log.entry,'寒冰中继星 · 脉冲测距仪');
    await shoot('01-orbit.png','正式入口 · 近轨打开脉冲测距仪',{location:log.orbit,button:log.entry});
    const first=await enter();
    record('open',first);
    await press('v');await press('g');await press('x');
    await scene(0);
    assert.equal(await q('#atlas-warp-popover').isHidden(),true);
    assert.equal(await location(),log.orbit);
    assert.match(await meta(),/第一视角/);
    record('no V G X leakage',{location:await location(),mode:await meta()});
    await instrument('#info').click();
    await instrument('#explain').waitFor();
    await press('Escape');await instrument('#explain').waitFor({state:'hidden'});
    await scene(0);
    const readings=[];
    for(const [i,slug] of tags.entries()){
      if(i===7)await press('8');
      else await instrument('[data-shot="'+i+'"]').click();
      await scene(i);
      const obs=await pulse();
      assert.equal(obs.phase,[18,61,94,180,257,290,330,103][i]);
      assert.equal(obs.reading,['274.01 ms','335.30 ms','396.03 ms','回波丢失','411.42 ms','351.94 ms','286.17 ms','411.42 ms'][i]);
      if(log.previousComponent){
        const before=log.previousComponent[i];
        for(const k of ['phase','view','reading'])assert.deepEqual(obs[k],before[k]);
      }
      obs.file=await shoot(String(i+2).padStart(2,'0')+'-'+slug+'.png',descriptions[i],obs);
      readings.push(obs);
    }
    const a=readings.at(-1);
    await phase.press('ArrowRight');
    assert.match(await reading(),/km$/);
    const b=await pulse();
    assert.equal(b.reading,'回波丢失');assert.equal(b.phase,104);assert.equal(a.view,b.view);
    b.file=await shoot('10-intercept.png','同机位 · 104° 脉冲首次撞入球面',b);
    log.roi=await compare(a.file,b.file,[845,144,235,312]);
    record('registered field difference',log.roi);
    await phase.press('ArrowLeft');
    const restored=await pulse();
    assert.equal(restored.reading,a.reading);
    assert.equal(restored.status,a.status);
    await page.mouse.move(704,504);
    const actual=await page.screenshot();
    const source=await readFile(filepath(a.file));
    // Keyboard navigation can alter the focus outline on the send button.
    // Compare the exact same optical field, not the focus indicator.
    const roi=log.roi.roiXYWH;
    const opticalField=buf=>{
      const image=PNG.sync.read(buf),[x,y,w,h]=roi;
      return sha(Buffer.concat(Array.from({length:h},(_,i)=>{
        const k=((y+i)*image.width+x)*4;
        return image.data.subarray(k,k+4*w);
      })));
    };
    assert.equal(restored.view,a.view);
    assert.equal(opticalField(actual),opticalField(source),'Restored camera should reproduce the optical field');
    record('reverse',{...restored,roiXYWH:roi,rgbaBefore:opticalField(source),rgbaRestored:opticalField(actual),
      fullViewportIdentical:sha(PNG.sync.read(actual).data)===sha(PNG.sync.read(source).data)});
    await page.mouse.down();await page.mouse.move(842,530,{steps:3});await page.mouse.up();
    const moved=old=>page.waitForFunction(previous=>document.querySelector('[data-atlas6-host] > div').shadowRoot.querySelector('#field').dataset.view!==previous,old,{timeout:15000});
    await moved(a.view);
    const drifted=await view();
    assert.equal(await reading(),a.reading);
    await page.mouse.wheel(0,-180);
    await moved(drifted);
    assert.equal(await reading(),a.reading);
    record('camera only',{dragged:drifted,zoomed:await view(),reading:await reading()});
    await press('Escape');record('Esc close',await closed());
    const m1=await warpMenu(),m2=await warpMenu();assert.deepEqual(m1,m2);
    record('G warp menu reopen (not instrument shortcut)',m2);
    const reopened=await enter();assert.deepEqual(reopened,first);
    record('button reopen defaults',reopened);
    await instrument('#exit').click();
    record('exit button',await closed());
    await press('v');await q('#mission-meta').filter({hasText:'霜珠星舰追尾'}).waitFor({state:'attached',timeout:15000});
    await shoot('11-return.png','退出后 V 恢复近轨追尾',{location:await location(),mode:await meta()});
    await press('x');await q('#app.solar-mode').waitFor();
    await selected(id);assert.equal(await location(),log.catalog);
    assert.equal(await launch.count(),0);
    record('X return',{location:await location()});
    await q('#planet-list [data-system-planet="dyson-shepherd"]').click();
    await selected('dyson-shepherd');await orbit();
    await q('#location').filter({hasText:/外环牧羊巨星.*近轨/}).waitFor({state:'attached'});
    assert.equal(await launch.count(),0);assert.equal(await dialog.count(),0);
    record('neighbor',{location:await location(),launcherCount:await launch.count()});
    await press('x');await q('#app.solar-mode').waitFor();
    await selected('dyson-shepherd');record('neighbor X return',{location:await location()});
    assert.deepEqual(errors,[]);log.errors=errors;
    log.change={action:'冰冠视点 103° 发射 → 信标滑杆右键一次（104°）→ 再次发射',channel:'instrument-renderer',before:a.reading,after:b.reading};
    await report('trial.json',log);
  } catch(error){
    console.error(String(error),errors,await location().catch(()=>''),await meta().catch(()=>''));
    await report('failure.json',{...log,error:String(error),errors});
    await capture(page,'failure.png').catch(()=>{});
    throw error;
  }
});
const sheet=[];
for(const [i,frame] of frames.entries()){
  const left=(i%3)*456+12,top=Math.floor(i/3)*322+14;
  sheet.push({input:await sharp(filepath(frame.file)).resize(444,273,{fit:'contain',background:'#09152c'}).png().toBuffer(),left,top});
  const svg='<svg width="444" height="38" xmlns="http://www.w3.org/2000/svg"><text x="3" y="25" style="font:16px Noto Sans CJK SC;fill:#d4eafb">'+String(i+1).padStart(2,'0')+'   '+frame.caption+'</text></svg>';
  sheet.push({input:Buffer.from(svg),left,top:top+274});
}
await sharp({create:{width:1380,height:Math.ceil(frames.length/3)*322+12,channels:3,background:'#061121'}}).composite(sheet).png().toFile(filepath('sheet.png'));
const rec={schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes:{[route]:{
  kind:'native-instrument',entry:'Atlas 导航查询 dyson-ice-outpost → 戴森阵列行星 → 轨道 → '+log.entry,
  exit:'Esc 与退出按钮均回到 '+log.orbit+'，V 切追尾，X 返回 '+log.catalog,
  reset:'G 两次重开原生跃迁菜单；仪器经正式按钮重开，视点 1、18°、等待测距均恢复。',
  neighbor:'同系外环牧羊巨星近轨无寒冰中继星按钮和窗口，X 返回正确目标。',
  focus:'窗口初始焦点在测距仪，Esc 和退出按钮均还给近轨测距入口；V/G/X 在仪器内不外泄。',
  report:await artifact('trial.json'),change:log.change
}},frames,sheet:await artifact('sheet.png')};
await report('native-proof.json',rec);
await writeFile(filepath('README.md'),'# 寒冰中继星 · 原生观测仪实拍\n\n独立集成候选，未合入开发线。不是飞行主景升级，协调员仍须独立复跑。\n\n[汇总图](sheet.png) · [清单](native-proof.json) · [实测日志](trial.json)\n\n'+frames.map(f=>'- ['+f.caption+']('+f.file+')').join('\n')+'\n');
