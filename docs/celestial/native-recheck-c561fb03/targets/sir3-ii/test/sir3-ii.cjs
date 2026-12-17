'use strict';
const names={'sir3-i':'Canis I','sir3-ii':'Canis II'};
async function read({panel,wait}){
 await panel('[data-render="ready"]').waitFor({state:'attached',timeout:50000});await wait(270);
 const out={position:await panel('#position').innerText(),view:await panel('button[data-view][aria-pressed=true]').getAttribute('data-view'),mode:await panel('button[data-mode]').getAttribute('aria-pressed'),scan:await panel('button[data-scan]').getAttribute('aria-pressed')};
 for(const k of ['lon','lat','sun','range'])out[k]=await panel('#'+k+'-out').textContent();return out
}
module.exports={names,neighbor:'sir3-i',title:'Canis II · 冰脊扫描',science:'天狼星 A/B 为实测双星；卡西尼土卫四断崖提供形态类比，Canis II、光向及高程均属虚构。',files:['src/celestial-observers/sir3-ii/index.mjs','src/celestial-observers/sir3-ii/model.mjs','src/celestial-observers/sir3-ii/shader.mjs'],read,
 async run(api){
  const {assert,click,key,panel,snap,compare,wait,report}=api;const a=await read(api);assert.equal(a.view,'arrival');assert.equal(a.mode,'false');
  await snap('arrival','掠境 · 断阶冰峡',a);await click('button[data-view="disk"]');const b=await read(api);assert.match(b.position,/模拟反射光/);
  const frame=await snap('disk','全貌 · 模拟反射光',b);await click('button[data-mode]');
  const c=await read(api);assert.match(c.position,/高程伪色/);for(const k of ['view','lon','lat','sun','range'])assert.equal(b[k],c[k]);
  const other=await snap('disk-relief','同机位 · 高程伪色',c);
  await compare(frame,other,[670,300,276,248],'全貌：点击「高程」。经纬、光向和视半径不变，核对反射光与高程伪色通道。',b.position,c.position,{longitude:b.lon,latitude:b.lat,sun:b.sun,range:b.range});
  for(const [view,title] of [['grazing','掠光'],['crosslight','逆照'],['relief','高程'],['pole','北望'],['far','背面'],['south','南巡']]){
   await click('button[data-view="'+view+'"]');const x=await read(api);assert.equal(x.view,view);await snap(view,title+' · '+x.lon+' / '+x.lat,x)
  }
  await click('button[data-view="relief"]');await read(api);await click('button[data-scan]');await wait(240);
  const stats=async()=>({line:await panel('#line-out').innerText(),value:await panel('#stats').innerText()});const prev=await stats();
  await snap('scan-centre','剖面 · 横切 '+prev.line,prev);await click('input[data-scan-y]');await key('End');await wait(240);const next=await stats();
  await snap('scan-end','剖面 · 横切 '+next.line,next);report.transect={prev,next};assert.notEqual(prev.value,next.value);assert.notEqual(prev.line,next.line);
  return a
 }};

