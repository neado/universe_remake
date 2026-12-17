'use strict';
const names={'sir3-i':'Canis I','sir3-ii':'Canis II'};
async function read({panel,click,wait,assert}){
 if(await panel('button.start').isVisible()){assert.equal(await panel('.frame').getAttribute('data-state'),'ready');await click('button.start')}
 await panel('.frame[data-state=observing]').waitFor();await wait(450);
 const out={title:await panel('.readout h2').innerText(),view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),angle:await panel('.pose').innerText(),zoom:await panel('.reset').innerText(),mode:await panel('button.map').getAttribute('aria-pressed')==='true'?'等高线':'反射光',label:await panel('canvas').getAttribute('aria-label')}
 const f=panel('.frame[data-state=observing][data-lod=full]');
 assert.equal(await f.getAttribute('data-view'),await f.getAttribute('data-rendered'));
 out.renderKey=await f.getAttribute('data-render-key');const parts=out.renderKey.split(':');
 assert.equal(parts.length,8);assert.equal(parts[0],out.view);assert.equal(parts[6],String(out.mode==='等高线'));assert.equal(parts[7],'false');
 return out
}
module.exports={names,neighbor:'sir3-ii',title:'Canis I · 冰盆地',science:'虚构卫星；冰盆地形貌基于土星冰卫星的科学类比。等高线为模拟模型高差，并非实测高程。',files:['src/celestial-observers/sir3-i/observer.js','src/celestial-observers/sir3-i/render.js'],read,
 async run(api){
  const {assert,report,click,snap,sample,key,compare}=api;
  const a=await read(api);assert.equal(a.view,'0');assert.equal(a.mode,'反射光');const frame=await snap('normal','蓝环升起 · 反射光',a);
  await click('button.map');const b=await read(api);assert.equal(b.mode,'等高线');assert.match(b.label,/相对高度/);
  assert.equal(a.renderKey.replace(':false:false',':true:false'),b.renderKey);
  const other=await snap('isolines','同机位 · 等高线',b);
  await compare(frame,other,[650,468,360,175],'进入近轨观测后点等高线，保持视轴与倍率并复点恢复；取下方冰脊，不含图例和按钮。',a.mode,b.mode,{view:a.view,angle:a.angle,zoom:a.zoom});
  await click('button.map');const reverse=await read(api);assert.deepEqual(reverse,a);await sample('reverse',true);
  report.reverseTest={first:a,changed:b,recovered:reverse};
  for(const i of [7,6,5,4,3,2,1]){
   await key('ArrowLeft');const x=await read(api);assert.equal(x.view,String(i));
   const start=await snap('reverse-'+i,x.title+' · '+x.mode,x);
   if(i!==4)continue;
   assert.equal(x.mode,'等高线');await click('button.map');const y=await read(api);assert.equal(y.mode,'反射光');
   assert.equal(y.renderKey.replace(':false:false',':true:false'),x.renderKey);
   const finish=await snap('basin-lit','同机位 · 移除等高线',y);
   const primary=report.change;
   await compare(start,finish,[680,320,295,240],'反向切换到 05 冰面高差，取消等高线，按 0 还原。',x.mode,y.mode,{view:x.view,angle:x.angle,zoom:x.zoom});
   report.basinChange=report.change;report.change=primary;
   await key('0');const z=await read(api);assert.deepEqual(z,x);await sample('basin-return',true);
   report.basin={first:x,changed:y,recovered:z}
  }
  return a
 }};
