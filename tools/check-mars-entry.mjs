// Exercise physical quantities, control timing, both camera rigs and the orbit handoff.
import assert from 'node:assert/strict';
import * as T from 'three';
import { advanceApproach, approachPose, approachLabel, ORBIT_LEVEL, APPROACH_SECONDS } from '../src/scene/planet-approach.js';
import { marsEntry, marsReadout, marsReturnPose, MARS_ENTRY_SECONDS, MARS_ORBIT_TILT } from '../src/scene/mars-entry.js';
import { frameOrbitSkiff, moveFlightOrbit, captureFlyby, captureEntryView, createEntryDome, frameWorldEntry, prepareFlightOrbit, orientFlightSun } from '../src/scene/entry-view.js';
import { MARTIAN_MOONS, MARS_RADIUS_KM, setMartianMoonTopocentric } from '../src/scene/martian-surface-sky.js';

function near(a,b,eps=1e-6) {
  assert.ok(Math.abs(a-b) < eps, `${a} != ${b} ±${eps}`);
}
const at = seconds => marsEntry(1-seconds/MARS_ENTRY_SECONDS);
const start=at(0), end=at(48);
near(start.dip, Math.acos(3389.5/3689.5));
near(end.arc,0);
near(end.horizontal,0);
near(end.speed,.8);
near(end.x,0);
near(end.z,7);
near(end.pitch,0);
assert.match(marsReadout(ORBIT_LEVEL,ORBIT_LEVEL),/^300\.0 km · 3\.05 km\/s$/);
assert.match(marsReadout(0,ORBIT_LEVEL),/^0 m · 0\.8 m\/s$/);
for (const [t,height] of [[0,300000],[7,125000],[12,80000],[20,42924.4],[25,25056.52],[34,5000],[41,160],[48,0]]) {
  const level=ORBIT_LEVEL*(1-t/MARS_ENTRY_SECONDS);
  near(approachPose(level,'dust').height,height,.01);
  assert.doesNotMatch(approachLabel(level,false,-1,'dust'),/云/);
}
let heat=start, pressure=start, previous=start;
for(let i=1;i<=4800;++i) {
  const p=at(i/100);
  assert(Object.values(p).every(Number.isFinite));
  assert(p.time>previous.time && p.height<previous.height && p.arc<=previous.arc);
  assert(p.horizontal>=0 && p.sink>=0 && p.speed<3300);
  assert(Math.abs(p.bank)<.23 && Math.abs(p.bank-previous.bank)<.01);
  if (p.arc>1 && p.arc<4000) {
    const dx=p.x-previous.x, dz=p.z-previous.z;
    near(Math.atan2(-dx,-dz),p.yaw,.001);
  }
  if(p.heat>heat.heat) heat=p;
  if(p.q>pressure.q) pressure=p;
  previous=p;
}
assert(heat.height>42000 && heat.height<44000);
assert(pressure.height>24000 && pressure.height<26000 && heat.time<pressure.time);

const route={level:ORBIT_LEVEL,mars:true,direction:-1,turn:0};
for(let i=0;i<200;i++) advanceApproach(route,.1);
near(route.level,ORBIT_LEVEL*(1-20/48));
const beforeTurn=route.level;
route.direction=1;
advanceApproach(route,.3);
const turned=route.turn;
assert(turned>0 && turned<1);
route.hold=true;
advanceApproach(route,.4);
assert.equal(route.turn,turned);
route.hold=false;
route.direction=-1;
advanceApproach(route,.3);
near(route.turn,0);
near(route.level,beforeTurn);
route.direction=1;
for(let i=0;i<15;++i) advanceApproach(route,.1);
near(route.level,beforeTurn);
near(route.turn,1);
advanceApproach(route,.1);
assert(route.level>beforeTurn);
const normal={level:ORBIT_LEVEL,direction:-1};
for(let i=0;i<10*APPROACH_SECONDS;++i) advanceApproach(normal,.1);
assert.equal(normal.level,0);

const v=()=>new T.Vector3();
const radius=960;
const camera=new T.PerspectiveCamera(74,16/9,.05,2500);
const primary=new T.Object3D(), scene=new T.Scene();
primary.position.set(0,-radius*(1+300/MARS_RADIUS_KM),0).applyAxisAngle(new T.Vector3(1,0,0),MARS_ORBIT_TILT);
const stage={scale:{radius,marsOrbit:true,flightWorld:'mars'},primary,group:new T.Group()};
const lights={light:new T.DirectionalLight(0xffe4c7,2.85),ambient:new T.HemisphereLight()};
const defaultKey=lights.light.position.clone();
const renderOrbit=prepareFlightOrbit(scene,stage,new T.Group(),new T.Group(),0,0,lights);
camera.rotation.x=-.06;
renderOrbit(camera,720,false);
const orbital=scene.getObjectByName('Mars / orbital horizon');
assert(orbital.visible && !primary.visible);
const localKey=lights.light.position.clone().normalize().applyQuaternion(orbital.quaternion.clone().invert());
near(localKey.distanceTo(orbital.material.uniforms.sun.value),0);
near(lights.light.intensity,2.45);
const handoff=captureEntryView({data:{grandOrbit:stage},camera},{camera:'first'});
near(handoff.height,300000);
const lowPass=captureEntryView({data:{grandOrbit:stage},camera},{camera:'third',altitude:90});
near(marsEntry(lowPass.fraction).height,90000,.02);
const flight={position:v().set(0,1,0),velocity:v().set(0,-.6,-10),approachCandidate:{id:'mars',altitudeRatio:80/3389.5}};
const arrival=captureFlyby(camera,flight,v());
near(marsEntry(arrival.fraction).height,80000,.02);
near(arrival.pitch,-.06);
near(arrival.yaw,0);
flight.approachCandidate.id='moon';
assert.equal(captureFlyby(camera,flight,v()),null);
assert.match(marsReadout(80,ORBIT_LEVEL,{hold:true}),/· 0 m\/s$/);
near(handoff.pitch,-MARS_ORBIT_TILT-.06);
renderOrbit(camera,720,true);
assert(!orbital.visible && primary.visible);
near(lights.light.position.distanceTo(defaultKey),0);
near(lights.light.intensity,2.85);

const sky=new T.Group(), pilot=new T.Group();
pilot.userData.engines=[];
const base=sky.userData.skyUniforms={uSunDirection:{value:v()},uPhobos:{value:new T.Vector4()},uDeimos:{value:new T.Vector4()}};
const approach={entryDome:createEntryDome(),frame(){}};
const rig={state:{},camera,goal:v(),offset:v(),direction:v(),target:v(),aim:v(),height:720,
  angles:new T.Euler(),setFov(value){camera.fov=value;},
  data:{approach,pilot,sky,stars:new T.Group(),solarTime:0}};
const dome=approach.entryDome, uniforms=dome.material.uniforms;
const frame=(p,turn,first,entryView=null)=>{
  const sun=base.uSunDirection.value.set(-.56*Math.cos(.58),.84*Math.sin(.58),.86).normalize();
  orientFlightSun(sun,p);
  frameWorldEntry(rig,{turn,entryView},.15,first,p);
  assert(camera.position.toArray().every(Number.isFinite));
  return v().set(0,0,-1).applyQuaternion(pilot.quaternion);
};
frame(start,0,true,handoff);
near(rig.angles.x,handoff.pitch);
const orbit=orbital.material.uniforms;
for(const key of ['h','longitude','crossTrack','fas']) near(uniforms[key].value,orbit[key].value,2);
for(const key of ['sun','ph','de','moonR']) near(uniforms[key].value.distanceTo(orbit[key].value),0);
const nose=frame(heat,0,false);
assert(nose.z<-.9 && camera.position.z>pilot.position.z);
assert.equal(camera.fov,58);
const heading=frame(heat,1,false);
assert(heading.z>.9 && camera.position.z<pilot.position.z);
frame(start,1,true,handoff);
const returnPitch=rig.angles.x;
const player={...marsReturnPose({camera:'first'}),altitude:300,orbitY:0,throttle:0};
const orbitShip=new T.Group();
frameOrbitSkiff(rig,player,true,orbitShip,stage);
near(Math.asin(rig.direction.dot(stage.flightUp)),returnPitch);
const initialRadius=primary.position.length();
for(let i=0;i<600;i++) moveFlightOrbit(stage,player,1,.5,0);
near(v().set(player.x,player.orbitY,player.z).distanceTo(primary.position),initialRadius);
moveFlightOrbit(stage,player,0,0,-200);
assert(v().set(player.x,player.orbitY,player.z).distanceTo(primary.position)>radius);
frame(end,0,false);
assert(!dome.visible && sky.visible);
near(pilot.position.y,.72);
for (const [i,moon] of MARTIAN_MOONS.entries()) {
  const expected=setMartianMoonTopocentric(new T.Vector4(),moon,0);
  near(uniforms.moonR.value.getComponent(i),expected.w);
  near(uniforms[i?'de':'ph'].value.distanceTo(v().copy(expected)),0);
}
console.log(JSON.stringify({status:'PASS',samples:4801,peakHeatM:heat.height,peakPressureM:pressure.height,
  peakPressurePa:pressure.q,simulatedSeconds:end.time,playbackSeconds:MARS_ENTRY_SECONDS}));
