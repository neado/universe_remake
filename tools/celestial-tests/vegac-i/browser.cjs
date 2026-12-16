const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const { readFileSync, realpathSync, statSync, createReadStream } = require('node:fs');
const { createServer } = require('node:http');
const { resolve, sep, extname } = require('node:path');
const { once } = require('node:events');
const assert = require('node:assert/strict');

const digest = data => createHash('sha256').update(data).digest('hex');
const fileHash = path => digest(readFileSync(path));

async function run(root, viewport, fn) {
  const dir = realpathSync(root);
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html',
    '.wasm': 'application/wasm', '.png': 'image/png', '.json': 'application/json' };
  const http = createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const file = realpathSync(resolve(dir, '.' + decodeURIComponent(url.pathname)));
      if (req.method !== 'GET' || !file.startsWith(dir + sep) || !statSync(file).isFile()) throw Error();
      res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
      createReadStream(file).pipe(res);
    } catch { res.writeHead(404).end(); }
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const origin = 'http://127.0.0.1:' + http.address().port;
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME || undefined, headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage({ viewport, locale: 'zh-CN', deviceScaleFactor: 1, reducedMotion: 'reduce' });
    page.setDefaultTimeout(120000);
    const meta = { browser: browser.version(), viewport, errors: [], warnings: [] };
    page.on('pageerror', e => meta.errors.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error') meta.errors.push(m.text());
      if (m.type() === 'warning') meta.warnings.push(m.text());
    });
    page.on('requestfailed', req => meta.errors.push(new URL(req.url()).pathname + ' ' + req.failure()?.errorText));
    await fn(page, origin, meta);
    assert.deepEqual(meta.errors, []);
  } finally {
    await browser?.close();
    http.close();
  }
}

module.exports = { digest, fileHash, run };
