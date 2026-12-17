'use strict';
const names={'sirius-2':'Sirius II · 虚构炽漠岩星','sirius-3':'Sirius III · 虚构宽环气巨星'};
const read=async({panel,wait})=>{
 await panel('output').filter({hasText:'°'}).waitFor();await wait(450);
 return {camera:await panel('.coords').innerText(),zoom:await panel('.zoom').innerText(),angle:await panel('output').innerText(),band:await panel('.band').innerText(),view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view')};
};
module.exports={names,neighbor:'sirius-3',title:'Sirius II · 独立复跑',science:'天狼星 II 为虚构，光向角为玩家模拟条件，入射光不是温度。',files:['src/celestial-observers/sirius-2/index.mjs','src/celestial-observers/sirius-2/planet.mjs'],read,
 async run(api){
  const {assert,panel,click,key,snap,sample,compare,report}=api;
  const a=await read(api);
  assert.equal(a.view,'disk');assert.equal(a.angle,'71°');assert.equal(a.zoom,'1.00×');
  const f0=await snap('default','初入近轨仪 · 光向角 71°',a);
  await click('#azimuth');await key('Home');const b=await read(api);
  assert.deepEqual(b,{...a,angle:'0°'});
  const f1=await snap('home','同机位 · Home 调至 0°',b);
  await compare(f0,f1,[760,280,320,288],'点击光向角滑杆并按 Home，光向角从初始显示 71° 调到 0°，量取同一星面区域。',a.angle,b.angle,{camera:a.camera,zoom:a.zoom,band:a.band});
  await key('End');const c=await read(api);
  assert.deepEqual(c,{...a,angle:'180°'});
  await snap('end','同机位 · End 调至 180°',c);
  await key('Home');const d=await read(api);assert.deepEqual(d,b);await sample('home-recovery',true);
  await click('button.reset');const e=await read(api);assert.deepEqual(e,a);await sample('button-recovery',true);
  report.unrelatedControls={first:a,min:b,max:c,minAgain:d,resetButton:e};
  for(const [k,label] of [['relief','同机位 · 相对高程假色'],['night','残月弧'],['dawn','晨光掠境'],['pole','北境环山'],['storm','硅尘涡'],['rift','赤焰断层'],['thermal','入射光 · 假色']]){
   await click('button[data-view="'+k+'"]');const v=await read(api);assert.equal(v.view,k);
   if(k==='relief')for(const x of ['camera','zoom','angle'])assert.equal(v[x],a[x]);
   await snap(k,label+' · '+v.zoom,v);
  }
  return a;
 }
};
