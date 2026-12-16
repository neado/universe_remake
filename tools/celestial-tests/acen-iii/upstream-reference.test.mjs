import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { ACEN_III, ACEN_III_FEATURE_COUNT, ACEN_III_VIEWS, createAcenIIIObserver, renderAcenIII, resolveAcenIIIView, sampleAcenIII } from '../../../src/celestial-observers/acen-iii/index.js';

test('stable exact route, parent and scope', () => {
  assert.equal(ACEN_III.id, 'acen-iii');
  assert.equal(ACEN_III.route, 'atlas-orbit:acen-iii');
  assert.equal(ACEN_III.parentId, 'alpha-cen-ab');
  assert.equal(ACEN_III.provenance, 'FICTION');
  assert.equal(ACEN_III.supportsSurfaceLanding, false);
  assert.equal(new Set(ACEN_III_VIEWS.map(v => v.id)).size, 8);
  assert.equal(resolveAcenIIIView(), ACEN_III_VIEWS[0]);
  assert.throws(() => resolveAcenIIIView('wrong'), RangeError);
  assert.throws(() => sampleAcenIII(0, 91), RangeError);
  assert.throws(() => sampleAcenIII(NaN, 1), RangeError);
});
test('procedural atlas is deterministic, continuous at longitude seam and not a flat map', () => {
  const range = [];
  for (const lat of [-90,-70,-30,0,25,60,90]) {
    const a=sampleAcenIII(-180,lat), b=sampleAcenIII(180,lat);
    assert.ok(Math.abs(a.relief-b.relief)<1e-10);
    assert.ok(Math.abs(a.albedo-b.albedo)<1e-10);
    for(let i=0;i<360;i+=10) range.push(sampleAcenIII(i,lat));
  }
  // The previous delivered matte freeze (not this change) already had 217 features.
  assert.equal(ACEN_III_FEATURE_COUNT,217);
  assert.deepEqual(sampleAcenIII(18,6),sampleAcenIII(18,6));
  // This revision de-emphasizes very deep young pits; still require appreciable
  // global relief and the composition suite separately proves all five scarps.
  const span=Math.max(...range.map(x=>x.relief))-Math.min(...range.map(x=>x.relief));
  assert.ok(span>.035&&span<.073);
  assert.ok(sampleAcenIII(18,6).albedo > sampleAcenIII(41,6).albedo+.08);
  assert.ok(Math.max(...range.map(x=>x.albedo))-Math.min(...range.map(x=>x.albedo)) > .10);
  assert.ok(range.every(x=>x.albedo>=.23&&x.albedo<=.76));
  assert.ok(sampleAcenIII(18,6).relief < sampleAcenIII(41,6).relief);
});
function offscreenRecorder(width,height){
  const bodies=[], text=[]; let saves=0;
  const gradient=()=>({addColorStop(){}});
  const canvas={width,height,ownerDocument:{createElement(){
    return {getContext(){return {putImageData(im){bodies.push(im);}};}};
  }}};
  const ctx={canvas, setTransform(){}, save(){saves++;}, restore(){saves--;},createImageData(w,h){
    return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};
  },createLinearGradient:gradient,createRadialGradient:gradient,fillRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
  measureText(s){return {width:s.length*6};},fillText(s){text.push(s);}};
  return {ctx,bodies,text,balanced:()=>saves===0};
}
function pixelsFor(view,w=420,h=260){
  const a=offscreenRecorder(w,h);
  assert.equal(renderAcenIII(a.ctx,{view}).id,view);
  assert.ok(a.balanced());
  assert.ok(a.text.some(x=>x.includes('FICTION')));
  assert.ok(a.text.some(x=>x.includes('NOT OBSERVATIONAL DATA')));
  const last=a.bodies.at(-1);
  assert.ok(last.data.some((v,i)=>i%4===3&&v===255));
  assert.ok(last.data.some((v,i)=>i%4===3&&v===0));
  const hash=createHash('sha256');
  for(const frame of a.bodies) hash.update(frame.data);
  return {hash:hash.digest('hex'), layers:a.bodies.length};
}
test('eight camera/lighting views draw real, distinct nonempty pixel buffers', () => {
  const rs=ACEN_III_VIEWS.map(v=>pixelsFor(v.id));
  assert.equal(new Set(rs.map(r=>r.hash)).size, ACEN_III_VIEWS.length);
  assert.equal(rs[0].layers,2);
  assert.equal(rs[1].layers,1);
  assert.deepEqual(pixelsFor('approach'),rs[0]);
  assert.notEqual(pixelsFor('approach',240,480).hash,rs[0].hash);
  assert.throws(()=>renderAcenIII(offscreenRecorder(120,100).ctx),RangeError);
});


test('observer reuses one plate, redraws a cleared target, invalidates on view/size and release', () => {
  let bodies=0, plates=0, composites=0;
  const noop=()=>{};
  const grad=()=>({addColorStop:noop});
  const doc={createElement(){return canvas(0,0);}};
  function canvas(width,height) {
    const c={width,height,ownerDocument:doc};
    const ctx={canvas:c, createImageData(w,h){bodies++;return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};},
      putImageData:noop, save:noop, restore:noop, setTransform:noop,
      createLinearGradient:grad, createRadialGradient:grad, fillRect:noop,
      drawImage(){if(c===target)composites++;}, beginPath:noop, moveTo:noop, lineTo:noop, stroke:noop,
      fillText(){plates++;}, measureText(s){return {width:s.length*6};}};
    c.getContext=()=>ctx;
    return c;
  }
  const target=canvas(260,180);
  const ctx=target.getContext('2d');
  const observer=createAcenIIIObserver();
  assert.equal(observer.render(ctx,{view:'approach'}).id,'approach');
  assert.equal(bodies,2);assert.ok(plates>0);assert.equal(composites,1);
  const initialPlates=plates;
  observer.render(ctx,{view:'approach'});
  assert.equal(bodies,2);assert.equal(plates,initialPlates);assert.equal(composites,2);
  observer.render(ctx,{view:'basin'});assert.equal(bodies,3);
  target.height=190;
  observer.render(ctx,{view:'basin'});assert.equal(bodies,4);
  observer.dispose();
  observer.render(ctx,{view:'basin'});assert.equal(bodies,5);assert.equal(composites,5);
});
