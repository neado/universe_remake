import assert from 'node:assert/strict';
import fs from 'node:fs';
import {BEACON,isBeaconLimbOrbit,beaconColumns,limbFactor} from '../../../src/celestial-observers/velac-i/index.js';
const approx=(a,b,e)=>assert(Math.abs(a-b)<e,`${a} expected ${b}`);
assert(isBeaconLimbOrbit('vela-pulsar','velac-i'));
for(const id of ['vela-c','vela-pulsar-star','velad-i','vela-ns','vela-d','beacon-i','generated-1'])assert(!isBeaconLimbOrbit('vela-pulsar',id),id);
assert(!isBeaconLimbOrbit('crab-nebula','velac-i'));
const d=beaconColumns(), a=beaconColumns(.1,.04),hi=beaconColumns(4,.04),thin=beaconColumns(.8,.01),broad=beaconColumns(.8,.1);
const a0=beaconColumns(0,.04);
assert.equal(a0.radial,1);
approx(d.radial,Math.exp(-.8),1e-14);
approx(d.tangent/d.radial,d.factor,1e-12);
assert(hi.factor>d.factor && hi.tangent<d.tangent && hi.radial<d.radial);
assert(a.tangent>d.tangent && a.factor<d.factor);
assert(thin.factor>d.factor&&d.factor>broad.factor);
assert.equal(thin.radial,d.radial);
assert.equal(broad.radial,d.radial);
// Independently compare the numerical integral with the large-q Chapman asymptote.
for(const q of [10,25,100]){
 const est=Math.sqrt(2*Math.PI*q)*(1+3/(8*q));
 assert(Math.abs(limbFactor(q)/est-1)<.002);
}
assert.equal(d.factor.toFixed(2),'12.91');
assert.equal(hi.tangent.toFixed(3),'0.250');
assert.equal(hi.factor.toFixed(2),'13.67');
assert.deepEqual(beaconColumns(NaN,NaN),d);
assert.equal(beaconColumns(-1,.5).height,0);assert.equal(beaconColumns(999,-7).scale,.01);
assert.equal(d.altitudeRatio,.032);
assert.equal(BEACON.id,'velac-i');
const code=fs.readFileSync(new URL('../../../src/celestial-observers/velac-i/index.js',import.meta.url),'utf8');
assert.match(code,/createObservationShell/);assert.match(code,/未探测到该卫星或气体/);
assert.match(code,/不计算谱线、亮度、温度、化学或逸散/);
assert.match(code,/10\.17189\/1518945/);assert.match(code,/10\.1126\/science\.aad2380/);
assert.match(fs.readFileSync(new URL('../../../src/main.js',import.meta.url),'utf8'),/syncBeaconLimbObservation\(app, observationPrimary/);
assert.doesNotMatch(fs.readFileSync(new URL('../../../src/explore/explore-app.js',import.meta.url),'utf8'),/syncBeaconLimbObservation/);
console.log('PASS Beacon I scope, line-of-sight integral, independent Chapman comparison, absolute/relative trend and observable boundary.');
