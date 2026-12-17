import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile,mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=process.argv[2];if(!dir)throw Error('Supply an isolated output directory');
await mkdir(dir,{recursive:true});
// Restrict the fixture to its own three source files; do not expose a checkout.
const paths=['tools/celestial-tests/dyson-relay-inner/preview.html',
  'tools/celestial-tests/dyson-relay-inner/preview.js','src/celestial-observers/dyson-relay-inner/index.js'];
const files=new Map(await Promise.all(paths.map(async p=>['/'+p,await readFile(p)])));
const server=createServer((req,res)=>{
  const path=req.url.split('?')[0];
  if(!files.has(path)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8'});
  res.end(files.get(path));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.ATLAS_CHROMIUM||undefined});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url='http://127.0.0.1:'+server.address().port+'/'+paths[0];
  const info={engine:browser.version(),kind:'isolated browser component only',records:[]};
  async function capture(name){
    // Save the actual visible viewport, including controls, without adding artwork.
    const bytes=await page.screenshot({type:'jpeg',quality:91,path:join(dir,name+'.jpg')});
    info.records.push({filename:name+'.jpg',viewport:page.viewportSize(),bytes:bytes.length,
      sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  await page.goto(url+'?target=atlas-orbit%3Adyson-relay-inner&view=transit');
  const canvas=page.locator('#plate');
  assert.equal(await canvas.getAttribute('data-view'),'transit');
  await capture('stage-a');
  await page.locator('#phase').press('End');
  await page.waitForFunction(()=>document.querySelector('#plate').dataset.key.includes('transit:1:false'));
  await capture('stage-b');
  await page.locator('#clean').click();assert.equal(await page.locator('#clean').getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');assert.equal(await page.locator('#enter').evaluate(e=>e===document.activeElement),true);
  await page.locator('#enter').click();assert.equal(await canvas.getAttribute('data-view'),'transit');
  await page.locator('#clean').click();await page.getByRole('button',{name:'Synthetic thermal'}).click();
  assert.equal(await page.locator('#phase').isVisible(),false);
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>document.querySelector('#plate').width===390);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth===390),true);
  await capture('narrow-thermal');
  await page.locator('#exit').click();assert.equal(await page.locator('#scene').isVisible(),false);
  await page.goto(url+'?target=atlas-orbit%3Adyson-garden');
  assert.equal(await canvas.isVisible(),false);
  assert.equal(await page.locator('#enter').isVisible(),false);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({...info,pageErrors:errors},null,2));
}finally{if(browser)await browser.close();server.close();}
