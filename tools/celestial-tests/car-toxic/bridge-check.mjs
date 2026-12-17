import assert from 'node:assert/strict';
import {isCarToxic, isCarToxicDive} from '../../../src/celestial-observers/car-toxic/bridge.js';
import {measure, tracers} from '../../../src/celestial-observers/car-toxic/model.js';
const currentSystemId='carina-pillars', lockedWonderId='car-toxic';
const wonderDive={active:true,systemId:currentSystemId,bodyId:lockedWonderId};
const scene={currentSystemId,lockedWonderId,wonderDive};
assert(isCarToxic(currentSystemId,lockedWonderId));
assert(isCarToxicDive(scene));
for (const changes of [
  {currentSystemId:'gargantua-bh'}, {lockedWonderId:'bh-toxic-far'}, {wonderDive:null},
  {wonderDive:{...wonderDive,active:false}}, {wonderDive:{...wonderDive,bodyId:'car-icegiant'}},
  {wonderDive:{...wonderDive,systemId:'cygnus-binary'}},
]) assert(!isCarToxicDive({...scene,...changes}));
assert(!isCarToxic(currentSystemId,'car-lava'));
assert(!isCarToxic('gargantua-bh','car-toxic'));
const start=measure(tracers[0],0), end=measure(tracers[0],12);
assert.equal(start.speed,null);
assert.equal(start.km,0);
assert.equal(end.speed.toFixed(1),'77.8');
console.log('Target and dive isolation, time controls', {start,end});
