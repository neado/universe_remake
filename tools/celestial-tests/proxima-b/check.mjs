import assert from 'node:assert/strict';
import {PROXIMA_B,massAtInclination as f,isProximaB} from '../../../src/celestial-observers/proxima-b/index.js';
assert(isProximaB('alpha-centauri','proxima-b'));assert(!isProximaB('alpha-centauri','proxima-d'));assert(!isProximaB('sol','proxima-b'));
assert.equal(f(90).mass,1.055);assert(Math.abs(f(30).mass-2.110)<1e-12);
assert.equal(f(15).projectedMass,PROXIMA_B.minimumMass);assert(f(15).mass>f(30).mass&&f(30).mass>f(60).mass);
assert.equal(f(NaN).inclination,90);assert.equal(f(-20).inclination,15);assert(f(0).mass<4.1);
assert(Math.abs(f(30).error-.110)<1e-12);
console.log('PASS Proxima b identity, minimum-mass geometry and bounded inclination');
