import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'evidence', 'main-galilean-browser');
const require = createRequire('D:\\Projects\\solar-atlas\\package.json');
const { chromium } = require('playwright');

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary',
};

function startServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const requestPath = new URL(req.url || '/', 'http://localhost').pathname;
      const relative = requestPath === '/' ? 'index.html' : decodeURIComponent(requestPath.slice(1));
      const file = path.resolve(DIST, relative);
      if (!file.startsWith(DIST + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        res.writeHead(404).end('Not found'); return;
      }
      res.setHeader('Content-Type', mime[path.extname(file).toLowerCase()] || 'application/octet-stream');
      fs.createReadStream(file).pipe(res);
    });
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function openMoon(context, baseUrl, moonId, screenshotPath, requests, errors) {
  const page = await context.newPage();
  const route = [1, 8, null, 'jupiter', null, null, { zoom: 1 }, 'readable', 'balanced', 1, true];
  const url = `${baseUrl}#atlas=${encodeURIComponent(JSON.stringify(route))}`;
  page.on('pageerror', error => errors.page.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.console.push(message.text()); });
  page.on('requestfailed', request => errors.failedRequests.push(`${request.url()} ${request.failure()?.errorText || 'failed'}`));
  page.on('request', request => requests.push(request.url()));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('#app')?.classList.contains('solar-mode'), null, { timeout: 30000 });
  const catalogToggle = page.locator('.catalog-toggle');
  if (await catalogToggle.isVisible()) await catalogToggle.click();
  await page.locator(`[data-moon="${moonId}"]`).waitFor({ state: 'visible', timeout: 30000 });
  await page.locator(`[data-moon="${moonId}"]`).click();
  await page.waitForFunction(id => document.querySelector(`[data-moon="${id}"]`)?.getAttribute('aria-pressed') === 'true', moonId, { timeout: 30000 });
  await page.locator('[data-action="close-catalog"]').click();
  await page.locator('#map-scenes').click();
  await page.locator('[data-view="orbit"]').press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-view="orbit"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 45000 });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: screenshotPath, fullPage: false });
  return {
    moonId,
    location: await page.locator('#location').innerText().catch(() => null),
    orbitPressed: await page.locator('[data-view="orbit"]').getAttribute('aria-pressed'),
    screenSize: await page.evaluate(() => ({ width: innerWidth, height: innerHeight, dpr: devicePixelRatio })),
    visibleCanvas: await page.locator('canvas#scene').isVisible(),
    screenshot: screenshotPath,
    loadedReferences: requests.filter(url => /europa-reference|ganymede-reference/i.test(url)),
    pageErrors: [...errors.page],
    consoleErrors: [...errors.console],
  };
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const server = await startServer();
  const address = server.address();
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: [
    '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--no-sandbox',
  ] });
  const errors = { page: [], console: [], failedRequests: [] };
  const requests = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', error => errors.page.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.console.push(message.text()); });
    page.on('requestfailed', request => errors.failedRequests.push(`${request.url()} ${request.failure()?.errorText || 'failed'}`));
    page.on('request', request => requests.push(request.url()));
    const url = `http://127.0.0.1:${address.port}/`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('canvas#scene').waitFor({ state: 'visible', timeout: 30000 });
    const title = await page.title();
    if (title !== 'ATLAS DRIFT · 深空远征') throw new Error(`wrong page identity: ${title}`);

    const results = [];
    for (const moonId of ['europa', 'ganymede']) {
      const target = path.join(OUT, `${moonId}-near-orbit.png`);
      const shot = await openMoon(context, url, moonId, target, requests, errors);
      if (shot.orbitPressed !== 'true' || !shot.visibleCanvas) throw new Error(`${moonId} did not reach a visible near-orbit scene`);
      results.push(shot);
    }

    const result = {
      status: errors.page.length || errors.console.length || errors.failedRequests.length ? 'FAIL' : 'PASS',
      title,
      build: { indexSha256: sha256(path.join(DIST, 'index.html')), sourceSceneSha256: sha256(path.join(ROOT, 'src', 'scene.js')) },
      server: { pid: process.pid, host: address.address, port: address.port, distRoot: DIST },
      browser: 'Microsoft Edge headless, ANGLE SwiftShader',
      results,
      errors,
    };
    fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
    if (result.status !== 'PASS') process.exitCode = 1;
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });
