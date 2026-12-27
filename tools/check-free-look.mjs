import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundOrbit, shipOrbit, turnLens, positionShipCamera } from '../src/scene/free-look.js';
import { berthWash, createBerthAirflow } from '../src/scene/berth-airflow.js';

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
const player = { yaw: .46 }, portrait = {yaw: Math.PI, pitch: .12, zoom: 1, angle: 'portrait'};
const lens = groundOrbit(player, portrait);
assert.deepEqual(lens,{ ...portrait,angle:'free' });
const arc = groundOrbit(player, {angle:'arc'});
assert.equal(arc.angle,'arc');
turnLens(arc, 1, 0, 1, 1280);
assert.equal(arc.angle,'free');
for (let i=0;i<12;i++) turnLens(lens,1280*.72/12,0,1,1280);
near(lens.yaw,-Math.PI);
near(portrait.yaw,Math.PI);
near(player.yaw,.46);
turnLens(lens,0,10000,1,1280);
near(lens.pitch,1.29);
turnLens(lens,0,-10000,1,320);
near(lens.pitch,-.94);

const state = {}, ship = shipOrbit(state), v = new THREE.Vector3();
assert.equal(shipOrbit(state),ship);
const basis = new THREE.Quaternion().setFromEuler(new THREE.Euler(.9,-1.5,.8));
for(const zoom of [.6,1,2]){
  ship.zoom = zoom;
  for(const pitch of [-.94,.19,1.29]){
    ship.pitch = pitch;
    for(let i=0;i<=36;i++){
      ship.yaw = 2*Math.PI*i/36;
      const heading=.7;
      const before = positionShipCamera(v,ship,14.2,heading).clone();
      positionShipCamera(v,ship,14.2,heading,basis);
      near(v.length(),14.2*zoom);
      near(v.distanceTo(before.applyQuaternion(basis)),0);
      const after = positionShipCamera(v,ship,14.2,heading+2*Math.PI,basis);
      near(after.distanceTo(before),0);
    }
  }
}
assert.equal(berthWash(18,-2,true),0);
assert.equal(berthWash(.5,-4,true),1);
assert.equal(berthWash(.5,-4,false),0);
assert(berthWash(5,1,true)<berthWash(5,-3,true));
const dock={root:new THREE.Group(),lift:new THREE.Group()};
const animate = createBerthAirflow(dock);
const particles = dock.root.children[0], shadow=dock.lift.children[0];
animate(18,-3,true,.05,false);
assert(!particles.visible && !shadow.visible);
animate(1,-3,true,.05,false);
assert(particles.visible && shadow.visible);
assert(particles.geometry.attributes.position.array.every(Number.isFinite));
for(let i=0;i<200;i++)animate(0,0,false,1/60,false);
assert(!particles.visible && shadow.visible);
animate(1,-3,true,.05,true);
assert(!particles.visible && shadow.visible);
for(const mesh of [particles,shadow]){mesh.geometry.dispose();mesh.material.dispose();}
console.log('FREE_LOOK_PASS ground 360, limits, independent steering, 333 tangent-frame samples, braking, contact and reduced motion');
