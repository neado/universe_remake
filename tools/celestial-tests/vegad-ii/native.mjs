import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { encodeAtlasReturn } from '../../../src/atlas-return.js';
import { session, out } from './browser.mjs';

// Bare game from build.mjs. No page patches, direct state injection or
// fixture substitution: use the game's return token to open the Vega map.
const dir = resolve('dist');
const types = {'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8',
  '.wasm':'application/wasm','.glb':'model/gltf-binary'};
const server = createServer(async (req,res) => {
  const url = new URL(req.url, 'http://localhost');
  const f = resolve(dir,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if (!f.startsWith(dir+sep)) return res.writeHead(403).end();
  try {
    const data = await readFile(f);
    res.writeHead(200,{'Content-Type':types[extname(f)] || 'application/octet-stream'}).end(data);
  } catch { res.writeHead(404).end(); }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
try {
  await session(async (page, errors, browser) => {
    const trace = [];
    async function log(step) {
      trace.push({step,...await page.evaluate(()=>Object.fromEntries(
        ['location','mission-meta','objective'].map(id=>[id,document.getElementById(id).textContent])))});
      console.log(trace.at(-1),errors);
    }
    const token = encodeAtlasReturn({view:'solar',scaleId:7,selectedSystemId:'vega',selectedSystemPlanet:'vega-d',selectedMoon:'vegad-ii', catalogOpen:true});
    await page.goto('http://127.0.0.1:'+server.address().port+'/#atlas='+encodeURIComponent(token));
    const vega = '[data-system-branch="vega"][aria-pressed=true]';
    await page.locator(vega).waitFor();
    await log('map');
    await page.keyboard.press('g');
    const target = page.locator('[data-warp-mode="intra"][data-warp-id="vegad-ii"]');
    await target.waitFor();
    console.log('destination:',await target.innerText());
    await target.click();
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await page.waitForFunction(()=>document.getElementById('objective').textContent.includes('Vega-D2'));
    await page.waitForTimeout(1400);
    await log('entry');
    const mode = async () => (await page.locator('#mission-meta').textContent()).includes('第一视角 (V切追尾)');
    const first = await mode();
    const snap = async (isFirst) => page.screenshot({
      path:resolve(out,'native-'+(isFirst?'first':'chase')+'.png'),timeout:100000});
    const a = await snap(first);
    await page.keyboard.press('v');
    await page.waitForFunction(prev=>document.getElementById('mission-meta').textContent.includes('第一视角 (V切追尾)')!==prev,first);
    await page.waitForTimeout(600);
    await log('camera');
    const b = await snap(!first);
    assert.notDeepEqual(a,b);
    await page.keyboard.press('g');
    await page.locator('[data-warp-id="vegad-ii"].is-current').waitFor();
    await page.keyboard.press('Escape');
    await page.keyboard.press('x');
    await page.locator('#app.solar-mode').waitFor();
    await page.locator(vega).waitFor();
    await log('exit');
    assert.match(trace.at(-1).objective,/已返回/);
    assert.deepEqual(errors,[]);
    console.log({browser,sha256:createHash('sha256').update(await readFile(resolve(dir,'app.js'))).digest('hex')});
  }, true);
} finally { server.close(); }
