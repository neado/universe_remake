// Public Atlas controls only. Browser evaluations are read-only; no injected fixture or scene mutation.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {sample,measure,compare} from './measure.mjs';

const id='card-iii';
const title={'card-iii':'Argos III','card-ii':'Argos II'};
const pairs=[
  ['ringrise','星环升起',12,0,{sun:55},[475,208,470,205],'环巨星与投影'],
  ['rays','白羽辐射纹',64,0,{mode:1},[520,270,400,300],'整盘射纹'],
  ['limb','夜侧薄弧',-38,0,{sun:15},[840,205,285,350],'右缘明暗界'],
  ['sunrise','破晓坑心',7,0,{sun:45},[525,245,390,350],'中央峰与坑底'],
  ['pair','双生环壁',25,0,{mode:2},[470,250,490,335],'交叠坑缘'],
  ['plume','溅射物图谱',45,1,{mode:0},[505,255,430,350],'辐射纹与坑壁'],
  ['relief','沉降盆地',18,2,{mode:0},[465,215,510,380],'低地与环壁'],
  ['far','背面残照',3,0,{sun:60},[435,255,535,345],'背面高原'],
];
const channels=['光影','反照率','等高线'];

export async function play({page,base,out,report,shot}) {
  const key=k=>page.keyboard.press(k);
  const launch=t=>page.locator('button[data-atlas-observation="'+t+'"]');
  const dialog=page.locator('dialog[data-atlas-observation-panel="card-iii"]');
  const shell=dialog.locator('[data-atlas6-host="card-iii"] [data-observer="card-iii"]');
  const target=s=>shell.locator(s);
  const slider=target('#angle');
  const waitPaint=()=>page.evaluate(()=>new Promise(end=>requestAnimationFrame(()=>requestAnimationFrame(end))));
  const here=()=>page.evaluate(()=>({
    view:document.querySelector('[data-view][aria-pressed=true]')?.dataset.view,
    catalogVisible:!!document.querySelector('#planet-list')?.offsetWidth,
    planet:document.querySelector('[data-system-planet][aria-pressed=true]')?.dataset.systemPlanet,
    moon:document.querySelector('[data-moon][aria-pressed=true]')?.dataset.moon,
    title:document.querySelector('#location')?.textContent,
    meta:document.querySelector('#mission-meta')?.textContent,
    launch:[...document.querySelectorAll('button[data-atlas-observation]')].filter(b=>b.offsetWidth).map(b=>b.dataset.atlasObservation),
    focus:document.activeElement?.dataset.atlasObservation || document.activeElement?.dataset.observer || document.activeElement?.tagName,
  }));
  const log=async action=>{
    const s=await here();report.lifecycle.push({action,...s});
    console.log(action, s.title, s.focus);return s;
  };
  const check=async(t,view,action)=>{
    const s=await log(action);
    assert.equal(s.view,view);
    // The closed catalog is intentionally not refreshed in orbit (main.js renderPlanetList).
    // Check the live flight title, unique launcher and G current row there; check the catalog on X.
    if(view==='solar' || s.catalogVisible){
      assert.equal(s.moon,t);assert.equal(s.planet,'carina-d');
    }
    assert.match(s.title,new RegExp(title[t]+'(?!I)'));
    if(view==='orbit')assert.deepEqual(s.launch,[t]);
    return s;
  };
  const solar=async(t,action)=>{
    await page.locator('#app.solar-mode').waitFor();
    await page.locator('#planet-list [data-moon="'+t+'"][aria-pressed=true]').waitFor({state:'attached'});
    await launch(id).waitFor({state:'detached'});
    return check(t,'solar',action);
  };
  const orbit=async(t,action)=>{
    await page.locator('#app.flight-mode:not(.warp-cinema)').waitFor();
    await launch(t).waitFor();await waitPaint();
    return check(t,'orbit',action);
  };
  const warp=async (t,from)=>{
    await key('g');
    const button=page.locator('#atlas-warp-list [data-warp-mode="intra"][data-warp-id="'+t+'"]');
    await button.waitFor();
    if(from){
      const current=page.locator('#atlas-warp-list [data-warp-mode="intra"].is-current');
      assert.equal(await current.getAttribute('data-warp-id'),from);
      report.lifecycle.push({action:'G 当前近轨',from,label:await current.innerText()});
    }
    const label=await button.innerText();
    assert.match(label,new RegExp(title[t]+'(?!I)'));
    await button.click();
    return orbit(t,'G → '+label.replaceAll('\n',' · '));
  };
  const state=async()=>shell.evaluate(el=>{
    const root=el.shadowRoot, q=s=>root.querySelector(s);
    const angle=q('#angle');
    return {
      preset:+q('[data-scene][aria-pressed=true]').dataset.scene,
      channel:+q('[data-mode][aria-pressed=true]').dataset.mode,
      scene:q('h2').textContent, angle:q('output').textContent, slider:+angle.value,disabled:angle.disabled,
      ratio:angle.disabled?null:q('.value').textContent,focus:root.activeElement?.id||root.activeElement?.tagName,
      drawn:+q('main').dataset.frame,
    };
  });
  const open=async action=>{
    await launch(id).click();
    await dialog.waitFor();
    await target('main[data-frame]').waitFor();
    await target('.alert').waitFor({state:'hidden'});
    await waitPaint();
    const s=await state();
    assert.deepEqual([s.scene,s.channel,s.slider,s.focus,s.ratio],['星环升起',0,12,'MAIN','4.70 ×']);
    const a=await check(id,'orbit',action);
    assert.equal(a.focus,id);
    assert.equal(await dialog.evaluate(d=>d.open && d.contains(document.activeElement)),true);
    const roi=measure(sample(await page.screenshot(),pairs[0][5]));
    report.openings.push({...s,roi});
    assert.deepEqual(roi,report.openings[0].roi);
  };
  const close=async action=>{
    await dialog.waitFor({state:'detached'});
    await page.waitForFunction(()=>document.activeElement?.dataset.atlasObservation==='card-iii');
    const a=await check(id,'orbit',action);
    assert.equal(a.focus,id);
    assert.equal(await page.locator('[data-observer="card-iii"]').count(),0);
    return a;
  };
  const setAngle=async deg=>{
    // A real track click followed by native range keys to account for thumb dimensions.
    const b=await slider.boundingBox();
    await slider.click({position:{x:8+(b.width-16)*(deg+55)/143,y:b.height/2}});
    const diff=deg-Number(await slider.inputValue());
    for(let i=0;i<Math.abs(diff);i++)await key(diff>0?'ArrowRight':'ArrowLeft');
    await waitPaint();
    assert.equal(+await slider.inputValue(),deg);
  };
  report.lifecycle=[];report.openings=[];report.comparisons=[];
  try {
    const response=await page.goto(base+'/atlas-drift.html',{waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    await page.locator('#boot-splash').waitFor({state:'hidden'});
    await key('Escape');
    await page.locator('#voyage-open').click();
    await page.locator('#voyage-query').fill(id);
    await page.locator('#voyage-results button[title^="Argos III · Carina d"]').click();
    const entry=await solar(id,'导航 card-iii → Argos III · Carina d');
    await key('4');
    await orbit(id,'4 近轨');
    await key('v');
    await page.waitForFunction(()=>/霜珠星舰追尾/.test(document.querySelector('#mission-meta').textContent));
    const camera=await check(id,'orbit','V 切换追尾视角');
    await open('点击原生近轨观测入口');
    report.integrated=true;
    report.canvas=await target('canvas').boundingBox();
    assert.equal(report.canvas.width,1440);assert.ok(report.canvas.height>=835);
    await target('#notes').click();
    assert.equal(await target('#info').isVisible(),true);
    await key('Escape');await waitPaint();
    assert.equal(await target('#info').isHidden(),true);
    assert.equal((await state()).focus,'notes');
    await key('g');await key('v');await key('/');await waitPaint();
    assert.equal(await page.locator('#atlas-warp-popover').isVisible(),false);
    assert.equal(await page.locator('#voyage-query').isVisible(),false);
    assert.match((await log('Esc 收起科学说明；G、V、/ 不穿透')).meta,/霜珠星舰追尾/);

    for(const [i,[slug,name,angle,mode,to,roi,detail]] of pairs.entries()){
      await target('[data-scene="'+i+'"]').click();await waitPaint();
      const capture=async(which,m,d)=>{
        const s=await state();
        assert.deepEqual([s.preset,s.scene,s.channel,s.slider,s.angle,s.disabled],[i,name,m,d,d+'°',m===1]);
        assert.equal(s.ratio,m===1?null:d<=0?'夜侧':(1/Math.tan(d*Math.PI/180)).toFixed(2)+' ×');
        const file=String(2*i+which).padStart(2,'0')+'-'+slug+(which===1?'-a':'-b')+'.png';
        const caption=name+' · '+detail+' · '+channels[m]+(m===1?'':' '+d+'° '+s.ratio);
        await shot(file,{caption,...s});
        return {file,...s};
      };
      const a=await capture(1,mode,angle);
      if(to.sun!==undefined)await setAngle(to.sun);
      else await target('[data-mode="'+to.mode+'"]').click();
      await waitPaint();
      const b=await capture(2,to.mode??mode,to.sun??angle);
      assert.ok(b.drawn>a.drawn);
      const observed=compare(join(out,a.file),join(out,b.file),roi);
      const comparison={scene:name,region:detail,from:a.file,to:b.file,...observed};
      if(i===0)comparison.foreground=compare(join(out,a.file),join(out,b.file),[460,535,480,66]);
      if(i===3){
        assert.equal(a.ratio,'8.14 ×');assert.equal(b.ratio,'1.00 ×');
        assert.ok(observed.after.luma>observed.before.luma+20);
      }
      report.comparisons.push(comparison);
    }
    // Range keys must adjust the slider, not the moon. 6 disables the slider;
    // 4 must remain usable without losing focus, leaking into the flight HUD, or opening a different route.
    await key('ArrowRight');await waitPaint();
    assert.equal((await state()).slider,61);
    await key('6');await waitPaint();
    const albedo=await state();assert.equal(albedo.focus,'MAIN');assert.equal(albedo.channel,1);
    await key('4');await waitPaint();
    assert.equal((await state()).slider,7);
    const pose=async()=>{await waitPaint();return page.screenshot();};
    const start=await pose();
    await page.mouse.move(750,430);await page.mouse.down();await page.mouse.move(902,491,{steps:3});await page.mouse.up();
    const dragged=await pose();await key('ArrowRight');const turned=await pose();await key('4');const reset=await pose();
    const roi=pairs[3][5];
    report.gestures={albedo,drag:compare(start,dragged,roi),arrow:compare(dragged,turned,roi),reset:measure(sample(reset,roi))};
    assert.deepEqual(report.gestures.reset,report.gestures.drag.before);
    await setAngle(45);assert.equal((await state()).focus,'angle');
    await key('x');
    const restored=await close('滑杆聚焦按 X → 原近轨及入口焦点');
    assert.equal(restored.title,camera.title);assert.match(restored.meta,/霜珠星舰追尾/);
    await key('x');assert.equal((await solar(id,'X 返回原目录')).title,entry.title);
    await warp(id);await open('G 重返近轨后重开 → 初始机位和像素相同');
    await target('[data-scene="6"]').click();await waitPaint();assert.equal((await state()).channel,2);
    await target('.exit').click();await close('点击退出观测 → 原近轨及入口焦点');
    await warp('card-ii',id);
    assert.equal(await launch(id).count(),0);
    assert.equal(await page.locator('[data-observer="card-iii"]').count(),0);
    await key('g');
    const active=page.locator('#atlas-warp-list [data-warp-mode="intra"].is-current');
    await active.waitFor();
    assert.equal(await active.getAttribute('data-warp-id'),'card-ii');
    report.lifecycle.push({action:'G 当前近轨',from:'card-ii',label:await active.innerText()});
    await key('Escape');await active.waitFor({state:'hidden'});
    await key('x');assert.ok((await solar('card-ii','X 核实邻体可见目录')).catalogVisible);
    await warp(id);await open('G 从 Argos II 返回重开 → 初始机位和像素相同');
    await key('Escape');await close('Esc → 近轨及入口焦点');
    await key('x');assert.equal((await solar(id,'X 再回原目录')).title,entry.title);
  } catch(error) {
    console.error('Argos III native probe:',await here().catch(()=>null));
    throw error;
  }
}
