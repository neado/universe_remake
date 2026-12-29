import { spawn } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'evidence', 'saturn-browser');
const port = Number(process.env.GALLERY_PORT || 4319);
const base = `http://localhost:${port}/gallery/`;
const browserPath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].find(path => path && existsSync(path));
if (!browserPath) throw new Error('Edge executable not found');

async function freePort() {
  const { createServer } = await import('node:net');
  const server = createServer();
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  const value = server.address().port;
  await new Promise(ok => server.close(ok));
  return value;
}

class CDP {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.id = 0;
    this.pending = new Map();
    this.handlers = new Map();
    this.ready = new Promise((ok, fail) => {
      this.ws.addEventListener('open', ok, { once: true });
      this.ws.addEventListener('error', fail, { once: true });
    });
    this.ws.addEventListener('message', event => {
      const msg = JSON.parse(String(event.data));
      if (msg.method) for (const cb of this.handlers.get(msg.method) || []) cb(msg.params);
      if (!this.pending.has(msg.id)) return;
      const job = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) job.reject(new Error(msg.error.message)); else job.resolve(msg.result);
    });
  }
  on(method, cb) {
    const list = this.handlers.get(method) || [];
    list.push(cb);
    this.handlers.set(method, list);
  }
  async send(method, params = {}) {
    await this.ready;
    const id = ++this.id;
    return new Promise((ok, fail) => {
      this.pending.set(id, { resolve: ok, reject: fail });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  }
}

await mkdir(outDir, { recursive: true });
const cdpPort = await freePort();
const profileDir = resolve(tmpdir(), `atlas-saturn-browser-${Date.now()}`);
await mkdir(profileDir, { recursive: true });
const child = spawn(browserPath, [
  '--headless=new', '--disable-gpu-sandbox', '--enable-webgl', '--ignore-gpu-blocklist',
  '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${cdpPort}`, `--user-data-dir=${profileDir}`,
  '--window-size=1440,1000', 'about:blank',
], { stdio: 'ignore' });
const proof = { base, browser: browserPath, checks: {}, errors: [], consoleErrors: [], screenshots: [] };
let cdp;
try {
  const end = Date.now() + 15000;
  let pages;
  while (Date.now() < end) {
    try { pages = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json(); break; }
    catch { await new Promise(ok => setTimeout(ok, 150)); }
  }
  if (!pages) throw new Error('Timed out waiting for isolated Edge');
  cdp = new CDP(pages.find(page => page.type === 'page').webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  cdp.on('Runtime.exceptionThrown', value => proof.errors.push(value.exceptionDetails.text || 'page exception'));
  cdp.on('Runtime.consoleAPICalled', value => {
    if (value.type === 'error') proof.consoleErrors.push(value.args.map(arg => arg.value ?? arg.description ?? '').join(' '));
  });
  cdp.on('Network.responseReceived', value => {
    if (value.response.status >= 400) proof.errors.push(`${value.response.status} ${value.response.url}`);
  });
  await cdp.send('Page.navigate', { url: `${base}#observer=sol-saturn` });
  const untilVisible = async () => {
    for (let i = 0; i < 300; i++) {
      const state = await cdp.evaluate(`(() => ({title:document.title,hidden:document.querySelector('#stage-loading')?.hidden,
        telemetry:document.querySelector('#stage-telemetry')?.textContent,overlay:document.querySelector('#stage-overlay')?.hidden}))()`);
      if (state.title?.includes('万象资产展厅') && state.hidden && state.telemetry?.includes('ID sol-saturn') && !state.overlay) return state;
      await new Promise(ok => setTimeout(ok, 150));
    }
    throw new Error('Saturn did not reach a visible exhibit state');
  };
  const capture = async name => {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(resolve(outDir, name), Buffer.from(shot.data, 'base64'));
    proof.screenshots.push(name);
  };
  proof.checks.entry = await untilVisible();
  proof.checks.title = await cdp.evaluate("document.querySelector('#stage-title').textContent");
  if (!proof.checks.title.includes('土星')) throw new Error(proof.checks.title);
  await cdp.evaluate("(()=>{const b=document.querySelector('#ctrl-autorotate');if(b.classList.contains('is-active'))b.click()})()");
  await capture('equatorial-entry.png');

  const rect = await cdp.evaluate(`(()=>{const r=document.querySelector('#stage-canvas-wrap').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,h:r.height}})()`);
  const drag = async (dy, name) => {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: rect.x, y: rect.y, button: 'left', buttons: 1, clickCount: 1 });
    for (let i = 1; i <= 12; i++) {
      await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: rect.x, y: rect.y + dy * i / 12, button: 'left', buttons: 1 });
    }
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: rect.x, y: rect.y + dy, button: 'left', buttons: 0, clickCount: 1 });
    await new Promise(ok => setTimeout(ok, 500));
    await capture(name);
  };
  await drag(-rect.h * 0.23, 'vertical-drag-negative.png');
  await drag(rect.h * 0.46, 'vertical-drag-positive.png');
  await cdp.evaluate("document.querySelector('[data-light=solar]').click()");
  proof.checks.solarLight = await cdp.evaluate("document.querySelector('[data-light=solar]').classList.contains('is-active')");
  if (!proof.checks.solarLight) throw new Error('Solar light preset did not activate');
  await capture('solar-light-oblique.png');
  await cdp.evaluate("document.querySelector('#ctrl-reset').click()");
  await new Promise(ok => setTimeout(ok, 500));
  proof.checks.reset = await cdp.evaluate("location.hash === '#observer=sol-saturn' && !document.querySelector('#stage-overlay').hidden && document.querySelector('#stage-loading').hidden");
  if (!proof.checks.reset) throw new Error('Saturn reset closed the exhibit or left loading active');
  await capture('reset.png');
  proof.checks.stageOpen = await cdp.evaluate("!document.querySelector('#stage-overlay').hidden");
  if (!proof.checks.stageOpen || proof.errors.length || proof.consoleErrors.length) {
    throw new Error(JSON.stringify({ open: proof.checks.stageOpen, errors: proof.errors, console: proof.consoleErrors }));
  }
  proof.pass = true;
} catch (error) {
  proof.pass = false;
  proof.failure = error?.stack || String(error);
  throw error;
} finally {
  await writeFile(resolve(outDir, 'result.json'), JSON.stringify(proof, null, 2));
  cdp?.ws.close();
  child.kill('SIGTERM');
  await new Promise(ok => setTimeout(ok, 400));
  await rm(profileDir, { recursive: true, force: true }).catch(() => {});
}
console.log(JSON.stringify(proof, null, 2));
