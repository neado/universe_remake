import assert from 'node:assert/strict';
import * as T from 'three';
import { createMotion, queueMove, advanceMotion, surfaceGravity } from '../src/aurora-motion.js';
import { createEjecta, coatTerrain } from '../src/scene/regolith.js';
import { createExpeditionTerrain, getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { terrainHeight, SOLAR_BODIES } from '../src/world-data.js';
import { AtlasScene } from '../src/scene.js';
import { createSurvey } from '../src/aurora-survey.js';
import { createCourse } from '../src/aurora-trial.js';

const flat=()=>0;
function jump(surface,hz){
  const p={x:0,z:0,yaw:0,jetpackHeight:0,jetpackVel:0}, m=createMotion(),held=new Set();
  const g=surfaceGravity(surface,surface.isMoon);
  const tick=()=>advanceMotion(p,m,held,1/hz,g,false,flat,[],false,null,null,surface);
  held.add('KeyW');tick();const walk=m.speed;held.clear();tick();
  queueMove(m,'Space');
  let apex=0,dt=0;
  do{tick();dt+=1/hz;apex=Math.max(apex,p.jetpackHeight);assert(dt<4);}while(m.airborne);
  return {g,walk,apex,dt};
}
const moon={id:'moon',isMoon:true},mars={id:'mars',isMoon:false};
for(const hz of [30,60,120]){
  const l=jump(moon,hz),m=jump(mars,hz);
  assert(l.g===.165 && m.g===.38 && l.walk>m.walk);
  assert(l.apex>1.30 && l.apex<1.38 && m.apex>.55 && m.apex<.61);
  assert(l.dt>2.50 && l.dt<2.62 && m.dt>1.08 && m.dt<1.16);
  const other=jump({id:'moon',isMoon:true,procedural:true},hz);
  assert(other.g===.28 && other.walk===6.4);
  assert.deepEqual(jump({id:'tempest',gravityEarth:.165},hz),jump({id:'tempest',gravityG:.165},hz));
  assert.equal(jump({id:'tempest',gravityG:.165},hz).walk,6.4);
}
const dust=(kit,wind)=>{
  const e=createEjecta(kit,flat);
  const sample={dt:1/60,x:0,z:0,yaw:0,motion:{...createMotion(),speed:2},wind,flight:false,jet:false,height:0};
  const pos=e.points.geometry.attributes.position;
  const active=()=>e.points.geometry.drawRange.count;
  const x=[],y=[];
  for(let i=0;i<125;i++){
    e.update(sample);
    if(i<7){assert(active()>=1);x.push(pos.getX(0));y.push(pos.getY(0));}
    if(i>0)sample.motion.speed=0;
  }
  assert(!active() && !e.points.visible);
  if(kit==='lunar')for(let i=1;i<6;i++)assert(Math.abs((y[i+1]-2*y[i]+y[i-1])*3600+1.62)<.0002);
  sample.flight=true;sample.height=4;
  for(let i=0;i<6;i++)e.update(sample);
  assert.equal(active(),0);
  sample.height=.4;
  for(let i=0;i<180;i++){e.update(sample);assert(active()<=112);}
  assert(active()>30);
  sample.height=8;e.update(sample);assert(active()>0); // afterglow stays at ground, never follows the ship
  for(let i=0;i<120;i++)e.update(sample);
  assert.equal(active(),0);
  sample.height=.4;sample.disabled=true;
  for(let i=0;i<20;i++)e.update(sample);
  assert.equal(active(),0);
  return {x,y};
};
assert.deepEqual(dust('lunar',0),dust('lunar',1));
assert(dust('martian',1).x.at(-1)>dust('martian',0).x.at(-1));
for(const [id,kit] of [['moon','lunar'],['mars','martian'],['earth',null],['generated-world-3',null]]){
  const seed='ATLAS-7:'+id;
  const mesh=createExpeditionTerrain(seed,getExpeditionBiome(seed,id==='mars'),terrainHeight);
  const mat=mesh.material,key=mat.customProgramCacheKey();
  coatTerrain(mat,kit);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  mat.onBeforeCompile(shader);
  assert.equal(shader.fragmentShader.includes('float clast'),kit==='lunar');
  assert.equal(shader.fragmentShader.includes('float ridge='),kit==='martian');
  assert.equal(mat.customProgramCacheKey()!==key,!!kit);
}
// Check the final material from AtlasScene, after both terrain wrappers. The
// generated seed deliberately shares Mars's biome name but must not reuse its
// shader; exercise both first-use orders, like a renderer retained during travel.
function nativeSurface(id,procedural=false){
  const seed='ATLAS-7:'+id;
  const visualBody=SOLAR_BODIES.find(b=>b.id==='mars');
  const target={id,seed,procedural,name:id,visualBody:{...visualBody,id},isMoon:false};
  const survey=createSurvey(target,new Set());
  const ground=(x,z)=>terrainHeight(x,z,seed);
  const state={
    surfaceTarget:target,survey,surfaceDelta:1/30,motion:createMotion(),ground,
    player:{x:4,z:-9,yaw:0,pitch:0,jetpackHeight:0,camera:'first'},sunPreset:'day',
  };
  const world=Object.assign(Object.create(AtlasScene.prototype),{
    scene:new T.Scene(),state,seed,ratio:1,view:'surface',getCachedEnvMap(){return null;},
    balanceSurfaceResolution(){},camera:new T.PerspectiveCamera(50,1,.05,2500),
    goal:new T.Vector3(),offset:new T.Vector3(),target:new T.Vector3(),aim:new T.Vector3(),
    direction:new T.Vector3(),angles:new T.Euler(0,0,0,'YXZ'),time:1,qualityMode:'low',
  });
  world.buildSurface(survey.sites);
  return world;
}
const marsId='mars', rustId='generated-world-3';
for(const order of [[marsId,rustId],[rustId,marsId]]){
  const cache=new Map();
  for(const id of order){
    const mars=id===marsId;
    const world=nativeSurface(id,!mars);
    const { biome, grains, terrain }=world.data;
    const mat=terrain.material;
    assert.equal(biome.name,'rust-canyon');
    assert.equal(Boolean(grains),mars);
    const key=mat.customProgramCacheKey();
    if(!cache.has(key)){
      const shader={...T.ShaderLib.standard,uniforms:{}};
      mat.onBeforeCompile(shader);
      cache.set(key,shader);
    }
    const compiled=cache.get(key);
    assert.equal(compiled.fragmentShader.includes('float ridge='),mars,
      'cross-world shader reuse in order '+order.join('→'));
    assert(compiled.fragmentShader.includes('diffuseColor.a *= uPatchOpacity'));
    assert(compiled.uniforms.uPatchOpacity && compiled.uniforms.uRimWeight);
    if(mars){
      const { state } = world;
      Object.assign(state.motion,{speed:2,vz:-2,stride:Math.PI});
      world.updateSurface(1/30);
      assert(grains.points.visible);
      state.course=createCourse(state.ground,state.surfaceTarget.seed,{...state.player});
      world.updateSurface(1/30);
      assert(!grains.points.visible && grains.points.geometry.drawRange.count===0,
        'training must suppress field dust, including previously active grains');
    }
  }
  assert.equal(cache.size,2);
  for(const [key,shader] of cache){
    assert.match(key,/^expedition-terrain:/);
    assert.match(key,/:landing-patch-rust-canyon$/);
    assert.equal(key.includes(':surface-soil:martian'),shader.fragmentShader.includes('float ridge='));
  }
}
console.log(JSON.stringify({status:'PASS',hz:[30,60,120],moon:jump(moon,60),mars:jump(mars,60),particles:112,scope:'CPU flight, motion and shader assembly'}));
