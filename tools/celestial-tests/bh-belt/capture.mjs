import {exercise} from './browser.mjs';
import {views,gradient} from '../../../src/celestial-observers/bh-belt/model.js';
import assert from 'node:assert/strict';
const names=['01-drift','02-occultation','03-edge','04-scarp','05-axes','06-trace','07-backlight','08-inner'];
await exercise('docs/celestial/bh-belt/evidence/bh-belt.html','component',async ({open,record,metadata})=>{
  const page=await open(1440,900);
  const verify=async (scene,n)=>{
    const v=views[n];
    assert.equal(await scene.locator('h2').textContent(),v.title);
    assert.equal(await scene.locator('#r').inputValue(),String(v.r));
    assert.equal(await scene.locator('output').textContent(),gradient(v.r).radial.toFixed(2)+'×');
    assert.equal(await scene.locator('#vector').getAttribute('aria-pressed'),String(Boolean(v.vectors)));
    assert(await scene.locator('footer').evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return rect.left>=0&&rect.right<=innerWidth&&rect.bottom<=innerHeight;
    }));
  };
  await page.locator('#enter').click();
  for(let n=0;n<views.length;n++){
    if(n===1)await page.keyboard.press('ArrowRight');
    else if(n>1)await page.locator('#next').click();
    await verify(page,n);
    const {title,r,vectors}=views[n];
    await record(page,names[n],{title,r,vectors:!!vectors});
  }
  assert.equal(new Set(metadata.steps.map(s=>s.sha256)).size,views.length);
  await page.locator('#next').click();
  await verify(page,0);
  await page.locator('#prev').click();
  await verify(page,7);
  await page.mouse.move(500,390);
  await page.mouse.down();
  await page.mouse.move(980,390,{steps:6});
  await page.mouse.up();
  const moved=Number(await page.locator('#r').inputValue());
  assert(moved>680&&moved<920);
  assert.equal(await page.locator('output').textContent(),gradient(moved).radial.toFixed(2)+'×');
  await page.locator('#r').press('End');
  assert.equal(await page.locator('output').textContent(),'1.00×');
  await page.locator('#r').press('ArrowLeft');
  assert.equal(await page.locator('#r').inputValue(),'919');
  await page.locator('#r').press('Home');
  await verify(page,7);
  await page.locator('#vector').click();
  assert.equal(await page.locator('#vector').getAttribute('aria-pressed'),'false');
  await page.locator('#info').click();
  assert.match(await page.locator('#source').innerText(),/AT2022dsb/);
  await page.keyboard.press('Escape');
  assert(await page.locator('#source').isHidden());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('canvas').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'enter');
  await page.locator('#enter').click();
  await verify(page,0);
  const skyBefore=await page.locator('canvas').evaluate(c=>c.toDataURL());
  // Reduced motion renders a still; measurement stays at the same range.
  await page.locator('#fly').click();
  assert.equal(await page.locator('canvas').getAttribute('data-flight'),'0.820');
  assert.notEqual(await page.locator('canvas').evaluate(c=>c.toDataURL()),skyBefore);
  await verify(page,0);
  await page.locator('#fly').click();
  assert.equal(await page.locator('canvas').getAttribute('data-flight'),'0.000');

  // A genuine frozen frame caught during normal playback, not a simulated
  // capture-only camera. Use the same route and user controls.
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#fly').click();
  await page.waitForFunction(()=>{
    const canvas=document.querySelector('#root > div').shadowRoot.querySelector('canvas');
    return Number(canvas.dataset.flight)>.46;
  });
  await page.getByRole('button',{name:'定格',exact:true}).click();
  const phase=Number(await page.locator('canvas').getAttribute('data-flight'));
  assert(phase>.46&&phase<.93,`expected a mid-flight hold, got ${phase}`);
  await verify(page,0);
  const frozen=await page.locator('canvas').evaluate(c=>c.toDataURL());
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await page.locator('canvas').evaluate(c=>c.toDataURL()),frozen);
  assert.notEqual(frozen,skyBefore);
  const flyby=await record(page,'09-flyby',{title:'外缘巡弋 · 掠飞定格',r:920,phase,vectors:false});
  assert.notEqual(flyby.sha256,metadata.steps[0].sha256);
  await page.locator('#fly').click();
  assert.equal(await page.locator('canvas').evaluate(c=>c.toDataURL()),skyBefore);
  // View changes and disposal keep a live RAF from mutating the new view.
  await page.locator('#fly').click();
  await page.locator('#next').click();
  await verify(page,1);
  assert.equal(await page.locator('canvas').getAttribute('data-flight'),'0.000');
  await page.locator('#fly').click();
  await page.locator('#exit').click();
  assert(await page.locator('#enter').isVisible());
  await page.close();
  const mobile=await open(390,844,'',true);
  await mobile.locator('#enter').tap();
  await mobile.locator('#prev').tap();
  await verify(mobile,7);
  await mobile.locator('#vector').tap();
  assert.equal(await mobile.locator('#vector').getAttribute('aria-pressed'),'false');
  await mobile.locator('#fly').tap();
  assert.equal(await mobile.locator('canvas').getAttribute('data-flight'),'0.820');
  assert.equal(await mobile.locator('#r').inputValue(),'680');
  await mobile.screenshot({path:process.env.OUTPUT+'/portrait-check.png'});
  await mobile.setViewportSize({width:844,height:390});
  await mobile.locator('#next').tap();
  await verify(mobile,0);
  await mobile.screenshot({path:process.env.OUTPUT+'/landscape-check.png'});
  await mobile.locator('#exit').tap();
  assert.equal(await mobile.locator('canvas').count(),0);
  metadata.controls=['arrow-key','previous','next','wrap','drag','range','vectors','source','Escape','focus','reentry','exit','touch emulation','resize','reduced-motion still','flyby via animation','mid-flight hold','reset','change station/exit while flying'];
});
