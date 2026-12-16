import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

// Playwright is a test runner supplied outside the game's package manifest.
export const evidence = resolve('docs/celestial/vegad-ii/evidence');
export const out = process.env.VEGAD2_OUT || evidence;
export async function session(fn, native = false) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({
    executablePath: process.env.BROWSER_EXECUTABLE || undefined, headless: true,
    args: native ? ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader',
      '--disable-dev-shm-usage','--disable-background-networking'] : ['--disable-dev-shm-usage', '--disable-gpu-watchdog', '--in-process-gpu', '--use-gl=angle', '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  try {
    await mkdir(out, {recursive: true});
    const page = await browser.newPage({
      viewport: native ? {width:1000,height:650} : {width:1280,height:800}, deviceScaleFactor: 1,
      locale: 'zh-CN', reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(90000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => {
      if (m.type()==='error' || /VALIDATE_STATUS|shader error/i.test(m.text())) errors.push(m.text());
    });
    await fn(page, errors, browser.version());
  } finally { await browser.close(); }
}
