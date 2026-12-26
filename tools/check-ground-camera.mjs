import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createGroundCamera } from '../src/scene/ground-camera.js';
import { nearField } from '../src/scene/traveller-view.js';

const eye = createGroundCamera();
const player = { x:0, z:0, yaw:.34, pitch:.2 };
const foot = () => 0;
const position = new Vector3(1,3,6), aim = new Vector3(0,1,-15);
const line = aim.clone().sub(position).normalize();
for (const rate of [30,60,120]) {
  eye.step({side:1,zoom:1},0,true);
  for (let i=0;i<rate;++i) eye.step({side:-1,zoom:.56},1/rate,false);
  assert.deepEqual(eye.step({side:-1,zoom:.56},0,false),{side:-1,zoom:.56});
}
eye.frame(position,aim,player,0,0);
assert.ok(Math.abs(position.z-3.36)<1e-8 && position.x===.56);
assert.ok(line.distanceTo(aim.clone().sub(position).normalize()) < 1e-8);
const fit = ({room=null,anchor=null,solids=[],y=2,reduced=false}={}) => {
  const end = new Vector3(0,y,6), target = new Vector3(0,1,-18);
  const delta = target.clone().sub(end);
  const length = eye.fit(end,target,player,0,foot,room,anchor,solids,.016,reduced);
  assert.ok(delta.distanceTo(target.clone().sub(end))<1e-7);
  return { length, end };
};
const full = fit();
const cut = fit({solids:[{ x:0,z:3,r:.9,yMin:0,yMax:3 }]});
assert.ok(cut.length < 1.9 && cut.length > 1,'prop retracts immediately');
const restoring = fit();
assert.ok(restoring.length>cut.length && restoring.length<full.length,'recovery is damped');
assert.ok(fit({reduced:true}).length===full.length);
assert.ok(fit({anchor:{x:0,z:10}}).end.z < 3.24);
const doorway = new Vector3(0,2,-6), focus = new Vector3(0,1,12);
eye.fit(doorway,focus,player,0,foot,null,{x:0,z:-8.4},[],.016,true);
assert.ok(doorway.z > -1.04 && Math.abs(doorway.x)>.15,'clear the projecting lobby and step beside the head');
assert.ok(fit({room:{position:{x:0,y:0,z:-3}}}).end.z < 1.79);
assert.ok(fit({y:-1,reduced:true}).end.y >= .24);
eye.reset();
assert.equal(eye.length,null);
assert.ok(fit({solids:[{ x:0,z:3,r:.9,yMin:4,yMax:7 }]}).length===full.length);
assert.deepEqual(player,{x:0,z:0,yaw:.34,pitch:.2});
const overlay = nearField(60);
const stub = {autoClear:true, clearDepth(){}, render(){ throw Error('interruption'); }};
assert.throws(()=>overlay.render(stub,1.8),/interruption/);
assert.equal(stub.autoClear,true);
overlay.dispose();
console.log('GROUND_CAMERA_PASS zoom, shoulder, terrain, obstacles, room, recovery, reduced motion, near-field state');
