import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
export const sha = data => createHash('sha256').update(data).digest('hex');

// Only serve one frozen HTML at a time. Never attach to an existing browser.
export async function inspect(file, out, run) {
  await mkdir(out, { recursive: true });
  const html = await readFile(file);
  const server = createServer((req,res) => {
    if (req.url.split('?')[0] === '/') {
      res.writeHead(200, { 'Content-Type':'text/html; charset=utf-8' }).end(html);
    } else res.writeHead(204).end();
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless:true, executablePath:process.env.CHROMIUM || undefined,
      args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
        '--disable-dev-shm-usage','--disable-background-networking'] });
    const page = await browser.newPage({ viewport:{ width:1440,height:900 },locale:'zh-CN' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => errors.push(r.url().slice(0,100) + ' ' + r.failure()?.errorText));
    page.setDefaultTimeout(60000);
    console.log(JSON.stringify({sha:sha(html), chromium:browser.version()}));
    const snap = async name => {
      const png = await page.screenshot({ path:join(out,name + '.png'), type:'png' });
      console.log(sha(png), name + '.png');
    };
    try {
      await run(page, 'http://127.0.0.1:' + server.address().port + '/',snap);
    } catch (e) {
      console.error(errors);
      await snap('debug');
      throw e;
    }
    if (errors.length) throw Error(errors.join('\n'));
  } finally {
    await browser?.close();
    server.closeAllConnections();
    server.close();
  }
}
