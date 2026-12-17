'use strict';
const names={'sirius-2':'Sirius II · 虚构炽漠岩星','sirius-3':'Sirius III · 虚构宽环气巨星'};
async function read({panel,wait}){
 await panel('.s3-root[data-rendered=true]').waitFor({state:'attached',timeout:45000});await wait(240);
 return {view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),title:await panel('[data-title]').innerText(),angles:await panel('[data-angles]').innerText(),zoom:await panel('.reset').innerText(),orbit:await panel('.orbit').getAttribute('aria-pressed')};
}
module.exports={names,neighbor:'sirius-2',title:'Sirius III · 宽环气巨星',science:'天狼星 A/B 为真实双星。本观测仪的天体、环带、尺度均为虚构；卡西尼土星环影为科学类比。',files:['src/celestial-observers/sirius-3/index.mjs','src/celestial-observers/sirius-3/scene.mjs'],read,
 async run(api){
  const {assert,click,snap,compare}=api;const a=await read(api);assert.equal(a.zoom,'1.0×');assert.equal(a.orbit,'false');
  const frame=await snap('crown','宽环 · '+a.zoom,a);
  await click('button[data-zoom="1"]');const b=await read(api);assert.equal(b.zoom,'1.2×');assert.equal(a.angles,b.angles);assert.equal(a.view,b.view);
  await snap('crown-zoom','同机位放大 · '+b.zoom,b);
  await click('button.reset');const h=await read(api);assert.deepEqual(h,a);
  await click('button.cross');
  await api.page.waitForFunction(()=>{const r=document.querySelector('dialog[open][data-atlas-observation-panel="sirius-3"] .s3-root');return r?.dataset.hemisphere==='south'&&r?.dataset.rendered==='true'&&!r?.querySelector('button.cross')?.disabled},null,{timeout:70000,polling:150});
  const c=await read(api);assert.equal(c.view,a.view);assert.equal(c.zoom,a.zoom);assert.equal(c.orbit,a.orbit);
  const angle=s=>s.angles.match(/(\d+)°.*?([+−-]\d+)°/u).slice(1);
  const A=angle(a),C=angle(c);assert.equal(A[0],C[0]);assert.equal(A[1],'+17');assert.equal(C[1],'−17');
  const crossed=await snap('ring-crossing','穿越环面 · 固定方位与倍率 · '+C[1]+'°',c);
  await compare(frame,crossed,[1020,225,320,418],'观测仪点击「穿越环面」。仅改变视角仰角，方位、倍率、预设及光源配置固定；测实际环带像素。',A[1]+'°',C[1]+'°',{azimuth:A[0]+'°',view:a.view,zoom:a.zoom,orbit:a.orbit,elevationDeltaDegrees:-34});
  for(let i=1;i<=7;i++){await click('button[data-view="'+i+'"]');const x=await read(api);assert.equal(x.view,String(i));await snap('preset-'+i,x.title+' · '+x.zoom,x)}
  return a
 }};

