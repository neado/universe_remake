'use strict';
const names={'sir3-i':'Canis I','sir3-ii':'Canis II'};
async function read({panel,click,wait,assert}){
 if(await panel('button.start').isVisible()){assert.equal(await panel('.frame').getAttribute('data-state'),'ready');await click('button.start')}
 await panel('.frame[data-state=observing]').waitFor();await wait(450);
 return {title:await panel('.readout h2').innerText(),view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),angle:await panel('.pose').innerText(),zoom:await panel('.reset').innerText(),mode:await panel('button.map').getAttribute('aria-pressed')==='true'?'等高线':'反射光',label:await panel('canvas').getAttribute('aria-label')}
}
module.exports={names,neighbor:'sir3-ii',title:'Canis I · 冰盆地',science:'虚构卫星；冰盆地形貌基于土星冰卫星的科学类比。等高线为模拟模型高差，并非实测高程。',files:['src/celestial-observers/sir3-i/observer.js','src/celestial-observers/sir3-i/render.js'],read,
 async run(api){
  const {assert,click,snap,compare}=api;const a=await read(api);assert.equal(a.view,'0');assert.equal(a.mode,'反射光');
  const frame=await snap('normal','蓝环升起 · 反射光',a);await click('button.map');
  const b=await read(api);assert.equal(b.mode,'等高线');assert.match(b.label,/相对高度/);
  for(const k of ['angle','zoom','view'])assert.equal(a[k],b[k]);
  const other=await snap('isolines','同机位 · 等高线对照',b);
  await compare(frame,other,[650,468,360,175],'点击「进入近轨观测」，在蓝环升起机位点「等高线」；核对按钮按下状态、图例、画布读值和同一地形的高差着色。',a.mode,b.mode,{angle:a.angle,zoom:a.zoom,view:a.view});
  for(let i=1;i<=7;i++){await click('button[data-view="'+i+'"]');const x=await read(api);assert.equal(x.view,String(i));await snap('preset-'+i,x.title+' · '+x.mode,x)}
  return a
 }};

