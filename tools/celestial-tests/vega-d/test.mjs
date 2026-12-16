import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { withPage, sha256 } from './browser.mjs';
import { observerId, routes, views, depth, transmission, ringMin, ringMax } from '../../../src/celestial-observers/vega-d/model.mjs';
const require = createRequire(import.meta.url);
const esbuild = require('esbuild');
const capture = process.argv.includes('--capture');
const source = 'src/celestial-observers/vega-d/';
const tests = 'tools/celestial-tests/vega-d/';
const evidence = 'docs/celestial/vega-d/evidence/';
const names = ['mutual-shadows','grazing','umbra','cloud-eclipse','gap','backlight','south','vortex'];
const identity = Object.fromEntries(await Promise.all(['index','model','styles','optics'].map(async name => {
  const path = source + name + '.mjs';
  return [path,sha256(await readFile(path))];
})));
const harness = await readFile(tests+'harness.html','utf8');
const payload = harness.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const bundle = await esbuild.build({
  stdin:{ contents:payload, resolveDir:resolve(tests), sourcefile:'harness.mjs', loader:'js' },
  format:'esm', bundle:true, write:false, charset:'utf8', legalComments:'none', target:'es2020',
});
const html = harness.replace(payload, () => '\n'+bundle.outputFiles[0].text+'\n');
const frozen = evidence+'frozen.html';
if (capture) await writeFile(frozen,html);
assert.equal(await readFile(frozen,'utf8'),html,'Frozen build mismatch; check esbuild pin and source.');
const report = {
  kind:'component', target:observerId, routes, sourceSha256:identity,
  build:{ name:'frozen.html', sha256:sha256(html), esbuild:esbuild.version },
  snapshots:[],
};
assert.equal(observerId,'vega-d');
assert.deepEqual(routes,['atlas-orbit:vega-d']);
assert.equal(views.length,8);
assert.equal(new Set(views.map(v=>v.title)).size,8);
assert.equal(depth(ringMin-.1),0);
assert.equal(depth(ringMax+.1),0);
assert.equal(transmission(1.94,0),1);
assert.equal(transmission(1.76,0),0);
assert.equal(transmission(1.76,20),transmission(1.76,-20));
assert.ok(transmission(1.76,2)<transmission(1.76,36));
for (let k=0;k<=1250;k++) {
  const radius = 1.15+k/1000;
  assert.ok(depth(radius)>=0 && depth(radius)<=2.5);
  assert.ok(transmission(radius,12)>=0 && transmission(radius,12)<=1);
}

await withPage('.',async (page,url,errors,browser) => {
  report.browser = browser.version();
  report.viewport = page.viewportSize();
  await page.goto(url+'/'+frozen);
  const enter = page.locator('#enter');
  const canvas = page.locator('canvas');
  const marks = page.locator('.mark');
  const waitDraw = () => page.waitForFunction(() => {
    const s = document.querySelector('[data-observer="vega-d"]')?.shadowRoot;
    return s?.querySelector('canvas[data-revision]') || s?.querySelector('.error:not([hidden])');
  });
  const stable = async () => {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())));
    });
    assert.deepEqual(errors,[]);
  };
  await enter.click();
  await waitDraw();
  await stable();
  assert.equal(await page.locator('.error').isVisible(),false);
  assert.equal(await marks.count(),8);
  report.graphics = await canvas.evaluate(node => {
    const gl = node.getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer:ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      generation:gl.getParameter(gl.VERSION) };
  });
  // Distinct pixel signatures catch absent CJK even when DOM assertions pass.
  report.glyphs = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.font = '24px "Noto Sans CJK SC", sans-serif';
    return Object.fromEntries([...'织星环天Ve'].map(char => {
      ctx.clearRect(0,0,42,42); ctx.fillText(char,2,29);
      const bytes = ctx.getImageData(0,0,42,42).data;
      return [char,bytes.reduce((sum,n)=>Math.imul(sum ^ n, 16777619)>>>0,0)];
    }));
  });
  assert.equal(new Set(Object.values(report.glyphs)).size,6);
  // Exclude all captions and controls from this image-change check.
  const centre = () => page.screenshot({clip:{x:390,y:180,width:660,height:340}});
  const sceneHashes = new Set();
  const shot = async (i) => {
    const view = views[i];
    assert.equal(await page.locator('h2').textContent(),view.title);
    assert.equal(await marks.nth(i).getAttribute('aria-pressed'),'true');
    assert.equal(Number(await page.locator('#light').inputValue()),view.light);
    assert.equal(Number(await page.locator('#radius').inputValue()),view.radius);
    const name = '0'+(i+1)+'-'+names[i]+'.png';
    sceneHashes.add(sha256(await centre()));
    const image = await page.screenshot();
    assert.ok(image.length>120000, 'Unexpectedly blank frame');
    if (capture) await writeFile(evidence+name,image);
    report.snapshots.push({ name,title:view.title,sha256:sha256(image),latitude:view.latitude,
      sourceElevation:view.light,sourceAzimuth:view.azimuth,zoom:view.zoom,sampleRp:view.radius });
    console.log(name+' '+image.length+' bytes');
  };
  for (let i=0;i<8;i++) {
    if (i) await marks.nth(i).click();
    await stable();
    await shot(i);
  }
  assert.equal(new Set(report.snapshots.map(s=>s.sha256)).size,8);
  assert.equal(sceneHashes.size,8,'Repeated observation centre');
  await page.locator('.next').click();
  assert.equal(await page.locator('h2').textContent(),views[0].title);
  await page.locator('.prev').click();
  assert.equal(await page.locator('h2').textContent(),views[7].title);
  await canvas.focus();
  await page.keyboard.press('4');
  await stable();
  const before = sha256(await centre());
  await page.locator('#light').press('End');
  await stable();
  assert.equal(await page.locator('#source').textContent(),'+42°');
  assert.notEqual(sha256(await centre()),before);
  await page.locator('#radius').press('Home');
  await stable();
  assert.match(await page.locator('#reading').textContent(),/1\.160.*100\.0%/);
  assert.equal(await page.locator('.probe button').getAttribute('aria-pressed'),'true');
  await page.locator('#radius').press('End');
  assert.match(await page.locator('#reading').textContent(),/2\.400/);
  await page.locator('.probe button').click();
  assert.equal(await page.locator('.probe button').getAttribute('aria-pressed'),'false');
  await page.locator('.reset').click();
  assert.equal(await page.locator('#source').textContent(),'-24°');
  await page.mouse.move(720,365); await page.mouse.down();
  await page.mouse.move(790,300,{steps:3}); await page.mouse.up();
  assert.notEqual(await page.locator('.angle').textContent(),'视点纬度 +18°');
  await page.locator('.info').click();
  assert.equal(await page.locator('#facts').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#facts').isVisible(),false);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#host > *').count(),0);
  assert.equal(await page.locator('body').getAttribute('data-exited'),observerId);
  assert.equal(await page.evaluate(() => document.activeElement.id),'enter');
  await page.setViewportSize({width:390,height:844});
  await enter.click(); await waitDraw();
  await marks.nth(4).click(); await stable();
  assert.equal(await page.locator('section').evaluate(n => n.scrollWidth <= n.clientWidth),true);
  assert.equal(await page.locator('.dock').evaluate(n => n.getBoundingClientRect().bottom <= innerHeight+1),true);
  if (process.env.VEGA_MOBILE_SHOT) await page.screenshot({path:process.env.VEGA_MOBILE_SHOT});
  await page.locator('.exit').click();
  assert.equal(await page.locator('body').getAttribute('data-exits'),'2');
  await enter.click(); await waitDraw();
  await page.evaluate(() => { window.instance.destroy(); window.instance.destroy(); });
  assert.equal(await page.locator('#host > *').count(),0);
  assert.equal(await page.locator('body').getAttribute('data-exits'),'2');
  report.probes = ['8 camera positions','wrap both directions','light changes canvas pixels',
    'radial probe','reset','pointer drag','facts and Esc','exit and reentry',
    '390×844 desktop viewport','repeated destroy without callback'];
  report.pageErrors = [...errors];
}, path=>path==='/'+frozen);
if (capture) await writeFile(evidence+'component.json',JSON.stringify(report,null,2)+'\n');
else {
  const saved = JSON.parse(await readFile(evidence+'component.json','utf8'));
  assert.deepEqual(saved.sourceSha256,identity);
  assert.equal(saved.build.sha256,sha256(html));
  for (const shot of saved.snapshots) assert.equal(sha256(await readFile(evidence+shot.name)),shot.sha256);
}
console.log('Vega d component PASS: '+report.build.sha256);
