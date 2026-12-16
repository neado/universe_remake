import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
export const out = process.env.CARD_OUTPUT;
assert(out, 'Set CARD_OUTPUT to the dedicated capture directory');
export const hash = b => createHash('sha256').update(b).digest('hex');
export const save = (file, data) => writeFile(join(out, file), JSON.stringify(data, null, 2) + '\n');

export async function run(viewport, task) {
  await mkdir(out, {recursive:true});
  const fc = execFileSync('fc-match', ['-f','%{family}', 'Noto Sans CJK SC:lang=zh-cn'], {encoding:'utf8'});
  assert.match(fc, /Noto Sans CJK SC/);
  const server = await chromium.launchServer({
    executablePath: process.env.CARD_CHROME, headless: true,
    args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-zygote','--ignore-gpu-blocklist',
      '--enable-webgl','--disable-dev-shm-usage','--lang=zh-CN','--font-render-hinting=none'],
    env: {...process.env, FONTCONFIG_FILE:process.env.FONTCONFIG_FILE || '/etc/fonts/fonts.conf'}
  });
  const browser = await chromium.connect(server.wsEndpoint());
  const page = await browser.newPage({viewport, locale:'zh-CN', reducedMotion:'reduce'});
  page.setDefaultTimeout(90000);
  const errors = [], warnings = [];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=> {
    if (m.type()==='error') errors.push(m.text());
    if (m.type()==='warning') warnings.push(m.text().slice(0,280));
  });
  page.on('requestfailed', req => errors.push(req.url().split('/').pop() + ': ' + req.failure()?.errorText));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const fonts = async selector => {
    const {root} = await cdp.send('DOM.getDocument', {depth:-1,pierce:true});
    const find = node => node.attributes?.some((attr,i,attrs)=>i%2===0 && attr==='id' && attrs[i+1]===selector) ? node :
      [...(node.children || []), ...(node.shadowRoots || [])].map(find).find(Boolean);
    const node = find(root);
    assert(node, 'Missing text sample: ' + selector);
    return (await cdp.send('CSS.getPlatformFontsForNode',{nodeId:node.nodeId})).fonts;
  };
  const report = {browser:browser.version(), viewport, fontconfig:fc, warnings, errors, frames:[]};
  const snap = async (name, meta) => {
    await page.evaluate(async()=>{await document.fonts.ready; await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    const file = name + '.png';
    const buf = await page.screenshot({path:join(out,file), type:'png', timeout:100000});
    const sha256 = hash(buf);
    const {width,height} = page.viewportSize();
    assert(!report.frames.some(x=>x.sha256===sha256), 'Duplicate image');
    report.frames.push({file,sha256,width,height,...meta});
    console.log(file, sha256, meta);
  };
  try {
    const gpu = await page.evaluate(()=>{
      const gl = document.createElement('canvas').getContext('webgl2');
      if(!gl) return null;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    });
    assert(gpu); report.gpu = gpu;
    console.log('headless browser', server.process().pid, report.browser, gpu, fc);
    await task({page,report,snap,fonts});
    assert.deepEqual(errors,[]);
  } catch (err) {
    console.error(err, errors, warnings.slice(-5));
    await page.screenshot({path:join(out,'failure.png'),timeout:12000}).catch(()=>{});
    throw err;
  } finally {
    await browser.close().catch(()=>{});
    await server.close();
  }
}
