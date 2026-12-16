import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CYGNUS_C_TIDE as C, isCygnusCTideOrbit, tideWeight, quadrupoleLongitude, cygnusCTideState, syncCygnusCTideObservation } from '../src/cygnus-c-tide-observatory.js';

const approx=(x,y,e=1e-10)=>assert(Math.abs(x-y)<e,`${x} expected ${y}`);
assert(isCygnusCTideOrbit('cygnus-binary','cygnus-c'));
for(const other of ['cygc-i','cygnus-b','cygnus-binary-star','bin-stars','bin-lava','cygnus-d','generated-4'])
  assert(!isCygnusCTideOrbit('cygnus-binary',other),other);
assert(!isCygnusCTideOrbit('sirius','cygnus-c'));
assert.doesNotThrow(()=>syncCygnusCTideObservation(null,'cygnus-binary','cygnus-c'));
approx(tideWeight(C.moon.mass,C.moon.referenceDistance),.8);
approx(tideWeight(C.moon.mass,2*C.moon.referenceDistance),.1);
assert.equal(tideWeight(1,0),0);
assert.equal(tideWeight(1,NaN),0);
assert.equal(tideWeight(-1,1),0);
const before=cygnusCTideState(),right=cygnusCTideState({angleDeg:90});
const opposite=cygnusCTideState({angleDeg:180});
const far=cygnusCTideState({distanceMultiplier:2});
const without=cygnusCTideState({includeMoon:false,angleDeg:180});
assert(before.contrast>without.contrast && without.contrast>right.contrast && right.contrast>0);
approx(before.contrast,opposite.contrast);
approx(far.moon.weight,before.moon.weight/8);
approx(without.contrast,without.starContrast);
assert.equal(before.contrast.toFixed(2),'3.51');
assert.equal(right.contrast.toFixed(2),'1.11');
assert.equal(without.contrast.toFixed(2),'2.31');
assert.equal(far.contrast.toFixed(2),'2.46');
for(const lon of [0,8,45,70,90,128,178,214,259,331]){
  approx(before.total(lon),opposite.total(lon));
  approx(before.total(lon),before.total(lon+180));
  approx(without.total(lon),before.pair(lon));
  approx(right.lunar(lon),-before.lunar(lon));
  approx(quadrupoleLongitude(lon,0,1),.75*(2*Math.cos(lon*Math.PI/180)**2-1));
}
for(const any of [before,right,opposite,far,without]){
  let sum=0;
  for(let a=0;a<360;a++)sum+=any.total(a);
  approx(sum/360,0);
  approx(any.total(any.mainAxis)-any.total(any.mainAxis+90),any.contrast);
}
const exactCancel=cygnusCTideState({angleDeg:90,distanceMultiplier:(.8/(without.starContrast/1.5))**(1/3)});
approx(exactCancel.contrast,0);
assert.equal(exactCancel.mainAxis,null,'same perpendicular amplitudes cancel planar variation only');
const reversed=cygnusCTideState({angleDeg:90,distanceMultiplier:.8});
approx((reversed.mainAxis-without.mainAxis+180)%180,90);
assert.equal(cygnusCTideState({angleDeg:-100,distanceMultiplier:-5}).distance,.8);
assert.equal(cygnusCTideState({angleDeg:NaN,distanceMultiplier:NaN}).angle,0);
const mod=fs.readFileSync(new URL('../src/cygnus-c-tide-observatory.js',import.meta.url),'utf8');
assert.match(mod,/不是 Cygnus X-1 的数据/);
assert.match(mod,/不预测潮高、沿岸水流或宜居性/);
assert.match(mod,/10\.1126\/science\.1210923/);
if(process.argv.includes('--native')){
  const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.match(main,/syncCygnusCTideObservation\s*\(app,\s*observationPrimary \?/);
  const exp=fs.readFileSync(new URL('../src/explore/explore-app.js',import.meta.url),'utf8');
  assert(!exp.includes('cygnus-c-tide-observatory'));
}
console.log('PASS Cygnus c: target isolation, zero-mean quadrupole, 0°≡180°, 90° cancellation/axis flip, r⁻³, visible fiction boundary');
