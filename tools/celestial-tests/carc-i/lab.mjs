import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { once } from 'node:events';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
export const hash = bytes => createHash('sha256').update(bytes).digest('hex');
export const out = resolve(process.env.CARC_OUTPUT || 'docs/celestial/carc-i/evidence');
export const record = (name,data) => writeFile(resolve(out,name),JSON.stringify(data,null,2)+'\n');

// One fresh browser per run. A shell-level machine lock serializes native builds.
export async function lab(root, run) {
  await mkdir(out, {recursive:true});
  root=resolve(root);
  const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html',
    '.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png'};
  const http = createServer(async (req,res)=>{
    try {
      const file = resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
      if(!file.startsWith(root+sep)||!types[extname(file)]) throw Error();
      const bytes = await readFile(file);
      res.writeHead(200,{'Content-Type':types[extname(file)],'Cache-Control':'no-store'}).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  http.listen(0,'127.0.0.1');
  await once(http,'listening');
  let browser;
  try {
    const chrome=require('@sparticuz/chromium');
    const executablePath=process.env.CHROMIUM_BIN || await chrome.executablePath();
    const args=['--no-sandbox','--disable-dev-shm-usage','--ignore-gpu-blocklist','--use-gl=angle',
      '--use-angle=swiftshader','--enable-unsafe-swiftshader','--font-render-hinting=none'];
    browser=await require('playwright').chromium.launch({executablePath,args,headless:true});
    const page=await browser.newPage({viewport:{width:1360,height:840},locale:'zh-CN',reducedMotion:'reduce'});
    page.setDefaultTimeout(120000);
    const origin='http://127.0.0.1:'+http.address().port;
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text());});
    page.on('requestfailed',req=>errors.push(req.url().replace(origin,'')+' '+req.failure()?.errorText));
    const meta={version:browser.version(),playwright:require('playwright/package.json').version,
      viewport:page.viewportSize(),dpr:1,headless:true,
      font:execFileSync('fc-match',['Noto Sans CJK SC:lang=zh-cn'],{encoding:'utf8'}).trim(),
      renderer:await page.evaluate(()=>{
        const gl=document.createElement('canvas').getContext('webgl2');
        return gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER);
      }), errors};
    console.log('loopback',http.address().port,'node',process.pid,'browser',meta.version,meta.font,meta.renderer);
    const capture=async name=>{
      await page.evaluate(async()=>{await document.fonts.ready; await new Promise(ok=>requestAnimationFrame(
        ()=>requestAnimationFrame(()=>ok())));});
      const bytes=await page.screenshot({path:resolve(out,name),animations:'disabled',timeout:60000});
      return {name,sha256:hash(bytes)};
    };
    try { await run({page,origin,meta,capture}); }
    catch (e) {
      console.error('Failed:',e,errors);
      console.error((await page.locator('body').innerText({timeout:1500}).catch(()=>'' )).slice(0,650));
      if(process.env.CARC_FAILURE) await page.screenshot({path:process.env.CARC_FAILURE,timeout:8000}).catch(()=>{});
      throw e;
    }
  } finally {if(browser) await browser.close(); http.closeAllConnections(); http.close();}
}
