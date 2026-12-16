import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

export const sha256 = async path => createHash('sha256').update(await readFile(path)).digest('hex');
export async function openPage() {
  const options = { headless: true };
  if (process.env.CHROMIUM) options.executablePath = process.env.CHROMIUM;
  if (process.env.USE_SPARTICUZ) {
    const dist = (await import(require.resolve('@sparticuz/chromium'))).default;
    options.executablePath = await dist.executablePath();
    options.args = dist.args;
  }
  const browser = await chromium.launch(options);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN', hasTouch: true });
  const errors = [];
  page.on('pageerror', err => errors.push(String(err)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('requestfailed', request => errors.push(request.failure()?.errorText));
  page.setDefaultTimeout(90000);
  return { browser, page, errors };
}
