import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import { samplePose } from '../src/scene/aurora-preview.js';
import { advanceMotion, createMotion } from '../src/aurora-motion.js';

const hero = createAuroraTraveller(), joints = name => {
  const nodes = [];
  hero.traverse(o => { if (o.name === name) nodes.push(o); });
  return nodes;
};
const feet = joints('Ankle'), hands = joints('Wrist'), hip = joints('Pelvis')[0];
const point = node => node.getWorldPosition(new THREE.Vector3());
const origin = () => ({x:0,z:0,yaw:0,pitch:0,jetpackHeight:0,jetpackVel:0});
const flat = () => 0;
function animate(opts) {
  hero.userData.animate(opts);
  hero.updateMatrixWorld();
  for (const o of [...feet,...hands,hip]) assert(o.matrixWorld.elements.every(Number.isFinite));
}
const atRest = key => ({motionKey:key, dt:1/60, yaw:0, ground:flat});
const walking = [];
for (const direction of ['KeyW','KeyS','KeyA','KeyD','KeyW KeyA','KeyS KeyD']) {
  for (const run of [false,true]) {
    const p = origin(), m = createMotion(), keys = new Set(direction.split(' '));
    p.yaw = .69;
    if (run) keys.add('ShiftLeft');
    const previous = [null,null];
    let maxSlip=0, steps=0, clearance=0;
    for (let j=0; j<240; j++) {
      advanceMotion(p,m,keys,1/120,1,false,flat,[]);
      hero.position.set(p.x,0,p.z);
      animate({...m, motionKey:m, gait:1, yaw:p.yaw, dt:1/120, ground:flat});
      if (j<65) continue;
      for (let i=0; i<2; i++) {
        const foot = point(feet[i]);
        clearance = Math.max(clearance,foot.y);
        assert(foot.y > .0799);
        if (Math.abs(foot.y-.08)<1e-5) {
          if (previous[i]) maxSlip = Math.max(maxSlip,foot.distanceTo(previous[i]));
          previous[i] = foot;
          steps++;
        } else previous[i] = null;
      }
    }
    keys.clear();
    advanceMotion(p,m,keys,1/60,1,false,flat,[]);
    assert.equal(m.speed,0);
    animate({...m, motionKey:m, gait:0, yaw:p.yaw, dt:1/60, ground:flat});
    const braced = hip.position.y;
    for (let j=0;j<50;j++) animate({...m,motionKey:m,dt:1/60,ground:flat,yaw:p.yaw});
    assert(hip.position.y > braced+.025);
    walking.push({direction,run,steps,clearance,maxSlip});
    assert(steps>=40 && clearance>.46 && maxSlip<.002, JSON.stringify(walking.at(-1)));
  }
}
console.log(JSON.stringify({walking}));
hero.position.set(0,0,0);
const incline = (x,z) => .24*x-.18*z;
const slopeKey = {};
for (let i=0;i<65;i++) animate({...atRest(slopeKey),time:i/60,yaw:-1.14,ground:incline});
const ideal = new THREE.Vector3(-.24,1,.18).normalize();
for(const ankle of feet) {
  const pos=point(ankle), up=new THREE.Vector3(0,1,0).applyQuaternion(ankle.getWorldQuaternion(new THREE.Quaternion()));
  assert(Math.abs(pos.y - incline(pos.x,pos.z) - .08)<.002);
  assert(up.dot(ideal)>.997);
}
const turnKey={};
const lifted=[0,0];
for (let j=0;j<100;j++) {
  animate({...atRest(turnKey),yaw:Math.atan2(Math.sin(2.7+j*.05),Math.cos(2.7+j*.05)),time:j/60});
  feet.forEach((foot,i)=>{lifted[i]=Math.max(lifted[i],point(foot).y)});
}
assert(lifted.every(h=>h>.16));
const p={...origin(),jetpackHeight:.04,jetpackVel:-9};
const m=Object.assign(createMotion(),{airborne:true});
advanceMotion(p,m,new Set(),.25,1,false,flat,[]);
assert(!m.airborne && m.impactPeak>.78 && m.landing===0);
animate({...atRest(m),...m,dt:.25});
const compressed=hip.position.y;
assert(compressed<.8);
for (let j=0;j<30;j++) animate({...atRest(m),time:j/60});
assert(hip.position.y>compressed+.085);
console.log(JSON.stringify({slope:true,lifted,compressed,impactPeak:m.impactPeak}));
const preview = { name:'idle',elapsed:0 };
const probes={};
for (const name of ['idle','run','side','turn','jump','scan','sample','tune','call']) {
  const clip={...preview,name};
  for (let i=0;i<=180;i++){
    clip.elapsed=i/60;
    const pose=samplePose(clip,.0);
    hero.position.set(0,pose.lift,0);
    animate({...pose,dt:1/60,time:i/60});
    if(i===48) probes[name]=hands.map(o=>point(o).toArray().map(v=>+v.toFixed(3)));
  }
}
console.log(JSON.stringify({probes}));
assert(probes.call[1][1]>1.66);
assert(probes.scan[0][2]<-.23 && probes.scan[0][1]>1.18);
assert(probes.sample[1][2]<-.45);
assert(probes.tune.every(v=>v[2]<-.3));
const hologram = joints('Wrist hologram')[0];
const gloves = joints('Articulated glove');
assert.equal(gloves.length,2);
const fingertip = () => {
  const mat = new THREE.Matrix4();
  gloves[1].getMatrixAt(3,mat);
  return new THREE.Vector3().setFromMatrixPosition(mat);
};
const key = {};
animate(atRest(key));
const restFinger = fingertip();
animate({...atRest(key), gesture:'call', gestureTime:.76});
assert(!hologram.visible && fingertip().distanceTo(restFinger)>.03);
for(const gesture of ['scan','sample','tune']) {
  hero.position.set(-20,3,67);
  animate({...atRest(key),ground:null,gesture,gestureTime:.85,yaw:.65});
  assert(hologram.visible && hologram.position.z<-.3 && hologram.position.length()<2.1);
  animate({...atRest(key),ground:null,gesture,gestureTime:.85,gait:1,forward:1,dt:.2});
  assert(!hologram.visible);
  animate({...atRest(key),ground:null,dt:.2});
}
console.log('BODY_PASS');
