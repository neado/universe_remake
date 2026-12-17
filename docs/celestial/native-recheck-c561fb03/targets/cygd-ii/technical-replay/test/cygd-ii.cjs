'use strict';
// Playwright harness: the real Atlas observation dialog, never the component page.
async function read({panel,wait}) {
  await panel('.sky canvas').waitFor({state:'visible'});
  await wait(180);
  const readout={};
  for (const field of ['kind','transmit','depth','radius']) readout[field]=await panel('[data-'+field+']').innerText();
  for (const field of ['percent','mode','angle']) readout[field]=await panel('button[data-'+field+'][aria-pressed=true]').getAttribute('data-'+field);
  readout.clean=await panel('button[data-clean]').getAttribute('aria-pressed');
  readout.wide=await panel('button[data-wide]').getAttribute('aria-pressed');
  readout.play=await panel('button[data-play]').getAttribute('aria-pressed');
  return readout;
}
module.exports={
  names:{'cygd-ii':'Cygnus M2','cygc-i':'Swan I'},neighbor:'cygc-i',title:'Cygnus M2 · 外环掩星台',
  science:'借鉴卡西尼恒星掩星的测光原理；卫星、环宽及透过率均为游戏模型，非实测。',
  files:['src/celestial-observers/cygd-ii/index.mjs','src/celestial-observers/_coordinatorAtlas6/sync.mjs'],read,
  async run(api) {
    const {click,panel,snap,compare,assert,report}=api;
    const initial=await read(api);
    assert.deepEqual([initial.mode,initial.angle,initial.percent,initial.wide,initial.play],['light','34','25','false','false']);
    assert.equal(initial.clean,'false');
    // Remove the moving marker, guides and captions to isolate the actual star plus its bloom.
    await click('button[data-clean]');
    assert.equal(await panel('button[data-clean]').getAttribute('aria-pressed'),'true');
    // Click even the selected stop: scroll via a player action before taking either side.
    const move=async (p,slug,label,expected)=>{
      await click('button[data-percent="'+p+'"]');
      const seen=await read(api);
      assert.equal(seen.percent,String(p));assert.equal(seen.angle,'34');assert.equal(seen.transmit,expected);
      assert.equal(seen.clean,'true');assert.equal(seen.mode,'light');assert.equal(seen.wide,'false');
      const box=await panel('.sky canvas').boundingBox();
      return {seen,box,frame:await snap(slug,label+' · 34° · '+seen.transmit,seen)};
    };
    const a=await move(19,'slit','狭缝','98.1%'),b=await move(25,'dense','密环','17.6%');
    assert.equal(a.seen.depth,'0.011');assert.equal(b.seen.depth,'0.971');assert.deepEqual(a.box,b.box);
    const {x,y,width:w,height:h}=a.box;
    // The two model sightlines are centered at (519,502) and (450,524) in 1440x768.
    const rect=[x+430*w/1440,y+483*h/768,108*w/1440,62*h/768].map(Math.round);
    await compare(a.frame,b.frame,rect,'34° 固定视场下，从狭缝逆切密环，核对星点亮度与透过率。',a.seen.transmit,b.seen.transmit,{mode:'light',elevation:34,wide:false,clean:true,box:a.box});
    report.occultation={before:a.seen,after:b.seen,deltaOpticalDepth:+(parseFloat(b.seen.depth)-parseFloat(a.seen.depth)).toFixed(3),deltaPercentagePoints:+(parseFloat(b.seen.transmit)-parseFloat(a.seen.transmit)).toFixed(1)};
    await click('button[data-percent="19"]');
    assert.deepEqual(await read(api),a.seen);await api.control(a.frame);assert.equal(report.control.rgbMAE,0);
    await move(76,'emerge','出掩','14.2%');await move(50,'disk','母星盘遮挡','0.0%');
    await move(12,'thin','外环薄幕','56.9%');await move(5,'clear','环外校准','100.0%');
    await click('button[data-percent="25"]');
    for(const [angle,transmit] of [[60,'32.6%'],[14,'1.8%']]) {
      await click('button[data-angle="'+angle+'"]');const s=await read(api);
      assert.equal(s.percent,'25');assert.equal(s.angle,String(angle));assert.equal(s.transmit,transmit);assert.equal(s.depth,b.seen.depth);
      await snap('angle-'+angle,'同一密环 · '+angle+'° · '+s.transmit,s);
    }
    await click('button[data-mode=depth]');const d=await read(api);assert.equal(d.mode,'depth');
    await snap('depth','法向光深 · τ = '+d.depth,d);
    return initial;
  }
};
