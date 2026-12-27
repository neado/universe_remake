import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkiffFinishes } from '../src/scene/elysanthem-skiff.js';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import { advanceMotion, createMotion, cycleLength } from '../src/aurora-motion.js';

const flat=()=>0;
const span=values=>Math.max(...values)-Math.min(...values);
const round=x=>+x.toFixed(5);
const results=[];
for (const sprint of [false,true]) {
  const speed=sprint?10.6:6.4, ticks=120;
  const dt=cycleLength(+sprint)/speed/ticks;
  const rig=createAuroraTraveller();
  const p={x:0,z:0,yaw:0,jetpackVel:0,jetpackHeight:0}, m=createMotion();
  const keys=new Set(sprint?['KeyW','ShiftLeft']:['KeyW']);
  const dorsal=rig.getObjectByName('Twin flight cells');
  assert(dorsal?.isGroup);
  const head=rig.getObjectByName('Canopy'), chest=rig.getObjectByName('Gimbaled torso');
  const frames=[];
  const local=o=>o.getWorldPosition(new THREE.Vector3()).sub(rig.position);
  for(let i=0;i<ticks*5;i++) {
    advanceMotion(p,m,keys,dt,1,false,flat,[]);
    rig.position.set(p.x,p.jetpackHeight,p.z);
    rig.userData.animate({...m,time:i*dt,dt,gait:1,ground:flat,motionKey:m});
    rig.updateMatrixWorld();
    if (i<ticks) continue;
    const c=local(dorsal),h=local(head);
    frames.push({coreX:c.x,coreY:c.y,headX:h.x,headY:h.y,twist:chest.rotation.y,roll:chest.rotation.z});
  }
  results.push({speed,frames:frames.length,...Object.fromEntries(Object.keys(frames[0]).map(k=>[k,round(span(frames.map(f=>f[k])))]))});
}
console.log(JSON.stringify(results));
for (const {coreX,coreY,headX,headY,twist,roll} of results) {
  // Peak-to-peak spans in rig-local metres and radians over four full strides.
  assert(coreX<.085 && headX<.060 && coreY<.060 && headY<.060);
  assert(twist>.08 && twist<.22 && roll>.015 && roll<.05);
}
// Compare the suit with the source finish. A displayed ship applies its
// player-selected space palette after the ceramic and glass are created.
const hero=createAuroraTraveller();
const {pearl,coldPearl:cold,glass}=createSkiffFinishes();
const pack=hero.getObjectByName('Twin flight cells');
assert(pack?.isGroup,'Twin flight cells');
assert.equal(hero.getObjectByName('Suspended three-lobe reactor crest'),undefined,'legacy floating reactor crest must be removed');
assert.equal(hero.getObjectByName('Sternum crystal'),undefined,'legacy sternum crystal must be removed');
assert.equal(hero.getObjectByName('Trefoil inlay'),undefined);
assert.equal(hero.getObjectByName('Breastplate inlay'),undefined);
assert.equal(hero.getObjectByName('Trefoil badge'),undefined);
const badges=hero.getObjectsByProperty('name','Twin arc badge');
assert.equal(badges.length,1);
assert.equal(badges[0].children.length,2);
const [badge]=badges;
assert.equal(badge.parent,hero.getObjectByName('Gimbaled torso'));
assert(badge.position.x<0 && badge.position.y>.39 && badge.position.z<-.1);
hero.updateMatrixWorld(true);
const localBadge=new THREE.Box3(), inverse=badge.matrixWorld.clone().invert();
const vertex=new THREE.Vector3();
badge.traverse(node=>{
  if (!node.isMesh) return;
  const pos=node.geometry.attributes.position;
  for (let i=0;i<pos.count;i++) localBadge.expandByPoint(
    vertex.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld).applyMatrix4(inverse));
});
const size=localBadge.getSize(new THREE.Vector3());
assert(size.x>.04 && size.x<.053 && size.y>.04 && size.y<.053 && size.z<.014);
const blades=pack.getObjectsByProperty('name','Scapula');
const motors=pack.getObjectsByProperty('name','Vector nozzle');
const caps=hero.getObjectsByProperty('name','Patella glide');
const lumbar=hero.getObjectByName('Lumbar flexure'), belt=hero.getObjectByName('Pelvic ring');
assert.equal(belt.parent,hero.getObjectByName('Pelvis'));
assert.equal(lumbar.parent,belt.parent);
assert.equal(blades.length,2);
assert.equal(motors.length,2);
assert.equal(caps.length,2);
const key={};
const pose=(i,thrust)=>hero.userData.animate({time:i/60,dt:1/60,ground:flat,gait:1,forward:1,
  stride:i*.16,motionKey:key,sprint:1,airborne:thrust,thrust});
let shoulderTravel=0, spineFlex=0, kneeBend=0;
for(let i=0;i<120;i++){
  pose(i,false);
  assert(motors.every(motor=>!motor.getObjectByName('Ion plume').visible));
  shoulderTravel=Math.max(shoulderTravel,Math.abs(blades[0].position.z-blades[1].position.z));
  spineFlex=Math.max(spineFlex,lumbar.quaternion.angleTo(belt.quaternion));
  for(const cap of caps){
    kneeBend=Math.max(kneeBend,cap.rotation.x);
    assert(Math.abs(cap.rotation.x+cap.parent.rotation.x*.5)<1e-6);
    // The cap must wrap the pivot through its deepest tuck.
    const vertices=cap.children[0].geometry.attributes.position;
    let minRadius=Infinity;
    cap.updateMatrix();
    for(let i=0;i<vertices.count;i++){
      vertex.fromBufferAttribute(vertices,i).applyMatrix4(cap.matrix);
      minRadius=Math.min(minRadius,vertex.length());
    }
    assert(minRadius<.042, 'knee guard separated from its joint');
  }
}
assert(shoulderTravel>.005 && spineFlex>.1 && kneeBend>.5);
const indicator=pack.getObjectByName('Thrust indicator');
assert(indicator?.isMesh && indicator.scale.y<.23);
const idleRig=createAuroraTraveller();
for(let i=120;i<144;i++) pose(i,true);
assert(indicator.scale.y>.98);
assert(idleRig.getObjectByName('Thrust indicator').scale.y<.23);
assert(blades.every((blade,i)=>blade.rotation.z*(i?1:-1)>.06));
assert(motors.every(motor=>motor.rotation.x<-.4 && motor.getObjectByName('Ion plume').visible));
for(let i=144;i<204;i++) pose(i,false);
assert(indicator.scale.y<.23);
assert(motors.every(motor=>motor.rotation.x>-.16 && !motor.getObjectByName('Ion plume').visible));
console.log(JSON.stringify({badge:size.toArray().map(round),shoulderTravel,spineFlex,kneeBend}));
const signature = material => [
  material.type,material.color.getHex(),material.emissive?.getHex(),material.emissiveIntensity,
  material.roughness,material.metalness,material.clearcoat,material.clearcoatRoughness,
];
for(const [group,source] of [[pack,pearl],[pack,glass],[hero.getObjectByName('Canopy'),glass],
  [hero.getObjectByName('Hip'),pearl],[hero.getObjectByName('Knee'),pearl],
  [hero.getObjectByName('Shoulder'),pearl],[hero.getObjectByName('Elbow'),pearl],
  [hero.getObjectByName('Gimbaled torso'),cold]]) {
  const match = group.children.find(node=>node.isMesh&&node.material.color.equals(source.color));
  assert(match,group.name);
  assert.notEqual(match.material,source);
  assert.deepEqual(signature(match.material),signature(source));
}
hero.traverse(o=>{
  if(!o.isMesh)return;
  for(const attr of ['position','normal'])assert(o.geometry.attributes[attr].array.every(Number.isFinite));
});
console.log('REAR_PASS');
