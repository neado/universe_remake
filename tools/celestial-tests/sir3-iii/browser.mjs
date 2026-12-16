// Optional acceptance harness. No network dependencies in the observer itself.
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { once } from 'node:events';

const { chromium } = createRequire(import.meta.url)('playwright');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.html': 'text/html', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary' };
export function hash(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
export async function observe(root, run) {
  const out = resolve(process.env.CANIS_OUT || 'canis-output');
  await mkdir(out, {recursive:true});
  const failures = [];
  const server = createServer(async (req,res) => {
    try {
      const path = resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
      if (req.method !== 'GET' || !path.startsWith(root+sep) || !types[extname(path)]) throw Error();
      const buf = await readFile(path);
      res.writeHead(200, {'Content-Type':types[extname(path)], 'Cache-Control':'no-store'});
      res.end(buf);
    } catch { res.writeHead(404); res.end(); }
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME, headless:true,
      args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'] });
    const page = await browser.newPage({ viewport:{width:1360,height:820}, locale:'zh-CN', reducedMotion:'reduce' });
    page.setDefaultTimeout(60000);
    page.on('pageerror',e=>failures.push(e.message));
    page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,300));});
    page.on('response',r=>{if(!r.ok())failures.push(r.status()+':'+r.url());});
    page.on('requestfailed',r=>failures.push(r.failure()?.errorText+':'+r.url()));
    await page.route('**/*', r=>r.request().url().startsWith(origin+'/') ? r.continue() : r.abort());
    const meta = {browser:browser.version(), viewport:page.viewportSize(), failures};
    await run({page, origin, out, meta});
    if (failures.length) throw Error(JSON.stringify(failures));
  } finally {
    await browser?.close();
    server.close();
  }
}
