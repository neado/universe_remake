import assert from 'node:assert/strict';
import { isLavaTour, lavaShortcut } from '../../../src/celestial-observers/bh-lava/explore.mjs';
const system='gargantua-bh';
const spec={id:'bh-lava',planetType:'lava'};
const dive={active:true,systemId:system,bodyId:spec.id};
const scene={currentSystemId:system,warpState:'idle',wonderDive:dive,wonderMeshes:[{spec}]};
assert.equal(isLavaTour(scene),true);
for(const change of [
  {currentSystemId:'cygnus-binary'},{warpState:'warping'},{wonderDive:null},
  {wonderDive:{...dive,bodyId:'bh-moon'}},{wonderDive:{...dive,active:false}},
  {wonderDive:{...dive,systemId:'cygnus-binary'}},{wonderMeshes:[]},
  {wonderMeshes:[{spec:{...spec,planetType:'moon'}}]},
]) assert.equal(isLavaTour({...scene,...change}),false);
assert.equal(lavaShortcut(null,system,'bh-moon'),null);
assert.equal(lavaShortcut(null,'cygnus-binary','bh-lava'),null);
console.log('PASS: exact bh-lava tour and shortcut gates');
