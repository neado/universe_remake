import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [artifact,out] = process.argv.slice(2);
if(!artifact||!out)throw Error('Usage: node capture.mjs /path/atlas-canis-i.html /fresh/output/directory');
const require = createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_PACKAGE??'playwright');
let executablePath=process.env.CHROMIUM_PATH;
let args=[];
if(process.env.SPARTICUZ_PACKAGE){
  const dist=require(process.env.SPARTICUZ_PACKAGE);
  const portable=dist.default??dist;
  executablePath=await portable.executablePath();
  args=portable.args.filter(arg=>!arg.startsWith('--single-process'));
}
const artifactBytes=await readFile(artifact);
const sha = buf=>createHash('sha256').update(buf).digest('hex');
await mkdir(out,{recursive:true});
const views=[
  ['survey','01-survey.jpg','蓝环升起'],
  ['basin','02-basin.jpg','断环盆地'],
  ['limb','03-limb.jpg','冰质弦月'],
  ['ringpass','04-ringpass.jpg','掠过星环'],
  ['relief','05-relief.jpg','冰面高差'],
  ['scarps','06-scarps.jpg','极区裂隙'],
  ['shadow','07-shadow.jpg','夜面伴照'],
  ['depart','08-depart-narrow.jpg','远离冰月'],
];
const sources={};
for(const name of ['render.js','styles.js','observer.js']){
  const file='src/celestial-observers/sir3-i/'+name;
  sources[file]=sha(await readFile(new URL('../../../'+file,import.meta.url)));
}
const client=await chromium.launch({executablePath,args,headless:true});
const report={
  mode:'Component rendered in isolated headless Chromium; no native game wiring or flight claim',
  browser:client.version(),route:'atlas-orbit:sir3-i',sourceSHA256:sources,
  build:{artifact:'atlas-canis-i.html',bytes:artifactBytes.length,sha256:sha(artifactBytes)},
  capture:'Direct Playwright JPEG, quality 94, full uncropped viewport, DPR 1, HUD visible unless explicitly marked',
  externalRequests:[],pageErrors:[],consoleErrors:[],checks:[],screenshots:[],
};
const check=name=>report.checks.push({name,result:'pass'});
const vpDesktop={width:1600,height:900},vpTouch={width:390,height:844};
const open=async (context,url)=>{
  const page=await context.newPage();
  page.setDefaultTimeout(45_000);
  page.on('request',r=>{if(/^https?:/.test(r.url()))report.externalRequests.push(r.url());});
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')report.consoleErrors.push(e.text());});
  await page.goto(url.href);
  return page;
};
const make=({viewport,hasTouch=false})=>client.newContext({viewport,hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'});
const frame=page=>page.locator('.frame');
async function waitDraw(page,id,previousKey=''){
  await page.locator('[data-rendered="'+id+'"][data-lod=full]').waitFor();
  if(previousKey)await page.waitForFunction(k=>document.querySelector('#host section').shadowRoot.querySelector('.frame').dataset.renderKey!==k,previousKey);
  assert.equal(await page.locator('[role=alert]').isVisible(),false);
}
async function activate(page,touch=false){
  const use=obj=>touch?obj.tap():obj.click();
  await use(page.getByRole('button',{name:'开启 Canis I 观测器'}));
  assert.equal(await frame(page).getAttribute('data-route'),report.route);
  assert.equal(await frame(page).getAttribute('data-state'),'ready');
  await use(page.getByRole('button',{name:/进入近轨观测/}));
  assert.equal(await frame(page).getAttribute('data-state'),'observing');
  assert.equal(await frame(page).getAttribute('data-view'),'survey');
  assert.equal(await page.getByRole('img').isVisible(),true);
  await waitDraw(page,'survey');
  return use;
}
async function capture(page,[id,file,title],clean=false){
  assert.equal(await frame(page).getAttribute('data-view'),id);
  assert.equal(await page.getByRole('heading',{name:title,exact:true}).isVisible(),true);
  assert.equal(await page.getByRole('button',{name:title,exact:true}).getAttribute('aria-pressed'),'true');
  await waitDraw(page,id);
  const pose=await page.locator('.pose').textContent();
  if(clean)await page.keyboard.press('h');
  assert.equal(await page.locator('header').isVisible(),!clean);
  const viewport=page.viewportSize();
  assert.deepEqual(await page.locator('canvas').evaluate(c=>({width:c.width,height:c.height})),viewport);
  const bytes=await page.screenshot({path:resolve(out,file),type:'jpeg',quality:94,scale:'css',animations:'disabled'});
  report.screenshots.push({file,view:id,pose,viewport,hud:!clean,bytes:bytes.length,sha256:sha(bytes)});
  if(clean)await page.keyboard.press('h');
}
async function returned(page){
  assert.equal(await frame(page).count(),0);
  assert.equal(await page.getByRole('status').textContent(),'已返回 '+report.route);
  assert.equal(await page.getByRole('status').getAttribute('data-target'),'sir3-i');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'open');
}
try{
  const url=pathToFileURL(resolve(artifact));
  url.searchParams.set('route',report.route);
  const wide=await make({viewport:vpDesktop});
  const page=await open(wide,url);
  const click=await activate(page);
  report.renderer=await page.locator('canvas').evaluate(c=>{
    const gl=c.getContext('webgl2');
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return [gl.getParameter(gl.VERSION),gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER)];
  });
  check('registered component route enters survey; WebGL 2 context active');
  for(const entry of views.slice(0,7)){
    await click(page.getByRole('button',{name:entry[2],exact:true}));
    await capture(page,entry,entry[0]==='survey');
  }
  check('seven full-width camera poses and exclusive selection; clean-frame toggle hides and restores HUD');
  await page.keyboard.press('ArrowRight');
  await waitDraw(page,'depart');
  assert.equal(await frame(page).getAttribute('data-view'),'depart');
  await click(page.getByRole('button',{name:'下一机位'}));
  await waitDraw(page,'survey');
  check('next and wrapped next operate via keyboard and buttons');
  const initial=await page.locator('.pose').textContent();
  await page.mouse.move(622,666);
  await page.mouse.down();
  await page.mouse.move(428,533,{steps:6});
  await page.locator('[data-lod=drag]').waitFor();
  await page.mouse.up();
  await waitDraw(page,'survey');
  assert.notEqual(await page.locator('.pose').textContent(),initial);
  const newKey=await frame(page).getAttribute('data-render-key');
  await click(page.getByRole('button',{name:'放大'}));
  await waitDraw(page,'survey',newKey);
  assert.match(await page.locator('.reset').textContent(),/1\.20/);
  const zoomKey=await frame(page).getAttribute('data-render-key');
  await click(page.getByRole('button',{name:'等高线'}));
  await waitDraw(page,'survey',zoomKey);
  assert.equal(await page.locator('.legend').isVisible(),true);
  await page.keyboard.press('0');
  assert.equal(await page.locator('.pose').textContent(),initial);
  assert.equal(await page.locator('.legend').isVisible(),false);
  assert.match(await page.locator('.reset').textContent(),/1\.00/);
  check('pointer drag switches mesh LOD; orientation feedback, zoom, relief overlay and reset verified');
  await page.keyboard.press('Escape');
  await returned(page);
  check('Escape removes observer, returns correct target/route and restores launcher focus');
  await activate(page);
  await click(page.getByRole('button',{name:/退出观测/}));
  await returned(page);
  check('desktop re-entry and visible exit return cleanly');
  const narrow=await make({viewport:vpTouch,hasTouch:true});
  const phone=await open(narrow,url);
  const tap=await activate(phone,true);
  await tap(phone.locator('.clear'));
  assert.equal(await phone.locator('header').isVisible(),false);
  await phone.touchscreen.tap(192,263);
  assert.equal(await phone.locator('header').isVisible(),true);
  await tap(phone.getByRole('button',{name:views[7][2],exact:true}));
  await capture(phone,views[7]);
  await phone.setViewportSize({width:844,height:390});
  await phone.locator('canvas[width="844"][height="390"]').waitFor();
  await tap(phone.getByRole('button',{name:views[5][2],exact:true}));
  await waitDraw(phone,'scarps');
  await tap(phone.getByRole('button',{name:/退出观测/}));
  await returned(phone);
  check('simulated touch entry, HUD restoration, departure, landscape resize, scarp view and exit (not a phone)');
  url.searchParams.set('route','atlas-orbit:not-canis');
  const negative=await open(wide,url);
  await negative.getByRole('button',{name:'开启 Canis I 观测器'}).click();
  assert.equal(await frame(negative).count(),0);
  assert.match(await negative.getByRole('status').textContent(),/Unknown Canis I route/);
  check('unknown route rejected without mounting');
  assert.deepEqual(report.externalRequests,[]);assert.deepEqual(report.pageErrors,[]);assert.deepEqual(report.consoleErrors,[]);
  assert.equal(new Set(report.screenshots.map(s=>s.sha256)).size,views.length);
  check('no page or console errors; no external requests; eight distinct browser captures');
  await writeFile(resolve(out,'results.json'),JSON.stringify(report,null,2)+'\n');
  await writeFile(resolve(out,'SHA256SUMS'),report.screenshots.map(s=>s.sha256+'  '+s.file+'\n').join(''));
  console.log(JSON.stringify(report,null,2));
}finally{await client.close();}
