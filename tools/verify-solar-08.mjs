import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire('D:\\Projects\\solar-atlas\\package.json');
const { chromium } = require('playwright');

const ROOT = 'D:\\Projects\\univee-remake2';
const DIST_DIR = path.join(ROOT, 'dist');

function parseArgs(argv) {
  let mode = 'fast';
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--mode' && argv[i + 1]) mode = argv[++i];
  }
  return { mode: mode === 'full' ? 'full' : 'fast' };
}

const { mode } = parseArgs(process.argv.slice(2));
const LOG_DIR = mode === 'fast'
  ? 'D:\\SolarAtlasLogs\\solar-08-fast'
  : 'D:\\SolarAtlasLogs\\solar-08-cinematic';
fs.mkdirSync(LOG_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.resolve(DIST_DIR, rel);
      if (!fullPath.startsWith(DIST_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, host: addr.address, family: addr.family });
    });
  });
}

function sha256(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex').toUpperCase();
}

async function waitSettle(page, frames) {
  await page.evaluate((count) => new Promise((resolve) => {
    let i = 0;
    function step() {
      i += 1;
      if (i >= count) resolve();
      else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }), frames);
}

async function main() {
  const t0 = Date.now();
  const srv = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${srv.port}/index.html`;
  const offlineUrl = 'file:///' + path.join(DIST_DIR, 'atlas-drift.html').replace(/\\/g, '/');

  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });

  const viewport = mode === 'fast' ? { width: 960, height: 600 } : { width: 1440, height: 900 };
  const settleFrames = mode === 'fast' ? 4 : 24;
  const pageErrors = [];
  const consoleErrors = [];
  const requestFailures = [];
  const glbRequests = [];
  const screenshots = [];

  try {
    const context = await browser.newContext({ viewport });
    if (mode === 'fast') {
      await context.addInitScript(() => {
        window.__ATLAS_SNAP_CAMERA__ = true;
      });
    }
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(`web: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`web: ${msg.text()}`);
    });
    page.on('requestfailed', (req) => requestFailures.push(`web: ${req.url()} (${req.failure()?.errorText || 'failed'})`));
    page.on('response', (res) => {
      if (res.url().includes('.glb')) glbRequests.push({ url: res.url(), status: res.status() });
    });

    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas#scene');

    // 1. 08 太阳系可读模式总览
    await page.click('[data-scale="8"]');
    await waitSettle(page, settleFrames + (mode === 'fast' ? 2 : 0));
    const overviewShot = path.join(LOG_DIR, '08-overview-readable.png');
    await page.screenshot({ path: overviewShot });
    screenshots.push(overviewShot);

    if (mode === 'full') {
      await page.click('.catalog-toggle');
      await page.waitForSelector('[data-orbit-mode="au"]');
      await page.click('[data-orbit-mode="au"]');
      await page.click('[data-action="close-catalog"]');
      await waitSettle(page, settleFrames);
      const auShot = path.join(LOG_DIR, '08-overview-au.png');
      await page.screenshot({ path: auShot });
      screenshots.push(auShot);
    }

    // 2. 地球特写（等待异步 GLB 加载）
    await page.click('.catalog-toggle');
    if (mode === 'full') await page.click('[data-orbit-mode="readable"]');
    await page.click('[data-planet="earth"]');
    await page.click('[data-action="close-catalog"]');
    await waitSettle(page, mode === 'fast' ? 5 : 32);
    const earthShot = path.join(LOG_DIR, '08-earth-closeup.png');
    await page.screenshot({ path: earthShot });
    screenshots.push(earthShot);

    // 3. 土星特写（含环缝与解析本影）
    await page.click('.catalog-toggle');
    await page.click('[data-planet="saturn"]');
    await page.click('[data-action="close-catalog"]');
    await waitSettle(page, settleFrames);
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    for (let i = 0; i < 3; i += 1) {
      await page.mouse.wheel(0, -240);
      await page.waitForTimeout(30);
    }
    await waitSettle(page, settleFrames);
    const saturnShot = path.join(LOG_DIR, '08-saturn-closeup.png');
    await page.screenshot({ path: saturnShot });
    screenshots.push(saturnShot);

    // 4. 木星特写（保持目录展开检查零遮挡）
    await page.click('.catalog-toggle');
    await page.click('[data-planet="jupiter"]');
    await waitSettle(page, settleFrames);
    const jupiterShot = path.join(LOG_DIR, '08-jupiter-closeup.png');
    await page.screenshot({ path: jupiterShot });
    screenshots.push(jupiterShot);

    if (mode === 'full') {
      await page.click('[data-planet="mars"]');
      await page.click('[data-action="close-catalog"]');
      await waitSettle(page, settleFrames);
      await page.mouse.move(viewport.width / 2, viewport.height / 2);
      for (let i = 0; i < 10; i += 1) {
        await page.mouse.wheel(0, -320);
        await page.waitForTimeout(60);
      }
      await waitSettle(page, settleFrames);
      const marsShot = path.join(LOG_DIR, '08-mars-zoom12.png');
      await page.screenshot({ path: marsShot });
      screenshots.push(marsShot);
    }

    const webTitle = await page.title();
    await context.close();

    let offTitle = null;
    if (mode === 'full') {
      const offContext = await browser.newContext({ viewport });
      const offPage = await offContext.newPage();
      offPage.on('pageerror', (err) => pageErrors.push(`offline: ${err.message}`));
      offPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(`offline: ${msg.text()}`);
      });
      await offPage.goto(offlineUrl, { waitUntil: 'load' });
      await offPage.waitForSelector('canvas#scene');
      await offPage.click('[data-scale="8"]');
      await waitSettle(offPage, 16);
      await offPage.click('.catalog-toggle');
      await offPage.click('[data-planet="earth"]');
      await offPage.click('[data-action="close-catalog"]');
      await waitSettle(offPage, 24);
      const offlineShot = path.join(LOG_DIR, '08-earth-offline.png');
      await offPage.screenshot({ path: offlineShot });
      screenshots.push(offlineShot);
      offTitle = await offPage.title();
      await offContext.close();
    }

    const result = {
      status: pageErrors.length === 0 && consoleErrors.length === 0 && requestFailures.length === 0 ? 'PASS' : 'FAIL',
      mode,
      durationMs: Date.now() - t0,
      viewport,
      timestamp: new Date().toISOString(),
      server: { pid: process.pid, host: srv.host, family: srv.family, port: srv.port, root: DIST_DIR },
      titles: { web: webTitle, ...(offTitle ? { offline: offTitle } : {}) },
      hashes: {
        sceneJs: sha256(path.join(ROOT, 'src', 'scene.js')),
        solarUpgradesJs: sha256(path.join(ROOT, 'src', 'scene', 'solar-upgrades.js')),
        distIndex: sha256(path.join(DIST_DIR, 'index.html')),
      },
      glbRequests,
      errors: { pageErrors, consoleErrors, requestFailures },
      screenshots,
    };

    fs.writeFileSync(path.join(LOG_DIR, 'result.json'), JSON.stringify(result, null, 2) + '\n', 'utf8');
    process.stdout.write(JSON.stringify(result, null, 2) + '\n');
    if (result.status !== 'PASS') process.exitCode = 1;
  } finally {
    await browser.close();
    srv.server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
