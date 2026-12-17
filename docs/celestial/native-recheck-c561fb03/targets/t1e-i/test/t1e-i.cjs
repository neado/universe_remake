'use strict';
const names={'t1e-i':'Eos〔虚构〕','t1g-i':'Glacies〔虚构〕'};
async function read({panel,wait,assert}){
 await panel('[data-observer=t1e-i][data-rendered]').waitFor({state:'attached',timeout:50000});await panel('.loading').waitFor({state:'hidden'});await wait(240);
 const out={view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),title:await panel('h1').innerText(),engine:await panel('canvas').getAttribute('data-engine')};
 assert.notEqual(out.engine,'fallback');for(const key of ['longitude','zoom','light','percent'])out[key]=await panel('#'+key+'-out').textContent();
 if(out.view==='orbit')out.stats=await panel('.stats').innerText();
 return out
}
module.exports={names,neighbor:'t1g-i',title:'Eos · 盆地观测',science:'TRAPPIST-1 e 为已知行星。Eos 与表面均属虚构，希尔半径内的轨道试算为假设模型，不表示卫星实测数据。',files:['src/celestial-observers/t1e-i/atlas-bridge.mjs','src/celestial-observers/t1e-i/index.mjs','src/celestial-observers/t1e-i/scene.mjs'],read,
 async run(api){
  const {assert,click,key,snap,compare,report}=api;
  const a=await read(api);assert.equal(a.view,'image');assert.equal(a.light,'-73°');
  const frame=await snap('image','目视 · 光向 '+a.light,a);
  await click('input[data-key="light"]');await key('End');const b=await read(api);assert.equal(b.light,'145°');
  for(const k of ['longitude','zoom','view'])assert.equal(a[k],b[k]);
  const other=await snap('light','同机位 · 光向 '+b.light,b);
  await compare(frame,other,[770,295,280,234],'目视：点击光向滑杆，按 End；保持经度与倍率，比较相同星面的光向读数与阴影。',a.light,b.light,{longitude:a.longitude,zoom:a.zoom,view:a.view});
  for(const view of ['flyby','relief','sun','map']){
   await click('button[data-view="'+view+'"]');const x=await read(api);assert.equal(x.view,view);await snap(view,x.title+' · '+x.longitude,x)
  }
  await click('button[data-view="orbit"]');const r=await read(api);await snap('orbit','试算半径 · '+r.percent+' 希尔半径',r);
  await click('input[data-key="percent"]');await key('End');const t=await read(api);assert.equal(t.percent,'65%');assert.notEqual(r.stats,t.stats);
  await snap('orbit-end','试算半径 · '+t.percent+' 希尔半径',t);report.orbitTrial={before:r.stats,after:t.stats};
  await key('Home');const u=await read(api);assert.equal(u.percent,'25%');assert.notEqual(t.stats,u.stats);await snap('orbit-home','试算半径 · '+u.percent+' 希尔半径',u);
  return a
 }};

