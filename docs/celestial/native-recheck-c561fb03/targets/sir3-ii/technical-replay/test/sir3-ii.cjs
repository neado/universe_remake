'use strict';
const names={'sir3-i':'Canis I','sir3-ii':'Canis II'};
async function read({panel,wait,assert}){
 await panel('[data-render="ready"]').waitFor({state:'attached',timeout:50000});await wait(270);
 const out={position:await panel('#position').innerText(),view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),mode:await panel('button[data-mode]').getAttribute('aria-pressed'),scan:await panel('button[data-scan]').getAttribute('aria-pressed')};
 for(const k of ['lon','lat','sun','range'])out[k]=await panel('#'+k+'-out').textContent(); 
 const root=panel('[data-render="ready"]');assert.equal(await root.getAttribute('data-preset'),out.view);
 assert.equal(await root.getAttribute('data-mode'),out.mode==='true'?'1':'0');
 assert(Number(await root.getAttribute('data-draws'))>0);return out
}
module.exports={names,neighbor:'sir3-i',title:'Canis II · 冰脊扫描',science:'天狼星 A/B 为实测双星；卡西尼土卫四断崖提供形态类比，Canis II、光向及高程均属虚构。',files:['src/celestial-observers/sir3-ii/index.mjs','src/celestial-observers/sir3-ii/model.mjs','src/celestial-observers/sir3-ii/shader.mjs'],read,
 async run(api){
  const {assert,report,click,snap,sample,key,compare,panel,wait}=api;
  const draws=async()=>Number(await panel('[data-render=ready]').getAttribute('data-draws'));
  const redraw=async(sel)=>{
    const n=await draws();await click(sel);
    await panel('[data-render=ready]:not([data-draws="'+n+'"])').waitFor({state:'attached',timeout:50000});
    assert(await draws()>n);return read(api)
  };
  const preset=v=>redraw('button[data-view="'+v+'"]');
  const a=await read(api);assert.equal(a.view,'arrival');assert.equal(a.mode,'false');
  await snap('arrival','初始机位 · 断阶冰峡',a);
  const b=await preset('disk');assert.equal(b.view,'disk');assert.match(b.position,/模拟反射光/);
  const disk=await snap('disk','全貌 · 模拟反射光',b);
  const c=await redraw('button[data-mode]');assert.match(c.position,/高程伪色/);
  for(const k of ['view','lon','lat','sun','range'])assert.equal(b[k],c[k]);
  const palette=await snap('disk-relief','同机位 · 高程伪色',c);
  await compare(disk,palette,[670,300,276,248],'全貌：开启高程伪色，再点击同一控件复原。','反射光','高程伪色',{longitude:b.lon,latitude:b.lat,sun:b.sun,range:b.range});
  report.channelChange=report.change;
  const rev=await redraw('button[data-mode]');assert.deepEqual(rev,b);await sample('reverse',true);
  report.reverseTest={first:b,changed:c,recovered:rev};
  const u=await preset('crosslight');assert.equal(u.sun,'81°');assert.equal(u.mode,'false');
  const left=await snap('crosslight','逆照 · 光向 +81°',u);
  const v=await preset('grazing');assert.equal(v.sun,'-81°');
  for(const k of ['mode','lon','lat','range'])assert.equal(u[k],v[k]);
  const right=await snap('grazing','同机位 · 掠光 −81°',v);
  await compare(left,right,[670,300,276,248],'逆照 → 掠光 → 逆照；经纬、倍率、取景偏移和滚转相同，光照向量改变。',u.sun,v.sun,{longitude:u.lon,latitude:u.lat,range:u.range,mode:'反射光',framingXYRoll:[.08,.05,.31]});
  report.change.delta={value:-162,unit:'displayed simulated sun degrees',solarElevationTerm:[-.46,.46]};
  const z=await preset('crosslight');assert.deepEqual(z,u);await sample('light-return',true);
  report.opposed={first:u,changed:v,recovered:z};
  for(const [view,title] of [['south','南巡'],['far','背面'],['pole','北望'],['relief','高程']]){
   const x=await preset(view);assert.equal(x.view,view);await snap(view,title+' · '+x.lon+' / '+x.lat,x)
  }
  await click('button[data-scan]');
  const probe=async(line)=>{
    await wait(180);const state=await read(api);assert.equal(state.view,'relief');assert.equal(state.scan,'true');assert.equal(state.mode,'true');
    const value=await panel('#stats').innerText();assert.match(value,/相对起伏\s+\d+\.\d+% R/);
    assert.equal(await panel('#line-out').innerText(),line+'%');
    const path=await panel('.scan svg path').getAttribute('d');assert(path&&path.includes('L'));
    return {state,line:line+'%',value,path}
  };
  const p=await probe(50);const frame=async(slug,r)=>snap(slug,'剖面 '+r.line+' · '+r.value,{state:r.state,line:r.line,value:r.value});
  await frame('scan-centre',p);await click('input[data-scan-y]');await key('Home');const q=await probe(15);await frame('scan-home',q);
  await key('End');const r=await probe(85);await frame('scan-end',r);
  assert.notEqual(p.value,r.value);assert.equal(new Set([p.path,q.path,r.path]).size,3);
  await redraw('button[data-reset]');const s=await probe(50);assert.deepEqual(s,p);await sample('scan-return',true);
  report.transect={first:p,home:q,end:r,recovered:s,action:'高程预设开剖面，点横切位置，按 Home、End，再复位。'};
  return a
 }};
