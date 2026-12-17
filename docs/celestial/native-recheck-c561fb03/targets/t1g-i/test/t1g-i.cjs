'use strict';
const names={'t1e-i':'Eos〔虚构〕','t1g-i':'Glacies〔虚构〕'};
async function read({panel,wait}){
 await panel('canvas[data-ready=true]').waitFor({timeout:50000});await wait(180);
 return {view:await panel('button[data-stop][aria-current=true]').getAttribute('data-stop'),title:await panel('[data-place]').innerText(),pose:await panel('.gl-coords').innerText(),light:await panel('output').innerText(),sensor:await panel('[data-sensor]').innerText(),mode:await panel('button[data-mode][aria-pressed=true]').getAttribute('data-mode')};
}
module.exports={names,neighbor:'t1e-i',title:'Glacies · 裂隙观测',science:'TRAPPIST-1 g 为已知行星。Glacies 为虚构冰月，冰脊形貌借鉴木卫二；通道为模拟可见光和相对高差，并非实测。',files:['src/celestial-observers/t1g-i/atlas-bridge.mjs','src/celestial-observers/t1g-i/glacies.mjs','src/celestial-observers/t1g-i/optics.mjs'],read,
 async run(api){
  const {assert,click,snap,compare}=api;
  const a=await read(api);assert.equal(a.view,'0');assert.equal(a.mode,'visible');const frame=await snap('visible','冰脊初照 · 可见光模拟',a);
  await click('button[data-mode=relief]');const b=await read(api);assert.equal(b.mode,'relief');assert.match(b.sensor,/相对高差/);
  for(const k of ['pose','light','view'])assert.equal(a[k],b[k]);
  const other=await snap('relief','同机位 · 假色地势',b);
  await compare(frame,other,[695,295,320,230],'冰脊初照：点「假色地势」。光向、坐标和倍率不变，核对传感器读值和同一区域地势。',a.sensor,b.sensor,{pose:a.pose,light:a.light,view:a.view});
  for(let i=1;i<=7;i++){await click('button[data-stop="'+i+'"]');const x=await read(api);assert.equal(x.view,String(i));await snap('preset-'+i,x.title+' · '+x.light,x)}
  return a
 }};

