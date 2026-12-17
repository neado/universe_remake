'use strict';
async function read({panel,wait}){
  await wait(240);
  return {view:await panel('[data-remnant-view][aria-pressed=true]').getAttribute('data-remnant-view'),
    band:await panel('[data-remnant-band][aria-pressed=true]').getAttribute('data-remnant-band'),status:await panel('[role=status]').innerText()};
}
module.exports={
  names:{'velad-i':'Remnant I','velac-i':'Beacon I'},neighbor:'velac-i',title:'Remnant I · 断崖与层理',
  science:'卫星及其地形为虚构；层理为程序生成的模拟色带，不是光谱或遥感实测。',
  files:['src/celestial-observers/velad-i/bridge.mjs','src/celestial-observers/velad-i/globe.mjs','src/celestial-observers/velad-i/model.mjs','src/celestial-observers/velad-i/controls.mjs'],read,
  async run(api){
    const {click,key,snap,assert,compare,control}=api,initial=await read(api);
    assert.equal(initial.view,'rift');assert.equal(initial.band,'natural');
    await snap('natural','断崖 · 自然色',initial);
    const take=async (slug,title,view,band)=>{
      const s=await read(api);assert.equal(s.view,view);assert.equal(s.band,band);
      return await snap(slug,title,s);
    };
    await click('[data-remnant-band=relief]');const a=await take('relief','断崖 · 低角度地形','rift','relief');
    await key('m');const b=await take('strata','断崖 · 层理假色','rift','strata');
    await compare(a,b,[840,378,175,146],'断崖同一朝向：点击低角度地形，焦点留在观测模式按钮，按 M 切至层理假色。','低角度地形','层理假色',{view:'rift',material:'uBand',focalArea:'断崖',spin:'pose locked'});
    await click('[data-remnant-band=relief]');assert.deepEqual(await read(api),a.reading);await control(a);
    await click('[data-remnant-view=basin]');await take('basin-low','撞击盆地 · 低角度','basin','relief');
    await click('[data-remnant-band=natural]');const ba=await take('basin-natural','撞击盆地 · 自然色','basin','natural');
    await click('[data-remnant-band=strata]');const bb=await take('basin-strata','撞击盆地 · 层理假色','basin','strata');
    await compare(ba,bb,[840,378,175,146],'撞击盆地同机位：从自然色切换至层理假色。','自然色','层理假色',{view:'basin',material:'uBand',focalArea:'撞击盆地',spin:'pose locked'});
    await click('[data-remnant-view=far]');await take('far-strata','背面 · 层理假色','far','strata');
    await click('[data-remnant-band=natural]');await take('far-natural','背面 · 自然色','far','natural');
    await click('[data-remnant-band=relief]');await take('far-low','背面 · 低角度','far','relief');
    return initial;
  }
};
