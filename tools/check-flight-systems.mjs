import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { STAR_SYSTEMS_CATALOG } from '../src/data/star-systems-catalog.js';
import { FLIGHT_SYSTEMS, ATLAS_SYSTEMS, HOMEPORT, getAtlasSystem, flightUrl, destinationSystemId } from '../src/data/atlas-systems.js';
import { FLIGHT_PRESETS } from '../src/data/flight-presets.js';
import { sectorSystem, sectorPrimary } from '../src/explore/session-catalog.js';
import { createDestinations } from '../src/atlas-destinations.js';
import { createFlightLandmarks } from '../src/scene/flight-landmarks.js';
import { createWarpExitRing } from '../src/scene/warp-exit-ring.js';
import { buildInterstellarWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { updateSystemArrival } from '../src/scene/system-arrival.js';
import { systemView } from '../src/scene/system-views.js';
import { arrivalShots } from '../src/scene/arrival-shots.js';
import { createWonderJourney } from '../src/explore/wonder-journey.js';
import { createOrbitFlyby } from '../src/scene/orbit-flyby.js';
import { resolveGrandOrbitScale } from '../src/scene/grand-orbit.js';
import { createWarpDust } from '../src/scene/warp-dust.js';
import { DESCENT_SECONDS, RING_FLIGHT_SECONDS, lowPass, trafficPose, crossingFlights } from '../src/explore/ring-flyby.js';
import { encodeAtlasReturn, decodeAtlasReturn } from '../src/atlas-return.js';

assert.equal(FLIGHT_SYSTEMS.length, STAR_SYSTEMS.length);
const targets = buildInterstellarWarpTargets(ATLAS_SYSTEMS);
assert.deepEqual(Object.keys(arrivalShots).sort(),ATLAS_SYSTEMS.map(s=>s.id).sort());
assert.equal(new Set(Object.values(arrivalShots).map(s=>JSON.stringify(s))).size,targets.length);
for(const system of ATLAS_SYSTEMS) {
  const shot = arrivalShots[system.id];
  if (shot.subject) assert(system.planets.some(b=>b.id===shot.subject)
    || [HOMEPORT.id,'ori-gate'].includes(shot.subject), system.id);
  assert(shot.seconds>=15 && shot.seconds<=20,system.id+' arrival duration');
  assert(shot.keys.length>=7 && shot.closest[0]*shot.seconds>=5,system.id+' approach');
  assert((shot.keys.at(-2)[0]-shot.closest[0])*shot.seconds>=3,system.id+' time at landmark');
}
// Sample both camera and helm. A finite point alone misses a single-frame
// reversal when a tracking camera passes above a binary's barycentre.
const journeyNames = new Set();
for (const system of ATLAS_SYSTEMS) {
  if (system.id===HOMEPORT.systemId) continue;
  const native = system.flightSector;
  const hero = arrivalShots[system.id].subject;
  const body = system.planets.find(b=>b.id===hero) ?? system.star;
  const scale = resolveGrandOrbitScale(body,{isStar:!hero});
  const {radius:r,orbitRatio:ratio,verticalDrop:drop} = scale;
  const center = new THREE.Vector3(0,-r*drop,-r*Math.sqrt(ratio*ratio-drop*drop));
  const journey = native
    ? createWonderJourney({...native,systemId:native.id,THREE,dysonYaw:0,aspect:1.71})
    : createOrbitFlyby(system.id,center,r,{x:0,orbitY:0,z:0,pitch:-.06,yaw:0},1.71);
  assert(journey?.duration>=40,system.id);
  journeyNames.add(journey.name);
  const focus = native?.wonders.find(w=>w.id===journey.id);
  if (native) center.set(...focus.pos);
  for (const aspect of [1.71,.46]) {
    let previous;
    for(let i=0;i<=500;i++) {
      const pose = journey.sample(i/500,aspect,i*.0004);
      const {shipWorld:p,camWorld:c,lookWorld:l,fwdWorld:f} = pose;
      const view = l.clone().sub(c).normalize();
      assert([...p,...c,...view,...f,pose.bank,pose.fov].every(Number.isFinite),system.id);
      assert(Math.abs(f.length()-1)<.001 && c.distanceTo(p)>8,system.id);
      assert(view.angleTo(p.clone().sub(c))<pose.fov*Math.PI/360,system.id);
      if (previous) assert(view.angleTo(previous)<.14,system.id+' turn at '+i);
      if (i===500) assert(f.angleTo(center.clone().sub(p))<.16,system.id+' helm');
      previous=view;
      if (!native || focus.planetType) {
        const min = native ? focus.radius : r;
        assert(p.distanceTo(center)>min && c.distanceTo(center)>min,system.id);
      }
    }
  }
}
assert.equal(journeyNames.size,22);
const dust = createWarpDust(THREE);
assert(dust.isInstancedMesh && dust.geometry.type==='PlaneGeometry');
assert.equal(dust.instanceMatrix.usage,THREE.StaticDrawUsage);
dust.material.dispose();
dust.geometry.dispose();
dust.dispose();

// Sample the actual path and aperture, not a fixed snapshot of the HUD.
for(const aspect of [1440/840,390/844]) {
  const camera = new THREE.PerspectiveCamera(55,aspect,.3,3000);
  const encounters=new Set();
  const end = RING_FLIGHT_SECONDS-DESCENT_SECONDS;
  const position = new THREE.Vector3(), forward = new THREE.Vector3(), up = new THREE.Vector3();
  let last = null;
  for(let i=0;i<=end*30;i++){
    const t=i/30, p=lowPass(t,aspect);
    camera.position.copy(p.camLocal);
    camera.up.copy(p.camUpLocal);
    camera.lookAt(p.lookLocal);
    camera.fov=p.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const ship=p.shipLocal.clone().project(camera);
    assert(Math.abs(ship.x)<.9 && Math.abs(ship.y)<.8 && Math.abs(ship.z)<1);
    assert(Math.hypot(p.camLocal.x,p.camLocal.z)<1388);
    if(last) {
      assert(last.shipLocal.distanceTo(p.shipLocal)<2.3);
      assert(last.camLocal.distanceTo(p.camLocal)<2.8);
      assert(last.camUpLocal.dot(p.camUpLocal)>.998);
    }
    for(const craft of crossingFlights){
      if(trafficPose(craft,t,position,forward,up)<1) continue;
      const distance=position.distanceTo(p.shipLocal);
      assert(distance>4);
      const q=position.project(camera);
      if(distance<30 && Math.abs(q.x)<.93 && Math.abs(q.y)<.93 && Math.abs(q.z)<1) encounters.add(craft);
    }
    last=p;
  }
  assert(encounters.size>=6);
  assert.equal(last.fov,52);
  assert(Math.abs(last.shipLocal.length()-1378.9)<1e-5);
  assert(Math.abs(last.shipLocal.y)<1e-6);
}
assert.equal(targets.length,STAR_SYSTEMS_CATALOG.length+STAR_SYSTEMS.length-FLIGHT_PRESETS.length);
assert.equal(new Set(targets.map(t=>t.id)).size,targets.length);
for (const s of STAR_SYSTEMS_CATALOG) {
  if (!FLIGHT_PRESETS.includes(s)) assert.equal(getAtlasSystem(s.id),s);
  else {
    const chart=getAtlasSystem(s.id);
    assert.equal(chart,getAtlasSystem('flight-'+s.id));
    assert.deepEqual(chart.planets.map(p=>[p.id,p.orbit,p.radius]),s.planets.map(p=>[p.id,p.orbit,p.radius]));
  }
}
const entries = new Set(createDestinations().map(d=>d.key));
const wave = createWarpExitRing();
assert.equal(wave.visible,false);
assert.equal(wave.material.uniforms.uProgress.value,0);
let objects=0, solid=0;
for(const s of FLIGHT_SYSTEMS) {
  const sector=s.flightSector;
  assert.deepEqual(sectorSystem(sector).star,s.star);
  const framing=systemView(sector.id);
  assert(framing && Number.isFinite(framing.pitch));
  assert.equal(getAtlasSystem(s.id),s);
  assert(targets.some(t=>t.id===s.id));
  const key=destinationSystemId(s);
  assert.equal(getAtlasSystem(key),s);
  assert(entries.has('system:'+key));
  const landmarks=createFlightLandmarks(THREE,sector,Math.max(...s.planets.map(p=>p.orbit)));
  landmarks.update(2.8);
  const ids=new Set([sectorPrimary(sector).id,...landmarks.anchors.keys()]);
  const port = landmarks.anchors.get(HOMEPORT.id);
  assert.equal(Boolean(port),s.id===HOMEPORT.systemId);
  if (port) {
    assert(port.position.distanceTo(landmarks.anchors.get('imp-elysanthem').position)>25);
    const q=new URL(flightUrl(s,HOMEPORT.id),'https://localhost/').searchParams;
    assert.equal(q.get('approach'),'homeport-ring');
    assert.equal(q.get('system'),'imperial-core');
    ids.delete(HOMEPORT.id);
  }
  for(const p of s.planets){
    assert(Number.isFinite(p.orbit) && p.period>0);
    assert(entries.has('body:'+key+':'+p.id));
    ids.add(p.id);
    for(const m of p.moons) {
      assert(entries.has('moon:'+key+':'+m.id));
      ids.add(m.id);
    }
  }
  assert.deepEqual(ids,new Set(sector.wonders.map(w=>w.id)),s.id);
  for(const w of sector.wonders){
    const q=new URL(flightUrl(s,w.id),'https://localhost/').searchParams;
    assert.equal(q.get('system'),sector.id);
    assert.equal(q.get('roam') ?? q.get('approach'),w.id);
    if (w.isElysanthem || w.isGate) assert.equal(q.get('approach'),w.id);
    if(w.planetType){assert.equal(q.get('roam'),w.id);solid++;}
    objects++;
  }
  const payload=encodeAtlasReturn({view:'solar',scaleId:7,selectedSystemId:s.id,selectedSystemPlanet:s.planets[0].id});
  assert.equal(decodeAtlasReturn(payload).selectedSystemId,s.id);
  for (const aspect of [1440/840,390/844]) checkArrival(s,landmarks,aspect);
  landmarks.dispose();
}
for (const s of ATLAS_SYSTEMS.filter(s=>!s.flightSector)) {
  for (const aspect of [1440/840,390/844]) checkArrival(s,null,aspect);
}
function checkArrival(s,landmarks,aspect) {
  const scene={data:{landmarks, planets:s.planets.map(body=>({body,object:{position:new THREE.Vector3(body.orbit,0,0)},framingRadius:body.radius})),sunCore:new THREE.Group()},
    camera:new THREE.PerspectiveCamera(45,aspect),goal:new THREE.Vector3(100,120,177),
    target:new THREE.Vector3(),aim:new THREE.Vector3(),state:{systemSpec:s}};
  const warp={active:true,phase:'exit',mode:'interstellar',destination:{id:s.id}};
  scene.state.atlasWarpFrame=warp;
  updateSystemArrival(scene,.016);
  const near=scene.camera.position.clone();
  assert(scene.data.arrival && near.distanceTo(scene.goal)>5);
  scene.state.atlasWarpFrame=null;
  for(let i=0;i<Math.ceil(arrivalShots[s.id].seconds*60)+1;i++){
    for (const p of scene.data.planets) p.object.position.z+=.005;
    updateSystemArrival(scene,1/60);
    assert(scene.camera.position.toArray().every(Number.isFinite));
    assert(scene.aim.toArray().every(Number.isFinite));
    assert(scene.camera.position.distanceTo(scene.aim)>1,s.id);
    if(!i) assert(near.distanceTo(scene.camera.position)<.2);
  }
  assert(!scene.data.arrival && scene.camera.position.distanceTo(scene.goal)<1e-5);
  assert(scene.aim.distanceTo(scene.target)<1e-5);
  scene.state.atlasWarpFrame=warp;
  updateSystemArrival(scene,.016);
  scene.state.atlasWarpFrame=null;
  scene.state.interactionActive=true;
  updateSystemArrival(scene,.016);
  assert(!scene.data.arrival);
  scene.state.interactionActive=false;
  scene.state.atlasWarpFrame={...warp,reducedMotion:true};
  updateSystemArrival(scene,.016);
  assert(!scene.data.arrival);
}
console.log(JSON.stringify({result:'PASS',systems:targets.length,flight:FLIGHT_SYSTEMS.length,objects,planetsAndMoons:solid,
  journeys:journeyNames.size,poses:journeyNames.size*2*501}));
