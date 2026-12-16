import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { exercise, report, sha } from './browser.mjs';
import { sound } from '../../../src/celestial-observers/dyson-ice-outpost/ranging.js';

const builds=process.env.FROZEN;
const names=['double-arc','ring-shadow','aurora','occlusion','grazing','vortex','relay','ice-cap'];
const frozen=sha(await readFile(resolve(builds,'index.html')));
await exercise(builds,async ({open, capture, errors, browser})=>{
  const log={kind:'standalone-component', integrated:false, browser, frozen, views:[]};
  const page=await open(1366,840);
  const loc=q=>page.locator(q);
  const click=q=>loc(q).click();
  const txt=q=>loc(q).textContent();
  const view=()=>loc('#field').getAttribute('data-view');
  const ready=async i=>loc('#field[data-view^="'+i+'/"]').waitFor();
  const reading=angle=>sound(angle).visible?sound(angle).delayMs.toFixed(2)+' ms':'回波丢失';
  const final=async n=>{
    assert.equal(await loc('main > div').count(),0);
    assert.equal(await loc('#launch').getAttribute('data-exits'),String(n));
    assert.equal(await page.evaluate(()=>document.activeElement.id),'launch');
  };
  await click('#launch');
  await ready(0);
  for(const [i,slug] of names.entries()) {
    await click('[data-shot="'+i+'"]');
    await ready(i);
    assert.equal(await loc('[data-shot="'+i+'"]').getAttribute('aria-pressed'),'true');
    const phase=Number(await loc('#phase').inputValue());
    assert.match(await txt('#reading'),/km$/);
    await click('#send');
    assert.equal(await txt('#reading'),reading(phase));
    const line={ ...await capture(page,'0'+(i+1)+'-'+slug+'.png'), nameZh:await txt('#scene'),
      view:await view(), phase, reading:await txt('#reading') };
    log.views.push(line);
    console.log(line.name,line.reading);
  }
  assert.equal(new Set(log.views.map(x=>x.sha256)).size,8);
  assert.equal(await loc('#phase').inputValue(),'103');
  await loc('#phase').press('ArrowRight');
  assert.equal(await loc('#phase').inputValue(),'104');
  assert.match(await txt('#reading'),/km$/);
  await click('#send');
  assert.equal(await txt('#reading'),'回波丢失');
  await loc('#phase').press('ArrowLeft');
  await click('#send');
  assert.equal(await txt('#reading'),'411.42 ms');
  await click('#info');
  await loc('#explain').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await loc('#explain').isHidden(),true);
  await page.keyboard.press('1');
  await ready(0);
  const start=await view();
  await page.mouse.move(540,340);
  await page.mouse.down(); await page.mouse.move(665,296); await page.mouse.up();
  await loc('#field:not([data-view="'+start+'"])').waitFor();
  const dragged=await view();
  assert.notEqual(dragged,start);
  await page.mouse.wheel(0,140);
  await loc('#field:not([data-view="'+dragged+'"])').waitFor();
  assert.notEqual((await view()).split('/')[3],dragged.split('/')[3]);
  await page.keyboard.press('Escape');
  await final(1);
  await click('#launch');await ready(0);
  assert.equal(await view(),start);
  await click('#exit');await final(2);
  await click('#launch');await ready(0);
  // Invoke the test host's emergency unmount control behind the full-screen overlay.
  await loc('#dispose').evaluate(el=>el.click());
  await final(2);
  await page.close();
  log.desktop=['8 views','103/104/103°','info/Esc','key 1','drag','wheel','Esc exit','re-entry','button exit','double host dispose'];

  const mobile=await open(390,844,true);
  await mobile.emulateMedia({reducedMotion:'no-preference'});
  await mobile.locator('#launch').tap();
  await mobile.locator('[data-shot="3"]').tap();
  await mobile.locator('#send').tap();
  await mobile.locator('#reading.lost').waitFor();
  assert.equal(await mobile.locator('#reading').textContent(),'回波丢失');
  await mobile.locator('[data-shot="7"]').tap();
  await mobile.locator('#send').tap();
  await mobile.getByText('411.42 ms').waitFor();
  for(const width of [390,320]) {
    await mobile.setViewportSize({width,height:width===390?844:610});
    await mobile.locator('#field').waitFor();
    const boxes=await mobile.locator('section').evaluate(el=>{
      const box=q=>el.querySelector(q).getBoundingClientRect().toJSON();
      return ['#reading','#send','nav','header','.measure'].map(box);
    });
    assert(boxes.every(b=>b.x>=0 && b.right<=width));
    assert(boxes[0].right<=boxes[1].left);
    assert(boxes[4].bottom<=boxes[2].top);
    // For local legibility review only. Not extra evidence of another scene.
    await capture(mobile,'narrow-'+width+'.png');
  }
  await mobile.locator('#exit').tap();
  assert.equal(await mobile.locator('main > div').count(),0);
  await mobile.close();
  log.touchEmulation=['390×844','320×610','motion on','lost and successful pulse','tap exit'];
  assert.deepEqual(errors,[]);
  await report('component.json',{...log, errors, passed:true});
  console.log('PASS: standalone only');
});
