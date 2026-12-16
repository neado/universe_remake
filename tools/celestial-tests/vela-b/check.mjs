import assert from 'node:assert/strict';
import { isVelaBOrbit, syncVelaBObservation } from '../../../src/celestial-observers/vela-b/index.js';
import { CII, RESOLUTIONS, RANGE, CONTINUUM, INTRINSIC_KM_S, SPEED_OF_LIGHT_KM_S,
  emissionParameters, peakCount, spectrumAt } from '../../../src/celestial-observers/vela-b/spectrum.js';

const close = (x,y,e=1e-10) => assert.ok(Math.abs(x-y)<e,x+' vs '+y);
assert.deepEqual(CII.map(x=>x.nm),[133.45323,133.56625,133.57077]);
const nominal=emissionParameters(0,17000), red=emissionParameters(105,17000), blue=emissionParameters(-105,17000);
for(let i=0;i<CII.length;i++) {
  close(nominal.lines[i].center,CII[i].nm);
  close(red.lines[i].center*blue.lines[i].center,CII[i].nm**2,1e-8);
  assert.ok(blue.lines[i].center<nominal.lines[i].center && nominal.lines[i].center<red.lines[i].center);
  close((red.lines[i].center/CII[i].nm)**2,(SPEED_OF_LIGHT_KM_S+105)/(SPEED_OF_LIGHT_KM_S-105));
  close(nominal.lines[i].instrumentFwhm,CII[i].nm/17000);
  const sig=nominal.lines[i].sigma;
  close(sig**2,(CII[i].nm*INTRINSIC_KM_S/SPEED_OF_LIGHT_KM_S)**2+nominal.lines[i].instrumentFwhm**2/(8*Math.log(2)));
}
const blurred=emissionParameters(0,850);
assert.equal(peakCount(blurred),1);
assert.equal(peakCount(nominal),2);
assert.equal(peakCount(nominal,false),0);
assert.ok(blurred.lines[0].instrumentFwhm>nominal.separation);
assert.ok(nominal.lines[2].instrumentFwhm>CII[2].nm-CII[1].nm);
assert.ok(nominal.lines[2].instrumentFwhm<CII[2].nm-CII[0].nm);
const widths=RESOLUTIONS.map(r=>emissionParameters(0,r).lines[0].sigma);
assert.ok(widths.slice(1).every((w,i)=>w<widths[i]));
for(const r of RESOLUTIONS)for(const v of [-140,-105,0,105,140]) {
  const m=emissionParameters(v,r);
  for(let nm=RANGE.min;nm<RANGE.max;nm+=.001) {
    const n=spectrumAt(nm,m);
    assert.ok(Number.isFinite(n) && n>=CONTINUUM && n<1.25,[r,v,n]);
    assert.equal(spectrumAt(nm,m,false),CONTINUUM);
  }
  assert.ok(peakCount(m)===1||peakCount(m)===2);
}
// Independent numerical integral: normalized Gaussian response preserves the
// toy line areas even as the peak height varies with resolving power and v.
function integrated(m) {
  let area=0;
  for(let nm=132.5;nm<134.5;nm+=.001)area+=(spectrumAt(nm+.0005,m)-CONTINUUM)*.001;
  return area;
}
for(const m of [blurred,nominal,blue,red])close(integrated(m),.01*(.72+.12+1),1e-9);
assert.deepEqual(emissionParameters(Infinity,NaN),emissionParameters(0,5000));
assert.equal(emissionParameters(-1000,10).velocity,-140);
assert.equal(emissionParameters(1000,99999).resolution,17000);
assert.equal(isVelaBOrbit('vela-pulsar','vela-b'),true);
for(const [s,id] of [['vela-pulsar','vela-pulsar-star'],['vela-pulsar','vela-c'],['vela-pulsar','vela-d'],['cygnus-binary','vela-b'],['vela-pulsar','vela-b-alias']]) {
  assert.equal(isVelaBOrbit(s,id),false); syncVelaBObservation({},s,id);
}
console.log('Vela b: laboratory wavelengths, Doppler reciprocity, normalized line area, resolution/blending, disabled control, finite samples and scope PASS');
