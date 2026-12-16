import assert from 'node:assert/strict';
import fs from 'node:fs';
import {FROST,besselJ1,firstDarkAngle,frostIntensity,frostState,isFrostOrbit} from '../../../src/celestial-observers/crab-frost/index.js';
const approx=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,`${a} ≠ ${b}`);
assert(isFrostOrbit('crab-nebula','crab-frost'));
for(const other of ['crab-anvil','crab-nebula-star','cfrost-i','crab-titan','crab','m1','generated-x'])
  assert(!isFrostOrbit('crab-nebula',other),other);
assert(!isFrostOrbit('cygnus-binary','crab-frost'));
approx(besselJ1(1),.4400505857449335);
approx(besselJ1(FROST.firstRoot),0);
approx(besselJ1(-1),-besselJ1(1));
const a=frostState(173,2),b=frostState(179,2),c=frostState(164,2);
assert.equal(a.theta,7);
assert.equal(b.theta,1);
assert.equal(c.theta,16);
assert(c.blue<a.blue && a.blue<b.blue && c.red<a.red && a.red<b.red);
assert(b.blue>.9 && b.red>.9);
assert.equal(a.darkBlue.toFixed(2),'7.89');
assert.equal(a.darkRed.toFixed(2),'11.43');
for (const w of [FROST.lambdaBlue,FROST.lambdaRed]) {
 assert(firstDarkAngle(5,w)<firstDarkAngle(1,w));
 approx(frostIntensity(0,2,w),1);
 approx(frostIntensity(firstDarkAngle(2,w),2,w),0);
}
assert(firstDarkAngle(2,FROST.lambdaRed)>firstDarkAngle(2,FROST.lambdaBlue));
assert(frostState(179,5).blue<frostState(179,1).blue);
assert.equal(frostState(300,-4).radius,1);
assert.equal(frostState(-10,8).phase,156);
assert.deepEqual(frostState(NaN,NaN),a);
const mod=fs.readFileSync(new URL('../../../src/celestial-observers/crab-frost/index.js',import.meta.url),'utf8');
assert.match(mod,/不是蟹状星云 M1 的已知行星/);
assert.match(mod,/不反推成分或尺寸/);
assert.match(mod,/10\.1016\/j\.icarus\.2011\.09\.018/);
assert.match(fs.readFileSync(new URL('../../../src/main.js',import.meta.url),'utf8'),/syncCrabFrostObservation\(app, observationPrimary/);
assert.doesNotMatch(fs.readFileSync(new URL('../../../src/explore/explore-app.js',import.meta.url),'utf8'),/syncCrabFrostObservation/);
console.log('PASS Crab Frost exact identity, diffraction axis and zero, wavelength/size effects, source boundary and Atlas-only hook.');
