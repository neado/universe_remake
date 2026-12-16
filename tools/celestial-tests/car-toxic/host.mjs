import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export const sha = async file => digest(await readFile(file));
export async function inspect(file, test, width = 1440, height = 890, touch = false) {
  assert(process.env.OUTPUT, 'Choose a private OUTPUT folder outside the checkout');
  const output = resolve(process.env.OUTPUT);
  await mkdir(output, { recursive: true });
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({
    headless: true, executablePath: process.env.CHROMIUM || undefined,
    args: ['--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: {width, height}, locale: 'zh-CN', hasTouch:touch, reducedMotion: 'reduce' });
    page.setDefaultTimeout(120000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('crash', () => errors.push('page crashed'));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text().slice(0,300)); });
    page.on('requestfailed', e => errors.push(String(e.failure()?.errorText)));
    const shoot = async name => {
      const bytes = await page.screenshot({ path: join(output, name + '.png') });
      console.log(name, digest(bytes));
    };
    console.log('chromium', browser.version(), 'frozen', await sha(file));
    const cdp = await browser.newBrowserCDPSession();
    const {processInfo} = await cdp.send('SystemInfo.getProcessInfo');
    const {gpu} = await cdp.send('SystemInfo.getInfo');
    console.log('pid', processInfo.find(p=>p.type==='browser')?.id, gpu.auxAttributes?.glRenderer);
    await cdp.detach();
    await test(page, pathToFileURL(file).href, shoot);
    assert.deepEqual(errors, []);
  } finally {
    if (errors.length) console.error(errors);
    await browser.close();
  }
}
