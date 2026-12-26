import assert from 'node:assert/strict';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildCrewMotion } from './crew-motion.mjs';
import { prepareCrew } from '../src/scene/future-ground-assets.js';
import { createFutureBaseInterior } from '../src/scene/future-habitat.js';
import { advanceMotion, createMotion } from '../src/aurora-motion.js';

// Parse the built binary through the real loader without DOM image decoding.
const glb = await buildCrewMotion();
assert.equal(glb.readUInt32LE(8), glb.length);
const end = 20 + glb.readUInt32LE(12);
const doc = JSON.parse(glb.subarray(20,end));
for (const material of doc.materials) {
  delete material.pbrMetallicRoughness?.baseColorTexture;
  delete material.pbrMetallicRoughness?.metallicRoughnessTexture;
  for (const key of ['emissiveTexture','normalTexture','occlusionTexture','extensions']) delete material[key];
}
const json = Buffer.from(JSON.stringify(doc));
assert(json.length <= end - 20);
glb.fill(32,20,end);
json.copy(glb,20);
const {scene, animations} = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.length),'');
const feet = ['L','R'].map(s => scene.getObjectByName('J_Bip_' + s + '_Foot'));
assert.deepEqual(animations.map(c => c.name), ['Idle','Walk','Run','Stairs','Jump','Slide']);
prepareCrew(scene);
const mixer = new AnimationMixer(scene);
const boots = [];
let parts = 0;
scene.traverse(o => {
  if (!o.isSkinnedMesh) return;
  parts++;
  const {skinIndex,skinWeight,position} = o.geometry.attributes;
  const foot = o.skeleton.bones.indexOf(feet[0]);
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < .04 && skinIndex.getX(i) === foot && skinWeight.getX(i) > .7) boots.push([o,i]);
  }
});
assert(boots.length && parts < 60);
const v = new Vector3();
const stats = {};
const range = a => Math.max(...a) - Math.min(...a);
for (const clip of animations) {
  assert(clip.validate());
  const action = mixer.clipAction(clip).play();
  const travel = [], soles = [], arms = [], knees = [];
  for (let i=0;i<32;i++) {
    mixer.setTime(i*clip.duration/32);
    scene.updateMatrixWorld(true);
    const [boot,index] = boots[0];
    travel.push(boot.getVertexPosition(index, v).applyMatrix4(boot.matrixWorld).z);
    let sole = Infinity;
    for (const [o,j] of boots) sole = Math.min(sole, o.getVertexPosition(j,v).applyMatrix4(o.matrixWorld).y);
    soles.push(sole);
    arms.push(scene.getObjectByName('J_Bip_L_UpperArm').quaternion.x);
    knees.push(scene.getObjectByName('J_Bip_L_LowerLeg').quaternion.x);
  }
  stats[clip.name] = [range(travel),range(arms),range(knees),Math.min(...soles),Math.max(...soles)].map(x=>+x.toFixed(4));
  if (['Walk','Run','Stairs'].includes(clip.name)) {
    assert(range(travel) > .35 && range(arms) > .2 && range(knees) > .22, clip.name);
  }
  if (clip.name === 'Idle') assert(Math.abs(Math.min(...soles)) < .02 && Math.max(...soles) < .02);
  action.stop();
}
console.log({parts, boots: boots.length, motion: stats});

for (const fps of [12, 30, 60, 120]) {
  const room = createFutureBaseInterior(()=>0,0,0).userData;
  const actor = {x:0,z:2.72,yaw:0,jetpackVel:0,jetpackHeight:0};
  const motion = createMotion();
  const height = (x,z)=>room.floorHeightAt(x,z,0);
  function walk(code,seconds) {
    const keys = new Set([code]);
    for (let i=0; i<Math.round(seconds*fps); i++) {
      const {x,z} = actor, before = height(x,z);
      advanceMotion(actor,motion,keys,1/fps,1,false,height,[],false,null,null,null,true);
      room.constrainWalk(actor,x,z);
      assert(Math.abs(height(actor.x,actor.z) - before) < .19);
    }
    return height(actor.x,actor.z);
  }
  walk('KeyD',2.55);
  assert.equal(walk('KeyW',3.1),3.155);
  assert.equal(walk('KeyA',2.55),3.155);
  walk('KeyD',2.55);
  assert.equal(walk('KeyS',3.6),0); // the controller backpedals at 86% speed
  walk('KeyA',1.3);
  assert.equal(walk('KeyW',3.1),0);
  assert.equal(walk('KeyD',2),0);
  assert(actor.x < 4);
}
console.log('CREW_MOTION_PASS');
