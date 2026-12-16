// Playwright is a test-only dependency. Use a fresh user-data-dir per run.
const { chromium } = require('playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');

async function observe(root, run) {
  const src = fs.realpathSync(root);
  const errors = [], warnings = [];
  const server = http.createServer((req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1/').pathname);
      const file = fs.realpathSync(path.resolve(src, '.' + pathname));
      if (!file.startsWith(src+path.sep) || req.method !== 'GET' || !fs.statSync(file).isFile()) throw Error();
      const mime = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript',
        '.css':'text/css', '.png':'image/png', '.json':'application/json', '.wasm':'application/wasm' };
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] ?? 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:'+server.address().port;
  let browser;
  try {
    const executablePath = process.env.CHROME;
    browser = await chromium.launch(executablePath ? {
      executablePath,
      headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],
    } : {headless:true});
    const page = await browser.newPage({ viewport: {width: 1360, height: 820}, deviceScaleFactor:1, locale:'zh-CN', reducedMotion:'reduce' });
    page.setDefaultTimeout(120_000);
    page.on('pageerror', e => errors.push(String(e)));
    page.on('requestfailed', r => errors.push(new URL(r.url()).pathname + ': ' + r.failure()?.errorText));
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text());
      if (m.type() === 'warning') warnings.push(m.text());
    });
    const meta = { browser: browser.version(), viewport: page.viewportSize(), errors, warnings };
    await run(page, base, meta);
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close();
    server.close();
  }
}

module.exports = { observe, sha256 };
