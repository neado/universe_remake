import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const originPaths = ['/src/celestial-observers/proxima-c-ii/', '/tools/celestial-tests/proxima-c-ii/'];
const screenshotDir = resolve(process.argv[2] ?? join(repo, 'docs/celestial/proxima-c-ii/evidence'));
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
const profile = await mkdtemp(join(tmpdir(), 'notus-cdp-'));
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
    'window.notusDraws=0;const oldDraw=WebGLRenderingContext.prototype.drawArrays;' +
    'WebGLRenderingContext.prototype.drawArrays=function(...args){window.notusDraws++;return oldDraw.apply(this,args);};'});

  await setSize(1280,800);
  await call('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/tools/celestial-tests/proxima-c-ii/harness.html'});
  const root = 'document.querySelector(".atlas-notus-observer").shadowRoot';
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
    const ready=await ev('document.querySelector(".atlas-notus-observer")?.shadowRoot.querySelector(".stage").dataset.render');
    if (ready==='unavailable') throw Error(await ev('String(window.subject.getRenderError())'));
    assert.equal(ready,'ready');
  });
  await ev('document.fonts.ready.then(()=>true)');
  const files=[], canvases = new Set();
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
    files.push({file,sha256:createHash('sha256').update(image).digest('hex'),bytes:image.length,size,description,mode});
  }
  assert.match(await ev(selector('header')+'.textContent'),/游戏虚构/);
  await capture('01-approach','接近：完整轮廓、母星和虚构标记',[1280,800]);
  await click('plane');
  await capture('02-ring-plane','环面：母星冰环从不同角度通过画面',[1280,800]);
  await click('scarp');
  await capture('03-scarp','断崖：近距离低角度光照下看到平行亮脊、暗沟',[1280,800]);
  await click('basin');
  await capture('04-impact-basin','撞击盆地：程序化中心洼地和射纹色差',[1280,800]);
  await click('eclipse');
  await capture('05-eclipse','掩光：默认显示增益下的阴影边界',[1280,800]);
  await gain(2.4);
  await click('guides');
  assert.equal(await ev('window.subject.getState().exposure'),2.4);
  assert.equal(await ev(selector('[data-action="guides"]')+'.getAttribute("aria-pressed")'),'false');
  await capture('06-shadow-gain','掩光检查：增益 2.4、标线关闭，显示暗侧细节',[1280,800]);
  await click('scarp');
  await click('reset');
  const rect = await ev('JSON.stringify('+selector('canvas')+'.getBoundingClientRect().toJSON())');
  const box = JSON.parse(rect), px=box.x+box.width*.53, py=box.y+box.height*.52;
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:px,y:py,button:'left',buttons:1,clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:px+133,y:py+54,button:'left',buttons:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:px+133,y:py+54,button:'left',buttons:0,clickCount:1});
  assert.ok(await ev('window.subject.getState().longitude>.8'));
  await capture('07-pointer-rotation','真实鼠标拖动后：转到另一面，不是重复截图',[1280,800]);
  await setSize(420,990);
  await click('plane');
  await ev(selector('canvas')+'.focus()');
  for(let i=0;i<4;i++){
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  }
  assert.ok(await ev('window.subject.getState().longitude<-.2'));
  assert.equal(await ev('document.documentElement.scrollWidth<=innerWidth'),true);
  await capture('08-narrow-keyboard','420px 窄屏模拟下使用方向键旋转后的环面。非手机真机',[420,990]);
  // Walk to the yaw limit, then keep sending real keyboard and mouse events.
  async function right() {
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
    await settle();
  }
  for(let i=0;i<22;i++) await right();
  assert.equal(await ev('window.subject.getState().longitude'),1.3);
  const beforeAtYawLimit=await ev('window.notusDraws');
  for(let i=0;i<8;i++) await right();
  const keyboardRedundantDraws=(await ev('window.notusDraws'))-beforeAtYawLimit;
  const canvasRect=JSON.parse(await ev('JSON.stringify('+selector('canvas')+'.getBoundingClientRect().toJSON())'));
  const bx=canvasRect.x+canvasRect.width*.42, by=canvasRect.y+canvasRect.height*.56;
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:bx,y:by,button:'left',buttons:1,clickCount:1});
  const beforePointer=await ev('window.notusDraws');
  for(let i=1;i<=8;i++) {
    await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:bx+i*5,y:by,button:'left',buttons:1});
    await settle();
  }
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:bx+40,y:by,button:'left',buttons:0,clickCount:1});
  const pointerRedundantDraws=(await ev('window.notusDraws'))-beforePointer;
  assert.equal(await ev('window.subject.getState().longitude'),1.3);
  const yawCap={ eventsPerMethod:8, keyboardRedundantDraws, pointerRedundantDraws };
  console.log(JSON.stringify({ yawCap }));
  const expectedRedraws=process.env.NOTUS_BASELINE === '1' ? 8 : 0;
  assert.equal(keyboardRedundantDraws,expectedRedraws,'unchanged yaw from real keyboard input');
  assert.equal(pointerRedundantDraws,expectedRedraws,'unchanged yaw from real captured pointer input');
  const beforeReturn=await ev('window.notusDraws');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  await settle();
  assert.ok(await ev('window.subject.getState().longitude<1.3'));
  assert.equal((await ev('window.notusDraws'))-beforeReturn,1,'turning back still draws exactly one frame');

  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert.equal(await ev('document.body.dataset.status'),'exited');
  assert.equal(await ev('document.activeElement.id'),'home');
  assert.equal(await ev('document.querySelector("#host").childElementCount'),0);
  assert.deepEqual(await ev('window.lastExit'),{id:'proxima-c-ii',route:'atlas-orbit:proxima-c-ii'});
  await ev('document.querySelector("#home").click()');
  await retry(async()=>assert.equal(await ev(selector('.stage')+'.dataset.render'),'ready'));
  assert.equal(await ev('window.subject.getState().id'),'approach');
  await ev('window.subject.dispose();window.subject.dispose()');
  assert.equal(await ev('document.querySelector("#host").childElementCount'),0);
  assert.deepEqual(exceptions,[]);
  const manifest={id:'proxima-c-ii',route:'atlas-orbit:proxima-c-ii',environment:'isolated cloud Chromium; component harness; SwiftShader; not full game or real mobile',browser:browser.Browser,files};
  await writeFile(join(screenshotDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  process.stdout.write(JSON.stringify({tests:'route module browser mount, real WebGL, controls, pointer, keyboard, responsive, exit and reopen',captured:files.map(({file,sha256})=>[file,sha256]),browser:browser.Browser})+'\n');
} finally {
  ws?.close();
  chromium.kill();
  await new Promise((done)=>server.close(done));
  await sleep(400);
  await rm(profile,{recursive:true,force:true,maxRetries:3});
}
