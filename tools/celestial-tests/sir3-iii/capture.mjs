import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { observe, hash } from './browser.mjs';
const root=resolve(fileURLToPath(new URL('../../../docs/celestial/sir3-iii/evidence/',import.meta.url)));
await observe(root,async ({page,origin,out,meta})=>{
  const frames = [];
  page.on('pageerror',e=>console.error(e));
  const response=await page.goto(origin+'/canis-iii.html');
  meta.htmlSha256=hash(await response.body());
  await page.locator('#enter').click();
  const canvas = page.locator('canvas');
  await canvas.waitFor({timeout:15000});
  await page.evaluate(()=>document.fonts.ready);
  // Confirm actual fallback faces in addition to manual screenshot inspection.
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const {root:doc}=await cdp.send('DOM.getDocument',{depth:-1,pierce:true});
  function find(node,name) {
    if(node.nodeName===name)return node;
    for(const child of [...(node.children||[]),...(node.shadowRoots||[])]) {
      const hit=find(child,name); if(hit)return hit;
    }
  }
  meta.fonts={};
  for(const name of ['H1','H2']) {
    const nodeId=find(doc,name).nodeId;
    const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});
    assert.ok(fonts.some(f=>f.glyphCount>0), 'Missing glyphs in '+name);
    meta.fonts[name]=fonts;
  }
  const section = page.locator('section');
  const click = key => page.locator('[data-do="'+key+'"]').click();
  const settle = () => page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(0)))));
  meta.gpu = await canvas.evaluate(c=>{
    const gl=c.getContext('webgl2'), dbg=gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  for (let i=0;i<8;i++) {
    if(i) await click('next');
    await settle();
    assert.equal(await section.getAttribute('data-station'),String(i));
    const angle=await page.locator('.angle').textContent();
    const name=await page.locator('h2').textContent();
    const file='0'+(i+1)+'.png';
    const bytes=await page.screenshot({path:resolve(out,file)});
    assert.equal(await canvas.evaluate(c=>c.getContext('webgl2').getError()),0);
    frames.push({name,file,angle,sha256:hash(bytes)});
    console.log(name,angle);
  }
  assert.equal(new Set(frames.map(x=>x.sha256)).size,8);
  await click('next');
  assert.equal(await section.getAttribute('data-station'),'0');
  await click('prev');
  assert.equal(await section.getAttribute('data-station'),'7');
  await page.locator('.track button').first().click();
  const current = ()=>page.locator('.angle').textContent();
  const before=await current();
  await page.mouse.move(773,350);
  await page.mouse.down();
  await page.mouse.move(560,415,{steps:4});
  await page.mouse.up();
  await settle();
  const after = await current();
  assert.notEqual(after,before);
  await page.mouse.wheel(0,-120);
  await settle();
  assert.notEqual(await current(),after);
  await click('reset');
  assert.equal(await current(),before);
  // A cancelled drag must stop even while a pressed pointer continues moving.
  await page.mouse.move(835,380);
  await page.mouse.down();
  await page.mouse.move(900,420);
  await canvas.evaluate(c=>c.dispatchEvent(new PointerEvent('pointercancel',{pointerId:1})));
  await settle();
  const cancelled=await current();
  await page.mouse.move(740,300);
  await page.mouse.up();
  await settle();
  assert.equal(await current(),cancelled);
  await click('map');
  assert.equal(await section.getAttribute('data-map'),'true');
  await click('info');
  assert.ok(await page.locator('aside').isVisible());
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('aside').isHidden());
  await page.keyboard.press('ArrowRight');
  assert.equal(await section.getAttribute('data-station'),'1');
  await page.keyboard.press('Escape');
  assert.equal(await section.count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'enter');
  await page.setViewportSize({width:390,height:844});
  await page.locator('#enter').click();
  await settle();
  await page.screenshot({path:resolve(out,'mobile.png')});
  await click('plus');
  await settle();
  assert.match(await current(),/1\.20/);
  await page.setViewportSize({width:844,height:390});
  await settle();
  await click('exit');
  assert.equal(await section.count(),0);
  assert.deepEqual(meta.failures,[]);
  await writeFile(resolve(out,'component.json'),JSON.stringify({...meta,frames},null,2)+'\n');
});
