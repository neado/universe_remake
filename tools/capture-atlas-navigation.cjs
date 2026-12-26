// Run after tools/build-explore.mjs. Use a fresh evidence directory for each run.
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

const [,, file, folder] = process.argv;
assert(file && folder, 'node tools/capture-atlas-navigation.cjs <explore-html> <new-dir>');
fs.mkdirSync(folder, { recursive:false });
const url = pathToFileURL(path.resolve(file));
url.searchParams.set('atlasTarget', 'body:kepler-oceanica:kep-22b');
const report = {
  sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),
  systems:[], phases:[], errors:[], warnings:[], passed:false,
};

async function check(page) {
  const { STAR_SYSTEMS } = await import('../src/explore/explore-systems-catalog.js');
  const { atlasSystemId } = await import('../src/data/explore-route-registry.js');
  const wait = (fn, arg) => page.waitForFunction(fn, arg, { timeout:60000, polling:120 });
  const click = selector => page.locator(selector).click({ timeout:18000 });
  const press = key => page.keyboard.press(key);
  const shot = name => page.screenshot({ path:path.join(folder, name+'.jpg'), quality:88 });
  const api = () => page.evaluate(() => window.__ATLAS_EXPLORE__.getSessionStatus());
  const system = id => wait(expected => {
    const s = window.__ATLAS_EXPLORE__.getSessionStatus();
    return s.active && s.sameRenderer && s.scale === 7 && s.atlasSystem === expected;
  }, atlasSystemId(id));
  async function pilot() {
    await page.keyboard.down('w');
    try {
      await wait(() => {
        const x = window.__ATLAS_EXPLORE__;
        return !x.getSessionStatus().active && x.getStatus().cameraMode === 'chase';
      });
    } finally { await page.keyboard.up('w'); }
  }
  page.on('pageerror', e => report.errors.push(e.message));
  page.on('console', m => {
    const message = m.text().slice(0,500);
    if (m.type() === 'error' || /GL_INVALID_|CONTEXT_LOST_WEBGL/.test(message)) report.errors.push(message);
    else if (m.type() === 'warning' && report.warnings.length < 10) report.warnings.push(message);
  });
  await page.addInitScript(() => {
    window.contextLoss = 0;
    addEventListener('webglcontextlost', () => window.contextLoss++, true);
  });
  await page.goto(url.href, { waitUntil:'domcontentloaded', timeout:90000 });
  report.title = await page.title();
  assert.match(report.title,/ATLAS DRIFT.*星舰探索/);
  await wait(() => window.__ATLAS_EXPLORE__ && document.querySelector('#atlas-boot-veil.is-done'));
  await system('kepler-oceanica');
  assert.equal((await api()).body,'kep-22b');
  await shot('kepler');

  const list = '#atlas-navigation-list';
  await press('/');
  await click('[data-map-list="flight"]');
  const ids = await page.locator(list+' [data-sys-id]').evaluateAll(rows => rows.map(el=>el.dataset.sysId));
  assert.deepEqual(ids.sort(),['homeport-interior',...STAR_SYSTEMS.map(s=>s.id)].sort());
  await shot('directory');
  await press('Escape');
  assert(await page.locator('#atlas-navigation-drawer').isHidden());
  assert((await api()).active);
  for (const {id} of STAR_SYSTEMS) {
    await click('#session-navigation');
    await click(list+' [data-sys-id="'+id+'"] + .map-chart');
    await system(id);
    await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    report.systems.push((await api()).atlasSystem);
  }
  await press('3');
  await wait(() => window.__ATLAS_EXPLORE__.getSessionStatus().scale === 5);
  await press('2');
  await system(STAR_SYSTEMS.at(-1).id);
  await click('#session-navigation');
  await click(list+' [data-sys-id="kepler-oceanica"] + .map-chart');
  await system('kepler-oceanica');
  await pilot();
  await press('m');
  await page.locator('#starmap-drawer[open]').waitFor();
  await press('/');
  await wait(() => document.activeElement.id === 'chart-query');
  assert(await page.locator('#atlas-navigation-drawer').isHidden());
  await press('Escape');
  await page.locator('#starmap-drawer[open]').waitFor({state:'hidden'});
  await press('/');
  await page.locator('#atlas-navigation-query').fill('gargantua');
  await click(list+' [data-sys-id="gargantua-bh"]');

  await wait(() => window.__ATLAS_EXPLORE__.getStatus().warpState !== 'idle');
  const deadline = Date.now()+130000;
  while (Date.now() < deadline) {
    const state = await page.evaluate(() => {
      const x = window.__ATLAS_EXPLORE__, s = x.getStatus();
      return { phase:s.warpScaleCinema?.phase, system:s.systemId, warp:s.warpState, active:x.getSessionStatus().active };
    });
    if (state.phase && report.phases.at(-1) !== state.phase) report.phases.push(state.phase);
    if (state.system === 'gargantua-bh' && state.warp === 'idle' && state.active) break;
    await page.waitForTimeout(140);
  }
  assert(report.phases.includes('galaxy-overview') && report.phases.includes('target-lock'));
  await system('gargantua-bh');
  assert.equal((await api()).system,'gargantua-bh');
  await shot('arrival');
  await pilot();
  await shot('takeover');
  report.contextLoss = await page.evaluate(() => window.contextLoss);
  assert.equal(report.contextLoss,0);
  assert.deepEqual(report.errors,[]);
}

(async () => {
  let browser, page;
  try {
    browser = await chromium.launch({
      headless:true, executablePath:process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
      args:['--use-angle=d3d11','--disable-breakpad','--disable-crashpad'],
    });
    page = await browser.newPage({ viewport:{width:1440,height:810} });
    await check(page);
    report.passed = true;
  } catch (error) {
    report.failure = String(error.stack || error);
    await page?.screenshot({path:path.join(folder,'stop.jpg'),timeout:5000}).catch(()=>{});
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
    await browser?.close();
  }
})();
