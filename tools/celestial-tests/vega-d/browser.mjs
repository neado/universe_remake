import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import { join, sep, extname } from 'node:path';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function withPage(dir, run, allowed = () => true) {
  const root = await realpath(dir);
  const server = createServer(async (req, res) => {
    try {
      const file = new URL(req.url, 'http://localhost').pathname;
      if (file === '/favicon.ico') { res.writeHead(204).end(); return; }
      if (req.method !== 'GET' || !allowed(file)) throw new Error('Not allowed');
      const abs = await realpath(join(root, file));
      if (!abs.startsWith(root + sep)) throw new Error('Outside root');
      const bytes = await readFile(abs);
      const type = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript',
        '.css':'text/css', '.png':'image/png', '.svg':'image/svg+xml', '.webp':'image/webp' }[extname(abs)];
      res.writeHead(200, { 'Content-Type': type ? type+'; charset=utf-8' : 'application/octet-stream',
        'Cache-Control':'no-store' }).end(bytes);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve, reject) => server.once('error',reject).listen(0,'127.0.0.1', resolve));
  let browser;
  try {
    const url = 'http://127.0.0.1:' + server.address().port;
    browser = await chromium.launch({
      executablePath: process.env.VEGA_CHROME || undefined, headless:true,
      args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking'],
    });
    const page = await browser.newPage({ viewport:{ width:1440, height:900 }, locale:'zh-CN' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', req => errors.push(req.url() + ' ' + req.failure()?.errorText));
    page.setDefaultTimeout(30000);
    const report = await run(page, url, errors, browser);
    if (errors.length) throw new Error(errors.join('\n'));
    return report;
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}
