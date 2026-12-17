// Optional Playwright is provided by the test host, not a gameplay dependency.
import { createRequire } from 'node:module';
import { mkdir, readFile, realpath } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const types = { '.js':'text/javascript', '.html':'text/html', '.css':'text/css',
  '.png':'image/png', '.jpg':'image/jpeg', '.json':'application/json' };

export async function run(root, exercise) {
  assert(process.env.OUTPUT, 'Supply a private OUTPUT directory outside the checkout');
  const output = resolve(process.env.OUTPUT);
  await mkdir(output, { recursive:true });
  const base = await realpath(root);
  const server = createServer(async (request, response) => {
    try {
      if (request.method !== 'GET') throw new Error();
      const path = new URL(request.url, 'http://localhost').pathname;
      if (path.includes('/.')) throw new Error();
      const file = await realpath(resolve(base, '.' + path));
      if (!file.startsWith(base + sep)) throw new Error();
      const bytes = await readFile(file);
      response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream',
        'Cache-Control':'no-store' });
      response.end(bytes);
    } catch { response.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({
      headless:true, executablePath:process.env.CHROMIUM || undefined,
      args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'],
    });
    const errors = [];
    browser.on('disconnected', () => console.log('closed'));
    const open = async (width, height, touch = false) => {
      const page = await browser.newPage({ viewport:{width,height}, deviceScaleFactor:1,
        hasTouch:touch, reducedMotion:'reduce', locale:'zh-CN' });
      page.setDefaultTimeout(90000);
      page.on('pageerror', err => errors.push(err.message));
      page.on('crash', () => errors.push('browser crash'));
      page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure().errorText));
      page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
      return page;
    };
    console.log(JSON.stringify({browser:browser.version(),pid:process.pid,url}));
    await exercise({url,output,open,errors,version:browser.version()});
    assert.deepEqual(errors, []);
  } finally {
    await browser?.close(); server.close();
  }
}
