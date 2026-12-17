// Run with node tools/celestial-tests/vegad-ii/proof-native.mjs <frozen-dir> <source-commit> <empty-output-dir>
// This process serves the frozen HTML verbatim; browser code below only reads DOM.
// No model import, fixture, direct state writes, event dispatch or scene injection.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {area,buildId,compare,contactSheet,productNames,sha,visits} from './proof-measure.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const [dir,sourceCommit,dest]=process.argv.slice(2);
assert.ok(dir && dest && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(sourceCommit));
const id='vegad-ii', route='atlas-orbit:'+id;
const out=resolve(dest);
await mkdir(out,{recursive:true});
assert.deepEqual(await readdir(out),[],'refuse to replace prior evidence');
await mkdir(resolve(out,'explore'));
const artifact=async file=>({file,sha256:sha(await readFile(resolve(out,file)))});
const json=async (name,value)=>writeFile(resolve(out,name),JSON.stringify(value,null,2)+'\n');
const products={}, html=new Map();
for(const file of productNames) {
  const bytes=await readFile(resolve(dir,file));
  html.set('/'+file,bytes);
  await writeFile(resolve(out,file),bytes);
  products[file]=await artifact(file);
  assert.equal(products[file].sha256,sha(bytes));
}
const build=buildId(products);
const viewport={width:1280,height:800};
const report={id,sourceCommit,build,products,route,viewport,deviceScaleFactor:1,reducedMotion:'reduce',
  metric:'Fixed [left,top,width,height] in viewport pixels, origin top left. SHA-256 over row-major RGB8, MAE over all RGB channels. Changed pixel: max absolute channel difference >= 8. No HUD or text in ROI.',
  steps:[],pairs:[],errors:[]};
const frames=[];
const server=createServer((req,res)=>{
  if(req.url==='/favicon.ico')return res.writeHead(204).end();
  if(!html.has(req.url))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','Content-Length':html.get(req.url).length,'X-Content-SHA256':sha(html.get(req.url))}).end(html.get(req.url));
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser,page;
try{
  browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE||undefined,headless:true,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage',
      '--disable-background-networking','--disable-gpu-watchdog']});
  report.browser=browser.version();
  page=await browser.newPage({viewport,locale:'zh-CN',deviceScaleFactor:1,reducedMotion:'reduce'});
  page.setDefaultTimeout(100000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/VALIDATE_STATUS|shader error/i.test(m.text()))report.errors.push(m.text());});
  const $=s=>page.locator(s);
  const press=k=>page.keyboard.press(k);
  const launch=target=>$('[data-atlas-observation="'+target+'"]');
  const panel='dialog[data-atlas-observation-panel="'+id+'"]', host='[data-atlas6-host="'+id+'"]';
  const instrument=$(panel).locator(host), canvas=instrument.locator('canvas');
  const click=key=>instrument.locator('[data-do="'+key+'"]').click();
  const range=name=>instrument.locator('[name="'+name+'"]');
  const station=n=>instrument.locator('[data-stop="'+(n-1)+'"]').click();
  async function step(action,details={}){
    const state=await page.evaluate(()=>{
      const field=id=>document.getElementById(id)?.textContent.trim();
      let focus=document.activeElement;
      while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
      return {location:field('location'),objective:field('objective'),flight:field('mission-meta'),
        launch:[...document.querySelectorAll('[data-atlas-observation]')].map(el=>el.dataset.atlasObservation),
        dialogs:[...document.querySelectorAll('dialog[open]')].map(el=>el.dataset.atlasObservationPanel||el.id),
        focus:focus?.getAttribute('aria-label')||focus?.dataset.atlasObservation||focus?.id||focus?.tagName};
    });
    report.steps.push({action,...state,...details});
    console.log(action,state.location,state.focus);
    return state;
  }
  const count=async()=>Number(await canvas.getAttribute('data-render'));
  const waitRender=async (prev=0)=>page.waitForFunction(({host,prev})=>
    Number(document.querySelector(host)?.shadowRoot?.querySelector('canvas')?.dataset.render)>prev,{host,prev});
  async function read(){
    return instrument.evaluate(el=>{
      const get=s=>el.shadowRoot.querySelector(s), box=get('canvas').getBoundingClientRect();
      const x=get('.read span').textContent;
      return {title:get('h1').textContent,coords:x,distanceR:+get('input[name=dist]').value,
        phaseDeg:+get('input[name=phase]').value,band:get('.tag').textContent,
        marker:get('output').textContent,pinVisible:!get('.pin').hidden,
        canvas:{x:box.x,y:box.y,width:box.width,height:box.height}};
    });
  }
  async function change(action){
    const prev=await count();
    await action();await waitRender(prev);
    return read();
  }
  async function jump(target,display){
    await press('g');
    const destination=$('[data-warp-mode="intra"][data-warp-id="'+target+'"]');
    await destination.waitFor();
    const label=await destination.innerText();
    assert.ok(label.includes(display),label);
    await destination.click(); console.log('warp',target);
    await $('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(name=>document.getElementById('objective').textContent.includes(name),display);
    await launch(target).waitFor();
    const state=await step('G → '+display,{target,label});
    assert.deepEqual(state.launch,[target]);
    assert.deepEqual(state.dialogs,[]);
  }
  async function open(viaKeyboard=false){
    if(viaKeyboard)await press('Enter');else await launch(id).click();
    await $(panel+'[open]').waitFor(); console.log('dialog');
    await waitRender();
    const value=await read();
    assert.equal(value.title,visits[0][0]);assert.equal(value.phaseDeg,32);
    assert.equal(value.distanceR,3.82);assert.match(value.band,/VIS/);
    assert.match(value.coords,/10\.0° N\s+3\.0° E/);
    assert.ok(await canvas.evaluate(el=>el.matches(':focus')));
    const s=await step(viaKeyboard?'Enter → 观测仪':'Vega-D2 观测入口 → 观测仪',{value});
    assert.deepEqual(s.dialogs,[id]);
    return value;
  }
  async function close(action,fn){
    await fn();
    await $(panel).waitFor({state:'detached'});
    await launch(id).waitFor();
    assert.ok(await launch(id).evaluate(el=>el===document.activeElement));
    const s=await step(action+' → 恢复近轨焦点');
    assert.equal(s.focus,id);assert.deepEqual(s.dialogs,[]);assert.match(s.objective,/Vega-D2/);
    assert.ok(await $('#app.flight-mode').isVisible());
  }
  async function back(){
    await press('x');
    await $('#app.solar-mode').waitFor();
    await $('[data-system-branch="vega"][aria-pressed=true]').waitFor();
    const s=await step('X → 织女星图，保留 D2');
    assert.match(s.objective,/已返回/);assert.match(s.location+' '+s.objective,/Vega-D2/);
    assert.ok(!s.launch.includes(id));assert.deepEqual(s.dialogs,[]);
  }
  async function shot(n,side){
    await page.mouse.move(0,0);
    const data=await read();
    const file='0'+n+'-'+side+'.png';
    const bytes=await page.screenshot({path:resolve(out,file),type:'png',fullPage:false});
    const viewport=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
    assert.deepEqual(viewport,[1280,800]);
    const caption='0'+n+' '+(side==='a'?'操作前':'操作后')+' · '+data.title+' · '+visits[n-1][1]+
      ' · '+data.band+' · '+data.coords+' · '+data.distanceR.toFixed(2)+' R · '+data.phaseDeg+'°';
    const record={file,sha256:sha(bytes)};
    frames.push({...record,caption,viewport,build,route,origin:'game-capture',captureScope:'viewport'});
    return {...record,...data};
  }

  // Start at the shipped front door. No #atlas return token or hidden route.
  const url='http://127.0.0.1:'+server.address().port+'/atlas-drift.html';
  const response=await page.goto(url);
  assert.equal(response.status(),200);
  assert.equal(await response.headerValue('x-content-sha256'),products['atlas-drift.html'].sha256);
  console.log('frozen game loaded');
  await $('[data-lc="map"]').click(); console.log('map');
  await $('#voyage-open').click();
  await $('#voyage-query').fill('Vega-D2');
  const exact=$('#voyage-results button').filter({has:page.getByText('Vega-D2',{exact:true})});
  assert.match(await exact.innerText(),/Vega d/);
  await exact.click(); console.log('selected D2');
  await $('[data-system-branch="vega"][aria-pressed=true]').waitFor();
  await step('追光 → 星图 → 导航 → 精确 Vega-D2 / Vega d');
  await jump(id,'Vega-D2');
  const first=await open();
  assert.equal(first.pinVisible,false);
  for(const key of ['g','v','x','/','Control+k'])await press(key);
  const held=await step('观测中 G、V、X、/、Ctrl+K 不穿透');
  assert.deepEqual(held.dialogs,[id]);
  assert.ok(!await $('#atlas-warp-popover').isVisible());
  assert.deepEqual(await read(),first);
  for(const [i,[title,,kind]] of visits.entries()){
    const n=i+1;
    await change(()=>station(n));
    const before=await shot(n,'a');
    assert.equal(before.title,title);assert.equal(before.pinVisible,false);
    const action=kind==='phase'?'相位角 '+before.phaseDeg+'° → Home 0°':
      kind==='height'?'反射光 → 高差假色':'高差假色 → 反射光';
    await change(()=>kind==='phase'?range('phase').press('Home'):click(kind));
    const after=await shot(n,'b');
    const pair={station:n,action,roi:area(before.canvas,i),before,after};
    pair.measure=await compare(out,pair);
    report.pairs.push(pair);
    console.log(title,action,pair.measure.mae255);
    assert.deepEqual(report.errors,[]);
  }

  const reset=await change(()=>click('reset'));
  assert.equal(reset.phaseDeg,122);
  await change(()=>station(1));
  const marked=await change(()=>canvas.click());
  assert.ok(marked.pinVisible);
  const turned=await change(()=>canvas.press('ArrowRight'));
  assert.notEqual(marked.coords,turned.coords);
  const {x,y,width,height}=turned.canvas;
  const dragged=await change(async()=>{
    await page.mouse.move(x+width/2,y+height/2);
    await page.mouse.down();
    await page.mouse.move(x+width/2+100,y+height/2+30,{steps:3});
    await page.mouse.up();
  });
  assert.notEqual(turned.coords,dragged.coords);
  await page.mouse.wheel(0,-170);
  await page.waitForFunction(({host,r})=>+document.querySelector(host).shadowRoot.querySelector('input[name=dist]').value<r,
    {host,r:dragged.distanceR});
  const zoomed=await read();
  assert.ok(zoomed.distanceR<dragged.distanceR);
  await change(()=>station(6));
  await step('复位、月面点选、方向键、拖动、滚轮后转至第六站',{reset,marked,turned,dragged,zoomed});
  await close('Esc（含连发）',async()=>{
    await page.keyboard.down('Escape');await page.keyboard.down('Escape');await page.keyboard.up('Escape');
  });
  await back();
  await jump(id,'Vega-D2');
  const again=await open();
  assert.equal(again.marker,marked.marker);
  await page.setViewportSize({width:390,height:844});
  await change(()=>station(3));
  const recalled=await change(()=>click('recall'));
  assert.equal(recalled.coords,marked.marker);assert.equal(recalled.distanceR,1.68);
  assert.ok(recalled.pinVisible);
  await change(()=>range('phase').press('Home'));
  await change(()=>range('dist').press('Home'));
  await change(()=>range('dist').press('ArrowRight'));
  const narrow=await change(()=>click('height'));
  assert.equal(narrow.distanceR,1.23);assert.equal(narrow.phaseDeg,0);assert.match(narrow.band,/RELIEF/);
  assert.equal(narrow.coords,marked.marker);assert.ok(narrow.pinVisible);
  assert.ok(await $(panel).evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await step('390×844 召回标记并复核旧窄屏条件（桌面模拟）',{recalled,narrow});
  await close('退出观测',()=>click('leave'));
  await page.setViewportSize(viewport);
  await open(true);
  await close('壳层“返回近轨”',()=>$('[data-atlas-observation-close="'+id+'"]').click());
  await jump('vegad-i','Vega-D1');
  assert.equal(await launch(id).count(),0);
  await jump('vega-d','Vega d');
  assert.equal(await launch(id).count(),0);
  await jump(id,'Vega-D2');
  const restored=await open();
  assert.equal(restored.marker,marked.marker);
  await close('Esc',()=>press('Escape'));
  await press('g');
  await $('[data-warp-id="vegad-ii"].is-current').waitFor();
  await step('G 核对当前目标为 D2');
  await press('Escape');
  await back();
  assert.deepEqual(report.errors,[]);
}catch(error){
  console.error(report.errors);
  if(page&&!page.isClosed())console.error(await page.locator('body').innerText({timeout:3000}).then(t=>t.slice(0,600)).catch(()=>null));
  throw error;
}finally{
  await browser?.close();
  server.close();
}
await json('trials.json',report);
await contactSheet(out,report.pairs,build);
const {measure}=report.pairs[3];
const routes={[route]:{
  kind:'native-instrument',entry:'追光 → 星图 → 导航 Vega-D2 → G 选 Vega-D2 近轨 → 双弦断带',
  exit:'Esc（含连发）、退出观测、返回近轨三种退出；G 当前为 D2，Esc 关菜单，X 回织女星图保留 D2',
  reset:'X 后 G 再进：默认 01、10° N 3° E、3.82 R、32°、VIS；仅保留玩家标记，召回后到达所记经纬度',
  focus:'进入时焦点在观测画布，退出时回到 D2 入口；Enter 可再开，G / X / V 与导航快捷键不穿透',
  neighbor:'G → Vega-D1 → Vega d → Vega-D2；逐站检查唯一入口与名称，D2 观测窗不残留',
  report:await artifact('trials.json'),
  change:{channel:'instrument-renderer',action:'04 掠光剖面：相位角控件按 Home，78° → 0°；同坐标 ROI 的原始 RGB8 摘要',
    before:measure.rgbBefore,after:measure.rgbAfter},
}};
await json('native-proof.json',{schema:'ATLAS-NATIVE-PROOF v1',id,sourceCommit,build,products,routes,frames,sheet:await artifact('sheet.png')});
console.log({build,frames:frames.length});
