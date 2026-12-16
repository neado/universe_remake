import {createRequire} from 'node:module';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export async function inspect(html, out, viewport, entry, run) {
  const {chromium} = createRequire(import.meta.url)('playwright');
  mkdirSync(out, {recursive:true});
  const raw = readFileSync(html);
  const server = createServer((req,res) => {
    if (req.url.split('?')[0] !== '/') return res.writeHead(404).end();
    res.writeHead(200, {'Content-Type':'text/html; charset=UTF-8'}).end(raw);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  let browser;
  const errors=[], shots={};
  try {
    browser = await chromium.launch({headless:true, executablePath:process.env.CHROME_BIN,
      args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
    const page=await browser.newPage({viewport,locale:'zh-CN',reducedMotion:'reduce'});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
    page.setDefaultTimeout(75000);
    const shot=async name=>{
      const png=await page.screenshot({path:join(out,name+'.png')});
      assert.ok(!Object.values(shots).includes(hash(png)));
      shots[name]=hash(png);
    };
    await page.goto('http://127.0.0.1:'+server.address().port+'/'+entry);
    await page.evaluate(()=>document.fonts.ready);
    try {
      const checks=await run(page,shot);
      assert.deepEqual(errors,[]);
      const report={sha256:hash(raw),chromium:browser.version(),viewport,entry,checks,shots,errors};
      writeFileSync(join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
      console.log(report);
    } catch(error) {
      console.error(errors);
      await shot('failure').catch(()=>{});
      throw error;
    }
  } finally {await browser?.close();server.close();}
}
