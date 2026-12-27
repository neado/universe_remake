const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto');
const {
  pathToFileURL
} = require('node:url');
// Run from the project root after building the standalone page.
// PLAYWRIGHT_PACKAGE and BROWSER_PATH may point to an existing local installation.
const {
  chromium
} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');
const executablePath = process.env.BROWSER_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const src = path.resolve('dist/atlas-drift.html'),
  sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const name = process.argv[2] || String(Date.now());
assert(/^[a-zA-Z0-9_-]+$/.test(name), 'Choose a new capture directory name');
const parent = path.resolve(process.env.ATLAS_CLOUD_LOG_DIR || 'logs/cloud-descent');
fs.mkdirSync(parent, {
  recursive: true
});
const out = path.join(parent, name),
  url = pathToFileURL(src).href + '#fly=stratosphere';
fs.mkdirSync(out, {
  recursive: false
});
const write = (file, data) => fs.writeFileSync(path.join(out, file), data);
const record = {
  source: src,
  executablePath,
  bundle: sha(src),
  bytes: fs.statSync(src).size,
  url,
  started: new Date().toISOString(),
  pid: process.pid,
  argv: process.argv,
  inputs: {},
  errors: [],
  notes: [],
  captures: []
};
for (const file of require('./cloud-capture-inputs.cjs')) record.inputs[file] = sha(file);
function save() {
  write('flight.json', JSON.stringify(record, null, 2));
}
const begin = Date.now(),
  log = s => {
    let msg = Date.now() - begin + 'ms ' + s;
    console.log(msg);
    fs.appendFileSync(path.join(out, 'run.log'), msg + '\n');
  };
function observe() {
  const canvas = document.querySelector('#scene'),
    gl = canvas.getContext('webgl2'),
    ext = gl.getExtension('WEBGL_debug_renderer_info');
  const sample = document.createElement('canvas'),
    w = sample.width = 384,
    h = sample.height = 216;
  const ctx = sample.getContext('2d', {
    willReadFrequently: true
  });
  ctx.imageSmoothingQuality = 'medium';
  const frames = [],
    shots = [],
    chunks = [],
    targets = [32, 26, 20, 16, 14, 12, 11, 10, 9.6, 9, 8, 7.5, 7, 6.5, 6];
  const data = {
    frames,
    shots,
    chunks,
    done: false,
    lost: 0,
    restored: 0,
    keys: [],
    timeOrigin: performance.timeOrigin
  };
  window.flightTest = data;
  for (const type of ['keydown', 'keyup']) document.addEventListener(type, e => {
    if (e.code === 'KeyZ') data.keys.push({
      type,
      time: performance.now(),
      trusted: e.isTrusted
    });
  }, true);
  canvas.addEventListener('webglcontextlost', () => data.lost++);
  canvas.addEventListener('webglcontextrestored', () => data.restored++);
  const video = !!window.testVideo;
  let last,
    prior,
    stopping = false;
  const read = () => document.querySelector('#route-altitude').textContent;
  function tick(t) {
    if (stopping) return;
    const altitude = read(),
      km = parseFloat(altitude);
    if (!Number.isFinite(km) || !altitude.includes('km') || gl.isContextLost() || !canvas.isConnected || document.hidden) {
      data.error = 'invalid frame ' + altitude;
      data.done = true;
      return;
    }
    // Pair each optional video image with the same rAF as its metrics.
    // A separate MediaRecorder clock can silently drop seconds of flight.
    if (video && km <= 14) {
      chunks.push(new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .95)));
    }
    ctx.drawImage(canvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data,
      lum = new Uint8Array(w * h);
    let white = 0,
      ground = 0,
      n = 0,
      m = 0,
      bright = 0,
      total = 0,
      diff = 0,
      reversal = 0,
      changed = 0,
      peak = 0;
    // Exclude sky and the central ship. The lower window tracks the
    // blue/green exposure of the valley, river and distant terrain.
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x,
        i = k * 4,
        r = d[i],
        g = d[i + 1],
        b = d[i + 2],
        v = lum[k] = 54 * r + 183 * g + 19 * b >> 8;
      total += v;
      if (y < 77 || y > 201 || x > 152 && x < 232 && y > 120 && y < 149) continue;
      n++;
      bright += v;
      if (r > 220 && g > 225 && b > 225) white++;
      if (y >= 116 && y < 192) {
        m++;
        if (r < 150 && Math.max(g, b) - r > 36) ground++;
      }
      if (last) {
        const a = v - last[k];
        diff += Math.abs(a);
        if (Math.abs(a) > 60) changed++;
        if (prior && (last[k] - prior[k]) * a < 0 && Math.min(Math.abs(a), Math.abs(last[k] - prior[k])) > 40) reversal++;
      }
    }
    // Local light/dark reversals in consecutive 12 x 12 pixel tiles.
    if (last && prior) for (let y = 66; y < 196; y += 12) for (let x = 0; x < w; x += 12) {
      let a = 0,
        b = 0;
      for (let u = 0; u < 12; u++) for (let j = 0; j < 12; j++) {
        const i = (y + u) * w + x + j;
        a += lum[i] - last[i];
        b += last[i] - prior[i];
      }
      if (a * b < 0) peak = Math.max(peak, Math.min(Math.abs(a), Math.abs(b)) / 144);
    }
    prior = last;
    last = lum;
    const f = {
      t,
      km,
      altitude,
      mean: total / (w * h),
      cloudROI: bright / n,
      white: 100 * white / n,
      ground: 100 * ground / m,
      diff: diff / n,
      reversal: 100 * reversal / n,
      changed: 100 * changed / n,
      peakTile: peak
    };
    frames.push(f);
    if (km <= targets[0]) {
      // Preserve the actual frame now. Encode the PNGs after key release
      // so compression stalls cannot be mistaken for a flight hitch.
      const copy = document.createElement('canvas');
      copy.width = canvas.width;
      copy.height = canvas.height;
      copy.getContext('2d').drawImage(canvas, 0, 0);
      shots.push({
        name: targets.shift() + 'km',
        index: frames.length - 1,
        km,
        altitude,
        t,
        copy
      });
    }
    if (!targets.length && km <= 5.95) data.release = true;
    if (data.keys.some(e => e.type === 'keyup') && ++data.after >= 8) {
      stopping = true;
      data.alive = !gl.isContextLost() && canvas.isConnected;
      data.finish = performance.now();
      data.done = true;
    } else requestAnimationFrame(tick);
  }
  data.after = 0;
  requestAnimationFrame(tick);
  return {
    title: document.title,
    url: location.href,
    stage: document.querySelector('#route-mode').textContent,
    altitude: read(),
    canvas: [canvas.width, canvas.height],
    renderer: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  };
}
(async () => {
  let browser,
    page,
    closed = false;
  const watchdog = setTimeout(() => {
    record.errors.push('timeout');
    save();
    process.exit(2);
  }, 210000);
  try {
    save();
    browser = await chromium.launch({
      executablePath,
      headless: true,
      args: ['--use-angle=d3d11', '--disable-crashpad', '--disable-breakpad']
    });
    record.browser = browser.version();
    browser.on('disconnected', () => {
      if (!closed) record.errors.push('unexpected disconnect');
    });
    page = await browser.newPage({
      viewport: {
        width: 1280,
        height: 720
      },
      deviceScaleFactor: 1
    });
    page.on('pageerror', e => record.errors.push(String(e)));
    page.on('crash', () => record.errors.push('crash'));
    page.on('close', () => {
      if (!closed) record.errors.push('unexpected close');
    });
    page.on('console', m => {
      if (m.type() === 'error' || /WebGL: CONTEXT_LOST|shader error/i.test(m.text())) record.errors.push(m.text());else if (m.type() === 'warning' && record.notes.length < 10) record.notes.push(m.text());
    });
    page.on('framenavigated', f => {
      if (f === page.mainFrame()) (record.navigations ??= []).push(f.url());
    });
    await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });
    log('DOM loaded');
    await page.waitForFunction(() => document.querySelector('#route-altitude')?.textContent?.startsWith('32.0 km'), null, {
      timeout: 60000
    });
    record.controlsMs = Date.now()-begin;
    // A fast descent can finish while the driver is still linking the local
    // banks. Do not count an orbital preview as a volume continuity test.
    const ready = await page.waitForFunction(() => {
      let root = window.__ATLAS_FUTURE_GROUND_INSTANCES__?.at(-1);
      while (root?.parent) root = root.parent;
      const dome = root?.getObjectByName('Approach limb');
      const banks = dome?.children.find(m => m.visible && m.material?.defines?.EARTH_BANKS);
      if (!dome?.userData.fullReady || !banks || dome.material.uniforms.detailBlend.value !== 1) return false;
      return { pass: banks.material.name, cloudMix: banks.material.uniforms.cloudMix.value.toArray() };
    }, null, { timeout: 95000 });
    record.detail = await ready.jsonValue();
    record.detailMs = Date.now()-begin;
    log('Local clouds visible ' + JSON.stringify(record.detail));
    save();
    await page.evaluate(v => window.testVideo = v, process.argv.includes('video'));
    record.start = await page.evaluate(observe);
    log(JSON.stringify(record.start));
    save();
    assert.match(record.start.title, /ATLAS DRIFT/);
    assert.match(record.start.stage, /自由飞行/);
    assert.equal(record.start.url, url);
    await page.waitForFunction(() => flightTest.frames.length >= 5 || flightTest.done, null, {
      timeout: 20000
    });
    log('first capture mean ' + (await page.evaluate(() => flightTest.frames.at(-1)?.mean)));
    // Hold the real flight control. Do not alter the camera, time or altitude.
    await page.keyboard.down('KeyZ');
    await page.waitForFunction(() => flightTest.release || flightTest.done, null, {
      timeout: 95000,
      polling: 'raf'
    });
    await page.keyboard.up('KeyZ');
    await page.waitForFunction(() => flightTest.done, null, {
      timeout: 30000
    });
    Object.assign(record, await page.evaluate(() => {
      const {
        chunks,
        shots,
        ...rest
      } = flightTest;
      return {
        ...rest,
        count: shots.length,
        videoFrames: chunks.length,
        stage: document.querySelector('#route-mode').textContent
      };
    }));
    log('frames ' + record.frames.length + ' last ' + record.frames.at(-1)?.km + ' error ' + record.error);
    save();
    for (let i = 0; i < record.count; i++) {
      const {
        png,
        ...row
      } = await page.evaluate(i => {
        const {
          copy,
          ...shot
        } = flightTest.shots[i];
        return {
          ...shot,
          png: copy.toDataURL('image/png').split(',')[1]
        };
      }, i);
      row.file = row.name + '.png';
      write(row.file, Buffer.from(png, 'base64'));
      row.sha256 = sha(path.join(out, row.file));
      record.captures.push(row);
    }
    if (record.videoFrames) {
      const clip = record.frames.filter(f => f.km <= 14);
      assert.equal(clip.length, record.videoFrames);
      fs.mkdirSync(path.join(out, 'clip'));
      const list = ['ffconcat version 1.0'];
      for (let i = 0; i < clip.length; i += 12) {
        const images = await page.evaluate(i => Promise.all(
          flightTest.chunks.slice(i, i + 12).map(async promise => {
            const blob = await promise;
            if (!blob) throw Error('Missing video frame');
            const reader = new FileReader();
            return new Promise((resolve, reject) => {
              reader.onload = () => resolve(reader.result.split(',')[1]);
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(blob);
            });
          })
        ), i);
        images.forEach((image, j) => {
          const k = i + j, file = 'clip/' + k + '.jpg';
          write(file, Buffer.from(image, 'base64'));
          list.push('file ' + file, 'option framerate 1000');
          if (k + 1 < clip.length) list.push('duration ' + ((clip[k + 1].t - clip[k].t) / 1000).toFixed(6));
        });
      }
      write('flight.ffconcat', list.join('\n') + '\n');
    }
    record.latest = await page.evaluate(() => ({
      altitude: document.querySelector('#route-altitude').textContent,
      lost: flightTest.lost,
      alive: !document.querySelector('#scene').getContext('webgl2').isContextLost()
    }));
    assert.equal(sha(src), record.bundle);
    assert(!record.error && record.alive && record.latest.alive && !record.latest.lost);
    assert(record.frames.every(f => f.mean > 10 && f.mean < 247));
    assert.equal(record.captures.length, 15);
    assert.equal(record.navigations.length, 1);
    assert.deepEqual(record.errors, []);
    record.status = 'CAPTURED';
  } catch (e) {
    record.status = 'FAIL';
    record.failure = String(e.stack);
    console.error(e.stack);
    process.exitCode = 1;
  } finally {
    save();
    closed = true;
    await browser?.close();
    clearTimeout(watchdog);
    log(record.status + ' ' + record.errors.join(' ').slice(0, 500));
  }
})();
