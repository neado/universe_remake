import assert from 'node:assert/strict';
import { Euler, Group, Mesh, PerspectiveCamera, Scene, SphereGeometry, Vector3 } from 'three';
import { createCosmicCruiser } from '../src/scene/cosmic-cruiser.js';
import { createFrostStarship } from '../src/scene/frost-starship.js';
import { createIntraWarp } from '../src/scene/atlas-warp-fx.js';
import { createAtlasWarpDrive } from '../src/scene/atlas-warp-drive.js';
import { flightProfile } from '../src/scene/earth-moon-flight.js';
import { frameOrbitSkiff, prepareFlightOrbit } from '../src/scene/entry-view.js';
import { orbitDistance, orbitRange, flyToBand, stepOrbitBand, nearestBand } from '../src/scene/orbit-bands.js';
import { createLandingGrid } from '../src/scene/landing-grid.js';
import { landingRelief } from '../src/scene/landing-relief.js';

const vec = () => new Vector3();
const rows = [];
// Measure a unit perpendicular to the actual camera axis, in viewport
// heights. Do not use the production scaler to calculate the reference.
function sample(camera, ship) {
  camera.updateMatrixWorld();
  ship.updateWorldMatrix(true,false);
  const size = ship.getWorldScale(vec()).x;
  const pos = ship.getWorldPosition(vec());
  const a = pos.clone().project(camera);
  const b = pos.add(vec().set(0,size,0).applyQuaternion(camera.quaternion)).project(camera);
  assert(Math.abs(a.x)<.99 && Math.abs(a.y)<.99 && Math.abs(a.z)<1);
  return {height:(b.y-a.y)*.5, centre:a};
}
for (const aspect of [16/9,390/844]) for (const id of ['earth','moon','mars']) {
  const profile = flightProfile(id);
  const camera = new PerspectiveCamera(45,aspect,.1,9000);
  camera.position.set(0,0,280);
  const body = {id,isMoon:id==='moon',radius:id==='moon' ? .12 : 1};
  const object = new Mesh(new SphereGeometry(body.radius));
  const chart = {planets:[{body,object,model:object}],moonsAll:[{id,model:object}],
    cosmicCruiser:createCosmicCruiser(new Group())};
  chart.cosmicCruiser.configure({scale:1.15});
  const scene = new Scene(), primary = new Group();
  primary.position.set(0,-1,0).applyAxisAngle(vec().set(1,0,0),Math.PI/7.5)
    .multiplyScalar(1340*(1+profile.orbitKm/profile.radiusKm));
  const stage = {group:new Group(),primary,scale:{radius:1340,flightWorld:id,orbitRatio:1+profile.orbitKm/profile.radiusKm}};
  const beacon = new Group();
  stage.wonderBeacon = {group:beacon};
  stage.group.add(beacon);
  const station = new Group();
  station.name = 'grand-orbit-earth-observatory';
  station.scale.setScalar(2.4);
  if (id==='earth') stage.group.add(station);
  const frame = prepareFlightOrbit(scene,stage,new Group(),new Group(),0,0,null);
  const dome = scene.children.at(-1);
  const ship = createFrostStarship();
  ship.userData.filigree.rotation.y = Math.PI;
  const orbit = {grandOrbit:stage,ship,grandCruiser:createCosmicCruiser(scene)};
  const player = {camera:'third',altitude:profile.orbitKm,pitch:-.06,yaw:0,bank:0,throttle:0};
  const rig = {camera,state:{},time:0,goal:vec(),target:vec(),aim:vec(),offset:vec(),direction:vec(),angles:new Euler()};
  const drive = createAtlasWarpDrive(), warp = createIntraWarp();
  const samples = [];
  drive.start(body);
  warp.begin(camera,chart,body);
  let firstSine=0, lastSine=0, maxStep=0, maxMove=0, lastStation=0;
  const record = node => {
    const s = sample(camera,node);
    if (samples.length) {
      const last = samples.at(-1);
      maxStep = Math.max(maxStep,Math.abs(s.height/last.height-1));
      maxMove = Math.max(maxMove, Math.hypot((s.centre.x-last.centre.x)*aspect,s.centre.y-last.centre.y)/2);
    }
    samples.push(s);
  };
  while (drive.isActive()) {
    const f = drive.step(1/60);
    if (f.active && f.phase!=='exit') {
      warp.pose(camera,chart,{view:'solar',warpCamera:'third'},f,null,null,1/60);
      record(chart.cosmicCruiser.shipPivot);
      assert(camera.position.distanceTo(chart.cosmicCruiser.root.position)<camera.position.length()-body.radius);
      continue;
    }
    camera.fov=58;
    camera.near=.1;
    camera.updateProjectionMatrix();
    rig.time+=1/60;
    frameOrbitSkiff(rig,player,false,ship,stage);
    if (f.active) {
      warp.pose(camera,orbit,{view:'orbit',player},f,rig.goal,rig.target,1/60);
      record(orbit.grandCruiser.shipPivot);
    } else {
      stage.orbitJoin.active=false;
      camera.up.copy(stage.flightUp);
      camera.lookAt(rig.target);
      record(ship);
    }
    frame(camera,810,false);
    const sine=1/(1+dome.material.uniforms.h.value/(1000*profile.radiusKm));
    if (!firstSine) firstSine=sine;
    if (id==='earth') {
      assert(station.scale.x>=lastStation && station.scale.x-lastStation<.25);
      assert(Math.abs(beacon.scale.x-station.scale.x/2.4)<1e-6);
      lastStation=station.scale.x;
    }
    assert(sine+1e-7>=lastSine && sine<1 && dome.visible && !primary.visible);
    lastSine=sine;
  }
  const first=samples[0].height, last=samples.at(-1).height;
  assert(firstSine>.20 && firstSine<.38);
  assert.equal(station.scale.x,2.4);
  assert.equal(beacon.scale.x,1);
  assert(samples.every(s=>Math.abs(s.height/last-1)<1e-6));
  assert(maxStep<.025 && maxMove<.02, JSON.stringify({id,aspect,maxStep,maxMove}));
  const warpFrames=samples.length;
  Object.assign(player,{x:0,orbitY:0,z:0});
  let landed=0;
  for(const band of [1,2,0]) {
    flyToBand(stage,player,band,false,band===0 ? ()=>{landed++;} : null);
    let r=orbitDistance(stage,player);
    const dst=orbitRange(stage,band);
    while(stage.transferBand && !stage.transferBand.settled) {
      stepOrbitBand(stage,player,1/60);
      const moved=orbitDistance(stage,player);
      assert(Math.abs(moved-dst)<=Math.abs(r-dst)+1e-7);
      assert(Math.abs(moved/r-1)<.03);
      r=moved;
      assert.equal(landed,0);
      player.altitude=(r/stage.scale.radius-1)*profile.radiusKm;
      ship.position.set(player.x,player.orbitY,player.z);
      frameOrbitSkiff(rig,player,false,ship,stage);
      camera.up.copy(stage.flightUp);
      camera.lookAt(rig.target);
      frame(camera,810,false);
      record(ship);
      assert(samples.length<1500);
    }
    assert.equal(nearestBand(stage,player),band);
    assert(Math.abs(r-dst)<1e-6);
    stepOrbitBand(stage,player,1/60);
    assert(!stage.transferBand);
  }
  assert.equal(landed,1);
  assert(Math.abs(player.altitude-profile.orbitKm)<1e-5);
  assert(samples.every(s=>Math.abs(s.height/last-1)<1e-6));
  rows.push({aspect,id,frames:warpFrames,transferFrames:samples.length-warpFrames,first,last,maxStep,maxMove,firstSine,lastSine});
  warp.dispose();
}

// Unprofiled moons and ringed planets use the world-space camera.
for(const hasRing of [false,true]) {
  const stage={primary:{position:new Vector3(0,-72,-96)},scale:{radius:80,orbitRatio:1.5,hasRing}};
  const p={x:0,orbitY:0,z:0,yaw:.235,pitch:-.06};
  let landed=false;
  flyToBand(stage,p,2,true);
  stepOrbitBand(stage,p,0);
  assert.equal(nearestBand(stage,p),2);
  assert(orbitDistance(stage,p)>=(hasRing?10:4.79)*stage.scale.radius);
  flyToBand(stage,p,0,false,()=>{landed=true;});
  stepOrbitBand(stage,p,.05);
  flyToBand(stage,p,1,true);
  stepOrbitBand(stage,p,0);
  stepOrbitBand(stage,p,0);
  assert(!landed);
  flyToBand(stage,p,0,true);
  stepOrbitBand(stage,p,0);
  assert(Math.abs(p.yaw-.235)<1e-8 && Math.abs(p.pitch+.06)<1e-8);
}
const heightAt=(x,z)=>5+x/40+z/80;
const {geometry}=createLandingGrid(100,{groundLow:0x684828,groundMid:0x968451,groundHigh:0xd8bd8a,rockColor:0x332128},heightAt);
const map=landingRelief(geometry);
const {data,width,height}=map.image;
assert.equal(width,191);
assert.equal(height,width);
for(let j=0;j<height;j++) for(let i=0;i<width;i++) {
  const off=(j*width+i)*4;
  assert(data[off]>0 && data[off+1]>0 && data[off+2]>0);
  assert(Math.abs((data[off+3]-128)/4-heightAt(i*4-380,380-j*4))<.126);
}
map.dispose();
geometry.dispose();
console.log(JSON.stringify({status:'PASS',rows,terrainSamples:width*height}));
