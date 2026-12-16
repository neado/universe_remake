import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CYGNUS_X1, isCygnusX1Orbit, cygnusX1AtPhase, cygnusX1WindConjunction,
  createCygnusX1Observation, syncCygnusX1Observation,
} from '../src/cygnus-x1-observatory.js';

const C = CYGNUS_X1;
assert(isCygnusX1Orbit('cygnus-binary', 'cygnus-binary-star'));
assert(!isCygnusX1Orbit('cygnus-binary', 'cygnus-b') && !isCygnusX1Orbit('vela-pulsar','cygnus-binary-star'));
assert.equal(createCygnusX1Observation('bin-lava'), null);
assert.equal(createCygnusX1Observation('cygnus-binary-star'), null);
assert.equal(createCygnusX1Observation('bin-stars'), null, 'no document, no DOM writes');
assert.doesNotThrow(()=>syncCygnusX1Observation(null,'cygnus-binary','cygnus-binary-star'));

const zero=cygnusX1AtPhase(0), red=cygnusX1AtPhase(.25), mid=cygnusX1AtPhase(.5), blue=cygnusX1AtPhase(.75), end=cygnusX1AtPhase(1);
assert.equal(C.periodDays,5.599829);
assert.equal(end.elapsedDays,C.periodDays);
assert.equal(red.kms,C.radialAmplitudeKms);
assert.equal(blue.kms,-C.radialAmplitudeKms);
assert.equal(mid.kms,0);
assert.equal(zero.kms,0);
assert.equal(end.kms,0);
assert.equal(zero.wavelengthNm,450);
assert(red.wavelengthNm>450 && blue.wavelengthNm<450);
assert.equal(red.wavelengthNm.toFixed(3),'450.113');
assert.equal(blue.wavelengthNm.toFixed(3),'449.887');
assert(zero.donor[2]>0 && zero.hole[2]<0 && mid.donor[2]<0 && mid.hole[2]>0);
assert.equal(cygnusX1AtPhase(NaN).phase,0);
assert.equal(cygnusX1AtPhase(-1).phase,0);
assert.equal(cygnusX1AtPhase(3).phase,1);
for(const t of [0,.1,.25,.47,.5,.75,1]){
  const data=cygnusX1AtPhase(t);
  assert(Math.abs(Math.hypot(...data.donor)-C.donorOrbitAu)<1e-10);
  assert(Math.abs(Math.hypot(...data.hole)-C.holeOrbitAu)<1e-10);
  assert(data.donor.every((v,i)=>Math.abs(C.donorMassSolar*v+C.holeMassSolar*data.hole[i])<.02));
}
assert.deepEqual(cygnusX1WindConjunction(false),{phase:0,foregroundHole:false,uv:'紫外风线吸收较强',hemisphere:'背向黑洞、由恒星遮挡 X 射线的一侧'});
assert.equal(cygnusX1WindConjunction(true).phase,.5);
assert.equal(cygnusX1WindConjunction(true).uv,'紫外风线吸收较弱');

const module = fs.readFileSync(new URL('../src/cygnus-x1-observatory.js',import.meta.url),'utf8');
assert.match(module,/L1 吸积桥及附近行星是虚构景观/);
assert.match(module,/不是实测曲线/);
assert.match(module,/10\.1126\/science\.abb3363/);
assert.match(module,/10\.1086\/586690/);
if(process.argv.includes('--native')){
  const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const explore=fs.readFileSync(new URL('../src/explore/explore-app.js',import.meta.url),'utf8');
  assert.match(main,/syncCygnusX1Observation\s*\(app,/);
  assert.match(explore,/createCygnusX1Observation\s*\(item\.id,\s*resetFlightInput\)/);
}
console.log('PASS Cygnus X-1 identity, phase/Doppler geometry, HST contrast, and explicit model boundary');
