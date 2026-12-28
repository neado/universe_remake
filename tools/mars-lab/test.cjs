const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { pathToFileURL } = require('node:url');
let chromium;
try { ({chromium}=require('playwright')); }
catch { ({chromium}=require(process.env.PLAYWRIGHT_PATH||'D:/Projects/solar-atlas/node_modules/playwright')); }
const file=path.resolve(process.argv[2]), out=path.resolve(process.argv[3]);
fs.mkdirSync(out,{recursive:true});
const report={file,sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),errors:[],shots:[],states:{},external:[]};
const save=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
async function run(browser){
  const page=await browser.newPage({viewport:{width:1500,height:940},hasTouch:true,acceptDownloads:true,offline:true});
  const url=pathToFileURL(file).href;
  const fail=s=>{report.errors.push(String(s).slice(0,2400));save();};
  page.on('console',m=>{if(m.type()==='error')fail(m.text());});
  page.on('pageerror',fail);
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.external.push(r.url().slice(0,130));});
  page.setDefaultTimeout(12000);
  const start=Date.now();
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
  report.title=await page.title();
  assert.equal(page.url(),url);
  const solo=process.argv.includes('--pure');
  assert.match(report.title,solo?/火星 · 程序地貌/:/火星地貌对照室/);
  assert.equal(await page.locator('#stage canvas').count(),1);
  report.domMs=Date.now()-start;
  const wait=async()=>{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    assert.deepEqual(report.errors,[]);
  };
  const state=()=>page.evaluate(()=>({...window.marsLab,details:document.querySelector('#readout').textContent}));
  async function shot(name){
    await wait(); report.states[name]=await state();
    await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
    report.shots.push(name);save();
  }
  await page.waitForFunction(()=>window.marsLab?.interactive || document.querySelector('#loading')?.innerText.includes('失败'),null,{timeout:45000});
  const first=await state();
  assert.ok(first.interactive);
  const site=name=>page.locator('#sites').getByText(name,{exact:true}).click();
  const select=(id,value)=>page.selectOption('#'+id,String(value));
  if(solo){
    assert.equal(first.view,'b');assert.equal(first.pureOnly,true);
    assert.equal(await page.inputValue('#source'),'2');
    const raw=fs.readFileSync(file,'utf8');
    assert.equal((raw.match(/type="application\/octet-stream"/g)||[]).length,1);
    assert.ok(!/id="(?:viking|mola|hirise)"/.test(raw));
    report.startup=first;
    await shot('globe');
    await site('水手谷');await wait();
    assert.equal((await state()).site,'水手谷');
    report.interactionMs=await page.evaluate(()=>Math.round(performance.now()));
    await shot('valles');
    for(const [name,id] of [['奥林帕斯山','olympus'],['盖尔坑','gale'],['背面','reverse'],['北极','north'],['南极','south'],['180° 经线','seam'],['模拟撞击','impact']]){
      await site(name);await shot(id);
    }
    await select('ejecta',1);await select('light',3);await shot('dark');
    await site('水手谷');await select('mode',2);await shot('height');
    await page.click('#reset');await shot('reset');
    assert.equal(await page.inputValue('#source'),'2');
    await page.setViewportSize({width:412,height:892});
    await page.locator('#sites').getByText('奥林帕斯山',{exact:true}).tap();await shot('mobile');
    assert.equal((await state()).site,'奥林帕斯山');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(report.external,[]);
    return;
  }
  await view('c');await wait();
  assert.equal((await state()).view,'c');
  report.interactionMs=await page.evaluate(()=>Math.round(performance.now()));
  await shot('00-first');
  await view('all');
  await page.waitForFunction(()=>window.marsLab?.ready || document.querySelector('#loading')?.innerText.includes('失败'),null,{timeout:45000});
  report.startup=await state();
  assert.ok(report.startup.ready);
  assert.deepEqual(report.errors,[]);
  function view(v){ return page.locator('button[data-view="'+v+'"]').click(); }
  const slider=async(id,key)=>{await page.locator('#'+id).focus();await page.keyboard.press(key);};
  await shot('01-all');
  await select('source',2);await shot('01-pure');
  for(const [name,id] of [['水手谷','valles'],['奥林帕斯山','olympus'],['背面','reverse'],['希腊盆地','hellas'],['北极','pole'],['180° 经线','seam']]){
    await site(name);await shot('pure-'+id);
  }
  await site('全球');await select('light',2);await shot('pure-grazing');
  await select('light',1);await shot('pure-front');
  await select('light',0);await view('b');await shot('b-only');
  await select('source',1);
  await view('c');await wait();
  assert.equal((await state()).view,'c');
  await shot('02-mars');
  await site('奥林帕斯山');await shot('03-olympus');
  await select('mode',2);await shot('04-elevation');
  await view('hi');await shot('05-hirise');
  if(process.argv.includes('--quick')) return;
  await view('b');await shot('06-synthetic');
  await select('ejecta',0);await shot('06-bright');
  await select('source',0);await shot('07-superposed');
  await slider('strength','Home');await shot('08-neutral');
  await view('c');await shot('09-reference');
  await view('bc');await slider('strength','End');await shot('10-split');
  const split=await page.locator('#split').boundingBox();
  await page.mouse.move(split.x+split.width*.5,split.y+16);
  await page.mouse.down();await page.mouse.move(split.x+split.width*.79,split.y+16,{steps:7});await page.mouse.up();
  assert.ok(+await page.inputValue('#split')>75);
  await shot('11-drag-split');
  await page.click('#reset');
  await view('all');await shot('12-reset');
  await select('light',2);await shot('13-grazing');
  await select('light',1);await shot('14-front');
  await select('mode',1);await shot('15-albedo');
  await page.click('#reset');
  await view('c');
  for(const [name,id] of [['水手谷','16-valles'],['希腊盆地','17-hellas'],['北极','18-pole'],['背面','19-reverse'],['盖尔坑','20-gale']]){
    await site(name);await shot(id);
  }
  await site('全球');await page.click('#spin');
  await page.waitForFunction(()=>window.marsLab.lon > -85);
  await page.click('#spin');assert.equal((await state()).spin,false);
  await page.mouse.move(712,460);await page.mouse.down();
  await page.mouse.move(1050,410,{steps:7});await page.mouse.up();
  await page.mouse.wheel(0,-510);
  await page.waitForFunction(()=>window.marsLab.zoom>1.5);
  await shot('21-orbit');
  await page.click('#reset');
  const region=await page.locator('#stage').boundingBox();
  const centreY=region.y+region.height/2;
  // Four 90-degree drags pass both seams and return to the start.
  for(let i=0;i<4;i++){
    await page.mouse.move(470,centreY);await page.mouse.down();
    await page.mouse.move(470+region.height*.75,centreY,{steps:8});
    await page.mouse.up();await wait();
  }
  assert.ok(Math.abs((await state()).lon+86)<1);
  await shot('21-turn');
  await view('b');await site('模拟撞击');await select('source',2);
  await page.click('#spin');
  report.motion=await page.evaluate(async()=>{
    const samples=[],lon=window.marsLab.lon;
    for(let i=0;i<32;i++)samples.push(await new Promise(resolve=>requestAnimationFrame(resolve)));
    const gaps=samples.slice(1).map((v,i)=>v-samples[i]).sort((a,b)=>a-b);
    return {medianMs:gaps[15],p95Ms:gaps[29],degrees:window.marsLab.lon-lon};
  });
  assert.ok(report.motion.degrees>0);
  await page.click('#spin');
  await view('hi');
  const pic=await page.locator('#photo').boundingBox();
  await page.mouse.move(pic.x+.5*pic.width,pic.y+.5*pic.height);await page.mouse.wheel(0,-370);
  await page.waitForFunction(()=>!document.querySelector('#photo img').style.transform.includes('scale(4.2)'));
  await shot('22-mro-zoom');
  const download=page.waitForEvent('download');
  await page.click('#save');
  await (await download).saveAs(path.join(out,'export.png'));
  assert.ok(fs.statSync(path.join(out,'export.png')).size>30000);
  await page.setViewportSize({width:412,height:892});
  await page.locator('button[data-view=b]').tap();await page.locator('#reset').tap();
  await shot('23-mobile');
  const session=await page.context().newCDPSession(page);
  const touch=(type,pts)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y],id)=>({x,y,id}))});
  const bb=await page.locator('#stage').boundingBox();
  const cy=Math.floor(bb.y+bb.height/2);
  await touch('touchStart',[[122,cy]]);
  await touch('touchMove',[[211,cy-25]]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>window.marsLab.lon!==-86);
  await touch('touchStart',[[158,cy],[254,cy]]);
  await touch('touchMove',[[98,cy],[314,cy]]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>window.marsLab.zoom>2);
  await shot('24-pinch');
  await page.locator('button[data-view=bc]').tap();await shot('25-mobile-split');
  await page.locator('button[data-view=hi]').tap();await shot('26-mobile-photo');
  await page.locator('button[data-view=all]').tap();await page.locator('#reset').tap();
  await shot('27-mobile-all');
  await page.evaluate(()=>scrollTo(0,0));
  await touch('touchStart',[[398,664]]);
  for(let i=1;i<=6;i++)await touch('touchMove',[[398,664-i*65]]);
  await touch('touchEnd',[]);
  await page.waitForFunction(()=>window.scrollY>80);
  report.mobileScroll=await page.evaluate(()=>window.scrollY);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(report.external,[]);assert.deepEqual(report.errors,[]);
}
(async()=>{
  const browser=await chromium.launch({headless:true,channel:'msedge',args:['--use-angle=d3d11','--disable-background-networking','--disable-partial-raster','--disable-direct-composition']});
  try {await run(browser);report.success=true;} finally {await browser.close();save();}
})().catch(error=>{report.failure=String(error.stack).slice(0,1300);save();process.exitCode=1;})
.finally(()=>console.log(JSON.stringify({success:report.success,shots:report.shots.length,errors:report.errors.slice(0,2),startup:report.startup,failure:report.failure})));
