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
    const take=async(slug,title,view,band)=>{
      const s=await read(api);assert.equal(s.view,view);assert.equal(s.band,band);
      return snap(slug,title,s);
    };
    await click('[data-remnant-band=strata]');
    const a=await take('rift-strata-first','断崖 · 层理假色（A）','rift','strata');
    await key('m');await take('rift-natural-cycle','断崖 · M 循环至自然色','rift','natural');
    await key('m');const b=await take('rift-relief-second','断崖 · M 循环至低角度地形（B）','rift','relief');
    const rect=[840,378,175,146];
    await compare(a,b,rect,'先选层理假色，再从同一控件焦点按两次 M（经自然色）切到低角度地形；画幅不变。','层理假色','低角度地形',{view:'rift',material:'uBand',focalArea:'断崖',spin:'native route pose locked'});
    await click('[data-remnant-band=strata]');assert.deepEqual(await read(api),a.reading);await control(a);
    await click('[data-remnant-view=basin]');const ba=await take('basin-strata-first','撞击盆地 · 层理假色','basin','strata');
    await click('[data-remnant-band=natural]');const bb=await take('basin-natural-second','撞击盆地 · 自然色','basin','natural');
    await compare(ba,bb,rect,'同一盆地机位反向改变材质，从层理假色切回自然色。','层理假色','自然色',{view:'basin',material:'uBand',focalArea:'撞击盆地',spin:'native route pose locked'});
    await click('[data-remnant-band=relief]');await take('basin-relief','撞击盆地 · 低角度地形','basin','relief');
    await click('[data-remnant-view=far]');await take('far-relief','背面 · 低角度地形','far','relief');
    await click('[data-remnant-band=strata]');await take('far-strata','背面 · 层理假色','far','strata');
    await click('[data-remnant-band=natural]');await take('far-natural','背面 · 自然色','far','natural');
    return initial;
  }
};
