import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REMNANT_I } from '../../../src/celestial-observers/velad-i/model.mjs';
import { createRemnantIObserver, bindRemnantStageLight } from '../../../src/celestial-observers/velad-i/globe.mjs';
import { makeRemnantGlobe, frameRemnantOrbit } from '../../../src/celestial-observers/velad-i/bridge.mjs';

const scope={...REMNANT_I,isMoon:true};
const native=createRemnantIObserver(THREE,{scope,radius:580,lightOnlyRelief:true});
const component=createRemnantIObserver(THREE,{scope,radius:580});
const original=new THREE.Vector3(-.6816,.4811,.5513).normalize();
const eye=new THREE.Vector3(-261,64,1485);
const u=native.mesh.material.uniforms;
const old=component.mesh.material.uniforms;
u.uLight.value.copy(original); // after native lightGlobe
const off=bindRemnantStageLight(native,eye);
assert(native.setBand('relief'));
assert.equal(native.band.id,'relief');
assert.equal(u.uBand.value,0,'Native natural and grazing render the same material');
assert.notDeepEqual(u.uLight.value.toArray(),original.toArray());
const angle=Math.acos(u.uLight.value.dot(eye.clone().normalize()))*180/Math.PI;
assert(angle>80 && angle<82,angle);
assert.equal(u.uFine.value,1);
assert(component.setBand('relief'));
assert.equal(old.uBand.value,1,'Fixture mode semantics stay unchanged');
assert.equal(native.cycleBand(),true);
assert.equal(native.band.id,'strata');
assert.equal(u.uBand.value,2);
assert.deepEqual(u.uLight.value.toArray(),original.toArray(),'Strata restores exact native key');
native.cycleBand();
assert.equal(native.band.id,'natural');
assert.equal(u.uBand.value,0);
assert(naturalState());
function naturalState(){return u.uLight.value.equals(original);}
assert(!native.setBand('misspelled'));assert(naturalState());
off();off();
native.setBand('relief');assert(naturalState());
const parallel=createRemnantIObserver(THREE,{scope,radius:580,lightingDirection:new THREE.Vector3(0,0,1),lightOnlyRelief:true});
const removeParallel=bindRemnantStageLight(parallel,new THREE.Vector3(0,0,5));
parallel.setBand('relief');
const key=parallel.mesh.material.uniforms.uLight.value;
assert(Number.isFinite(key.length())&&key.length()>.99);assert(Math.abs(key.z-.158)<.004);
removeParallel();parallel.dispose();
const stagedMoon=makeRemnantGlobe(THREE,580,'low');
const parent=new THREE.Mesh();parent.name='grand-orbit-parent:vela-d';parent.position.z=-3800;
const group=new THREE.Group();group.add(stagedMoon,parent);
let steps=0,disposals=0;
const stage={primary:stagedMoon,group,scale:{radius:580},update(){steps++;stagedMoon.rotateY(.4);},dispose(){disposals++;}};
assert(frameRemnantOrbit(THREE,stage,{aspect:1.6}));
assert(!frameRemnantOrbit(THREE,stage,{aspect:1.6}));
const yaw=stagedMoon.rotation.y;
stage.update();assert.equal(stagedMoon.rotation.y,yaw);assert.equal(steps,1);
assert.equal(stagedMoon.material.uniforms.uFine.value,0);
stage.dispose();stage.dispose();assert.equal(disposals,1);
for(const p of [{parentId:'vela-c'},{id:'velac-i'},{systemId:'sol'},{route:'deep-approach:velad-i'},{isMoon:false}]){
  assert.equal(createRemnantIObserver(THREE,{scope:{...scope,...p},radius:500}),null);
}
native.dispose();component.dispose();
console.log('PASS native fixed-material grazing angle '+angle.toFixed(3)+'°, exact stage-key restore, unchanged fixture controls and neighbor/stage lifecycle.');
