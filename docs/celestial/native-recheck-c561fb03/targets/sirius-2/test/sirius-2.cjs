'use strict';
const names={'sirius-2':'Sirius II · 虚构炽漠岩星','sirius-3':'Sirius III · 虚构宽环气巨星'};
async function read({panel,wait}){
 await panel('output').filter({hasText:'°'}).waitFor();await wait(380);
 return {camera:await panel('.coords').innerText(),zoom:await panel('.telemetry .zoom').innerText(),angle:await panel('output').innerText(),band:await panel('.band').innerText(),view:await panel('[data-view][aria-pressed=true]').getAttribute('data-view')}
}
module.exports={names,neighbor:'sirius-3',title:'Sirius II · 炽漠岩星',science:'虚构观测仪。NASA 火星风成地形为类比；光向角为玩家模拟条件，高程、入射仅为假色示意。',files:['src/celestial-observers/sirius-2/index.mjs','src/celestial-observers/sirius-2/planet.mjs'],
read,async run(api){
 const {panel,click,key,snap,compare,assert}=api;
 const a=await read(api);assert.equal(a.view,'disk');assert.equal(a.angle,'71°');
 const frame=await snap('visible','全貌 · 光向角 '+a.angle,a);
 await click('#azimuth');await key('Home');const b=await read(api);assert.equal(b.angle,'0°');
 const next=await snap('illumination','同机位 · 光向角 '+b.angle,b);
 for(const k of ['camera','zoom','band','view'])assert.deepEqual(a[k],b[k]);
 await compare(frame,next,[760,280,320,288],'近轨全貌：点击光向角滑杆，再按 Home 调到最小；核对输出及同一星面区域的照明变化。',a.angle,b.angle,{camera:a.camera,zoom:a.zoom,band:a.band});
 for(const [view,title] of [['rift','赤焰断层'],['storm','硅尘涡'],['pole','北境环山'],['dawn','晨光掠境'],['night','残月弧'],['relief','相对高程 · 假色'],['thermal','入射光 · 假色']]){
  await click('button[data-view="'+view+'"]');const r=await read(api);assert.equal(r.view,view);await snap(view,title+' · '+r.zoom,r);
 }
 return a
}};

