// Renderer-independent integration check. Uses real surface, weather, path and pilot.
import assert from 'node:assert/strict';
import * as T from 'three';
import { AtlasScene } from '../src/scene.js';
import { createSurvey } from '../src/aurora-survey.js';
import { terrainHeight, SOLAR_BODIES } from '../src/world-data.js';
import { createMotion } from '../src/aurora-motion.js';
import { getExpeditionBiome, createExpeditionSky } from '../src/scene/surface-expedition.js';
import { approachMedium, approachPose, approachLabel, ORBIT_LEVEL } from '../src/scene/planet-approach.js';

assert.equal(approachMedium(getExpeditionBiome('ATLAS-7:mars',true)),'dust');
assert.equal(approachMedium(getExpeditionBiome('ATLAS-7:mars',false)),'air');
assert.equal(approachMedium(getExpeditionBiome('ATLAS-7:mars:generated-4',false)),'air');
const generated = getExpeditionBiome('ATLAS-7:generated-world-3',false);
assert.equal(generated.name,'rust-canyon');
assert.equal(approachMedium(generated),'air');
const inventedSky = createExpeditionSky(generated);
assert.equal(inventedSky.userData.skyUniforms.uMartian.value,0);
assert.equal(inventedSky.userData.skyUniforms.uTwinTwilight.value,1);
assert(inventedSky.children.some(c=>c.geometry?.type==='RingGeometry'));

const runs = [];
for (const [id, medium] of [['moon','vacuum'],['europa','vacuum'],['mars','dust'],['earth','air']]) {
  const parent = SOLAR_BODIES.find(p=>p.moons?.some(m=>m.id===id));
  const body = parent ? parent.moons.find(m=>m.id===id) : SOLAR_BODIES.find(p=>p.id===id);
  const seed = 'ATLAS-7:'+id;
  const target = {id,seed,name:id,visualBody:body,isMoon:!!parent};
  const survey = createSurvey(target,new Set());
  const state = {surfaceTarget:target,survey,surfaceDelta:1/30,motion:createMotion(),
    player:{x:0,z:7,flying:true,yaw:0,pitch:0,throttle:40,jetpackHeight:0,camera:'third'},
    approach:{level:0,direction:1,look:0,tilt:0},weatherMode:'storm',sunPreset:'day'};
  const world = Object.assign(Object.create(AtlasScene.prototype),{
    scene:new T.Scene(),state,seed,ratio:1,view:'surface',getCachedEnvMap(){return null;},
    balanceSurfaceResolution(){},camera:new T.PerspectiveCamera(50,1,.05,2500),
    goal:new T.Vector3(),offset:new T.Vector3(),target:new T.Vector3(),aim:new T.Vector3(),
    direction:new T.Vector3(),angles:new T.Euler(0,0,0,'YXZ'),time:1,qualityMode:'low',
  });
  world.buildSurface(survey.sites);
  const {approach,clouds,spores,sky,weather,pilot,biome} = world.data;
  assert.equal(approach.medium,medium);
  assert.equal(!!world.getLunarLink(),id==='moon');
  assert.equal(clouds.length,medium==='air'?3:0);
  assert.equal(!!spores,medium==='air');
  const wake = approach.group.getObjectByName(medium==='vacuum'?'Retro jets':'Entry sheath');
  const limb = approach.group.getObjectByName('Approach limb');
  const at = (level,direction,hold=false)=>{
    Object.assign(state.approach,{level,direction,hold});
    state.player.altitude=level;
    world.updateSurface(1/30);
  };
  for(let i=0;i<75;i++) at(4,1);
  if(medium==='vacuum') assert(!weather.visible && !world.data.conditions.wind);
  if(medium==='dust') {
    assert(weather.visible && weather.getObjectByName('dust-volume-particles')?.count>0);
    assert.equal(sky.userData.skyUniforms.uMartian.value,1);
    assert(!sky.children.some(child=>child.geometry?.type==='RingGeometry'));
  }
  for(const h of [1.8,18,32,50,75,84,99,111,124,ORBIT_LEVEL]){
    at(h,1);
    assert(!wake.visible);
    const pose=approachPose(h,medium);
    assert(Math.abs(pilot.position.z-pose.z)<1e-6);
    assert(world.camera.position.toArray().every(Number.isFinite));
    const label=approachLabel(h,biome.airless,1,medium);
    if(medium==='vacuum'){
      assert.equal(world.scene.fog.density,0);
      assert(!limb.visible && pose.bank===0);
      assert(!/大气|尘霭|云/.test(label));
    }
    if(medium==='dust'){
      assert(!/云/.test(label));
      if(h>=32)assert(!weather.visible);
      if(h>=84)assert.equal(world.scene.fog.density,0);
      if(h>=111)assert(limb.visible && limb.material.uniforms.uOpacity.value<=.23);
    }
    if(medium==='air' && h===50)assert(clouds.some(c=>c.visible));
  }
  at(80,-1);
  assert(wake.visible);
  const a=world.camera.position.clone();
  at(80,-1,true);assert(!wake.visible);
  at(80,1);assert(!wake.visible && a.distanceTo(world.camera.position)<1e-9);
  runs.push({id,medium,cloudDecks:clouds.length,bank:+approachPose(32,medium).bank.toFixed(4)});
}
assert.equal(new Set(runs.map(r=>r.bank)).size,3);
console.log(JSON.stringify({status:'PASS',runs,scope:'Three flight states, not GPU timings'}));
