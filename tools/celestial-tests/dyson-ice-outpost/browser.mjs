// Optional host-provided Playwright only; one isolated browser per test invocation.
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
export const sha = b => createHash('sha256').update(b).digest('hex');
export const report = (name, value) => writeFile(resolve(process.env.OUTPUT, name), JSON.stringify(value,null,2)+'\n');
const types = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.json':'application/json',
  '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg' };

export async function exercise(dir, run) {
  assert(dir && process.env.OUTPUT, 'Set input directory and private OUTPUT');
  const base = await realpath(dir);
  await mkdir(process.env.OUTPUT, { recursive:true });
  const server = createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      assert.equal(req.method,'GET');
      assert(!url.pathname.includes('/.'));
      const path = await realpath(resolve(base,'.'+url.pathname));
      assert(path.startsWith(base+sep));
      const body = await readFile(path);
      res.writeHead(200,{'content-type':types[extname(path)] || 'application/octet-stream'}).end(body);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server,'listening');
  let browser;
  try {
    browser = await chromium.launch({ executablePath:process.env.CHROMIUM || undefined, headless:true,
      args:['--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
    const errors = [];
    const open = async (width,height,touch=false,entry='index.html') => {
      const page = await browser.newPage({ viewport:{width,height}, deviceScaleFactor:1, locale:'zh-CN',
        reducedMotion:'reduce', hasTouch:touch });
      page.setDefaultTimeout(85000);
      page.on('pageerror', error => errors.push(String(error)));
      page.on('crash', () => errors.push('crash'));
      page.on('console', msg => { if (msg.type()==='error') errors.push(msg.text()); });
      page.on('requestfailed', req => errors.push(req.url()+': '+req.failure().errorText));
      await page.goto('http://127.0.0.1:'+server.address().port+'/'+entry,{waitUntil:'domcontentloaded'});
      await page.evaluate(() => document.fonts.ready);
      return page;
    };
    const capture = async (page, name) => {
      const png = await page.screenshot({path:resolve(process.env.OUTPUT,name)});
      return { name, sha256:sha(png), viewport:page.viewportSize() };
    };
    await run({open, capture, errors, browser:browser.version()});
    assert.deepEqual(errors,[]);
  } finally { try { await browser?.close(); } finally { server.close(); } }
}
