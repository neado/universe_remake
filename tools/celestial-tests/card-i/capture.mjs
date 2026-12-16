import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { views, identity } from '../../../src/celestial-observers/card-i/views.js';
import { hash, evidence, json, run } from './runner.mjs';

const names=['context','profile','polar','crater','terminator','relief','transit','south'];
const file='argos-i.html';
const buildSha256=hash(await readFile(resolve(evidence,file)));
await run(resolve(evidence),{width:1360,height:800},async ({origin,page,shot,meta})=>{
  const records=[];
  await page.goto(origin+'/'+file);
  const ready = async index=>{
    await page.locator('#scene > [data-ready="true"][data-view="'+index+'"]').waitFor();
    assert.equal(await page.locator('h2').textContent(),views[index].title);
    assert.equal(await page.locator('[data-i][aria-pressed=true]').getAttribute('data-i'),String(index));
  };
  const button = label=>page.getByRole('button',{name:label,exact:true});
  await ready(0);
  for(let i=0;i<views.length;i++) {
    if (i===7) await page.setViewportSize({width:390,height:844});
    if(i) await button(views[i].title).click();
    await ready(i);
    assert.equal(await page.locator('#light').inputValue(),String(views[i].phase));
    assert.equal(await page.locator('.relief').getAttribute('aria-pressed'),String(!!views[i].relief));
    const state=await page.locator('main').evaluate(m=>{
      const rect=s=>m.querySelector(s).getBoundingClientRect();
      return {width:m.clientWidth, height:m.clientHeight, contentWidth:m.scrollWidth,
        contentHeight:m.scrollHeight, noteBottom:rect('.note').bottom, footerTop:rect('footer').top,
        chineseFont:document.fonts.check('14px "Noto Sans CJK SC"','船底座')};
    });
    assert.equal(state.contentWidth,state.width);
    assert.equal(state.contentHeight,state.height);
    assert(state.noteBottom<state.footerTop,'text occludes controls');
    assert(state.chineseFont);
    const proof=await shot('0'+(i+1)+'-'+names[i]+'.png');
    records.push({view:i+1,title:views[i].title,phase:views[i].phase,relief:!!views[i].relief,...state,...proof});
    console.log(proof.filename,proof.sha256);
  }
  assert.equal(new Set(records.map(r=>r.sha256)).size,8);
  await button('下一景').click();
  await ready(0);
  await button('上一景').click();
  await ready(7);
  await page.keyboard.press('ArrowRight');
  await ready(0);
  await page.setViewportSize(meta.viewport);
  await page.locator('canvas').focus();
  await page.mouse.move(825,405);
  await page.mouse.down();
  await page.mouse.move(1045,461,{steps:3});
  await page.mouse.up();
  await ready(0);
  const measure=page.locator('.extent');
  assert.doesNotMatch(await measure.textContent(),/345°/);
  await page.mouse.wheel(0,-120);
  await page.waitForFunction(()=>document.querySelector('#scene > div').shadowRoot.querySelector('.extent').textContent.includes('1.17×'));
  await button('高程').click();
  await ready(0);
  assert.equal(await page.locator('.relief').getAttribute('aria-pressed'),'true');
  await page.locator('#light').press('ArrowRight');
  await ready(0);
  assert.equal(await page.locator('#light').inputValue(),'57');
  await button('复位').click();
  await ready(0);
  assert.match(await measure.textContent(),/345°.*1\.00×/);
  assert.equal(await page.locator('.relief').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('#light').inputValue(),'56');
  await page.keyboard.press('Escape');
  await button('重新观测 Argos I').waitFor();
  assert.equal(await page.locator('canvas').count(),0);
  await button('重新观测 Argos I').click();
  await ready(0);
  await button('退出观测').click();
  assert.equal(await page.locator('canvas').count(),0);
  assert.deepEqual(meta.errors,[]);
  await json('component.json',{...meta, label:'独立组件渲染，不是原生接入', target:identity.id,
    file,buildSha256,records,checks:['views 1–8','390 × 844 emulation','wrap both ways','arrow key','drag','wheel',
      'relief palette','phase slider','restore pose','Escape','re-enter','exit button'],result:'PASS'});
});
