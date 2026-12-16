import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { once } from 'node:events';

const { chromium } = createRequire(import.meta.url)('playwright');
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');

export async function testInBrowser(root, run, viewport = { width: 1360, height: 840 }) {
  // Serve only an isolated build directory, never the repository or a user's profile.
  const dir = resolve(root);
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
    '.mjs': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json' };
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const file = resolve(dir, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(dir + sep) || req.method !== 'GET') throw Error('outside static root');
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const rootUrl = 'http://127.0.0.1:' + server.address().port;
  const out = process.env.LYRA_OUTPUT;
  let browser;
  try {
    if (!out) throw Error('Set LYRA_OUTPUT to an independent scratch directory');
    await mkdir(out, { recursive: true });
    browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_BIN,
      args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
    const ctx = await browser.newContext({ viewport, locale: 'zh-CN', deviceScaleFactor: 1, hasTouch: true });
    const page = await ctx.newPage();
    page.setDefaultTimeout(60000);
    const errors = [], failures = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', req => failures.push([req.url().replace(rootUrl, ''), req.failure()?.errorText]));
    page.on('response', res => { if (!res.ok()) failures.push([res.url().replace(rootUrl, ''), res.status()]); });
    const info = { browser: browser.version(), viewport, errors, failures };
    try {
      await page.goto(rootUrl, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready);
      await run({ page, out, info });
    } catch (e) {
      console.error(info, await page.title().catch(() => 'no document'));
      await page.screenshot({ path: resolve(out, 'diagnostic.png'), timeout: 8000 }).catch(() => {});
      throw e;
    }
    return info;
  } finally {
    await browser?.close();
    server.close();
  }
}
