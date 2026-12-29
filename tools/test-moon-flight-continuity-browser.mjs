import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const label = process.argv[2] || 'baseline';
const OUT = path.resolve(process.argv[3] || path.join(ROOT, '.cache', `moon-flight-${label}-20261229`));
const require = createRequire('D:\\Projects\\solar-atlas\\package.json');
const { chromium } = require('playwright');

const mime = { '.html':'text/html; charset=utf-8', '.js':'application/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.glb':'model/gltf-binary' };
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const requestPath = new URL(req.url || '/', 'http://localhost').pathname;
      const relative = requestPath === '/' ? 'index.html' : decodeURIComponent(requestPath.slice(1));
      const file = path.resolve(DIST, relative);
      if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end('Not found'); return; }
      res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
      fs.createReadStream(file).pipe(res);
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function selectView(page, view) {
  const nav = page.locator('#map-scenes');
  if (await nav.getAttribute('aria-expanded') !== 'true') await nav.click();
  await page.locator(`[data-view="${view}"]`).press('Enter');
  await page.waitForFunction(id => document.querySelector(`[data-view="${id}"]`)?.getAttribute('aria-pressed') === 'true', view, { timeout: 45000 });
}

async function capture(page, shots, name) {
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  const state = await page.evaluate(() => ({
    location: document.querySelector('#location')?.textContent?.trim() ?? null,
    appClass: document.querySelector('#app')?.className ?? null,
    routeStage: document.querySelector('#route-stage')?.textContent?.trim() ?? null,
    height: document.querySelector('#flight-height')?.textContent?.trim() ?? null,
    unit: document.querySelector('#flight-height-unit')?.textContent?.trim() ?? null,
    canvas: { width: document.querySelector('canvas#scene')?.width ?? 0, height: document.querySelector('canvas#scene')?.height ?? 0 },
  }));
  shots.push({ name, file, ...state });
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const address = server.address();
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--no-sandbox'] });
  const errors = { page: [], console: [], failedRequests: [] };
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', error => errors.page.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.console.push(message.text()); });
    page.on('requestfailed', request => errors.failedRequests.push(`${request.url()} ${request.failure()?.errorText || 'failed'}`));
    const route = [1,8,null,'earth',null,null,{zoom:1},'readable','balanced',1,true];
    const url = `http://127.0.0.1:${address.port}/#atlas=${encodeURIComponent(JSON.stringify(route))}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    const title = await page.title();
    if (title !== 'ATLAS DRIFT · 深空远征') throw new Error(`wrong page identity: ${title}`);
    await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('solar-mode'), null, { timeout: 30000 });

    const catalog = page.locator('.catalog-toggle');
    if (await catalog.isVisible()) await catalog.click();
    await page.locator('[data-moon="moon"]').waitFor({ state: 'visible', timeout: 30000 });
    await page.locator('[data-moon="moon"]').click();
    await page.waitForFunction(() => document.querySelector('[data-moon="moon"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 30000 });
    await page.locator('[data-action="close-catalog"]').click();
    const shots = [];
    await selectView(page, 'orbit');
    await page.waitForFunction(() => (document.querySelector('#location')?.textContent || '').includes('月球'), null, { timeout: 45000 });
    await page.waitForTimeout(1800);
    await capture(page, shots, 'moon-near-orbit');

    await selectView(page, 'surface');
    await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('approaching'), null, { timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.locator('#route-hold').click();
    await page.waitForFunction(() => (document.querySelector('#route-stage')?.textContent || '').startsWith('悬停'), null, { timeout: 10000 });
    await capture(page, shots, 'moon-descent-start');
    await page.locator('#route-skip').click();
    await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('surface-mode') && !document.querySelector('#app')?.classList.contains('approaching'), null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await capture(page, shots, 'moon-ground');

    await page.keyboard.press('Digit4');
    await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('approaching'), null, { timeout: 45000 });
    await page.waitForTimeout(1200);
    await page.locator('#route-hold').click();
    await page.waitForFunction(() => (document.querySelector('#route-stage')?.textContent || '').startsWith('悬停'), null, { timeout: 10000 });
    await capture(page, shots, 'moon-ascent-start');
    await page.locator('#route-skip').click();
    await page.waitForFunction(() => document.querySelector('[data-view="orbit"]')?.getAttribute('aria-pressed') === 'true' && !document.querySelector('#app')?.classList.contains('approaching'), null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await capture(page, shots, 'moon-returned-to-orbit');

    const result = {
      status: errors.page.length || errors.console.length || errors.failedRequests.length ? 'FAIL' : 'PASS',
      label, title, build: { indexSha256: sha256(path.join(DIST, 'index.html')), appSha256: sha256(path.join(DIST, 'app.js')) },
      server: { pid: process.pid, host: address.address, port: address.port, distRoot: DIST },
      browser: 'Microsoft Edge headless, ANGLE SwiftShader', viewport: { width: 1440, height: 900 }, shots, errors,
    };
    fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    await context.close();
    if (result.status !== 'PASS') process.exitCode = 1;
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
