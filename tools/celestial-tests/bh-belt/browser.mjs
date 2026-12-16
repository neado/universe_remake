import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// One browser, disposable profile. The frozen documents must work offline.
export async function exercise(file, kind, run) {
  assert(process.env.OUTPUT, 'Supply a private OUTPUT directory outside Git');
  const out = resolve(process.env.OUTPUT);
  await mkdir(out,{recursive:true});
  const metadata = { kind, sha256:digest(await readFile(file)), errors:[], steps:[] };
  const save = async (name, data) => writeFile(resolve(out,name),JSON.stringify(data,null,2)+'\n');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROMIUM || undefined,
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'] });
  metadata.chromium = browser.version();
  try {
    const open = async (width, height, query='', hasTouch=false) => {
      const page = await browser.newPage({viewport:{width,height},hasTouch,locale:'zh-CN',
        deviceScaleFactor:1,offline:true,reducedMotion:'reduce'});
      page.setDefaultTimeout(90000);
      page.on('pageerror',e=>metadata.errors.push(e.message));
      page.on('crash',()=>metadata.errors.push('page crash'));
      page.on('console',msg=>{ if (msg.type()==='error') metadata.errors.push(msg.text()); });
      await page.goto(pathToFileURL(file).href + query,{waitUntil:'domcontentloaded'});
      return page;
    };
    const record = async (page, step, status, shoot=true) => {
      const entry = { step,...status };
      if (shoot) {
        await page.evaluate(()=>document.fonts.ready.then(()=>true));
        entry.file = step+'.png';
        entry.sha256 = digest(await page.screenshot({path:resolve(out,entry.file),timeout:90000}));
      }
      metadata.steps.push(entry);
      console.log(JSON.stringify(entry));
      return entry;
    };
    await run({open,record,metadata});
    assert.deepEqual(metadata.errors,[]);
    metadata.passed = true;
  } finally {
    await save(kind+'.json',metadata);
    await browser.close();
  }
}
