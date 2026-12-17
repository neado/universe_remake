'use strict';
const names={'t1e-i':'Eos〔虚构〕','t1g-i':'Glacies〔虚构〕'};
async function read({panel,wait,assert}){
 await panel('canvas[data-ready=true]').waitFor({timeout:50000});await wait(180);
 const out={view:await panel('button[data-stop][aria-current=true]').getAttribute('data-stop'),title:await panel('[data-place]').innerText(),pose:await panel('.gl-coords').innerText(),light:await panel('output').innerText(),sensor:await panel('[data-sensor]').innerText(),mode:await panel('button[data-mode][aria-pressed=true]').getAttribute('data-mode')};
 const c=panel('canvas');out.channel=await c.getAttribute('data-channel');out.raw=await c.getAttribute('data-pose');
 out.fly=await panel('.glacies-instrument').getAttribute('data-fly');
 assert.equal(await c.getAttribute('data-ready'),'true');assert.equal(out.mode,out.channel);
 const [lon,lat,zoom,light]=out.raw.split('/').map(Number);
 assert.equal(Number.parseInt(out.light),Math.round(light*180/Math.PI));
 assert(out.pose.endsWith(zoom.toFixed(2)+'×'));assert(out.sensor.includes(out.fly==='true'?'低空掠视':'轨道成像'));
 return out
}
module.exports={names,neighbor:'t1e-i',title:'Glacies · 裂隙观测',science:'TRAPPIST-1 g 为已知行星。Glacies 为虚构冰月，冰脊形貌借鉴木卫二；通道为模拟可见光和相对高差，并非实测。',files:['src/celestial-observers/t1g-i/atlas-bridge.mjs','src/celestial-observers/t1g-i/glacies.mjs','src/celestial-observers/t1g-i/optics.mjs'],read,
 async run(api){
  const {assert,report,click,snap,sample,key,compare,panel,page}=api;
  const a=await read(api);assert.equal(a.view,'0');assert.equal(a.mode,'visible');
  const f=await snap('visible','初照 · 模拟可见光',a);
  await click('button[data-mode=relief]');const b=await read(api);
  assert.equal(b.mode,'relief');assert.match(b.sensor,/相对高差/);assert.equal(a.raw,b.raw);
  const g=await snap('relief','同机位 · 相对高差',b);
  await compare(f,g,[695,295,320,230],'冰脊初照：点击假色地势，在同一片冰脊测量相对高差着色，再按 M 恢复。',a.sensor,b.sensor,{pose:a.pose,light:a.light,view:a.view});
  await key('m');const reverse=await read(api);assert.deepEqual(reverse,a);await sample('reverse',true);
  report.reverseTest={first:a,changed:b,recovered:reverse};report.channelChange=report.change;
  await click('button[data-stop="1"]');const low=await read(api);
  assert.equal(low.title,'裂谷低掠');assert.equal(low.view,'1');assert.equal(low.fly,'true');assert.equal(low.mode,'visible');
  assert.match(low.pose,/26°S\s+12°W\s+\/\s+1\.00×/);assert.equal(low.light,'-77°');
  const left=await snap('skim-before','裂谷低掠 · 可见光 −77°',low);
  // Aim a physical pointer near the requested tick, then trim via trusted keys.
  const input=panel('input[aria-label="模拟光向"]'),rect=await input.boundingBox();assert(rect&&rect.width>60);
  await page.mouse.click(rect.x+rect.width*247/340,rect.y+rect.height/2);
  const tick=Number(await input.inputValue());assert(Number.isInteger(tick)&&Math.abs(tick-77)<=32,'slider targeting failed');
  for(let i=0;i<Math.abs(tick-77);i++)await key(tick>77?'ArrowLeft':'ArrowRight');
  assert.equal(await input.inputValue(),'77');
  const high=await read(api);assert.equal(high.light,'77°');
  for(const k of ['view','pose','sensor','fly','channel','mode'])assert.equal(high[k],low[k]);
  assert.deepEqual(low.raw.split('/').slice(0,3),high.raw.split('/').slice(0,3));
  const right=await snap('skim-after','同机位 · 可见光 +77°',high);
  await compare(left,right,[640,480,400,170],'02 裂谷低掠：在可见光下点击模拟光向滑杆，以方向键微调至 +77°；只改变光向，再按 R 恢复。',low.light,high.light,{view:low.view,pose:low.pose,sensor:low.sensor,mode:low.mode});
  report.change.delta={value:154,unit:'displayed simulated light degrees (rounded)',rawRad:[low.raw,high.raw].map(x=>Number(x.split('/')[3]))};
  await key('r');const restored=await read(api);assert.deepEqual(restored,low);await sample('skim-return',true);
  report.skim={first:low,changed:high,recovered:restored,tick};
  for(const i of [7,6,5,4,3,2]){await click('button[data-stop="'+i+'"]');const x=await read(api);assert.equal(x.view,String(i));await snap('pass-'+i,x.title+' · '+x.light,x)}
  return a
 }};
