'use strict';
async function read({panel,wait}){
  await panel('canvas[data-plate]').waitFor({state:'visible',timeout:30000});await wait(260);
  const canvas=panel('canvas[data-plate]'),phase=panel('input[data-relay-phase]');
  return {view:await canvas.getAttribute('data-plate'),phase:await canvas.getAttribute('data-phase'),display:await panel('label b').textContent(),
    enabled:await phase.isEnabled(),value:await phase.inputValue(),button:await panel('button[data-relay-view][aria-pressed=true]').getAttribute('data-relay-view')};
}
module.exports={
  names:{'dyson-relay-inner':'聚能熔岩前哨星','dyson-garden':'弧光生态花园星'},neighbor:'dyson-garden',title:'Inner Relay · 采集翼凌日',
  science:'受技术迹象研究概念启发。轨道、相位及采集翼均为艺术示意，不是观测记录或工程测量。',
  files:['src/celestial-observers/dyson-relay-inner/index.js','src/celestial-observers/dyson-relay-inner/mount.mjs','src/celestial-observers/_coordinatorAtlas6/sync.mjs'],read,
  async run(api){
    const {click,key,snap,compare,panel,assert}=api;
    const initial=await read(api);assert.equal(initial.view,'arrival');assert.equal(initial.phase,'0');assert.equal(initial.value,'0');
    await snap('arrival','初见 · 近侧熔岩裂谷',initial);
    const view=async (id,title)=>{
      await click('button[data-relay-view="'+id+'"]');
      await panel('canvas[data-plate="'+id+'"]').waitFor({state:'visible'});
      const s=await read(api);assert.equal(s.view,id);assert.equal(s.button,id);
      return {s,f:await snap(id,title,s)};
    };
    await view('transit','凌日 · 初始采集翼 0%');
    const box=await panel('canvas').boundingBox();
    assert(await panel('input[data-relay-phase]').isEnabled());
    await click('input[data-relay-phase]');await key('End');
    await panel('canvas[data-plate=transit][data-phase="1"]').waitFor({state:'visible'});
    const start=await read(api);assert.equal(start.display,'100%');assert.equal(start.value,'100');
    const a={s:start,f:await snap('phase-end','凌日 · 采集翼 100%（逆测起点）',start)};
    await key('Home');await panel('canvas[data-plate=transit][data-phase="0"]').waitFor({state:'visible'});
    const b=await read(api);assert.equal(b.display,'0%');assert.equal(b.value,'0');assert.equal(b.view,a.s.view);
    const f=await snap('phase-home','同机位 · 采集翼 0%',b);
    assert.deepEqual(box,await panel('canvas').boundingBox());
    // The same square inside the star crop on both original viewports; no control labels.
    const {x,y,width:w,height:h}=box,compact=w/h<1.2,cx=x+w*(compact?.59:.608),cy=y+h*(compact?.293:.442),r=compact?w*.135:h*.198;
    const rect=[cx-.70*r,cy-.70*r,1.4*r,1.4*r].map(Math.round);
    await compare(a.f,f,rect,'凌日模式点击相位滑杆，按 Home；从100%逆至0%，同一恒星盘区域测采集翼遮挡变化。',a.s.display,b.display,{view:'transit',box});
    assert(!compact,'Expected full transit layout');
    await api.stableArea(a.f,f,[x+.03*w,y+.62*h,.10*w,.085*h].map(Math.round),'固定前景地壳区域应不随采集翼相位变化。');
    await key('End');await panel('canvas[data-plate=transit][data-phase="1"]').waitFor({state:'visible'});
    assert.deepEqual(await read(api),a.s);await api.control(a.f);assert.equal(api.report.control.rgbMAE,0);
    await key('Home');await panel('canvas[data-plate=transit][data-phase="0"]').waitFor({state:'visible'});
    for(const [id,label] of [['basalt','黑曜岩 · 低角度侧光'],['nightside','夜面 · 热点与裂隙'],['thermal','合成热像 · 相对辐射伪彩，非实测温度'],['grazing','掠日 · 弧形边缘'],['polar','南极 · 断层分支'],['departure','远景 · 采集阵层次']]){
      const q=await view(id,label);if(['basalt','nightside','thermal','polar'].includes(id))assert.equal(q.s.enabled,false);
    }
    await click('input[data-relay-phase]');await key('End');const end=await read(api);assert.equal(end.phase,'1');
    await snap('departure-end','远景 · 采集翼 100%',end);
    return initial;
  }
};
