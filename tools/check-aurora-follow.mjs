import assert from 'node:assert/strict';
import { Vector3, PerspectiveCamera } from 'three';
import { createElysanthemSkiff } from '../src/scene/elysanthem-skiff.js';
import { createDockFade, createFollowShot, stepFollowShot, frameFollowShot } from '../src/scene/aurora-follow.js';

const player = Object.freeze({ x:3, z:-9, yaw:0, pitch:0 });
const run = Object.freeze({ speed:10.6, sprint:1, slide:0 });
const camera = new PerspectiveCamera();
const error = a=>Math.atan2(Math.sin(a),Math.cos(a));
const angles = {quarter:Math.PI*.27,side:Math.PI/2,front:Math.PI,rear:0};
const goal=new Vector3(), aim=new Vector3();
function frame(shot, narrow, motion) {
  goal.set(player.x+(narrow ? .16 : 1.08),4.14,player.z+(narrow?8.61:6.56));
  aim.set(player.x,.58,player.z-18);
  frameFollowShot(shot,goal,aim,player,0,motion,narrow);
  assert(goal.toArray().every(Number.isFinite) && aim.toArray().every(Number.isFinite));
  assert(Math.hypot(goal.x-player.x,goal.z-player.z)>=4.25);
}
for(const hz of [30,60,120]) {
  const shot = createFollowShot();
  for (const [mode,target] of Object.entries(angles)) {
    for(let i=0;i<2*hz;i++){
      const last=shot.angle;
      stepFollowShot(shot,mode,10.6,1/hz,false);
      assert(Math.abs(error(shot.angle-last))<=3.91/hz);
      frame(shot,false,run);
    }
    assert(Math.abs(error(shot.angle-target))<.001);
    if (mode==='rear') {
      assert(goal.equals(new Vector3(player.x+1.08,4.14,player.z+6.56)));
      assert(aim.equals(new Vector3(3,.58,-27)));
    } else {
      for (const narrow of [false,true]) for (const slide of [0,1]) {
        frame(shot,narrow,{...run,slide});
        camera.aspect=narrow?390/844:1280/800;
        camera.fov=narrow?58:47;
        camera.updateProjectionMatrix();
        camera.position.copy(goal);
        camera.lookAt(aim);
        camera.updateMatrixWorld();
        for(const y of [0,slide?1.2:2.05])for(const z of [-.85,.85]) {
          const p=new Vector3(player.x,y,player.z+z).project(camera);
          assert(Math.abs(p.x)<.96 && Math.abs(p.y)<.96,JSON.stringify({mode,narrow,slide,p}));
        }
      }
    }
  }
  for(let i=0;i<hz*15;i++) stepFollowShot(shot,'orbit',10.6,1/hz,false);
  assert(Math.abs(error(shot.orbit-15*.53))<.001);
  const frozen=shot.orbit;
  for(let i=0;i<hz*2;i++) stepFollowShot(shot,'orbit',0,1/hz,false);
  assert.equal(shot.orbit,frozen);
  stepFollowShot(shot,'orbit',10.6,1/hz,true);
  assert.equal(shot.angle,angles.side);
  stepFollowShot(shot,'rear',0,0,true);
  assert.equal(shot.angle,0);
  assert.equal(shot.weight,0);
  console.log(hz,'Hz OK');
}

const ship=createElysanthemSkiff();
const fade=createDockFade(ship);
const glass=ship.getObjectByName('InsetPanoramicCanopy').material;
const feet=new Vector3(0,-.7,4.5);
const cameraPos=new Vector3(0,.4,.4);
fade(cameraPos,feet,true,1/60,false);
assert(glass.transparent && glass.opacity>0 && glass.opacity<1);
for(let i=0;i<20;i++) fade(cameraPos,feet,true,1/60,false);
assert.equal(ship.visible,false);
ship.visible=true;
fade(new Vector3(0,2,9),feet,true,1/60,true);
assert(ship.visible && !glass.transparent && glass.opacity===1);
fade(cameraPos,feet,false,1/60,false);
assert(ship.visible && !glass.transparent && glass.opacity===1);
console.log('DOCK_PASS');
console.log('FOLLOW_PASS');
