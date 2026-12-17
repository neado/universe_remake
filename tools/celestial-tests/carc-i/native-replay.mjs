import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve,dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { lab,hash,record,out } from './lab.mjs';
import { comparePair, difference, region } from './pair-metrics.mjs';
const sharp=createRequire(import.meta.url)('sharp');

const [dir,sourceCommit,expectedBuild]=process.argv.slice(2);
assert.ok(dir && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit)
  && /^[a-f0-9]{64}$/.test(expectedBuild) && process.env.CARC_OUTPUT,
  'Set CARC_OUTPUT to an empty private directory; pass dist, source commit and frozen build digest.');
const id='carc-i', route='atlas-orbit:carc-i', root=resolve(dir);
await mkdir(out,{recursive:true});
assert.equal((await readdir(out)).length,0,'Keep all previous records intact: use an empty CARC_OUTPUT');
const products={},frames=[],events=[],pairs=[];
const names=['atlas-drift.html','explore/atlas-explore.html'];
const artifacts=await Promise.all(names.map(name=>readFile(resolve(root,name))));
const build=hash(names.map((name,i)=>name+' '+hash(artifacts[i])+'\n').join(''));
assert.equal(build,expectedBuild);
const save=async (file,bytes)=>{
  const path=resolve(out,file); await mkdir(dirname(path),{recursive:true});
  await writeFile(path,bytes,{flag:'wx'});return {file,sha256:hash(bytes)};
};
for(const [index,name] of names.entries())products[name]=await save('products/'+name,artifacts[index]);

// Each scene is compared to itself; change exactly one visible control.
// Preset, initial illumination/mode, changed control/value and Chinese caption.
const trials=[
  ['orbit',30,145,0,'alt',0,'伴星同框','晨昏线横移'],
  ['rim',8,52,0,'alt',35,'月缘','坑缘受光'],
  ['summit',7,164,0,'alt',45,'中央峰','坑底投影退去'],
  ['rays',72,55,0,'alt',8,'溅射纹','反照与投影对照'],
  ['contours',36,126,1,'mode',0,'南部高程','伪彩与可见光'],
  ['chain',15,40,0,'alt',50,'串坑带','相邻坑壁投影'],
  ['polar',4,220,2,'az',40,'极区阴影','反转直射方向'],
  ['sliver',-28,22,0,'alt',6,'夜侧回望','重新受光'],
];
const modeNames=['可见光','相对高程','直射'];
const fmt=(axis,value)=>axis==='mode'?modeNames[value]:(axis==='az'?'方位':'仰角')+value+'°';
const launch='[data-atlas-observation="carc-i"]',panel='dialog[data-atlas-observation-panel="carc-i"]';
const host='[data-atlas6-host="carc-i"]', lens='section[aria-label="Keel I 近轨观测"]';
let environment;
await lab(resolve(out,'products'),async({page,origin,meta})=>{
  environment=meta;
  environment.fontSymbols=execFileSync('fc-match',[':charset=21b3'],{encoding:'utf8'}).trim();
  const key=code=>page.keyboard.press(code);
  const ui=page.locator(panel).locator(host).locator(lens);
  const inside=sel=>ui.locator(sel);
  const button=page.locator(launch), canvas=inside('canvas');
  const frame=()=>page.evaluate(async()=>{await document.fonts.ready;
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});
  const view=async()=>{
    const state=await ui.evaluate(el=>{
      const q=s=>el.querySelector(s);
      const r=q('canvas').getBoundingClientRect();
      return {view:el.dataset.view,coords:q('#coords').textContent,alt:Number(q('#alt').value),az:Number(q('#az').value),
        ratio:q('#ratio').textContent,mode:Number(q('[data-mode][aria-pressed=true]').dataset.mode),
        elevation:q('#elevation').textContent,azimuth:q('#azimuth').textContent,
        box:{x:r.x,y:r.y,width:r.width,height:r.height}};
    });
    assert.equal(state.elevation,state.alt+'°');assert.equal(state.azimuth,state.az+'°');
    assert.equal(state.ratio,state.alt>0?(1/Math.tan(state.alt*Math.PI/180)).toFixed(2)+' ×':'无直射光');
    assert.ok(state.box.width>600 && state.box.height>430);
    return state;
  };
  const trace=async(action,extra={})=>{
    const state=await page.evaluate(()=>{
      const text=id=>document.getElementById(id)?.textContent;
      let focus=document.activeElement;
      while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
      return {location:text('location'),camera:text('mission-meta'),
        launch:[...document.querySelectorAll('[data-atlas-observation]')].filter(e=>e.offsetWidth)
          .map(e=>[e.dataset.atlasObservation,e.textContent]),
        panel:document.querySelector('[data-atlas-observation-panel][open]')?.dataset.atlasObservationPanel??null,
        focus:[focus?.localName,focus?.getAttribute('aria-label')??focus?.dataset?.atlasObservation??focus?.id]};
    });
    events.push({action,...state,...extra});
    console.log(action,state.location,state.focus[0]);
    return state;
  };
  const selected=async action=>{
    await page.locator('#app.solar-mode').waitFor();
    for(const attr of ['system-branch="carina"','system-planet="carina-c"','moon="carc-i"'])
      await page.locator('[data-'+attr+'][aria-pressed="true"]').waitFor({state:'attached'});
    await page.locator(launch).waitFor({state:'detached'});
    const s=await trace(action,{selected:['carina','carina-c','carc-i']});
    assert.match(s.location,/Keel I$/);return s.location;
  };
  const orbit=async(action,target=id)=>{
    const neighbor=target==='care-i', expected=neighbor?/Keel Ice.*近轨/:/Keel I\s+.*近轨/;
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.locator('[data-atlas-observation="'+target+'"]').waitFor();
    await frame();
    const s=await trace(action);
    assert.match(s.location,expected);
    assert.equal(s.panel,null);assert.deepEqual(s.launch.map(x=>x[0]),[target]);
    assert.equal(await button.count(),neighbor?0:1);
    return s;
  };
  let defaults,defaultPng;
  const open=async(action,viaKeyboard=false)=>{
    if(viaKeyboard){assert.ok(await button.evaluate(el=>el.matches(':focus')));await key('Enter');}
    else await button.click();
    await page.locator(panel+'[open]').waitFor();
    await inside('canvas').waitFor();
    assert.equal(await ui.getAttribute('data-ready'),'true');
    await frame();
    assert.ok(await canvas.evaluate(el=>el.matches(':focus')),'focus must land on the active lens');
    const initial=await view();
    assert.deepEqual([initial.view,initial.alt,initial.az,initial.mode],['orbit',30,145,0]);
    const raw=await page.screenshot();
    if(defaults){
      assert.deepEqual(initial,defaults);
      const restored=difference(defaultPng,raw,region(initial.box,initial.view));
      assert.ok(restored.meanAbsRGB<1,'default image was not restored');
      await trace(action,{initial,restored});
    }else{defaults=initial;defaultPng=raw;await trace(action,{initial});}
  };
  const close=async(what,action)=>{
    if(what==='escape')await key('Escape');
    else if(what==='shell')await page.locator('[data-atlas-observation-close="carc-i"]').click();
    else await inside('[data-command=exit]').click();
    await page.locator(panel).waitFor({state:'detached'});
    await button.waitFor();
    await frame();
    assert.ok(await button.evaluate(el=>el.matches(':focus')),'focus did not return to exact launcher');
    assert.equal(await page.locator(host).count(),0);
    return orbit(action);
  };
  async function setSlider(axis,value){
    const input=inside('#'+axis), b=await input.boundingBox();
    const [min,max]=await input.evaluate(el=>[Number(el.min),Number(el.max)]);
    await input.click({position:{x:8+(b.width-16)*(value-min)/(max-min),y:b.height/2}});
    const n=value-Number(await input.inputValue());
    assert.ok(Math.abs(n)<8,'slider thumb did not respond');
    for(let i=0;i<Math.abs(n);i++)await key(n>0?'ArrowRight':'ArrowLeft');
    assert.equal(Number(await input.inputValue()),value);
    return {control:axis,clickValue:value-n,arrowSteps:n};
  }
  const capture=async (caption,suffix)=>{
    await frame();
    const state=await view();
    const file='frames/'+String(frames.length+1).padStart(2,'0')+'-'+state.view+'-'+suffix+'.png';
    const raw=await page.screenshot({type:'png',fullPage:false});
    assert.deepEqual([raw.readUInt32BE(16),raw.readUInt32BE(20)],[meta.viewport.width,meta.viewport.height]);
    frames.push({...await save(file,raw),caption,route,build,origin:'game-capture',captureScope:'viewport',
      viewport:[meta.viewport.width,meta.viewport.height]});
    return [{...state,file},raw];
  };
  const response=await page.goto(origin+'/atlas-drift.html',{waitUntil:'domcontentloaded',timeout:120000});
  assert.equal(response.status(),200);assert.equal(hash(await (await page.request.get(response.url())).body()),products['atlas-drift.html'].sha256,'wrong served Atlas bytes');
  await page.locator('#boot-splash').waitFor({state:'hidden'});
  if(await page.locator('[data-lc=map]').isVisible())await page.locator('[data-lc=map]').click();
  await key('Slash');
  await page.locator('#voyage-query').fill(id);
  await page.locator('#voyage-results button[title^="Keel I · Carina c"]').click();
  const start=await selected('搜索 carc-i → Keel I · Carina c');
  await page.locator('[data-view="orbit"]').click();
  const entry=await orbit('轨道 → Keel I');
  assert.match(entry.camera,/第一视角/);
  await open('点击近轨专属入口');
  for(const [i,[name,alt,az,mode,axis,to,label,experiment]] of trials.entries()){
    if(i===2)await key('3');
    else await inside('[data-index="'+i+'"]').click();
    await page.locator(panel).locator(host).locator('section[data-view="'+name+'"]').waitFor();
    const from={alt,az,mode}[axis];
    const [before,first]=await capture(label+' · '+fmt(axis,from)+'（操作前）','a');
    assert.deepEqual([before.view,before.alt,before.az,before.mode],[name,alt,az,mode]);
    const control=axis==='mode'?await inside('[data-mode="'+to+'"]').click().then(()=>({button:modeNames[to]})):await setSlider(axis,to);
    const [after,second]=await capture(label+' · '+fmt(axis,to)+'（'+experiment+'）','b');
    assert.equal(after[axis],to);
    const measured=comparePair(before,after,first,second);
    pairs.push({action:fmt(axis,from)+' → '+fmt(axis,to),control,before,after,measured});
    console.log(name,measured);
  }

  await inside('[data-command=reset]').click();await frame();
  const reset=await view();
  assert.equal(reset.alt,-28);
  const box=reset.box;
  await page.mouse.move(box.x+310,box.y+195);await page.mouse.down();
  await page.mouse.move(box.x+391,box.y+212,{steps:3});await page.mouse.up();await frame();
  const drag=await view();assert.notEqual(drag.coords,reset.coords);
  await page.mouse.wheel(0,-130);await frame();
  const zoom=await view();assert.notEqual(zoom.coords,drag.coords);
  await key('Home');await frame();assert.deepEqual(await view(),reset);
  // No global game shortcut may steal a modal session or change the flight camera.
  for(const code of ['v','x','g','/'])await key(code);
  await frame();
  assert.equal(await page.locator('#voyage-query').isVisible(),false);
  assert.equal(await page.locator('#atlas-warp-popover').isVisible(),false);
  assert.deepEqual(await view(),reset);
  const isolated=await trace('复位、拖动、滚轮、Home；隔离 V/X/G/斜杠',{reset,drag,zoom});
  assert.match(isolated.camera,/第一视角/);
  await inside('[data-command=help]').click();
  await inside('dialog[open]').waitFor();
  await key('Escape');
  await inside('dialog').waitFor({state:'hidden'});
  assert.deepEqual(await view(),reset);
  assert.ok(await inside('[data-command=help]').evaluate(el=>el.matches(':focus')));
  await trace('首次 Esc 只关闭科学说明');
  await close('escape','再次 Esc 退出，还焦 Keel I 入口');
  await open('入口 Enter 重开，复位图像与读值',true);
  await key('7');await frame();assert.equal((await view()).view,'polar');
  await close('button','退出观测 → 近轨，还焦');
  await key('v');
  await page.waitForFunction(()=>document.querySelector('#mission-meta')?.textContent.includes('霜珠星舰追尾'));
  await trace('V 已恢复切换飞行相机');
  const warp=async(from,to)=>{
    await key('g');
    const list=page.locator('#atlas-warp-list');
    await list.locator('.is-current[data-warp-id="'+from+'"]').waitFor();
    await trace('G：确认当前 '+from+'，切换到 '+to);
    await list.locator('[data-warp-mode="intra"][data-warp-id="'+to+'"]').click();
    await orbit('G 抵达 '+to,to);
  };
  await warp(id,'care-i');
  assert.equal(await page.locator(panel).count(),0);
  await warp('care-i',id);
  await open('G 邻星返回后重开，默认机位/图像/焦点');
  await key('3');await frame();
  await close('shell','外层返回近轨按钮退出，还焦');
  await key('x');assert.equal(await selected('X 返回同一母星及卫星'),start);
  await key('4');await orbit('4 再入近轨');
  await open('再次进入同一目标后复位');
  await close('button','按钮退出，还焦');
  await key('x');assert.equal(await selected('再次 X 原路返回'),start);
  assert.deepEqual(meta.errors,[]);
  assert.equal(page.url(),origin+'/atlas-drift.html');
});

const report={id,route,kind:'native-instrument',build,sourceCommit,environment,events,pairs,
  method:'原始全视口 PNG，左上为原点，ROI [x,y,w,h]，同机位画布内，不含控件和文字。Y8 = .2126R + .7152G + .0722B（8 位 sRGB 编码，不是物理亮度）。changed = 任一通道差至少 20 的像素数。橙色仅在直射图解释：R≥80、R>1.4G 且 R>2B；不是实测覆盖率。'};
await record('trial.json',report);
const trial={file:'trial.json',sha256:hash(await readFile(resolve(out,'trial.json')))};
const summit=pairs[2].measured,polar=pairs[6].measured;
const routes={[route]:{
  kind:'native-instrument',report:trial,
  entry:'原版 atlas-drift.html → 搜索 carc-i → Keel I · Carina c → 轨道 → 近轨专属入口。进入时画布聚焦，机位 01。',
  exit:'Esc 先关科学说明再退出；另验退出观测、返回近轨、V 切追尾、X 还原母星与卫星选择、4 重入和再次 X。',
  reset:'Enter 重开及 G 邻星往返重开，均为 01 伴星同框：30° / 145° / 可见光。读值、机位与默认 ROI 像素复核见 trial.json。',
  neighbor:'G 当前 carc-i → care-i (Keel Ice) 无 carc-i 入口或弹窗 → G carc-i，核对唯一入口及返回目标。',
  focus:'首次和重开均聚焦仪器画布。帮助 Esc 还焦说明按钮；三条退出路径均还焦近轨专属入口。仪器内 V/X/G/斜杠未穿透。',
  change:{channel:'instrument-renderer',action:'05/06 中央峰仰角 7° → 45°，同坑底 ROI 的平均 Y8；另见 13/14 方位 220° → 40°，橙色占比 '+polar.orangePct.join('% → ')+'%。',
    before:summit.meanY8[0],after:summit.meanY8[1]}
}};
// Derived contact board is for navigation only and never counted as a raw frame.
const width=2156,height=1644,tiles=[];
let labels='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'"><g font-family="Noto Sans CJK SC, sans-serif">'
  +'<text x="36" y="57" fill="#f2f7fb" font-size="36" font-weight="bold">Keel I　/　近轨光学站　·　原生观测仪</text>'
  +'<text x="36" y="99" fill="#95b2c7" font-size="21">atlas-orbit:carc-i　　原生全视口 1360 × 840　　构建 '+build.slice(0,16)+'　　每组左图为操作前，右图为同机位操作后　　非飞行主景</text>';
for(const [i,item] of frames.entries()){
  const col=i%4,row=Math.floor(i/4);
  const x=36+col*522+(col>1?28:0), y=133+row*373;
  tiles.push({input:await sharp(resolve(out,item.file)).resize(510).png().toBuffer(),left:x,top:y});
  const color=i%2?'#9ae1d6':'#f6c491';
  labels+='<text x="'+x+'" y="'+(y+345)+'" font-size="20" fill="'+color+'">'+String(i+1).padStart(2,'0')+'　'+item.caption+'</text>';
}
labels+='</g></svg>';
tiles.push({input:Buffer.from(labels),left:0,top:0});
const sheet=await save('contact.png',await sharp({create:{width,height,channels:3,background:'#0a1722'}}).composite(tiles).png().toBuffer());
await record('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet});
console.log('Native replay complete',build,frames.length);
