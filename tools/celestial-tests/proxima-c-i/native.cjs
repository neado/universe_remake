// Play only the frozen game. No fixtures, component mounts, state writes, URL
// target shortcuts or debug APIs. Dependencies: playwright-core, sharp, Chromium.
'use strict';
const {chromium}=require('playwright-core');
const sharp=require('sharp');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const [dist,sourceCommit,out,executablePath]=process.argv.slice(2);
assert(executablePath&&/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(sourceCommit),
  'node native.cjs <frozen dist dir> <tested source commit> <new evidence dir> <Chromium binary>');
const id='proxima-c-i', route='atlas-orbit:'+id;
const viewport=[1440,900], [width,height]=viewport;
const enc=data=>createHash('sha256').update(data).digest('hex');
const local=file=>path.resolve(out,file);
const save=(file,obj)=>fs.writeFileSync(local(file),JSON.stringify(obj,null,2)+'\n');
const ref=file=>({file,sha256:enc(fs.readFileSync(local(file)))});
fs.mkdirSync(out);
for(const name of ['products/explore','frames'])fs.mkdirSync(local(name),{recursive:true});
const products={};
const keys=['atlas-drift.html','explore/atlas-explore.html'];
for(const key of keys){
  const file='products/'+key;
  fs.copyFileSync(path.resolve(dist,key),local(file));
  products[key]=ref(file);
}
const build=enc(keys.map(x=>x+' '+products[x].sha256+'\n').join(''));
const report={
  id,route,sourceCommit,build,products,viewport,
  kind:'native-instrument',channel:'instrument-renderer',
  entryFiles:[
    'src/main.js: updateOrbitWonderHUD / syncCoordinator73',
    'src/celestial-observers/_coordinator73/identity.js: coordinatorMoon',
    'src/celestial-observers/_coordinator73/sync.js: modals / mountBoreas',
    'src/celestial-observers/_shared/shell.js: launch / close / focus',
    'src/celestial-observers/proxima-c-i/index.mjs: mountBoreas / createBoreasRenderer',
    'src/celestial-observers/proxima-c-i/terrain.mjs: createField / expose / probe'
  ],
  exposure:'Isolated headless Chromium, DPR 1, reduced motion; no main-flight renderer change claimed.',
  scope:'Fictional moon. Geometric phase; modelled height, illumination and occultation. Not measured Proxima data.',
  started:new Date().toISOString(),actions:[],observations:[],errors:[],blocked:[],
};
const record=(name,value)=>{report.actions.push({name,value});console.log(name,JSON.stringify(value));save('trial.json',report);};
const frames=[];
const sleepFrame=page=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));

async function contactSheet(){
  const col=650,row=450,margin=23;
  const w=col*2+margin, h=row*Math.ceil(frames.length/2)+110;
  const layers=[];
  const text=(x,y,size,value,color='#e2eaf1')=>'<text x="'+x+'" y="'+y+'" style="font-family:Noto Sans CJK SC,sans-serif;font-size:'+size+'px;fill:'+color+'">'+value+'</text>';
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">';
  svg+=text(margin,44,31,'BOREAS   /   北风 · 原生冰壳观测仪');
  svg+=text(margin,78,19,'ATLAS DRIFT    /    虚构卫星    ·    全视口 1440 × 900    ·    '+route+'    ·    BUILD '+build.slice(0,16),'#94c7c9');
  for(const [i,frame] of frames.entries()){
    const x=margin+(i%2)*col, y=104+Math.floor(i/2)*row;
    layers.push({input:await sharp(local(frame.file)).resize(col-margin).png().toBuffer(),left:x,top:y});
    svg+=text(x,y+422,20,String(i+1).padStart(2,'0'),'#f5c29c')+text(x+38,y+422,20,frame.caption);
  }
  layers.push({input:Buffer.from(svg+'</svg>'),left:0,top:0});
  await sharp({create:{width:w,height:h,channels:3,background:'#091523'}}).composite(layers).png().toFile(local('sheet.png'));
  return ref('sheet.png');
}
async function sameArea(a,b){
  const box=report.observations[a].canvas.bounds;
  const area={left:Math.round(box.x+box.width*.18),top:Math.round(box.y+box.height*.18),
    width:Math.round(box.width*.30),height:Math.round(box.height*.64)};
  assert.deepEqual(box,report.observations[b].canvas.bounds);
  const pixels=i=>sharp(local(frames[i].file)).extract(area).removeAlpha().raw().toBuffer();
  const [x,y]=await Promise.all([pixels(a),pixels(b)]);
  let n=0,diff=0;
  for(let i=0;i<x.length;i+=3){
    const d=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;
    if(d>=8)n++;diff+=d;
  }
  const total=area.width*area.height;
  return {files:[frames[a].file,frames[b].file],area,description:'Displayed disk only, no labels. RGB8 row-major, change threshold ≥8 mean channel levels of 255.',
    before:enc(x),after:enc(y),pixels:total,changed:n,fraction:n/total,meanAbsolute:diff/total};
}
async function main(){
  const browser=await chromium.launch({executablePath,headless:true,
    args:['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
    env:{...process.env,LD_LIBRARY_PATH:[path.dirname(executablePath),process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')}});
  report.browser=browser.version();
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  page.setDefaultTimeout(125000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(/Shader Error|CONTEXT_LOST|GL_INVALID|Uncaught/i.test(m.text()))report.errors.push(m.text().slice(0,400));});
  await page.route(/^https?:/,r=>{report.blocked.push(r.request().url().split('?')[0]);return r.abort();});
  const sel=s=>page.locator(s);
  const launch=sel('[data-atlas-observation="'+id+'"]');
  const dialog=sel('[data-atlas-observation-panel="'+id+'"]');
  const inside=s=>dialog.locator(s);
  const key=k=>page.keyboard.press(k);
  const location=()=>sel('#location').innerText();
  const focus=()=>page.evaluate(()=>{
    const a=document.activeElement,b=a?.shadowRoot?.activeElement??a;
    return {tag:b?.tagName,id:b?.id,data:{...b?.dataset},active:!!b?.isConnected,hidden:!!b?.closest('dialog:not([open]),[hidden]')};
  });
  const travel=async target=>{
    await key('g');
    const tab=target==='alpha-centauri'?'interstellar':'intra';
    const choice=sel('[data-warp-mode="'+tab+'"][data-warp-id="'+target+'"]');
    await choice.waitFor({state:'visible'});const name=await choice.innerText();await choice.click();
    const arrival=tab==='intra'?'#app.flight-mode':'[data-view="solar"][aria-pressed="true"]';
    await page.waitForFunction(s=>document.querySelector(s)&&document.querySelector('#atlas-warp-banner').hidden,arrival);
    await sleepFrame(page);
    const here=await location();
    record('G → '+target,{name,here,focus:await focus()});
    if(target===id){
      await launch.waitFor({state:'visible'});assert.match(here,/Boreas/i);
      assert.equal(await launch.count(),1);
    }
  };
  const read=async()=>dialog.evaluate(async d=>{
    const root=d.querySelector('[data-candidate-host="proxima-c-i"] section').shadowRoot;
    const get=s=>root.querySelector(s);
    const readout=attr=>get('[data-'+attr+']').textContent;
    const c=get('canvas'), ctx=c.getContext('2d');
    const digest=async(x,y,w,h)=>{
      const buf=ctx.getImageData(x,y,w,h).data;
      const sha=await crypto.subtle.digest('SHA-256',buf);
      return Array.from(new Uint8Array(sha),b=>b.toString(16).padStart(2,'0')).join('');
    };
    const {x,y,width,height}=c.getBoundingClientRect();
    return {mode:get('[data-mode][aria-pressed=true]').dataset.mode,site:get('[data-site][aria-pressed=true]')?.dataset.site??null,
      angle:readout('angle'),lit:readout('lit'),light:readout('light'),sun:readout('sun'),height:readout('height'),
      marks:get('[data-marks]').checked,focus:root.activeElement?.dataset?.mode??root.activeElement?.tagName,
      dialog:{visible:d.clientHeight,content:d.scrollHeight,scroll:d.scrollTop},
      canvas:{bounds:{x,y,width,height},units:'canvas RGBA8 SHA-256; disk[226,77,408,404] loupe[889,133,234,234] trace[826,453,360,80]',
        disk:await digest(226,77,408,404),loupe:await digest(889,133,234,234),trace:await digest(826,453,360,80)}};
  });
  const open=async()=>{
    await launch.click();await inside('canvas').waitFor({state:'visible'});await sleepFrame(page);
    const r=await read();
    assert.equal(r.mode,'natural');assert.equal(r.angle,'64°');assert.equal(r.site,'0');assert.equal(r.focus,'natural');
    assert.ok(r.marks);assert.ok(r.dialog.content<=r.dialog.visible+1);
    record('Open native instrument',{mode:r.mode,angle:r.angle,site:r.site,focus:r.focus,dialog:r.dialog});
    return r;
  };
  const shot=async caption=>{
    assert.match(await location(),/Boreas/i);assert.equal(await dialog.count(),1);
    await sleepFrame(page); const r=await read();
    const file='frames/'+String(frames.length+1).padStart(2,'0')+'.png';
    await page.screenshot({path:local(file),type:'png',fullPage:false,timeout:160000});
    frames.push({...ref(file),viewport,origin:'game-capture',captureScope:'viewport',route,build,caption});
    report.observations.push({file,caption,...r});
    record('Captured '+file,{caption,mode:r.mode,angle:r.angle,sun:r.sun,height:r.height,light:r.light});
    return r;
  };
  const close=async control=>{
    if(control==='Escape')await key('Escape');else await inside(control).click();
    await dialog.waitFor({state:'detached'});
    const active=await focus();
    assert.equal(active.data.atlasObservation,id);assert.match(await location(),/Boreas/i);
    record('Close '+control,{active,here:await location()});
  };
  const leave=async target=>{
    await key('x');await sel('#app.solar-mode').waitFor({state:'visible'});
    await sel('[data-moon="'+target+'"][aria-pressed="true"]').waitFor({state:'attached'});
    await sel('[data-system-planet="proxima-c"][aria-pressed="true"]').waitFor({state:'attached'});
    const active=await focus();
    assert.ok(active.active&&!active.hidden);assert.equal(await launch.count(),0);assert.equal(await dialog.count(),0);
    record('X → solar',{selectedMoon:target,parent:'proxima-c',active,here:await location()});
  };
  const click=s=>inside(s).click();
  const phase=async angle=>{
    const slider=inside('[type=range]');
    await slider.press('Home');
    const tens=Math.floor(angle/18);
    for(let i=0;i<tens;i++)await slider.press('PageUp');
    for(let n=0;n<angle-tens*18;n++)await slider.press('ArrowRight');
    assert.equal(await slider.inputValue(),String(angle));
  };
  try{
    await page.goto(pathToFileURL(local(products[keys[0]].file)).href+'#galaxy',{timeout:140000});
    await travel('alpha-centauri');await travel(id);
    const original=await open();
    assert.match(await inside('[data-candidate-disclosure]').innerText(),/虚构/);
    report.phaseReference=await inside('a').first().getAttribute('href');
    const a=await shot('可见光 · 64° 初始双峰盆地与横剖面');
    await click('[data-mode=survey]');
    const b=await shot('地貌测绘 · 同相位、同探针比较冰脊');
    assert.notEqual(a.canvas.disk,b.canvas.disk);assert.equal(a.canvas.trace,b.canvas.trace);
    await click('[data-site="1"]');
    const c=await shot('断裂谷 · 更换探针，放大图和剖面联动');
    assert.notEqual(b.canvas.trace,c.canvas.trace);assert.notEqual(b.height,c.height);
    await click('[data-mode=natural]');
    await phase(0);
    const d=await shot('满相 · 检查断裂谷和双脊亮面');
    assert.equal(d.lit,'100%');assert.notEqual(d.canvas.loupe,c.canvas.loupe);
    await click('[data-site="2"]');await phase(108);
    const e=await shot('冰原 · 108° 侧光检查阴影');
    assert.notEqual(d.height,e.height);assert.notEqual(d.canvas.trace,e.canvas.trace);
    const canvas=inside('canvas');const bounds=await canvas.boundingBox();
    await canvas.click({position:{x:bounds.width*.416,y:bounds.height*.69}});await sleepFrame(page);
    const picked=await read();assert.equal(picked.site,null);
    await canvas.press('ArrowLeft');await sleepFrame(page);
    const moved=await read();assert.notEqual(picked.canvas.trace,moved.canvas.trace);
    record('Click and ArrowLeft moved probe',{from:picked.height,to:moved.height,fromTrace:picked.canvas.trace,toTrace:moved.canvas.trace});
    await phase(36);
    const f=await shot('自由取样 · 点击后用方向键细调东南坑缘');
    assert.equal(f.site,null);
    await click('[data-site="0"]');await phase(90);
    const g=await shot('对照 · 90° 无母星遮挡');
    await click('[data-mode=occultation]');
    const h=await shot('推演 · 90° 同一探针进入本影');
    assert.equal(g.angle,h.angle);assert.equal(g.lit,h.lit);assert.equal(h.light,'7.5%');
    assert.notEqual(g.canvas.disk,h.canvas.disk);assert.notEqual(g.sun,h.sun);assert.equal(g.height,h.height);
    await phase(78);
    const i=await shot('半影扫过 · 78° 明暗交界和局部透光');
    assert.notEqual(i.light,h.light);
    await click('[data-mode=natural]');await phase(126);await click('[data-marks]');
    const j=await shot('126° 细弦 · 暂隐定位环检查晨昏线');
    assert.equal(j.marks,false);
    await click('[data-reset]');await sleepFrame(page);
    const reset=await read();assert.deepEqual(reset.canvas,original.canvas);
    assert.equal(reset.mode,'natural');assert.equal(reset.site,'0');assert.equal(reset.angle,'64°');assert.ok(reset.marks);
    record('Reset restored original disk, magnifier and profile',reset.canvas);
    await click('[data-mode=survey]');await click('[data-site="1"]');
    await key('g');assert.equal(await sel('#atlas-warp-popover').isVisible(),false);
    await close('Escape');await leave(id);
    await travel('proxima-c-ii');
    const adjacent=sel('[data-atlas-observation="proxima-c-ii"]');
    await adjacent.waitFor({state:'visible'});
    assert.equal(await launch.count(),0);assert.equal(await dialog.count(),0);
    record('Sibling isolated',{adjacent:await adjacent.innerText(),location:await location(),boreasLaunchCount:await launch.count()});
    await leave('proxima-c-ii');
    await travel(id);
    const reopened=await open();assert.deepEqual(reopened.canvas,original.canvas);
    record('G re-entry matched default local terrain and full readout',reopened);
    await close('.exit');await open();await close('[data-atlas-observation-close]');await leave(id);
    assert.deepEqual(report.errors,[]);
  }finally{
    report.finished=new Date().toISOString();save('trial.json',report);await browser.close();
  }
  report.comparisons={survey:await sameArea(0,1),shadow:await sameArea(6,7)};
  const comparison=report.comparisons.shadow;
  assert.ok(comparison.fraction>.09&&report.comparisons.survey.fraction>.2);
  save('trial.json',report);
  const routes={[route]:{
    kind:'native-instrument',
    entry:'Atlas Drift #galaxy → G → 半人马座 → G → Boreas → 北风 Boreas · 近轨观测.',
    exit:'Esc, 退出观测 and shell 关闭 returned to Boreas launch; X returned to the selected Proxima c and Boreas in the solar chart.',
    reset:'复位 and fresh G re-entry restored 64°, natural channel, marked site 0 and identical disk/loupe/trace RGBA hashes.',
    neighbor:'G → proxima-c-ii: sibling control visible; zero Boreas controls or panels. X returned to selected Notus, then G → Boreas.',
    focus:'Natural mode on open, launch on all three closes. G inside dialog stays local. X leaves no hidden/disconnected target in focus.',
    change:{action:'At 90°, same basin probe and geometry, toggle 可见光 → 掩光推演. Raw viewport disk ROI RGB SHA-256 in trial.json comparisons.shadow.',
      channel:'instrument-renderer',before:comparison.before,after:comparison.after},
    report:ref('trial.json')
  }};
  const sheet=await contactSheet();
  save('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet});
  console.log('Proof ready for file check and independent replay',build,comparison);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
