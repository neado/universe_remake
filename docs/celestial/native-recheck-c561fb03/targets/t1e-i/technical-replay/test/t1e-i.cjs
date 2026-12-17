'use strict';
const names={'t1e-i':'Eos〔虚构〕','t1g-i':'Glacies〔虚构〕'};
async function read({panel,wait,assert}){
 await panel('[data-observer=t1e-i][data-rendered]').waitFor({state:'attached',timeout:50000});await panel('.loading').waitFor({state:'hidden'});await wait(240);
 const out={view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),title:await panel('h1').innerText(),engine:await panel('canvas').getAttribute('data-engine')};
 assert.notEqual(out.engine,'fallback');for(const key of ['longitude','zoom','light','percent'])out[key]=await panel('#'+key+'-out').textContent();
 if(out.view==='orbit')out.stats=await panel('.stats').innerText();
 assert.equal(out.engine,({map:'map',orbit:'diagram'})[out.view]||'mesh');
 const rendered=JSON.parse(await panel('[data-observer=t1e-i]').getAttribute('data-rendered'));
 assert.deepEqual(rendered,{view:out.view,longitude:parseFloat(out.longitude),zoom:parseFloat(out.zoom),light:parseFloat(out.light),percent:parseInt(out.percent)});
 return out
}
module.exports={names,neighbor:'t1g-i',title:'Eos · 盆地观测',science:'TRAPPIST-1 e 为已知行星。Eos 与表面均属虚构，希尔半径内的轨道试算为假设模型，不表示卫星实测数据。',files:['src/celestial-observers/t1e-i/atlas-bridge.mjs','src/celestial-observers/t1e-i/index.mjs','src/celestial-observers/t1e-i/scene.mjs'],read,
 async run(api){
  const {assert,report,click,snap,sample,key,compare}=api;
  const a=await read(api);assert.equal(a.view,'image');assert.equal(a.light,'-73°');
  const first=await snap('image','目视 · 光向 −73°',a);
  await click('input[data-key=light]');await key('End');const b=await read(api);assert.equal(b.light,'145°');
  for(const k of ['view','zoom','longitude','percent','engine'])assert.equal(a[k],b[k]);
  const second=await snap('light','同机位 · 光向 +145°',b);
  await compare(first,second,[770,295,280,234],'目视光向：点滑杆、End，同一盆地对照光照，点重置视角复原。',a.light,b.light,{view:a.view,zoom:a.zoom,longitude:a.longitude});
  report.change.delta={value:218,unit:'signed change of displayed simulated light angle (degrees, unwrapped)'};
  await click('button.reset');const reverse=await read(api);assert.deepEqual(reverse,a);await sample('reverse',true);
  report.reverseTest={first:a,changed:b,recovered:reverse};
  await click('input[data-key=light]');await key('Home');const limb=await read(api);
  assert.equal(limb.light,'-145°');for(const k of ['view','zoom','longitude'])assert.equal(a[k],limb[k]);
  await snap('other-side','同机位 · 光向 −145°',limb);
  await click('button.reset');await click('button[data-view=orbit]');const r=await read(api);
  assert.equal(r.percent,'34%');assert.match(r.stats,/29,376 km.+16\.7 h/);
  await snap('orbit','试算 34% · '+r.stats.split(' · ').slice(0,2).join(' / '),r);
  await click('input[data-key=percent]');await key('Home');const u=await read(api);assert.equal(u.percent,'25%');
  await snap('orbit-home','试算 25% · '+u.stats.split(' · ').slice(0,2).join(' / '),u);
  await key('End');const v=await read(api);assert.equal(v.percent,'65%');assert.match(v.stats,/56,159 km.+44\.2 h/);
  await snap('orbit-end','试算 65% · '+v.stats.split(' · ').slice(0,2).join(' / '),v);
  // A fresh entry at baseline, after reversing the challenge endpoints.
  await click('button.reset');await click('button[data-view=orbit]');const rr=await read(api);assert.deepEqual(rr,r);
  await sample('orbit-return',true);
  report.orbitTrial={first:r,home:u,end:v,recovered:rr,action:'试算半径：点击滑条后 Home、End，重置后再进轨道。'};
  for(const view of ['map','sun','relief','flyby']){
   await click('button[data-view="'+view+'"]');const x=await read(api);assert.equal(x.view,view);await snap(view,x.title+' · '+x.longitude,x)
  }
  return a
 }};
