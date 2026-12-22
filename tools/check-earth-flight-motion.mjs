import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createEarthFreeFlight,stepEarthFreeFlight,earthFreePose} from '../src/scene/earth-free-flight.js';
import {createFlightMotion} from '../src/scene/earth-flight-motion.js';
import {createTipVortices} from '../src/scene/earth-wing-wakes.js';
import {stepEarthHelm} from '../src/scene/planet-approach.js';

// The keyboard and the on-screen boost button share this control path.
function checkControls() {
  const manual=createEarthFreeFlight({height:6000});
  manual.anchor={x:0,z:7,longitude:0,crossTrack:0,rotation:0,time:0};
  const route={manual,hold:false}, player={};
  const press=(seconds,...keys)=>{
    const held=new Set(keys);
    for(let i=0;i<Math.round(60*seconds);i++) stepEarthHelm(route,player,1/60,held);
  };
  press(.5,'ShiftLeft');
  assert(manual.vz< -320 && manual.boost>.98 && player.throttle===100);
  press(1.5,'ShiftLeft','KeyS');
  assert(Math.abs(manual.vz)<1 && !manual.boostLaunch);
  press(.5,'ShiftLeft');
  assert(Math.abs(manual.vz)<1,'brake release caused a forward burn');
  press(.1);
  press(.7,'ShiftRight','KeyZ');
  assert(manual.vy< -100 && Math.abs(manual.vz)<1);
  press(.5,'ShiftRight');
  assert(Math.abs(manual.vz)<1,'vertical modifier caused a forward burn');
  press(.1);
  route.hold=true;
  press(.8,'ShiftRight');
  assert.equal(earthFreePose(manual).speed,0);
  route.hold=false;
  press(.2);
  press(1,'ShiftRight');
  assert(manual.vz< -390);
}
checkControls();

function simulate(fps) {
  const group=new THREE.Group(), pilot=new THREE.Group();
  pilot.userData.wingTip=[3.92,.43,1.02];
  pilot.userData.engines=[-1,1].map(s=>({position:new THREE.Vector3(s*1.51,0,3.55)}));
  const manual=createEarthFreeFlight({height:9500});
  const motion=createFlightMotion(group), wakes=createTipVortices(group);
  const flow=group.getObjectByName('Atmospheric slipstream');
  const jets=group.getObjectByName('Flight exhaust');
  const boost=group.getObjectByName('Boost peripheral motion');
  const tips=group.getObjectByName('Wingtip condensation');
  function fly(seconds,keys={},first=false,reduced=false) {
    for(let i=0;i<Math.ceil(fps*seconds);i++) {
      stepEarthFreeFlight(manual,1/fps,keys);
      const pose=earthFreePose(manual);
      pilot.position.set(pose.x,pose.y,pose.z);
      pilot.rotation.set(pose.pitch,pose.yaw,pose.bank,'YXZ');
      motion.update(pilot,pose,manual,first,reduced);
      wakes(pilot,pose,first||reduced,35);
    }
  }
  fly(.1);
  assert(!flow.visible && !jets.visible && !tips.visible);
  fly(2,{climb:-1});
  assert(!boost.visible);
  assert(flow.visible && !jets.visible && !tips.visible);
  assert(flow.material.uniforms.wind.value.y<0 && motion.pitch<0 && motion.fov>2);
  const pitch=motion.pitch;
  fly(1/fps);
  assert(Math.abs(motion.pitch-pitch)<.006);
  fly(2,{forward:1});
  assert(jets.visible && tips.visible && flow.visible);
  const cruise=motion.fov;
  assert(!boost.visible);
  fly(.2,{forward:1,turn:1,boost:true});
  const impulse=motion.pull;
  assert(boost.visible && boost.material.uniforms.surge.value>.55);
  fly(1.8,{forward:1,turn:1,boost:true});
  assert(impulse>motion.pull+1 && boost.material.uniforms.surge.value<.01);
  assert(motion.fov>cruise+12 && motion.yaw>.07 && motion.power>.95);
  const vertices=tips.geometry.getAttribute('position');
  const left=new THREE.Vector3().fromBufferAttribute(vertices,0);
  const end=new THREE.Vector3().fromBufferAttribute(vertices,vertices.count/2-2);
  assert(left.distanceTo(end)>50);
  assert(vertices.array.every(Number.isFinite));
  const result={fps,fov:motion.fov,yaw:motion.yaw,span:left.distanceTo(end)};
  for(const variant of ['nightwing','solaris']) {
    pilot.userData.variant=variant;
    pilot.userData.wingTip=variant==='nightwing'?[2.43,.29,1.1]:[2.78,.21,1.02];
    pilot.userData.engines[0].position.set(-.47,.08,2.51);
    fly(1/fps,{forward:1});
    assert(jets.children[0].position.equals(pilot.userData.engines[0].position));
    assert(new THREE.Vector3().fromBufferAttribute(vertices,0)
      .distanceTo(new THREE.Vector3().fromBufferAttribute(vertices,vertices.count/2-2))<1);
  }
  fly(.3,{forward:1,boost:true},true);
  assert(flow.visible && boost.visible && !jets.visible && !tips.visible);
  fly(.3,{forward:1,boost:true},false,true);
  assert(!flow.visible && !boost.visible && !jets.visible && !tips.visible && motion.fov===0 && motion.yaw===0);
  fly(.4,{forward:1});
  fly(.2,{hold:true});
  assert(!flow.visible && !jets.visible && !tips.visible);
  fly(3);
  assert(motion.fov<.1 && motion.power<.01);
  motion.reset();
  assert.equal(motion.fov,0);
  return result;
}
const rows=[20,60,120].map(simulate);
for(const row of rows) {
  assert(Math.abs(row.span-rows[0].span)<6);
  assert(Math.abs(row.fov-rows[0].fov)<.25);
}
console.log(JSON.stringify({status:'PASS',rows}));
