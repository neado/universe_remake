import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [artifact,out] = process.argv.slice(2);
if (!artifact || !out) throw Error('Usage: node capture.mjs /path/atlas-canis-i.html /path/evidence/');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE ?? 'playwright');
let executablePath = process.env.CHROMIUM_PATH;
let args = [];
if (process.env.SPARTICUZ_PACKAGE) {
  const chromiumDist = require(process.env.SPARTICUZ_PACKAGE);
  executablePath = await chromiumDist.executablePath();
  args = chromiumDist.args.filter(arg=>!arg.startsWith('--single-process'));
}
const client=await chromium.launch({executablePath,args,headless:true});
const artifactBytes=await readFile(artifact);
const sha = buf => createHash('sha256').update(buf).digest('hex');
await mkdir(out,{recursive:true});
const entries = [
  ['survey','01-survey.png','冰月与蓝色母星'],
  ['basin','02-basin.png','断环盆地'],
  ['limb','03-limb.png','无大气弦月'],
  ['ringpass','04-ringpass.png','环带掩越'],
  ['relief','05-relief.png','假色地形剖察'],
  ['scarps','06-scarps.png','极区沟壑'],
  ['shadow','07-shadow.png','夜面伴照'],
  ['depart','08-depart-narrow.png','后撤航标'],
];
const report={renderer:'isolated headless Chromium / Canvas 2D',mode:'component render; not native game',browser:client.version(),
  build:{artifact:'atlas-canis-i.html',bytes:artifactBytes.length,sha256:sha(artifactBytes)},route:'atlas-orbit:sir3-i',
  externalRequests:[],pageErrors:[],consoleErrors:[],checks:[],screenshots:[]};
const check = (name) => report.checks.push({ name,result:'pass' });
const vpDesktop={width:1000,height:680},vpTouch={width:390,height:750};
const open = async (context,url) => {
  const page=await context.newPage();
  page.setDefaultTimeout(90_000);
  page.on('request',r=>{ if(/^https?:/.test(r.url()))report.externalRequests.push(r.url()); });
  page.on('pageerror',e=>report.pageErrors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')report.consoleErrors.push(e.text());});
  await page.goto(url.href);
  return page;
};
const make = ({viewport,hasTouch=false}) => client.newContext({viewport,hasTouch,deviceScaleFactor:1,reducedMotion:'reduce'});
const activate = async(page,touch) => {
  const use=(obj)=>touch?obj.tap():obj.click();
  await use(page.getByRole('button',{name:'开启 Canis I 观测器'}));
  const f=page.locator('.frame');
  assert.equal(await f.getAttribute('data-route'),report.route);
  assert.equal(await f.getAttribute('data-state'),'ready');
  await use(page.getByRole('button',{name:/进入近轨观测/}));
  assert.equal(await f.getAttribute('data-state'),'observing');
  assert.equal(await f.getAttribute('data-view'),'survey');
  assert.equal(await page.getByRole('img').isVisible(),true);
  await page.locator('[data-rendered=survey]').waitFor();
  return use;
};
try {
  const url = pathToFileURL(resolve(artifact));
  url.searchParams.set('route',report.route);
  const wide=await make({viewport:vpDesktop});
  const page=await open(wide,url);
  const click=await activate(page,false);
  check('desktop enters exact registered component route; default survey visible');
  for(const [id,filename,title] of entries.slice(0,7)){
    await click(page.getByRole('button',{name:title,exact:true}));
    assert.equal(await page.locator('.frame').getAttribute('data-view'),id);
    assert.equal(await page.getByRole('heading',{name:title,exact:true}).isVisible(),true);
    assert.equal(await page.getByRole('button',{name:title,exact:true}).getAttribute('aria-pressed'),'true');
    await page.locator(`[data-rendered="${id}"]`).waitFor();
    const bytes=await page.screenshot({path:resolve(out,filename),scale:'css',animations:'disabled'});
    report.screenshots.push({file:filename,view:id,viewport:vpDesktop,bytes:bytes.length,sha256:sha(bytes)});
  }
  check('all seven desktop observation views render, are selectable and have correct identity');
  const nav = page.getByRole('button',{name:entries[6][2],exact:true});
  await nav.press('ArrowRight');
  assert.equal(await page.locator('.frame').getAttribute('data-view'),'depart');
  await click(page.getByRole('button',{name:'下一机位'}));
  assert.equal(await page.locator('.frame').getAttribute('data-view'),'survey');
  check('keyboard next and button wrap-around operate');
  await page.getByRole('button',{name:'下一机位'}).press('Escape');
  assert.equal(await page.locator('.frame').count(),0);
  assert.equal(await page.getByRole('status').textContent(),'已返回 '+report.route);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'open');
  check('Escape exits, removes overlay, emits callback and restores launcher focus');
  await activate(page,false);
  await click(page.getByRole('button',{name:/退出观测/}));
  assert.equal(await page.locator('.frame').count(),0);
  check('desktop re-entry and visible exit return cleanly');
  const narrow=await make({viewport:vpTouch,hasTouch:true});
  const phone=await open(narrow,url);
  const tap=await activate(phone,true);
  const [id,filename,title]=entries[7];
  await tap(phone.getByRole('button',{name:title,exact:true}));
  assert.equal(await phone.locator('.frame').getAttribute('data-view'),id);
  assert.equal(await phone.getByRole('heading',{name:title,exact:true}).isVisible(),true);
  await phone.locator(`[data-rendered="${id}"]`).waitFor();
  const bytes=await phone.screenshot({path:resolve(out,filename),scale:'css',animations:'disabled'});
  report.screenshots.push({file:filename,view:id,viewport:vpTouch,bytes:bytes.length,sha256:sha(bytes)});
  await tap(phone.getByRole('button',{name:/退出观测/}));
  assert.equal(await phone.locator('.frame').count(),0);
  assert.equal(await phone.getByRole('status').textContent(),'已返回 '+report.route);
  check('narrow simulated touch entry, departure view and exit (not real phone)');
  url.searchParams.set('route','atlas-orbit:not-canis');
  const negative=await open(wide,url);
  await negative.getByRole('button',{name:'开启 Canis I 观测器'}).click();
  assert.equal(await negative.locator('.frame').count(),0);
  assert.match(await negative.getByRole('status').textContent(),/Unknown Canis I route/);
  check('unknown route is rejected without mounting');
  assert.deepEqual(report.externalRequests, []);assert.deepEqual(report.pageErrors, []);assert.deepEqual(report.consoleErrors, []);
  assert.equal(new Set(report.screenshots.map(f=>f.sha256)).size,entries.length);
  check('no external requests or browser errors; eight independent PNG captures and hashes');
  await writeFile(resolve(out,'results.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
}finally{ await client.close(); }
