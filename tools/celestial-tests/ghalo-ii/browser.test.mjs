import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const originPaths = ['/src/celestial-observers/ghalo-ii/', '/tools/celestial-tests/ghalo-ii/'];
const screenshotDir = resolve(process.argv[2] ?? join(repo, 'docs/celestial/ghalo-ii/second'));
const mime = { '.mjs': 'text/javascript', '.html':'text/html', '.css':'text/css' };
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url, 'http://local.test').pathname;
    if (!originPaths.some((prefix) => path.startsWith(prefix))) throw Error('not allowed');
    const body = await readFile(join(repo, path));
    res.setHeader('content-type', mime[extname(path)] || 'application/octet-stream');
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
const sleep = (ms) => new Promise((done) => setTimeout(done,ms));
const retry = async (fn) => {
  let error;
  for (let i=0;i<60;i++) {
    try { return await fn(); }
    catch(e) { error=e; await sleep(150); }
  }
  throw error;
};
await mkdir(screenshotDir, { recursive:true });
const profile = await mkdtemp(join(tmpdir(), 'horizon-cdp-'));
await new Promise((done) => server.listen(0,'127.0.0.1',done));
const chromium = spawn(process.env.CHROMIUM ?? 'chromium', [
  '--headless=new','--no-sandbox','--disable-dev-shm-usage',
  '--mute-audio','--no-first-run','--disable-background-networking','--disable-extensions',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--remote-debugging-port=0',
  '--user-data-dir='+profile,
  'about:blank',
], { stdio:'ignore' });
let spawnError;
chromium.on('error',(error)=>{spawnError=error;});
let ws;
try {
  const port = await retry(async () => {
    if (spawnError) throw spawnError;
    return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];
  });
  const listing = await retry(async () => (await fetch('http://127.0.0.1:'+port+'/json/list')).json());
  const browser = await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();
  ws = new WebSocket(listing.find((target) => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((done,fail) => { ws.addEventListener('open',done,{once:true}); ws.addEventListener('error',fail,{once:true}); });
  let nextId = 0;
  const pending = new Map(), exceptions = [];
  ws.addEventListener('message',(event)=>{
    const data=JSON.parse(event.data);
    if (data.method==='Runtime.exceptionThrown') exceptions.push(data.params.exceptionDetails.text);
    const handler=pending.get(data.id);
    if (!handler) return;
    clearTimeout(handler.timer);
    pending.delete(data.id);
    if (data.error) handler.fail(Error(JSON.stringify(data.error)));
    else handler.done(data.result);
  });
  function call(method, params={}) {
    return new Promise((done,fail)=>{
      const id=++nextId;
      const timer=setTimeout(()=>{pending.delete(id);fail(Error('CDP timeout: '+method));},15000);
      pending.set(id,{done,fail,timer});
      ws.send(JSON.stringify({id,method,params}));
    });
  }
  const ev = async (expression) => {
    const x=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if (x.exceptionDetails) throw Error(x.exceptionDetails.exception?.description ?? x.exceptionDetails.text);
    return x.result.value;
  };
  const setSize = (width,height,mobile=false) => call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  await call('Runtime.enable');
  await call('Page.enable');
  // Instrument the production WebGL context before mounting. Counts are GPU
  // draw submissions, not frame-time claims about the full game.
  await call('Page.addScriptToEvaluateOnNewDocument',{source:
    'window.horizonDraws=0;const oldDraw=WebGLRenderingContext.prototype.drawArrays;' +
    'WebGLRenderingContext.prototype.drawArrays=function(...args){window.horizonDraws++;return oldDraw.apply(this,args);};'});

  await setSize(1280,825);
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/tools/celestial-tests/ghalo-ii/harness.html'});
  const root = 'document.querySelector(".atlas-horizon-ii").shadowRoot';
  const selector = (x) => root+'.querySelector('+JSON.stringify(x)+')';
  const settle = () => ev('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))');
  const click = async (name) => {
    await ev(selector('[data-action="'+name+'"]')+'.click()');
    await settle();
  };
  const gain = async (value) => {
    await ev('((el)=>{el.value='+value+';el.dispatchEvent(new Event("input"))})('+selector('input')+')');
    await settle();
  };
  await retry(async ()=> {
    const ready=await ev('document.querySelector(".atlas-horizon-ii")?.shadowRoot.querySelector(".stage").dataset.render');
    if (ready==='unavailable') throw Error(await ev('String(window.subject.getRenderError())'));
    assert.equal(ready,'ready');
  });
  await ev('document.fonts.ready.then(()=>true)');
  const files=[], canvases = new Set();
  const flight=()=>ev('window.subject.getFlight()');
  const area=()=>ev(selector('canvas')+'.width*'+selector('canvas')+'.height');
  async function capture(name, description, size) {
    await settle();
    const mode=await ev('window.subject.getState()');
    const pixelBytes=await ev(selector('canvas')+'.toDataURL("image/png")');
    assert.ok(pixelBytes.length>8000,'real canvas generated');
    const canvasSha=createHash('sha256').update(pixelBytes).digest('hex');
    assert.ok(!canvases.has(canvasSha),'distinct rendered canvas: '+name);
    canvases.add(canvasSha);
    const png=await call('Page.captureScreenshot',{format:'png',fromSurface:true});
    const image=Buffer.from(png.data,'base64');
    assert.equal(image.subarray(1,4).toString(),'PNG');
    assert.deepEqual([image.readUInt32BE(16),image.readUInt32BE(20)],size);
    const file=name+'.png';
    await writeFile(join(screenshotDir,file),image);
    files.push({file,flight:await flight(),canvasPixels:await area(),sha256:createHash('sha256').update(image).digest('hex'),bytes:image.length,size,description,mode});
  }

  assert.match(await ev(selector('header')+'.textContent'),/游戏虚构/);
  assert.equal(await ev('document.querySelector("#host").childElementCount'),1);
  for(const route of ['atlas-orbit:ghalo-i','atlas-orbit:gargantua-halo']){
    assert.equal(await ev('(()=>{try {window.mountHorizon(document.querySelector("#host"),{route:'+JSON.stringify(route)+'});return false;}catch(e){return e instanceof RangeError;}})()'),true);
  }
  assert.equal(await ev('document.querySelector("#host").childElementCount'),1);
  const wide=[1280,825];
  await capture('01-alignment','三体同框：蓝灰卫星、金色母星环、背景弯光示意',[...wide]);
  const stationaryPixels=await area();
  await click('flight');
  await retry(async()=>assert.ok((await flight()).progress>0));
  const movingPixels=await area();
  assert.ok(movingPixels<=310000&&movingPixels<stationaryPixels);
  await click('flight');
  const held=await flight();
  assert.ok(!held.playing && held.progress>0 && held.progress<1);
  await settle();await settle();
  assert.deepEqual(await flight(),held);
  assert.equal(await area(),stationaryPixels);
  await click('flight');
  await retry(async()=>assert.ok((await flight()).progress>held.progress));
  await click('reset');
  assert.deepEqual(await flight(),{progress:0,playing:false});
  await click('fracture');
  await capture('02-ice-fractures','近掠：冷色折脊和暗坑，实际 WebGL 组件画面',[...wide]);
  await click('rings');
  await capture('03-ring-transit','母星环系：前后遮挡与外侧卫星',[...wide]);
  await click('shadow');
  await capture('04-shadow','掩光：同一卫星的低照度轮廓',[...wide]);
  await click('lensing');
  await capture('05-warped-disk','开弯光示意：亮带绕过黑影（非相对论数值模拟）',[...wide]);
  await click('lens');
  await capture('06-flat-disk','关弯光示意：平盘基线，供定性对照',[...wide]);
  await click('fracture'); await click('reset');
  await gain(1.8);
  assert.equal(await ev('window.subject.getState().gain'),1.8);
  const xy=JSON.parse(await ev('JSON.stringify('+selector('canvas')+'.getBoundingClientRect().toJSON())'));
  const px=xy.x+xy.width*.50,py=xy.y+xy.height*.58;
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:px,y:py,button:'left',buttons:1,clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:px+122,y:py+52,button:'left',buttons:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:px+122,y:py+52,button:'left',buttons:0,clickCount:1});
  assert.ok(await ev('window.subject.getState().yaw>.8'));
  await click('guide');
  assert.equal(await ev(selector('[data-action="guide"]')+'.getAttribute("aria-pressed")'),'false');
  await capture('07-reverse-terrain','真实拖动后转到另一面，调高显示增益且关闭标线',[...wide]);
  const narrow=[422,1030];
  await setSize(...narrow);
  await click('rings'); await click('reset');
  await ev(selector('canvas')+'.focus()');
  async function key(label,n){
    const data={key:label,code:label,windowsVirtualKeyCode:n};
    await call('Input.dispatchKeyEvent',{type:'keyDown',...data});
    await call('Input.dispatchKeyEvent',{type:'keyUp',...data});
    await settle();
  }
  for(let i=0;i<4;i++) await key('ArrowLeft',37);
  assert.ok(await ev('window.subject.getState().yaw<-.25'));
  assert.equal(await ev('document.documentElement.scrollWidth<=innerWidth'),true);
  await capture('08-narrow-keys','422px 窄屏模拟，使用方向键旋转；非手机真机',[...narrow]);

  for(let i=0;i<19;i++) await key('ArrowRight',39);
  assert.equal(await ev('window.subject.getState().yaw'),1.25);
  const yawDraws=await ev('window.horizonDraws');
  for(let i=0;i<8;i++) await key('ArrowRight',39);
  assert.equal((await ev('window.horizonDraws'))-yawDraws,0,'unchanged yaw does not redraw');
  await key('ArrowLeft',37);
  assert.equal((await ev('window.horizonDraws'))-yawDraws,1,'opposite direction draws once');
  await setSize(...wide);
  await click('alignment');await click('reset');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await retry(async()=>assert.equal(await ev('matchMedia("(prefers-reduced-motion: reduce)").matches'),true));
  await settle();
  await click('wide');
  await click('flight');
  assert.deepEqual(await flight(),{playing:false,progress:1});
  await capture('09-approach','全景近掠终点。减少动态效果时直接定格，不触发动画。',[...wide]);
  await click('flight');assert.deepEqual(await flight(),{playing:false,progress:0});
  await click('wide');await click('lensing');await click('wide');
  await capture('10-caustic','全景弯光对照：相同投影模型，近侧亮带覆盖后方弯光像。',[...wide]);
  await click('wide');await click('alignment');await click('reset');
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await settle();
  assert.equal(await ev('document.documentElement.scrollWidth<=innerWidth'),true);
  // Set a high-density viewport; verify actual WebGL buffer at 2× DPR.
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:2,mobile:false});
  await settle();
  const pixels=await ev(selector('canvas')+'.width*'+selector('canvas')+'.height');
  const box=await ev('JSON.stringify('+selector('canvas')+'.getBoundingClientRect().toJSON())');
  const bounds=JSON.parse(box);
  const uncapped=Math.floor(bounds.width*2)*Math.floor(bounds.height*2);
  assert.ok(pixels<=760000 && uncapped>pixels*2);
  const idle=await ev('window.horizonDraws');
  await settle(); await settle();
  assert.equal(await ev('window.horizonDraws'),idle,'no idle draw loop');
  await setSize(...wide);
  await settle();
  await ev('window.ctxLoss='+selector('canvas')+'.getContext("webgl").getExtension("WEBGL_lose_context");window.ctxLoss.loseContext();true');
  await retry(async()=>assert.equal(await ev(selector('.stage')+'.dataset.render'),'unavailable'));
  assert.equal(await ev(selector('.fallback')+'.hidden'),false);
  await click('shadow'); // text and state still work while GPU context is lost.
  assert.equal(await ev('window.subject.getState().id'),'shadow');
  await ev('window.ctxLoss.restoreContext();true');
  await retry(async()=>assert.equal(await ev(selector('.stage')+'.dataset.render'),'ready'));
  assert.equal(await ev(selector('.fallback')+'.hidden'),true);
  assert.equal(await ev('window.subject.getRenderError()===null'),true);
  await ev(selector('canvas')+'.focus()');
  await key('Escape',27);
  assert.equal(await ev('document.body.dataset.status'),'exited');
  assert.equal(await ev('document.activeElement.id'),'home');
  assert.deepEqual(await ev('window.lastExit'),{ id:'ghalo-ii',route:'atlas-orbit:ghalo-ii' });
  await ev('document.querySelector("#home").click()');
  await retry(async()=>assert.equal(await ev(selector('.stage')+'.dataset.render'),'ready'));
  assert.equal(await ev('window.subject.getState().id'),'alignment');
  // Disposal during another host's navigation must not take focus back.
  await ev('const nextHost=document.createElement("button");document.body.append(nextHost);nextHost.focus();window.subject.dispose();window.subject.dispose()');
  assert.equal(await ev('document.activeElement===nextHost'),true);
  assert.equal(await ev('document.querySelector("#host").childElementCount'),0);
  await ev('window.WebGLRenderingContext&&Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value:()=>null});document.querySelector("#home").click();true');
  assert.equal(await ev(selector('.stage')+'.dataset.render'),'unavailable');
  assert.equal(await ev(selector('.fallback')+'.hidden'),false);
  await click('alignment'); await click('exit');
  assert.equal(await ev('document.body.dataset.status'),'exited');
  assert.deepEqual(exceptions,[]);
  const probe={stationaryPixels,movingPixels,yawBoundaryEvents:8,redundantDraws:0,reverseDraws:1,pixelBudget:760000,uncappedAt2x:uncapped,actualPixels:pixels};
  const manifest={id:'ghalo-ii',route:'atlas-orbit:ghalo-ii',source:'Cloud isolated browser, actual scene component / SwiftShader; not full game, telescope image or physical phone', browser:browser.Browser,probe,files};
  await writeFile(join(screenshotDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({browser:browser.Browser,probe,verified:'flight/pause/return, reduced-motion still, owner focus, neighbor routes refused, actual WebGL, optics and rotation, responsive, context loss and restoration, WebGL unavailable fallback, exit/dispose/reopen',captures:files.map(x=>[x.file,x.sha256])}));
} finally {
  ws?.close();
  chromium.kill();
  await new Promise((done)=>server.close(done));
  await sleep(400);
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
