/**
 * Real Atlas Drift entry, no fixture, DOM writes, scene hooks or URL shortcuts.
 * Prereqs: playwright-core, sharp, a Chromium supporting WebGL 2, CJK fonts.
 * node native.cjs <directory of both frozen HTML products> <git sha> <new proof dir> <chromium>
 */
'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {resolve, dirname, join} = require('node:path');
const {pathToFileURL} = require('node:url');
const {mkdirSync, readFileSync, writeFileSync, copyFileSync} = require('node:fs');
const {chromium} = require('playwright-core');
const sharp = require('sharp');
const [freeze, sourceCommit, folder, binary] = process.argv.slice(2);
assert(binary && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sourceCommit), 'Usage: node native.cjs <dist> <tested git sha> <new output dir> <chromium>');
const id = 'proxima-b-i', route = 'atlas-orbit:' + id, width=1280, height=800;
const out = resolve(folder);
mkdirSync(out, {recursive:false});
for (const dir of ['products/explore','frames','checks']) mkdirSync(join(out,dir), {recursive:true});
const hash = x => createHash('sha256').update(x).digest('hex');
const ref = file => ({file, sha256:hash(readFileSync(join(out,file)))});
const save = (file,v) => writeFileSync(join(out,file),JSON.stringify(v,null,2)+'\n');
const names = ['atlas-drift.html','explore/atlas-explore.html'];
const products = {};
for(const key of names) {
  const file = 'products/'+key;
  copyFileSync(resolve(freeze,key),join(out,file)); products[key]=ref(file);
}
const build = hash(names.map(key=>key+' '+products[key].sha256+'\n').join(''));
const report = {id,route,build,sourceCommit,products,
  scope:'flight-scene / real near-orbit globe; fictional airless moon; not evidence of an exomoon.',
  wiring:['src/main.js: warp onSwitchDestination, enterOrbitMode, syncCoordinator73, returnToObservation, updatePlayer',
    'src/scene.js: createGrandOrbitStage → createCenMoonGlobe → frameCenMoonOrbit',
    'src/celestial-observers/_coordinator73/sync.js: syncInline → setCenMoonMode / updateCenMoonParentLight',
    'src/celestial-observers/proxima-b-i/globe.mjs + model.mjs: displaced indexed sphere; mineral albedo and ray shadows'],
  viewport:[width,height], capture:'Chromium viewport PNG, deviceScaleFactor=1, prefers-reduced-motion=reduce, default game quality, WebGL2 via ANGLE SwiftShader',
  started:new Date().toISOString(), events:[], errors:[], blocked:[], checks:{}, comparisons:{}};
const frames=[];
const record = (key,details)=>{report.events.push({key,details});console.log(key,details);};
const diagnostic = () => save('trial.json',report);
const focus = () => {
  const e=document.activeElement;
  return {tag:e?.tagName,id:e?.id,visible:!!e?.getClientRects().length,
    inDetachedControl:!!e?.closest('dialog:not([open]),[hidden]'),
    data:e?{...e.dataset}:{}};
};
async function compare(a,b,box,threshold) {
  const [left,top,w,h]=box;
  const rgb = frame=>sharp(join(out,frame.file)).extract({left,top,width:w,height:h})
      .removeAlpha().toColourspace('srgb').raw().toBuffer();
  const [x,y] = await Promise.all([rgb(a),rgb(b)]);
  let delta=0,changed=0;
  for(let i=0;i<x.length;i+=3) {
    const d=(Math.abs(x[i]-y[i])+Math.abs(x[i+1]-y[i+1])+Math.abs(x[i+2]-y[i+2]))/3;
    delta+=d;if(d>=threshold)changed++;
  }
  return {boxXYWH:box,quantities:'SHA-256 of 8-bit RGB row-major raw bytes; mean absolute RGB difference on 0…255 channels',
    files:[a.file,b.file],before:hash(x),after:hash(y),threshold,changed,pixels:w*h,share:changed/(w*h),meanAbsolute:delta/(w*h)};
}
async function sheet() {
  const cols=3,w=602,h=422,pad=20,top=111;
  const W=cols*w+pad,H=top+Math.ceil(frames.length/cols)*h+10;
  const layers=[];
  const label=(text,x,y,size,color='#ecf0ef')=>'<text x="'+x+'" y="'+y+'" style="font-family:Noto Sans CJK SC,sans-serif;font-size:'+size+'px;fill:'+color+'">'+text+'</text>';
  let svg='<svg width="'+W+'" height="'+H+'" xmlns="http://www.w3.org/2000/svg">'
    +label('CEN-MOON I   /   近轨光影与地形',pad,46,32)
    +label('ATLAS DRIFT    •    虚构卫星    /    原生飞行主景    /    '+width+' × '+height+'    /    BUILD  '+build.slice(0,16),pad+1,82,20,'#9db4c7');
  for(const [i,f] of frames.entries()){
    const x=pad+(i%cols)*w, y=top+Math.floor(i/cols)*h;
    const input=await sharp(join(out,f.file)).resize(w-pad).png().toBuffer();
    layers.push({input,left:x,top:y});
    svg+=label(String(i+1).padStart(2,'0'),x,y+395,21,'#cbac76')+label(f.caption,x+42,y+395,20);
  }
  layers.push({input:Buffer.from(svg+'</svg>'),left:0,top:0});
  await sharp({create:{width:W,height:H,channels:3,background:'#0e1723'}}).composite(layers).png().toFile(join(out,'contact-sheet.png'));
  return ref('contact-sheet.png');
}
async function run() {
  const executablePath=resolve(binary);
  const browser=await chromium.launch({headless:true,executablePath,
    args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
    env:{...process.env,LD_LIBRARY_PATH:[dirname(executablePath),process.env.LD_LIBRARY_PATH].filter(Boolean).join(':')}});
  report.browser=browser.version();
  const q=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  q.setDefaultTimeout(100000);
  const one = selector => q.locator(selector);
  const key = code => q.keyboard.press(code);
  const gate='[data-candidate-orbit="proxima-b-i"]';
  const info='[data-candidate-readout="proxima-b-i"]';
  const mission=()=>one('#mission-meta').innerText();
  const settle=()=>q.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  const capture=async(file)=>{
    await settle();
    await q.screenshot({path:join(out,file),type:'png',fullPage:false});
    return ref(file);
  };
  const shot=async caption=>{
    assert(await one(gate).count()===1 && await one('#app.flight-mode').count()===1);
    assert.match(await one('#location').innerText(),/Cen-Moon I/i);
    const file='frames/'+String(frames.length+1).padStart(2,'0')+'.png';
    const frame={...await capture(file),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[width,height]};
    frames.push(frame);
    record(file,{caption,readout:await one(info).textContent(),hud:!await one('#app.hud-hidden').count(),flight:await mission()});
    diagnostic();return frame;
  };
  const check=async name=>report.checks[name]=await capture('checks/'+name+'.png');
  q.on('pageerror',e=>report.errors.push(e.message));
  q.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|CONTEXT_LOST|GL_INVALID|WebGL: INVALID|Uncaught/i.test(m.text())) report.errors.push(m.text().slice(0,1000));});
  await q.route(/^https?:/, request=>{report.blocked.push(request.request().url().split('?')[0]);return request.abort();});
  const go=async(mode,target)=>{
    await key('g');
    const item=one('[data-warp-mode="'+mode+'"][data-warp-id="'+target+'"]');
    await item.waitFor({state:'visible'});const name=await item.innerText();
    await item.click();
    const arrival=mode==='intra'?'#app.flight-mode':'[data-view="solar"][aria-pressed="true"]';
    await q.waitForFunction(s=>document.querySelector(s)&&document.querySelector('#atlas-warp-banner').hidden,arrival);
    await settle();
    const location=await one('#location').innerText();
    record('G → '+target,{name,location,focus:await q.evaluate(focus)});
    if(target===id){
      await one(gate).waitFor({state:'visible'});
      assert.match(location,/Cen-Moon I/i);
      assert.equal(await one(gate+' [data-cen-light=natural]').getAttribute('aria-pressed'),'true');
      assert.equal(await one(gate+' [data-candidate-reflect]').getAttribute('aria-pressed'),'false');
      assert.match(await one(info).textContent(),/^入场朝向/);
      assert.match(await mission(),/油门 0% · 速度 0/);
    }
    return {name,location};
  };
  const leave=async()=>{
    await key('x');
    await one('#app.solar-mode').waitFor({state:'visible'});
    await one(gate).waitFor({state:'detached'});
    await one('[data-moon="proxima-b-i"][aria-pressed="true"]').waitFor({state:'attached'});
    await one('[data-system-planet="proxima-b"][aria-pressed="true"]').waitFor({state:'attached'});
    const active=await q.evaluate(focus);
    record('X → solar',{active,selectedMoon:await one('[data-moon="proxima-b-i"]').innerText(),selectedPlanet:await one('[data-system-planet="proxima-b"]').innerText()});
    assert(!active.inDetachedControl);assert(await one(gate).count()===0);
  };
  const control=async(attr,value,pressed=true)=>{
    const b=one(gate+' [data-'+attr+'="'+value+'"]');
    await b.click();
    assert.equal(await b.getAttribute('aria-pressed'),String(pressed));
    assert(await b.evaluate(el=>el===document.activeElement));
  };
  const mode=x=>control('cen-light',x);
  const turn=x=>control('candidate-turn',x);
  const hud=async visible=>{
    if(!!await one('#app.hud-hidden').count()===visible)await key('u');
    await one(gate).waitFor({state:visible?'visible':'hidden'});
  };
  const clean=async caption=>{await hud(false);const f=await shot(caption);await hud(true);return f;};
  try {
    await q.goto(pathToFileURL(join(out,products[names[0]].file)).href+'#galaxy',{waitUntil:'load',timeout:125000});
    await go('interstellar','alpha-centauri');await go('intra',id);
    report.disclosure=await one('[data-candidate-disclosure="proxima-b-i"]').innerText();
    assert.match(report.disclosure,/虚构/);
    report.references=await one(gate+' a').evaluateAll(links=>links.map(a=>[a.textContent,a.href]));
    assert.equal(report.references.length,2);
    await shot('抵达比邻星 b 近轨 · 原生控制与声明');
    const base=await clean('正面日照 · 盆地与环形山');
    await mode('grazing');
    const shadow=await clean('同机位掠日 · 坑壁的长影');
    const relief=report.comparisons.lighting=await compare(base,shadow,[410,246,192,238],10);
    record('lighting',relief);
    assert(relief.share>.10 && relief.meanAbsolute>4,'No convincing scene response to lighting');
    await control('candidate-reflect',1);
    const shine=await clean('同机位母星反光 · 暗面回填');
    const bounce=report.comparisons.planetshine=await compare(shadow,shine,[692,312,98,152],2);
    record('planetshine',bounce);
    await control('candidate-reflect',1,false);await mode('albedo');
    await clean('反照率底图 · 去除阴影的地貌');
    await mode('natural');await turn('east');await clean('东侧 · 盆地外缘');
    await turn('west');await mode('grazing');await clean('西侧 · 低角度侧光');
    await turn('north');await clean('北斜视 · 坑链与晨昏线');
    await turn('south');await mode('natural');await clean('南斜视 · 交叠地形');
    await turn('reverse');await clean('背面 · 远侧半球');
    await turn('front');const initial=await mission();await key('v');
    await q.waitForFunction(old=>document.getElementById('mission-meta').textContent!==old,initial);
    const switched=await mission();
    await clean('V 切换视角 · 近轨全景');
    await key('v');await q.waitForFunction(old=>document.getElementById('mission-meta').textContent===old,initial);
    await mode('grazing');await control('candidate-reflect',1);
    const active=await q.evaluate(focus);
    assert(active.data.candidateReflect==='1');
    await key('Enter');assert.equal(await one(gate+' [data-candidate-reflect]').getAttribute('aria-pressed'),'false');
    await key('Enter');assert.equal(await one(gate+' [data-candidate-reflect]').getAttribute('aria-pressed'),'true');
    const before=await mission();
    await q.keyboard.down('Shift');await q.keyboard.down('w');
    try{
      await q.waitForFunction(()=>Number(document.getElementById('mission-meta').textContent.match(/速度\s*(\d+)/)?.[1])>=12);
    }finally{await q.keyboard.up('w');await q.keyboard.up('Shift');}
    const after=await mission();
    assert.notEqual(after,before);
    report.flight={initial,switched,control:'Shift+W until indicated speed ≥12',before,after,focusBeforeFlight:active};
    await shot('玩家接管 · 加力前飞与速度读数');
    await leave();await check('returned-catalog');
    await go('intra',id);report.reopened={readout:await one(info).textContent(),mission:await mission(),focus:await q.evaluate(focus)};
    await check('reopened');
    await mode('grazing');await leave();
    const neighbor=await go('intra','proxima-d');
    assert.equal(await one(gate+', [data-cen-light], [data-candidate-reflect]').count(),0);
    report.neighbor=neighbor;
    await check('neighbor-proxima-d');
    await key('x');await one('#app.solar-mode').waitFor({state:'visible'});
    assert.equal(await one('[data-system-planet=proxima-d][aria-pressed=true]').count(),1);
    assert.deepEqual(report.errors,[]);
    assert.equal(new Set(frames.map(f=>f.sha256)).size,frames.length);
    for(const key of names)assert.equal(ref(products[key].file).sha256,products[key].sha256);
    report.finished=new Date().toISOString();
    diagnostic();
    const routes={[route]:{kind:'flight-scene',
      entry:'atlas-drift.html#galaxy → G / alpha-centauri → G / proxima-b-i → Cen-Moon I native orbit panel',
      exit:'X → solar catalog; proxima-b and proxima-b-i both selected; panel detached',
      reset:'G → proxima-b-i; '+report.reopened.readout+'; '+report.reopened.mission,
      neighbor:'Same system G → proxima-d: '+neighbor.location+'; no Cen-Moon panel, lighting or reflector control; X returns to proxima-d.',
      focus:'Visible buttons retain focus; Enter toggles reflected light twice, W+Shift controls ship, X removes the panel without hidden focus; see trial events for exact focus.',
      report:ref('trial.json'),change:{action:'立体日照 → 掠日长影, same unoccluded RGB region [410,246,192,238] with U-hidden HUD, ship at zero speed',channel:'main-renderer',before:relief.before,after:relief.after}}};
    save('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet:await sheet()});
  } catch(error) {
    report.error=error.stack;diagnostic();
    await q.screenshot({path:join(out,'diagnostic.png'),timeout:8000}).catch(()=>{});
    throw error;
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
