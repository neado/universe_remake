import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(import.meta.dirname, '..');
const expectedState = process.env.MERCURY_EXPECTED_STATE || 'measured';
if (!['measured', 'fallback'].includes(expectedState)) throw new Error('MERCURY_EXPECTED_STATE must be measured or fallback');
const outDir = resolve(root, 'evidence', expectedState === 'fallback' ? 'mercury-browser-fallback' : 'mercury-browser');
const appPort = Number(process.env.GALLERY_PORT || 4317);
const base = `http://localhost:${appPort}/gallery/`;
const browserPath = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(path => path && existsSync(path));
if (!browserPath) throw new Error('Edge/Chrome executable not found');

async function freePort() {
  const server = createServer();
  await new Promise((ok, fail) => server.once('error', fail).listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  await new Promise(ok => server.close(ok));
  return port;
}

async function waitForDebugger(port) {
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); }
    catch { await new Promise(ok => setTimeout(ok, 150)); }
  }
  throw new Error('Timed out waiting for isolated Edge DevTools');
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
      const message = JSON.parse(String(event.data));
      if (message.method) {
        for (const handler of this.handlers.get(message.method) || []) handler(message.params);
      }
      const pending = this.pending.get(message.id);
      if (!pending) return;
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  }
  on(method, handler) {
    const handlers = this.handlers.get(method) || [];
    handlers.push(handler);
    this.handlers.set(method, handlers);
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
    const result = await this.send('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (result.exceptionDetails) {
      throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    }
    return result.result.value;
  }
}

await mkdir(outDir, { recursive: true });
const debuggerPort = await freePort();
const profileDir = resolve(tmpdir(), `atlas-mercury-browser-${Date.now()}`);
await mkdir(profileDir, { recursive: true });
const child = spawn(browserPath, [
  '--headless=new', '--disable-gpu-sandbox', '--enable-webgl', '--ignore-gpu-blocklist',
  '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader',
  `--remote-debugging-port=${debuggerPort}`, `--user-data-dir=${profileDir}`,
  '--window-size=1440,1000', 'about:blank',
], { stdio: 'ignore' });
let cdp;
const proof = { base, browser: browserPath, expectedState, checks: {}, errors: [], consoleErrors: [], injectedFailures: [] };
try {
  const targets = await waitForDebugger(debuggerPort);
  cdp = new CDP(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');
  cdp.ws.addEventListener('message', event => {
    const message = JSON.parse(String(event.data));
    if (message.method === 'Runtime.exceptionThrown') {
      proof.errors.push(message.params.exceptionDetails.text || 'page exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const line = message.params.args.map(arg => arg.value ?? arg.description ?? '').join(' ');
      if (expectedState === 'fallback' && /mercury-pds-(?:data|caloris)/.test(line)) proof.injectedFailures.push(line);
      else proof.consoleErrors.push(line || 'console.error');
    }
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) {
      const failure = `${message.params.response.status} ${message.params.response.url}`;
      if (expectedState === 'fallback' && message.params.response.status === 503
          && /mercury-pds-(?:data|caloris)/.test(message.params.response.url)) {
        proof.injectedFailures.push(failure);
      } else proof.errors.push(failure);
    }
  });
  await cdp.send('Page.navigate', { url: `${base}#observer=sol-mercury` });
  const waitReady = async () => {
    const end = Date.now() + 45000;
    while (Date.now() < end) {
      const ready = await cdp.evaluate(`(() => {
        const overlay=document.querySelector('#stage-overlay');
        return Boolean(overlay && !overlay.hidden && document.querySelector('#stage-loading').hidden
          && document.querySelector('#stage-telemetry').textContent.includes('ID sol-mercury')
          && ['measured','fallback'].includes(overlay.dataset.mercuryTerrain));
      })()`);
      if (ready) return;
      await new Promise(ok => setTimeout(ok, 150));
    }
    throw new Error('Mercury exhibit did not reach a visible terrain state');
  };
  const inspect = async () => cdp.evaluate(`(() => {
    const overlay=document.querySelector('#stage-overlay');
    return {title:document.title,stageTitle:document.querySelector('#stage-title').textContent,
      tag:document.querySelector('#stage-tag').textContent,terrain:overlay.dataset.mercuryTerrain,
      description:document.querySelector('#stage-desc').textContent,
      wallpaperDisabled:document.querySelector('#ctrl-wallpaper').disabled,
      loadingHidden:document.querySelector('#stage-loading').hidden};
  })()`);
  const screenshot = async name => {
    const image = await cdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await writeFile(resolve(outDir, name), Buffer.from(image.data, 'base64'));
  };

  await waitReady();
  proof.checks.firstVisit = await inspect();
  if (proof.checks.firstVisit.terrain !== expectedState) throw new Error(JSON.stringify(proof.checks.firstVisit));
  if (expectedState === 'measured' && !proof.checks.firstVisit.description.includes('信使号测绘地形已载入')) {
    throw new Error('Measured-state disclosure missing');
  }
  if (expectedState === 'fallback' && (!proof.checks.firstVisit.stageTitle.includes('程序地貌')
      || !proof.checks.firstVisit.tag.includes('程序模拟')
      || !proof.checks.firstVisit.description.includes('程序模拟地貌'))) {
    throw new Error(`Fallback disclosure missing: ${JSON.stringify(proof.checks.firstVisit)}`);
  }
  if (proof.checks.firstVisit.wallpaperDisabled) throw new Error('Wallpaper remained disabled after loading');
  await screenshot('first-visit.png');

  await cdp.evaluate("document.querySelector('#stage-close').click()");
  for (let i = 0; i < 60; i++) {
    if (await cdp.evaluate("document.querySelector('#stage-overlay').hidden && !location.hash")) break;
    await new Promise(ok => setTimeout(ok, 50));
  }
  proof.checks.closed = await cdp.evaluate("document.querySelector('#stage-overlay').hidden && !location.hash");
  if (!proof.checks.closed) throw new Error('Mercury exhibit did not close cleanly');

  await cdp.evaluate(`(() => {
    const card=[...document.querySelectorAll('article[data-open-observer]')]
      .find(el => el.querySelector('code')?.textContent.includes('sol-mercury'));
    if (!card) throw new Error('Mercury gallery card is missing');
    card.querySelector('.card-title').click();
  })()`);
  await waitReady();
  proof.checks.reentry = await inspect();
  if (proof.checks.reentry.terrain !== expectedState) throw new Error(JSON.stringify(proof.checks.reentry));
  await screenshot('reentry.png');
  if (proof.errors.length) throw new Error(`Browser errors: ${proof.errors.join('; ')}`);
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
