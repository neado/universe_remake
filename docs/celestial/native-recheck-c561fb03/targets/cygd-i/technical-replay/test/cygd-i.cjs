'use strict';
async function read({panel,wait}){
  await wait(240);
  return {view:await panel('[data-ice-view][aria-pressed=true]').getAttribute('data-ice-view'),
    band:await panel('[data-ice-light][aria-pressed=true]').getAttribute('data-ice-light'),status:await panel('output').innerText()};
}
module.exports={
  names:{'cygd-i':'Cygnus M1','cygd-ii':'Cygnus M2'},neighbor:'cygd-ii',title:'Cygnus M1 · 折断冰带',
  science:'虚构冰卫星；冷暖侧光来自双光源模型，不表示实测温度或冰的成分。',
  files:['src/celestial-observers/cygd-i/bridge.mjs','src/celestial-observers/cygd-i/broken-ice.mjs'],read,
  async run(api){
    const {click,snap,assert,wait,compare,control}=api,initial=await read(api);
    assert.equal(initial.view,'wide');assert.equal(initial.band,'survey');
    const take=async(slug,title,view,band)=>{
      const s=await read(api);assert.equal(s.view,view);assert.equal(s.band,band);
      return snap(slug,title,s);
    };
    await take('wide-start','全盘 · 默认双光','wide','survey');
    await click('[data-ice-view=scarp]');await wait(700);await take('scarp-both','断层 · 双光','scarp','survey');
    await click('[data-ice-light=cool]');const a=await take('scarp-cool-first','断层 · 冷侧光（A）','scarp','cool');
    await click('[data-ice-light=warm]');const b=await take('scarp-warm-second','断层 · 暖侧光（B）','scarp','warm');
    await compare(a,b,[861,305,230,145],'断层镜头固定；先冷侧、再暖侧，比较同一冰崖的受光和阴影。','冷侧光','暖侧光',{view:'scarp',material:'iceWeights',focalArea:'断层',spin:'native route pose locked'});
    await click('[data-ice-light=cool]');assert.deepEqual(await read(api),a.reading);await control(a);
    await click('[data-ice-view=limb]');await take('limb-cool','斜掠 · 冷侧光','limb','cool');
    await click('[data-ice-light=warm]');await take('limb-warm','斜掠 · 暖侧光','limb','warm');
    await click('[data-ice-view=far]');await take('far-warm','背面 · 暖侧光','far','warm');
    await click('[data-ice-light=survey]');await take('far-both','背面 · 双光','far','survey');
    await click('[data-ice-light=cool]');await take('far-cool','背面 · 冷侧光','far','cool');
    return initial;
  }
};
