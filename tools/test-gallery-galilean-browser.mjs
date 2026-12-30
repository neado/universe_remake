// Local Edge acceptance for the four Galilean exhibits. Run after both builds.
// PLAYWRIGHT_ROOT can point to an existing installation. No downloads.
// --posters regenerates source WebPs, --draft renders fixed cameras only.
// --ice-close adds reproducible wheel zooms on the three Europa sites.
// --ice-grazing also captures both light directions at the two closest stops.
// --ice-limit checks every site at the dolly stop, including colour and a repeat.
// --surface-limit runs all four modes on Io, Europa and Ganymede.
// --lifecycle delays the local bake in a separate browser page. --smoke
// exercises the Moon and Mars through the shared gallery.
// --gpu requests native WebGL and rejects software fallback. Default to
// SwiftShader for reproducible captures on machines without a GPU.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, createReadStream, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { resolve, sep, extname } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_ROOT || 'playwright');
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const outRoot = resolve(process.env.GALLERY_EVIDENCE || resolve(root, 'evidence/galilean-gallery'));
const draft = process.argv.includes('--draft');
const posterOnly = process.argv.includes('--posters');
const lifecycle = process.argv.includes('--lifecycle');
const smoke = process.argv.includes('--smoke');
const gpu = process.argv.includes('--gpu');
const surfaceLimit = process.argv.includes('--surface-limit');
const iceLimit = process.argv.includes('--ice-limit');
const grazing = process.argv.includes('--ice-grazing') || iceLimit;
const iceClose = process.argv.includes('--ice-close') || grazing;
if (iceClose) assert.equal(process.env.GALLERY_MOON, 'europa');
if (surfaceLimit) assert(['io', 'europa', 'ganymede'].includes(process.env.GALLERY_MOON));
if (surfaceLimit || iceClose) assert(!posterOnly && !lifecycle && !smoke);
assert([draft, posterOnly, lifecycle, smoke].filter(Boolean).length <= 1, 'Choose a single test mode');
const mime = { '.html':'text/html; charset=utf-8', '.js':'application/javascript', '.css':'text/css',
  '.json':'application/json', '.png':'image/png', '.webp':'image/webp', '.glb':'model/gltf-binary', '.svg':'image/svg+xml' };
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  if (pathname === '/favicon.ico') return res.writeHead(204).end();
  const file = resolve(dist, '.' + decodeURIComponent(pathname) + (pathname.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(dist + sep) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream');
  createReadStream(file).pipe(res);
});
await new Promise((done, fail) => server.once('error', fail).listen(0, '127.0.0.1', done));
const address = server.address();
const base = 'http://127.0.0.1:' + address.port + '/gallery/';
const names = {io:'木卫一', europa:'木卫二', ganymede:'木卫三', callisto:'木卫四'};
const targets = {
  io: ['佩莱沉积环', '皮兰暗色沉积', '背面'],
  europa: ['西侧混沌冰原', '东侧碎冰区', '背面混沌冰原'],
  ganymede: ['亮纹沟槽', '古老暗地', '射纹撞击坑', '明暗交界'],
  callisto: ['瓦尔哈拉中央亮区', '瓦尔哈拉环带', '撞击坑群'],
};
const desktop = { width: 1399, height: 860 };
const narrow = { width: 430, height: 900 };

async function visit(browser, id) {
  const key = 'sol-' + id;
  const out = resolve(outRoot, smoke ? 'regression' : id + '-gallery');
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: desktop, hasTouch: true });
  // Count actual WebGL submissions on the exhibit's canvas, including
  // postprocessing, without depending on any production debug globals.
  await page.addInitScript(holdAtlas => {
    if (!location.pathname.startsWith('/gallery/')) return;
    window.stageDraws = 0;
    if (holdAtlas) {
      // Simulate a slow CPU without editing either bundled module. Hold
      // just the scheduled first bake, not animation, browser or HUD timers.
      const timers = [];
      const timeout = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (ms === 16 && /\/chunks\/(?:ganymede|callisto-globe)-/.test(new Error().stack)) {
          timers.push(() => fn(...args));
          return -timers.length;
        }
        return timeout(fn, ms, ...args);
      };
      window.resumeBake = () => {
        const pending = timers.splice(0);
        pending.forEach(run => run());
        return pending.length;
      };
    }
    for (const method of ['drawArrays', 'drawElements']) {
      const proto = WebGL2RenderingContext.prototype;
      const original = proto[method];
      proto[method] = function (...args) {
        if (this.canvas.parentElement?.id === 'stage-canvas-wrap') window.stageDraws++;
        return original.apply(this, args);
      };
    }
  }, lifecycle);
  const proof = { id, base, server: { pid: process.pid, command: process.argv, address, dist },
    browser: browser.version(), errors: [], frames: [], checks: {}, build: {} };
  const checks = proof.checks;
  const report = posterOnly ? 'poster-result.json' : lifecycle ? 'lifecycle.json' : smoke ? 'smoke.json' :
    draft ? 'draft-result.json' : 'browser-result.json';
  for (const name of ['gallery/index.html', 'gallery/gallery.js', 'gallery/gallery.css', 'gallery/manifest.json', 'app.js']) {
    if (existsSync(resolve(dist, name))) proof.build[name] = sha(readFileSync(resolve(dist, name)));
  }
  page.on('pageerror', error => proof.errors.push(error.message));
  page.on('console', m => { if (m.type() === 'error') proof.errors.push(m.text()); });
  page.on('requestfailed', r => proof.errors.push([r.url(), r.failure()?.errorText]));
  page.on('response', r => {
    if (r.status() >= 400) proof.errors.push([r.url(), r.status()]);
    const name = new URL(r.url()).pathname.slice(1);
    // Old chunk versions can coexist on disk. Record only the actual imports.
    if (/^gallery\/chunks\/[\w.-]+\.js$/.test(name) && r.ok() && !proof.build[name]) {
      proof.build[name] = sha(readFileSync(resolve(dist, name)));
    }
  });
  const stage = page.locator('#stage-overlay');
  const mode = async name => {
    const button = page.locator('[data-obs-mode="' + name + '"]');
    await button.click();
    assert(await button.evaluate(el => el.classList.contains('is-active')));
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-obs-mode][aria-pressed=true]').count(), 1);
  };
  const visible = async () => {
    await page.waitForSelector('#stage-overlay[data-galilean-view=ready]:visible');
    checks.renderer ??= await page.locator('#stage-canvas-wrap canvas').evaluate(canvas => {
      const gl = canvas.getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    });
    assert.equal(new URL(page.url()).hash, '#observer=' + key);
    assert.match(await page.locator('#stage-title').textContent(), new RegExp(id, 'i'));
    assert.equal(await page.locator('[data-obs-mode]:visible').count(), 4);
    assert(await page.locator('[data-obs-mode=natural].is-active').isVisible());
    assert(await page.locator('#stage-loading').isHidden());
    assert(await page.locator('#stage-jump-alt').isHidden());
    assert(await page.locator('#ctrl-wallpaper').isEnabled());
  };
  async function capture(name) {
    await page.mouse.move(320, 260);
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
    const file = name + '.png';
    const bytes = await page.screenshot({ path: resolve(out, file) });
    const readout = await page.evaluate(() => document.querySelector('#stage-telemetry, [data-ice-observation] [role=status]')?.textContent);
    proof.frames.push({ file, sha256: sha(bytes), viewport: page.viewportSize(), route: new URL(page.url()).hash, readout });
    console.log(key, name, proof.frames.at(-1).readout);
  }
  const site = async i => {
    await page.getByLabel('跳转地标').selectOption(String(i));
    const label = targets[id][i-1];
    await page.locator('#stage-telemetry').getByText(label, { exact: false }).waitFor({ timeout: 4000 });
  };
  const drawCount = () => page.evaluate(() => window.stageDraws);
  async function inspectSurfaceCloseups() {
    const canvas = page.locator('#stage-canvas-wrap canvas');
    const zoom = [];
    checks[id === 'europa' ? 'iceZoom' : 'surfaceZoom'] = zoom;
    const captureLight = async (light, file) => {
      await mode(light);
      await capture(file);
      await mode('natural');
    };
    const pushIn = async (name, delta, atStop = false) => {
      await page.mouse.move(700, 430);
      const before = await drawCount();
      // OrbitControls emits no change event beyond minDistance. In that
      // case wait for the wheel input itself and verify the unchanged frame.
      if (atStop) await canvas.evaluate(el => {
        window.limitWheel = null;
        el.addEventListener('wheel', e => { window.limitWheel = e.deltaY; }, {once:true});
      });
      await page.mouse.wheel(0, delta);
      if (atStop) await page.waitForFunction(d => window.limitWheel === d, delta, {timeout:4000});
      else await page.waitForFunction(n => window.stageDraws > n, before);
      await capture(name);
      const pixels = await canvas.evaluate(el => [el.width, el.height]);
      assert.deepEqual(pixels, [desktop.width, desktop.height]);
      zoom.push({name, delta, pixels});
    };
    for (let i = 1; i <= targets[id].length; i++) {
      await page.locator('#ctrl-reset').click();
      await site(i);
      await pushIn('close-' + i, -1900);
      if (id === 'ganymede' && (i === 1 || i === 4)) {
        for (const light of ['left', 'right', 'albedo']) await captureLight(light, 'close-' + light + '-' + i);
      }
      await pushIn('deep-' + i, -1650);
      if (i === 1) {
        await mode('left');
        await capture('deep-left');
        await mode('albedo');
        await capture('deep-albedo');
        await mode('natural');
      }
      if (grazing || surfaceLimit) {
        if (i !== 1) await captureLight('left', 'deep-left-' + i);
        await captureLight('right', 'deep-right-' + i);
        await pushIn('deepest-' + i, -1600);
        for (const light of ['left', 'right']) await captureLight(light, 'macro-' + light + '-' + i);
        if (surfaceLimit || i === 3) await captureLight('albedo', 'macro-albedo-' + i);
        if (surfaceLimit || iceLimit || i === 3) {
          await pushIn('limit-' + i, -900);
          for (const light of ['left', 'right']) await captureLight(light, 'limit-' + light + '-' + i);
          if (surfaceLimit || iceLimit) {
            await captureLight('albedo', 'limit-albedo-' + i);
            await pushIn('limit-repeat-' + i, -400, true);
            const first = proof.frames.find(f => f.file === 'limit-' + i + '.png');
            assert.equal(proof.frames.at(-1).sha256, first.sha256, 'Expected camera stop at site ' + i);
          }
        }
      } else if (i === 3) await pushIn('deepest-3', -1600);
    }
    await page.locator('#ctrl-reset').click();
    await site(1);
    await pushIn('close-repeat', -1900);
  }
  async function idleDraws() {
    const initial = await drawCount();
    await page.evaluate(() => new Promise(done => {
      let ticks = 0;
      function tick() {
        if (++ticks === 16) done();
        else requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }));
    return (await drawCount()) - initial;
  }
  async function inspectControls() {
    const initial = await drawCount();
    assert(initial > 0);
    checks.idleDrawsIn16Frames = await idleDraws();
    assert.equal(checks.idleDrawsIn16Frames, 0);
    await page.mouse.move(680, 405);
    await page.mouse.down();
    await page.mouse.move(825, 340, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(450);
    await capture('global-dragged');
    assert(await drawCount() > initial);
    await page.mouse.wheel(0, -360);
    await page.waitForTimeout(230);
    await capture('global-zoomed');
    await page.locator('#ctrl-reset').click();
    await capture('global-reset');
    await page.locator('[data-light=solar]').click();
    await capture('global-solar');
    await page.locator('[data-light=museum]').click();
  }
  async function keepHud() {
    await page.locator('#hud-switch').click();
    await page.locator('#hud-options [data-level=full]').click();
  }
  async function inspectLifecycle() {
    await page.setViewportSize({width:820, height:620});
    checks.posterBlocked = await page.evaluate(async k => {
      try { await window.__galleryCaptureObserver(k, 320, 200); return false; }
      catch (err) { return err.message.includes('procedural atlas missing'); }
    }, key);
    assert(checks.posterBlocked);
    assert.equal(await page.evaluate(() => window.resumeBake()), 1);
    const card = page.locator('[data-open-observer]').filter({hasText:key});
    await card.click();
    await keepHud();
    await page.waitForSelector('#stage-overlay[data-galilean-view=preview]:visible');
    assert(await page.locator('#ctrl-wallpaper').isDisabled());
    assert(await page.locator('#stage-mode-group').isHidden());
    assert.match(await page.locator('#stage-title').textContent(), /程序预览/);
    await capture('delayed-preview');
    assert.equal(await page.evaluate(() => window.resumeBake()), 1);
    await visible();
    await capture('delayed-ready');
    checks.recovered = true;
    const exported = page.waitForEvent('download');
    await page.locator('#ctrl-wallpaper').click();
    const file = await exported;
    assert.equal(file.suggestedFilename(), 'atlas-drift-' + key + '.png');
    const png = readFileSync(await file.path());
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    checks.exported = { size: [png.readUInt32BE(16), png.readUInt32BE(20)], bytes: png.length };
    assert.deepEqual(checks.exported.size, [820, 620]);
    assert(png.length > 15000);
    await page.locator('#ctrl-autorotate').click();
    checks.autoRotationDraws = await idleDraws();
    assert(checks.autoRotationDraws > 0);
    await page.locator('#ctrl-reset').click();
    await page.locator('#stage-close').click();
    checks.closedDrawsIn16Frames = await idleDraws();
    assert.equal(checks.closedDrawsIn16Frames, 0);
  }
  async function inspectEarlierExhibits() {
    const names = {moon:'月球', mars:'火星'};
    checks.exhibits = [];
    for (const [slug, label] of Object.entries(names)) {
      const code = 'sol-' + slug;
      await page.locator('[data-open-observer]').filter({hasText:code}).click();
      await page.locator('#stage-loading').waitFor({state:'hidden', timeout:60000});
      if (!checks.exhibits.length) await keepHud();
      assert.equal(new URL(page.url()).hash, '#observer=' + code);
      assert.match(await page.locator('#stage-title').textContent(), new RegExp(label));
      assert(await page.locator('#ctrl-wallpaper').isEnabled());
      assert.equal(await stage.getAttribute('data-galilean-view'), null);
      await capture(slug + '-global');
      const modes = page.locator('[data-obs-mode]:visible');
      const count = await modes.count();
      assert.equal(count, 4);
      await mode(slug === 'moon' ? 'natural' : 'measured');
      if (slug === 'mars') await page.getByLabel('跳转地标').selectOption('1');
      await capture(slug + '-control');
      await page.locator('#ctrl-reset').click();
      await page.locator('#stage-close').click();
      assert(await stage.isHidden());
      checks.exhibits.push({slug, modes:count, closed:true});
    }
  }
  async function inspectReturn() {
    const forward = id === 'io' || id === 'ganymede';
    const other = {io:'europa', europa:'io', ganymede:'callisto', callisto:'ganymede'}[id];
    await page.locator('[data-light=lunar]').click();
    await page.locator(forward ? '#stage-next' : '#stage-prev').click();
    await page.waitForSelector('#stage-overlay[data-galilean-view=ready]:visible');
    assert.equal(new URL(page.url()).hash, '#observer=sol-' + other);
    assert(await page.locator('[data-light=museum].is-active').isVisible());
    await page.locator(forward ? '#stage-prev' : '#stage-next').click();
    await visible();
    checks.neighbour = other;
    checks.phone = [];
    for (const viewport of [{width:360,height:800}, narrow]) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(250);
      const bounds = await page.evaluate(() => {
        const bar = document.querySelector('.stage-controls');
        const nodes = [...bar.querySelectorAll('button, select')].filter(b => b.getClientRects().length);
        const clipped = nodes.filter(b => {
          const r = b.getBoundingClientRect();
          const a = bar.getBoundingClientRect();
          return r.left < a.left - 1 || r.right > a.right + 1 || r.top < a.top - 1 || r.bottom > a.bottom + 1
            || r.width < 44 || r.height < 44 || b.scrollWidth > b.clientWidth + 1;
        }).map(b => b.id || b.getAttribute('aria-label') || b.textContent);
        return { width: document.documentElement.scrollWidth, controls: nodes.length, clipped };
      });
      checks.phone.push(bounds);
      assert.equal(bounds.width, viewport.width);
      assert.equal(bounds.controls, 14);
      assert.deepEqual(bounds.clipped, []);
    }
    await capture('narrow-viewport');
    await page.locator('[data-obs-mode=left]').tap();
    assert(await page.locator('[data-obs-mode=left].is-active').isVisible());
    await page.locator('#stage-close').tap();
    assert(await stage.isHidden());
    checks.closedDrawsIn16Frames = await idleDraws();
    assert.equal(checks.closedDrawsIn16Frames, 0);
    await page.setViewportSize(desktop);
    await page.goto(base + '#observer=' + key);
    await visible();
    const jump = page.locator('#stage-jump');
    const url = new URL(await jump.getAttribute('href'), base);
    const route = JSON.parse(decodeURIComponent(url.hash.slice('#atlas='.length)));
    assert.deepEqual([route[3], route[5]], ['jupiter', id]);
    await jump.click();
    await page.waitForSelector('#app.solar-mode');
    assert.match(await page.title(), /ATLAS DRIFT/);
    // Restoring a link keeps the catalog closed. Rows are only refreshed
    // by updateInterface when the list opens. Never click a moon to select it.
    const expected = names[id];
    await page.locator('#objective').filter({hasText: '已选中' + expected}).waitFor({state:'attached'});
    const catalog = page.locator('.catalog-toggle');
    if (await catalog.isVisible()) await catalog.click();
    const selected = page.locator('[data-moon="' + id + '"][aria-pressed=true]');
    await selected.waitFor({ state:'visible' });
    checks.atlas = await page.locator('#location').textContent();
    assert(checks.atlas.includes(expected));
    await page.locator('[data-action="close-catalog"]').click();
    await page.mouse.move(20, 20);
    await page.locator('#map-scenes').click();
    await page.locator('[data-view=orbit]').press('Enter');
    const panel = page.locator('[data-ice-observation="' + id + '"]');
    await panel.waitFor({ state:'visible', timeout:45000 });
    const bands = id === 'europa' ? 4 : 5;
    assert.equal(await panel.locator('button').count(), bands);
    await page.waitForTimeout(2800);
    await capture('near-orbit');
    const band = panel.locator('button').nth(bands - 1);
    await band.press('Enter');
    assert.equal(await band.getAttribute('aria-pressed'), 'true');
    await capture(id === 'europa' ? 'orbit-albedo' : id === 'io' ? 'orbit-thermal' : 'orbit-traces');
    await page.mouse.move(20, 20);
    await page.locator('#map-scenes').click();
    await page.locator('[data-view=solar]').press('Enter');
    await panel.waitFor({ state:'detached' });
    checks.returnedToSolar = await page.locator('#app.solar-mode').isVisible();
    assert(checks.returnedToSolar);
  }
  try {
    await page.goto(base);
    assert.match(await page.title(), /万象资产展厅/);
    await page.waitForFunction(() => document.querySelector('#stat-observers')?.textContent.match(/\d/));
    await page.locator('[data-tab=observers]').click();
    await page.waitForSelector('[data-open-observer]');
    if (smoke) await inspectEarlierExhibits();
    else if (lifecycle) await inspectLifecycle();
    else if (posterOnly) {
      const data = await page.evaluate(k => window.__galleryCaptureObserver(k,960,600), key);
      assert.match(data, /^data:image\/webp;base64,/);
      const bytes = Buffer.from(data.split(',')[1], 'base64');
      assert(bytes.length > 5000 && !proof.errors.length);
      writeFileSync(resolve(root,'assets/observer-posters',key+'.webp'), bytes);
      checks.poster = { sha256: sha(bytes), bytes: bytes.length };
    } else {
      const card = page.locator('[data-open-observer]').filter({ hasText: key });
      if (!draft) {
        await page.locator('[data-obs-scope=all-3d]').click();
        const poster = card.locator('img');
        await poster.scrollIntoViewIfNeeded();
        checks.posterWidth = await poster.evaluate(async img => { await img.decode(); return img.naturalWidth; });
        assert.equal(checks.posterWidth, 960);
        const posterPath = 'observer-posters/' + key + '.webp';
        const posterBytes = readFileSync(resolve(root, 'assets', posterPath));
        assert.deepEqual(readFileSync(resolve(dist, 'gallery', posterPath)), posterBytes);
        proof.build['gallery/' + posterPath] = sha(posterBytes);
        await page.locator('[data-obs-scope=curated]').click();
      }
      await card.click();
      await page.waitForSelector('#stage-overlay[data-galilean-view=ready]:visible');
      await keepHud();
      await visible();
      await capture('global-natural');
      if (!draft) await inspectControls();
      for (let i = 1; i <= targets[id].length; i++) {
        await site(i);
        await capture('site-' + i);
      }
      await site(id === 'ganymede' ? 4 : 1);
      await mode('albedo');
      await capture({io:'pele-albedo', europa:'chaos-albedo',
        callisto:'valhalla-core-albedo', ganymede:'boundary-albedo'}[id]);
      await site(id === 'callisto' ? 2 : 1);
      for (const side of ['left', 'right']) {
        await mode(side);
        await capture({io:'pele-', europa:'chaos-', callisto:'valhalla-ring-', ganymede:'grooves-'}[id] + side);
      }
      await mode('natural');
      if (iceClose || surfaceLimit) await inspectSurfaceCloseups();
      await page.locator('#ctrl-reset').click();
      if (!draft) await inspectReturn();
      else await page.locator('#stage-close').click();
    }
    assert.deepEqual(proof.errors, []);
    proof.pass = true;
  } catch (e) {
    proof.pass = false;
    proof.failure = e.stack;
    await page.screenshot({ path: resolve(out, 'failure.png') }).catch(() => {});
    throw e;
  } finally {
    writeFileSync(resolve(out,report), JSON.stringify(proof,null,2));
    console.log(key, proof.pass, proof.errors, checks);
    await page.close();
  }
}

let browser;
try {
  browser = await chromium.launch({channel:'msedge', headless:true,
    args:gpu ? ['--enable-gpu', '--enable-webgl', '--disable-software-rasterizer'] :
      ['--use-gl=angle','--use-angle=swiftshader-webgl','--enable-unsafe-swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
  if (gpu) {
    const probe = await browser.newPage();
    const renderer = await probe.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    });
    await probe.close();
    console.log({ renderer });
    assert(renderer && !/swiftshader|llvmpipe|basic render|software|warp/i.test(renderer), 'Native WebGL2 unavailable');
  }
  const only = process.env.GALLERY_MOON;
  if (only) assert(Object.hasOwn(targets, only), 'Invalid GALLERY_MOON');
  const inner = process.argv.includes('--inner');
  const outer = process.argv.includes('--outer') || lifecycle;
  assert(!(inner && outer), 'Choose one group');
  const group = inner ? ['io', 'europa'] : outer ? ['ganymede', 'callisto'] : Object.keys(targets);
  if (only) assert(group.includes(only), 'Incompatible moon and test group');
  for (const id of smoke ? ['smoke'] : only ? [only] : group) await visit(browser, id);
} finally {
  await browser?.close();
  server.close();
}
