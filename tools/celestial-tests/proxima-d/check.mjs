import assert from 'node:assert/strict';
import {PROXIMA_D as p,proximaDModel as calc,isProximaD as valid} from '../../../src/celestial-observers/proxima-d/index.js';
assert(valid('alpha-centauri','proxima-d'));assert(!valid('alpha-centauri','proxima-b'));assert(!valid('sol','proxima-d'));
assert.equal(calc(0).velocity,0);assert.equal(calc(.25).velocity,p.amplitude);assert.equal(calc(.5).velocity,0);
assert.equal(calc(.75).velocity,-p.amplitude);assert.equal(calc(1).days,5.12);assert.equal(calc(.25,false).velocity,0);
assert(calc(.25).shiftFemtoM>.9&&calc(.25).shiftFemtoM<.92);
assert.equal(calc(Infinity).days,0);assert.equal(calc(3).days,5.12);assert.equal(calc(-1).days,0);
console.log('PASS Proxima d identity, phase, detection control and Doppler units');
