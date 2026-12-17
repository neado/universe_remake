// node native-replay.mjs <frozen product directory> <source commit> <new proof directory>
// This runner never mounts game code, injects state or uses synthetic DOM events.
import { createRequire } from 'node:module';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { sha, decode, measure, sample } from './native-metrics.mjs';

const require=createRequire(import.meta.url);
const {chromium}=require('playwright'), sharp=require('sharp');
const [, , src, sourceCommit, dest]=process.argv;
assert(src && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit) && dest);
const root=resolve(dest);
assert(!existsSync(root),'Choose a fresh output directory. Never overwrite existing evidence.');
const names=['atlas-drift.html','explore/atlas-explore.html'];
const productFile=name=>join(root,'products',name);
const products={};
for(const name of names){
  const file='products/'+name;
  mkdirSync(dirname(productFile(name)),{recursive:true,mode:0o700});
  copyFileSync(resolve(src,name),productFile(name));
  products[name]={file,sha256:sha(readFileSync(productFile(name)))};
}
const build=sha(names.map(k=>k+' '+products[k].sha256+'\n').join(''));
const id='vegad-i', route='atlas-orbit:'+id, sibling='vegad-ii';
const viewport={width:1280,height:800};
const frames=[], report={
  id, route, kind:'native-instrument', sourceCommit, build, products,
  mode:'Atlas offline HTML / native orbit menu / no renderer imports or DOM writes',
  viewport, deviceScaleFactor:1, reducedMotion:'reduce',
  method:'[x,y,w,h] from top-left of original viewport, outside controls. Y=0.2126R+0.7152G+0.0722B on 8-bit sRGB (not irradiance); dark Y<35; changed |ΔY|≥8. RGB SHA-256 over row-major R,G,B. Lit % is ideal disk area, not mean Y.',
  fonts:Object.fromEntries(['Noto Sans CJK SC:charset=89c2','sans-serif:charset=41','sans-serif:charset=21b3'].map(key=>[key,execFileSync('fc-match',[key],{encoding:'utf8'}).trim()])),
  timeline:[], pairs:[], errors:[]
};
const write=(file,bytes)=>{
  writeFileSync(join(root,file),bytes,{flag:'wx'});
  return {file,sha256:sha(bytes)};
};
const json=(file,data)=>write(file,JSON.stringify(data,null,2)+'\n');
const options={headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--font-render-hinting=none']};
if(process.env.CHROMIUM)options.executablePath=process.env.CHROMIUM;
const browser=await chromium.launch(options);
report.browser=browser.version();
const page=await browser.newPage({viewport,deviceScaleFactor:1,locale:'zh-CN',reducedMotion:'reduce'});
page.setDefaultTimeout(90000);
page.on('pageerror',err=>report.errors.push(err.message));
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
page.on('requestfailed',r=>report.errors.push(r.failure()?.errorText));
const key=k=>page.keyboard.press(k), at=s=>page.locator(s);
const popup=at('#atlas-warp-popover');
const launcher=at('[data-atlas-observation="'+id+'"]');
const panel=at('dialog[data-atlas-observation-panel="'+id+'"]');
const host=panel.locator('[data-atlas6-host="'+id+'"]');
const ui=s=>host.locator(s);
const waitFrame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
const screen=async()=>{
  await page.mouse.move(12,12);
  await waitFrame();
  return page.screenshot({type:'png',fullPage:false,timeout:90000});
};
async function trace(action,fields={}) {
  const state=await page.evaluate(()=>{
    const value=id=>document.getElementById(id)?.textContent.trim();
    const el=document.activeElement;
    return {mode:value('mission-kicker'),goal:value('objective'),location:value('location'),camera:value('mission-meta'),
      moon:document.querySelector('[data-moon][aria-pressed=true]')?.dataset.moon,
      orbit:document.querySelector('[data-view=orbit]')?.getAttribute('aria-pressed'),
      launchers:[...document.querySelectorAll('[data-atlas-observation]')].map(x=>x.dataset.atlasObservation),
      panel:document.querySelector('dialog[open][data-atlas-observation-panel]')?.dataset.atlasObservationPanel,
      focus:el?.shadowRoot?.activeElement?.tagName||el?.dataset.atlasObservation||el?.id||el?.tagName};
  });
  report.timeline.push({action,...state,...fields});
  console.log(action,state.location,state.focus);
  return state;
}
async function orbit(moon){
  await page.waitForFunction(expected=>document.getElementById('mission-kicker')?.textContent.includes('ORBIT') &&
    document.getElementById('objective')?.textContent.includes(expected) && !document.querySelector('#app.warp-active'),
    moon===id?'Vega-D1':'Vega-D2');
  await at('[data-atlas-observation="'+moon+'"]').waitFor({state:'visible'});
  const state=await trace('orbit '+moon);
  assert.equal(state.orbit,'true');
  assert.deepEqual(state.launchers,[moon]);
  assert.equal(state.panel,undefined);
}
async function jump(to,from){
  await key('g');
  await popup.waitFor({state:'visible'});
  const current=await popup.locator('[data-warp-id].is-current').getAttribute('data-warp-id',{timeout:3000}).catch(()=>null);
  assert.equal(current,from);
  const btn=popup.locator('[data-warp-mode=intra][data-warp-id="'+to+'"]');
  await trace('G → '+to,{previousOrbit:current,target:await btn.textContent()});
  await btn.click();
  await popup.waitFor({state:'hidden'});
  await orbit(to);
}
async function back(){
  await key('x');
  await page.waitForFunction(()=>!document.getElementById('mission-kicker')?.textContent.includes('ORBIT'));
  await launcher.waitFor({state:'detached'});
  const state=await trace('X → Vega system');
  assert.equal(state.moon,id);
  assert.equal(state.orbit,'false');
  assert.match(state.location,/Vega-D1/);
}
async function read(){
  const get=s=>ui(s).textContent();
  const phase=Number(await ui('#phase').inputValue());
  const light=await get('#light');
  assert.equal(light,phase+'°　/　受光 '+Math.round(50*(1+Math.cos(phase*Math.PI/180)))+'%');
  return {pose:{title:await get('h1'),coords:await get('.coordinates'),zoom:await get('#zoom'),canvas:await ui('canvas').boundingBox()},
    phase,lit:Number(light.match(/(\d+)%/)[1]),light,action:await get('#sample'),hint:await get('#hint'),count:await get('#count')};
}
let initial;
async function open(via='click'){
  if(via==='Enter')await key('Enter');else await launcher.click();
  await panel.waitFor({state:'visible'});
  await ui('[data-ready=true]').waitFor({state:'attached'});
  await page.evaluate(()=>document.fonts.ready);
  const state=await read();
  assert.equal(state.phase,52);assert.equal(state.count,'00 / 08');
  assert.equal(state.pose.title,'伴月初升');
  assert.equal(state.action,'记录光照');
  assert.equal(await ui('canvas').evaluate(c=>c.getRootNode().activeElement===c),true);
  if(initial)assert.deepEqual(state,initial);else initial=state;
  const check=await trace(via+' → instrument',{defaults:state});
  assert.equal(check.panel,id); assert.equal(check.focus,'CANVAS');
}
async function close(via){
  if(via==='Escape')await key('Escape');
  else if(via==='inner')await ui('.exit').click();
  else await panel.locator('[data-atlas-observation-close="'+id+'"]').click();
  await panel.waitFor({state:'detached'});
  assert(await launcher.evaluate(b=>document.activeElement===b));
  const state=await trace(via+' → orbit');
  assert.equal(state.focus,id);assert.equal(state.orbit,'true');
  assert.match(state.goal,/Vega-D1/);
}
// Each rectangle is normalized to the in-game instrument canvas, not to an arbitrary crop.
const sites=[
  ['伴月初升',52,105,['明暗线',.47,.21,.34,.48],['母星及环',.13,.16,.24,.17]],
  ['散羽坑',25,65,['放射纹及峰',.40,.23,.48,.44]],
  ['双生洼地',67,27,['重叠坑缘',.47,.22,.35,.50]],
  ['针晷环谷',79,39,['中央峰长影',.64,.415,.205,.15]],
  ['极冠坑群',59,19,['高纬坑壁',.46,.23,.39,.46]],
  ['琥珀盆地',40,80,['盆底与高地',.39,.19,.49,.55]],
  ['七珠列坑',63,23,['弧形列坑',.354,.20,.53,.44]],
  ['背光掠过',143,73,['亮弧与暗面',.42,.19,.43,.53]]
];
async function changePhase(angle){
  const slider=ui('#phase'), box=await slider.boundingBox();
  await slider.click({position:{x:7+(box.width-14)*angle/165,y:box.height/2}});
  const drift=angle-Number(await slider.inputValue());
  assert(Math.abs(drift)<=3,'slider click failed');
  for(let i=0;i<Math.abs(drift);i++)await key(drift>0?'ArrowRight':'ArrowLeft');
  assert.equal(Number(await slider.inputValue()),angle);
}
async function capture(which,index){
  const state=await read(), label=sites[index][3][0];
  const bytes=await screen();
  const png=decode(bytes);
  assert.deepEqual([png.width,png.height],[viewport.width,viewport.height]);
  const file=String(index+1).padStart(2,'0')+'-'+which+'.png';
  const caption=state.pose.title+' · '+label+' · '+which+' '+state.phase+'° / 受光 '+state.lit+'%';
  frames.push({...write(file,bytes),caption,route,build,origin:'game-capture',captureScope:'viewport',viewport:[png.width,png.height]});
  return [{file,...state},png];
}
async function compare(i){
  const [title,from,to,...regions]=sites[i];
  if(i%2)await key(String(i+1));else await ui('[data-site="'+i+'"]').click();
  const [a,left]=await capture('A',i);
  assert.equal(a.pose.title,title);assert.equal(a.phase,from);
  await ui('#sample').click();
  if(i===0){
    await changePhase(from+29); await ui('#sample').click();
    const denied=await read();assert.equal(denied.count,'00 / 08');assert.match(denied.hint,/至少相差 30/);
    await trace('reject Δ29°',{denied});
  }
  await changePhase(to);
  await ui('#sample').click();
  const [b,right]=await capture('B',i);
  assert.equal(b.phase,to);assert.deepEqual(a.pose,b.pose);
  assert.equal(b.hint,'已对照 '+from+'° 与 '+to+'°');
  assert.equal(b.count,'0'+(i+1)+' / 08');
  const box=a.pose.canvas;
  const rects=regions.map(([label,x,y,w,h])=>({label,rect:[box.x+x*box.width,box.y+y*box.height,w*box.width,h*box.height].map(Math.round)}));
  const masks=await ui('article,header,footer,.zoom').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
  for(const {rect:[x,y,w,h]} of rects)for(const m of masks)
    assert(x+w<=m.x||x>=m.right||y+h<=m.y||y>=m.bottom,'measurement overlaps UI');
  const diffs=measure(left,right,rects);
  await ui('#sample').click();assert.equal((await read()).phase,from);
  const recalled=decode(await screen());
  const fingerprints=rects.map(({rect})=>sample(recalled,rect).stats.rgbSha256);
  assert.deepEqual(fingerprints,diffs.map(r=>r.before.rgbSha256),'toggle did not restore initial rendered pixels');
  await ui('#sample').click();assert.equal((await read()).phase,to);
  report.pairs.push({action:(i%2?'key '+(i+1):'station button '+(i+1))+' → 记录光照 → 相角 → 记录对照 → 切换光照 ×2',
    a,b,regions:diffs,recallRgbSha256:fingerprints});
  console.log(title,diffs.map(x=>[x.label,x.meanAbsY,x.changedPct]));
}
async function checkControls(){
  await ui('#guide').click(); await ui('dialog').waitFor({state:'visible'});
  assert.match(await ui('dialog').textContent(),/碎屑盘.*推演.*虚构/s);
  await key('Escape'); await ui('dialog').waitFor({state:'hidden'});
  for(const k of ['g','x','v','Slash'])await key(k);
  assert.equal(await popup.isVisible(),false);
  assert.equal(await at('#voyage-query').isVisible(),false);
  assert(await panel.isVisible());
  const state=await trace('guide → Esc; g x v / within instrument');
  assert.equal(state.orbit,'true');
  assert.match(state.camera,/第一视角/);
  await ui('#sample').click();
  await page.mouse.move(745,320);await page.mouse.down();await page.mouse.move(834,389,{steps:5});await page.mouse.up();
  const rotated=await read();
  assert.notEqual(rotated.pose.coords,initial.pose.coords);
  assert.equal(rotated.action,'返回机位');
  await ui('#sample').click(); assert.deepEqual((await read()).pose,initial.pose);
  await page.mouse.move(730,348);await page.mouse.wheel(0,-200);await waitFrame();
  const zoomed=await read();
  assert.notEqual(zoomed.pose.zoom,initial.pose.zoom);
  await ui('#reset').click();
  assert.deepEqual((await read()).pose,initial.pose);
  await ui('canvas').press('ArrowRight'); await key('=');
  const adjusted=await read();
  assert.notEqual(adjusted.pose.coords,initial.pose.coords);
  assert.notEqual(adjusted.pose.zoom,initial.pose.zoom);
  await trace('drag → return camera → wheel → reset → ArrowRight + zoom',{rotated,zoomed,adjusted});
}
try {
  await page.goto(pathToFileURL(productFile(names[0])).href);
  await at('#boot-splash').waitFor({state:'hidden'});
  if(await at('[data-lc=map]').isVisible())await at('[data-lc=map]').click();
  await key('Slash');
  await at('#voyage-query').fill('Vega-D1');
  await at('#voyage-results button').filter({hasText:'Vega-D1'}).first().click();
  await at('[data-moon="vegad-i"][aria-pressed=true]').first().waitFor({state:'attached'});
  assert.equal((await trace('/ → Vega-D1')).moon,id);
  await key('4'); await orbit(id);
  await open(); await checkControls(); await close('Escape'); await open('Enter');
  for(let i=0;i<sites.length;i++)await compare(i);
  await ui('#again').click(); assert.equal((await read()).count,'07 / 08');
  await close('inner');
  await key('v');await page.waitForFunction(()=>document.getElementById('mission-meta').textContent.includes('星舰追尾'));
  assert.match((await trace('V → chase')).camera,/星舰追尾/);
  await back(); await jump(id,null); await open(); await close('outer');
  await jump(sibling,id);
  assert.equal(await launcher.count(),0); assert.equal(await host.count(),0);
  await jump(id,sibling); await open(); await close('Escape'); await back();
  assert.deepEqual(report.errors,[]);
} catch(error){
  await trace('failed').catch(()=>{});
  await page.screenshot({path:join(root,'failure.png'),timeout:8000}).catch(()=>{});
  json('failure.json',report);
  throw error;
} finally {
  await browser.close();
}
const sheetWidth=1200, rowHeight=400;
const tiles=[];
const textTile=(str,left,top,width,size=20)=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="48"><text x="0" y="30" fill="#e0ecef" font-family="Noto Sans CJK SC" font-size="'+size+'">'+str+'</text></svg>';
  tiles.push({input:Buffer.from(svg),left,top});
};
textTile('ATLAS  /  Vega-D1 原生观测仪　·　同机位相角对照　/　'+build.slice(0,12),18,6,1160,26);
for(const [i,f] of frames.entries()){
  const left=18+(i%2)*596, top=64+Math.floor(i/2)*rowHeight;
  const tile=await sharp(join(root,f.file)).resize({width:568}).png().toBuffer();
  tiles.push({input:tile,left,top});
  textTile(f.caption,left,top+353,568,19);
}
const sheet=write('sheet.jpg',await sharp({create:{width:sheetWidth,height:70+8*rowHeight,channels:3,background:'#071421'}})
  .composite(tiles).jpeg({quality:90}).toBuffer());
const central=report.pairs[3].regions[0];
const routes={[route]:{
  kind:'native-instrument',entry:'Atlas → 星图 → / 搜索 Vega-D1 → 4 → Vega-D1 相角与陨坑；X 后 G 再选 vegad-i。',
  exit:'Esc、退出观测、返回近轨分别退至 Vega-D1，V 可切星舰追尾，X 回织女星系，卫星仍选中。',
  reset:'Enter 与 G 重开均回伴月初升、52°、1.0×、00 / 08；对照重测 08 → 07。',
  neighbor:'G → Vega-D2：只显示 vegad-ii 入口；G → Vega-D1 只显示 vegad-i，重进无旧状态。',
  focus:'开窗聚焦画布；说明 Esc 不关仪器；G/X/V/斜杠不穿透；三种退出均恢复发起按钮焦点。',
  report:json('trial.json',report),
  change:{action:'针晷环谷 79° → 39°：中央峰影区的屏幕平均 Y（04-A / 04-B）',
    channel:'instrument-renderer',before:central.before.meanY,after:central.after.meanY}
}};
json('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet});
console.log(build,frames.length,'originals');
