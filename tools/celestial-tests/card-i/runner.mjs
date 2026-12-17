import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, resolve, sep } from 'node:path';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
export const hash = value => createHash('sha256').update(value).digest('hex');
export const evidence = fileURLToPath(new URL('../../../docs/celestial/card-i/evidence/', import.meta.url));
export const json = (name, value) => writeFile(resolve(evidence, name), JSON.stringify(value, null, 2) + '\n');

export async function run(root, viewport, test) {
  // Only serve the requested build, never the checkout. No application injection.
  const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png'};
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!path.startsWith(root + sep) || !types[extname(path)]) throw Error('unknown');
      const data = await readFile(path);
      res.writeHead(200, {'Content-Type': types[extname(path)],'Cache-Control':'no-store'}).end(data);
    } catch { res.writeHead(404).end(); }
  });
  await mkdir(evidence,{recursive:true});
  const {chromium} = require('playwright');
  let executablePath = process.env.CARD_BROWSER;
  if (process.env.CARD_RUNTIME) {
    const binary = require(require.resolve('@sparticuz/chromium', {paths:[process.env.CARD_RUNTIME]}));
    executablePath = await binary.executablePath();
  }
  const browser = await chromium.launch({ headless:true, executablePath,
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',
      '--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--disable-extensions'] });
  try {
    await new Promise(r=>server.listen(0,'127.0.0.1',r));
    const origin = 'http://127.0.0.1:'+server.address().port;
    const page = await browser.newPage({ viewport, deviceScaleFactor:1, locale:'zh-CN' });
    page.setDefaultTimeout(90000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
    await page.route('**/*',r=>r.request().url().startsWith(origin+'/') ? r.continue() : r.abort());
    const meta = {chromium:browser.version(), viewport, dpr:1, errors};
    const shot = async filename => {
      await page.evaluate(async()=>{ await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))); });
      const buffer = await page.screenshot({path:resolve(evidence,filename),type:'png',animations:'disabled'});
      return {filename,sha256:hash(buffer)};
    };
    await test({page, origin, shot, meta});
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
    server.close();
  }
}
