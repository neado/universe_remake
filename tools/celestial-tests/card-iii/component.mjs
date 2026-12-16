import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {browserRun, hash} from './browser.mjs';
import {scenes} from '../../../src/celestial-observers/card-iii/model.mjs';

const dir=resolve(process.env.ARGOS_OUT || 'docs/celestial/card-iii/evidence');
await browserRun({dir,kind:'component',async run({page,base,report,shot,out}){
  report.frozenSHA256=hash(await readFile(join(out,'frozen.html')));
  await page.goto(base+'/frozen.html');
  const main=page.locator('main');
  const delay=()=>page.evaluate(()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f))));
  const ready=async()=>{
    await page.waitForFunction(()=>{
      const root=document.querySelector('[data-observer=card-iii]')?.shadowRoot;
      return root?.querySelector('main')?.dataset.frame || root?.querySelector('.alert')?.textContent.includes('失败');
    });
    if(await page.locator('.alert').isVisible())throw Error(await page.locator('.alert').textContent());
    await delay();
  };
  await ready();
  report.webgl=await page.locator('canvas').evaluate(canvas=>canvas.getContext('webgl2').getParameter(7938));
  for(const [i,s] of scenes.entries()){
    const button=page.locator('[data-scene="'+i+'"]');
    await button.click(); await delay();
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('h2').textContent(),s.title);
    assert.equal(await page.locator('output').textContent(),s.alpha+'°');
    assert.equal(await page.locator('[data-mode][aria-pressed=true]').getAttribute('data-mode'),String(s.mode));
    await shot('0'+(i+1)+'-'+s.key+'.png',{title:s.title,alpha:s.alpha,mode:s.mode});
  }
  await page.locator('[data-scene="3"]').click();
  const angle=page.locator('#angle');
  await angle.focus();
  await page.keyboard.press('ArrowRight'); await delay();
  assert.equal(await angle.inputValue(),'8');
  assert.equal(await page.locator('.value').textContent(),'7.12 ×');
  await page.keyboard.press('Home');await delay();
  assert.equal(await page.locator('.value').textContent(),'夜侧');
  await page.locator('[data-mode="1"]').click();await delay();
  assert.ok(await angle.isDisabled());
  await page.locator('[data-mode="0"]').click();
  await page.keyboard.press('2');await delay();
  assert.equal(await page.locator('h2').textContent(),scenes[1].title);
  const before=await page.screenshot();
  await page.mouse.move(600,490);await page.mouse.down();await page.mouse.move(850,550,{steps:2});
  await page.mouse.up();await delay();
  assert.notEqual(hash(await page.screenshot()),hash(before));
  await page.locator('#notes').click();
  assert.ok(await page.locator('#info').isVisible());
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#info').isHidden());
  await page.keyboard.press('Escape');
  assert.equal(await main.count(),0);
  await page.setViewportSize({width:390,height:844});
  await page.locator('#start').click();
  await ready();
  assert.equal(await page.locator('[data-scene][aria-pressed=true]').getAttribute('data-scene'),'0');
  const bounds=await main.evaluate(el=>[...el.querySelectorAll('button')].filter(n=>n.offsetWidth)
    .every(n=>{const b=n.getBoundingClientRect();return b.x>=0 && b.right<=innerWidth && b.y>=0 && b.bottom<=innerHeight;}));
  assert.equal(bounds,true);
  await page.locator('[data-scene="7"]').click();await delay();
  assert.equal(await page.locator('h2').textContent(),scenes[7].title);
  await page.locator('.exit').click();
  assert.equal(await main.count(),0);
  report.checks=['8 presets','light slider','night','albedo switch','keyboard','drag image changed','notes / Esc','exit','390×844 desktop viewport remount / last scene / exit'];
}});
