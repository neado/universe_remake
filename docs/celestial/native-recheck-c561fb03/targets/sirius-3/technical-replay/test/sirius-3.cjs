'use strict';
const names={'sirius-2':'Sirius II · 虚构炽漠岩星','sirius-3':'Sirius III · 虚构宽环气巨星'};
const read=async({panel,wait})=>{
 await panel('.s3-root[data-rendered=true]').waitFor({state:'attached',timeout:50000});await wait(260);
 return {view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),title:await panel('[data-title]').innerText(),angles:await panel('[data-angles]').innerText(),zoom:await panel('.reset').innerText(),orbit:await panel('.orbit').getAttribute('aria-pressed')};
};
module.exports={names,neighbor:'sirius-2',title:'Sirius III · 独立穿环复跑',science:'天狼星 A/B 为真实双星；虚构行星及星环。卡西尼土星环影是科学类比。',files:['src/celestial-observers/sirius-3/index.mjs','src/celestial-observers/sirius-3/scene.mjs'],read,
 async run(api){
  const {assert,click,snap,sample,compare,report,page}=api;
  const a=await read(api),angle=x=>x.angles.match(/(\d+)°.*?([+−-]\d+)°/u).slice(1);
  const match=async target=>page.waitForFunction(expected=>{
   const root=document.querySelector('dialog[open][data-atlas-observation-panel=sirius-3] .s3-root');
   return root?.dataset.hemisphere===expected&&root?.dataset.rendered==='true'&&!root?.querySelector('button.cross')?.disabled;
  },target,{timeout:70000,polling:150});
  const aAngles=angle(a);
  assert.deepEqual(aAngles,['091','+17']);assert.equal(a.view,'0');assert.equal(a.zoom,'1.0×');assert.equal(a.orbit,'false');
  const start=await snap('north','北侧同机位基线 · +17°',a);
  await click('button.cross');await match('south');const b=await read(api);const bAngles=angle(b);
  assert.deepEqual(bAngles,['091','−17']);
  for(const k of ['view','title','zoom','orbit'])assert.equal(b[k],a[k]);
  const crossed=await snap('south','穿越环面 · 南侧 −17°',b);
  await compare(start,crossed,[1160,270,140,307],'在 091° 方位、1.0× 倍率点击「穿越环面」，量取不含球缘/HUD 的右侧环带区域。',aAngles[1]+'°',bAngles[1]+'°',{azimuth:'091°',view:a.view,zoom:a.zoom,orbit:a.orbit,elevationDeltaDegrees:-34,projectionOnly:true});
  await click('button.cross');await match('north');const c=await read(api);assert.deepEqual(c,a);
  await sample('north-reverse',true);report.reverseTest={first:a,crossed:b,recovered:c};
  for(const i of [7,6,5,4,3,2,1]){
   await click('button[data-view="'+i+'"]');const p=await read(api);assert.equal(p.view,String(i));await snap('preset-'+i,p.title+' · '+p.zoom,p);
  }
  return a;
 }
};
