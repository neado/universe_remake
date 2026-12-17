import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, resolve, extname, sep } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';

export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const require = createRequire(import.meta.url);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript',
  '.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary'};
export async function browserRun({ dir, kind, run }) {
  const out = resolve(process.env.ARGOS_OUT || 'docs/celestial/card-iii/evidence');
  await mkdir(out, { recursive: true });
  const launch = {headless:true};
  if (process.env.ARGOS_RUNTIME) {
    const lookup = createRequire(resolve(process.env.ARGOS_RUNTIME,'package.json'));
    const {default: adapter} = await import(lookup.resolve('@sparticuz/chromium'));
    launch.executablePath = await adapter.executablePath();
    launch.args = [...adapter.args.filter(a=>a!=='--single-process'),'--enable-unsafe-swiftshader'];
  }
  const server = createServer(async (req,res) => {
    try {
      const path = resolve(dir, '.' + new URL(req.url,'http://localhost').pathname);
      if (!path.startsWith(resolve(dir)+sep)) throw new Error('bad path');
      const data = await readFile(path);
      res.setHeader('Content-Type',mime[extname(path)] || 'application/octet-stream');
      res.setHeader('Cache-Control','no-store');
      res.end(data);
    } catch { res.writeHead(404); res.end(); }
  });
  let browser;
  const report = {kind, id:'card-iii', route:'atlas-orbit:card-iii', integrated:false, shots:[], errors:[]};
  try {
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    browser = await require('playwright').chromium.launch(launch);
    const page = await browser.newPage({
      viewport: kind==='native' ? {width:1180,height:720} : {width:1440,height:900},
      deviceScaleFactor:1, locale:'zh-CN', reducedMotion:'reduce',
    });
    page.setDefaultTimeout(120_000);
    report.engine = browser.version();
    page.on('pageerror', e => report.errors.push(e.message));
    page.on('console', msg => {
      if(msg.type()==='error' && !msg.text().includes('404')) report.errors.push(msg.text());
    });
    const shot = async (file, detail) => {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(f => requestAnimationFrame(()=>requestAnimationFrame(f)));
      });
      const data = await page.screenshot({path:join(out,file),type:'png'});
      const sha256 = hash(data);
      if (report.shots.some(s=>s.sha256===sha256)) throw Error('identical screenshot: '+file);
      report.shots.push({file,...page.viewportSize(),...detail,sha256});
      console.log(file, JSON.stringify(detail));
    };
    await run({page, base:'http://127.0.0.1:'+server.address().port, out, report, shot});
    if (report.errors.length) throw new Error(JSON.stringify(report.errors));
    report.passed = true;
    await writeFile(join(out,kind+'.json'),JSON.stringify(report,null,2)+'\n');
  } catch(error) {
    console.error(report);
    throw error;
  } finally {
    await browser?.close();
    server.close();
  }
}
