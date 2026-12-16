import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { makeNaturalTritonGlobe, TRITON_RADIUS_KM, TRITON_STREAK_PROFILES } from '../src/scene/triton-natural-stage.js';

const neptune=SOLAR_BODIES.find(p=>p.id==='neptune');
const triton=neptune.moons.find(m=>m.id==='triton');
const nereid=neptune.moons.find(m=>m.id==='nereid');
const ctx={state:{seed:'ATLAS-7'},camera:{aspect:1.77}};
const official={id:'triton',body:triton,isMoon:true,parentId:'neptune',systemId:'sol'};
const open=(target=official,prefs={})=>AtlasScene.prototype.createOrbitStage.call(
  {...ctx,state:{...ctx.state,...prefs}},target,0,0);
const has=stage=>stage.primary.userData.naturalTritonTerrain===true;
const native=open();
const world=native.primary;
assert(has(native));
assert(world.isMesh && !world.material.transparent && world.material.depthWrite);
assert.equal(world.children.length,0,'one airless-looking visible pass; no legacy bright jets or shell');
assert.equal(world.geometry.parameters.radius,native.scale.radius);
assert.equal(world.geometry.index.count/3,10384);
assert.equal(TRITON_RADIUS_KM,1353.4);
assert(TRITON_STREAK_PROFILES.length===9 && TRITON_STREAK_PROFILES.every(x=>x[1]<-.36 && x[2]>x[3]*8));
const fs=world.material.fragmentShader;
for(const marker of ['float seenSide=', 'float capDetail=cap*seenSide;', 'float province=', 'float frostEdge=',
 'cantaloupe(local', 'float resolution=1.-smoothstep', 'const vec2 wind=vec2(-.965,.262)', 'vec3 stepGrad=']) assert(fs.includes(marker),marker);
assert(!world.material.uniforms.uTime && !fs.includes('emissive'));
assert.equal(native.primary.geometry.attributes.position.count, 89*61);
// The uninstrumented V2 renderer is unchanged. The actual orbit adds one
// integer display selector, not another surface, asset, timer or sampler.
const bare=makeNaturalTritonGlobe(native.scale.radius);
assert.deepEqual(Object.keys(bare.material.uniforms),['uLight'],'V2 must retain the opaque, no-asset, no-timer budget');
assert.deepEqual(Object.keys(world.material.uniforms),['uLight','uTritonDepositMode']);
assert.equal(world.material.uniforms.uTritonDepositMode.value,0);
assert.equal(world.material.vertexShader,bare.material.vertexShader);
assert.equal(fs.replace('uniform int uTritonDepositMode;\n','')
  .replace(/\n        if \(uTritonDepositMode == 1\) \{[\s\S]*?\n        \}\n        (?=gl_FragColor=)/,''),
  bare.material.fragmentShader,'the day view preserves the entire V2 shading path');
bare.geometry.dispose();
bare.material.dispose();
assert(!/sampler[23D]|texture[23D]?\s*\(/.test(fs),'material refinements cannot trigger imagery uploads');
for(const term of ['wall=smoothstep', 'openNotch=', 'frostCoverage=', 'lagSediment=', 'quietCap=',
  'seenSide*frostCoverage', 'localFrequency=1.-smoothstep', 'float depositAlpha=',
  'source+depositAlpha*(', 'stains*=smoothstep']) assert(fs.includes(term),term);
assert(!fs.includes('gl_FragDepth'),'only surface normals/colors change, not actual depth, terrain, or collision');
assert.equal(world.material.uniforms.uLight.value.distanceTo(native.sunDir),0);
const parent=native.group.getObjectByName('grand-orbit-parent:neptune');
assert(parent?.material?.uniforms?.uSunDir || parent?.material?.uniforms?.uLight);
assert(native.group.getObjectByName('grand-orbit-deep-backdrop'));
const spin=world.rotation.y;
native.update(20,.033,new THREE.Vector3(10,0,6),true);
assert.notEqual(world.rotation.y,spin,'preserve orbit spin under reduce motion');

const cam=new THREE.PerspectiveCamera(74,1.77,.22,28000);
const flight={state:{player:{camera:'first'}},camera:cam,time:11,
  data:{grandOrbit:native,ship:new THREE.Object3D(),cabin:new THREE.Object3D(),stars:new THREE.Object3D(),originX:0,originZ:0},
  angles:new THREE.Euler(),direction:new THREE.Vector3(),offset:new THREE.Vector3(),
  goal:new THREE.Vector3(),target:new THREE.Vector3(),_orbitShipPos:new THREE.Vector3(),
  setFov(fov){cam.fov=fov;cam.updateProjectionMatrix();}};
function fly(travel,pitch=-.8801,yaw=0,mode='first'){
  Object.assign(flight.state.player,{x:0,orbitY:Math.sin(-.8801)*travel,z:-Math.cos(-.8801)*travel,pitch,yaw,camera:mode});
  AtlasScene.prototype.updateOrbit.call(flight,0);
  cam.position.copy(flight.goal);cam.lookAt(flight.target);cam.updateMatrixWorld();
  native.group.updateMatrixWorld(true);
  assert(cam.near>0 && cam.far>cam.near);
  return (cam.position.distanceTo(world.position)/native.scale.radius-1)*TRITON_RADIUS_KM;
}
const entry=fly(0,-.06),close=fly(201),chase=fly(218,-.88,0,'third');
assert(entry>540 && close>105 && close<150 && chase>100 && chase<140);
assert.equal(world.material.side,THREE.FrontSide);
const direction=new THREE.Vector3();
const viewHit=()=>new THREE.Raycaster(cam.position,cam.getWorldDirection(direction),cam.near,cam.far).intersectObject(world,false).length;
fly(201);assert(viewHit()>0,'look into the disk after a valid scripted orbit flight');
fly(201,-.8801,Math.PI);assert.equal(viewHit(),0,'a turn away from the disk should not leave an air halo or hemisphere behind');
native.dispose();

const allowed=[
  [official,{}],[triton,{}],[{body:triton,isMoon:true},{}],
  [{...triton,isMoon:true,parentId:'neptune'},{selectedMoon:'triton'}],
  [{...official,body:{...triton}},{}],
  [official,{systemSpec:{id:'sol',planets:[neptune]}}],
];
const denied=[
  [{...official,id:'alias'},{}],[{...official,parentId:'saturn'},{}],[{...official,systemId:'ghost'},{}],
  [{...official,procedural:true},{}],[{...official,isMoon:false},{}],[{...official,isStar:true},{}],
  [{...official,body:{...triton,procedural:true}},{}],[{...official,body:{...triton,parentId:'saturn'}},{}],
  [{...official,body:{...triton,systemId:'ghost'}},{}],[{...official,body:{...triton,isMoon:false}},{}],
  [{...official,body:{...triton,retrograde:false}},{}],[{body:{...triton},isMoon:true},{}],
  [official,{scaleId:7}],[official,{procedural:true}],[official,{systemSpec:{id:'sol',procedural:true,planets:[neptune]}}],
  [official,{systemSpec:{id:'synthetic',planets:[neptune]}}],
  [official,{systemSpec:{id:'sol',planets:[{...neptune}]}}],
  [{id:'nereid',body:nereid,isMoon:true,systemId:'sol',parentId:'neptune'},{}],
  [{id:'neptune',body:neptune,isMoon:false,systemId:'sol'},{}],
];
for(const pair of allowed){const s=open(...pair);assert(has(s));s.dispose();}
for(const pair of denied){const s=open(...pair);assert(!has(s));s.dispose();}
const distant=open(denied[denied.length-1][0]);
const companion=distant.group.getObjectByName('grand-orbit-companion-moon:triton');
assert(companion && !companion.userData.naturalTritonTerrain && companion.getObjectByName('triton-nitrogen-haze'));
distant.dispose();
const approach=AtlasScene.prototype.createApproachGlobe.call({state:{selectedPlanet:'neptune',selectedMoon:'triton'}},
  {...official,visualBody:triton});
assert(!approach.userData.naturalTritonTerrain && approach.getObjectByName('triton-nitrogen-haze'));

const target={...official};
const rt={...ctx,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:AtlasScene.prototype.createOrbitStage};
const warm=()=>AtlasScene.prototype.prepareOrbitPreview.call(rt,target);
const take=()=>AtlasScene.prototype.takeOrbitStage.call(rt,target,0,0);
const scope=(systemId,procedural=false,parentId='neptune')=>Object.assign(target,{systemId,procedural,parentId});
scope('sol');warm();const matched=rt.orbitPreview.stage;
assert.equal(take(),matched,'genuine matching preflight transfers a single stage');matched.dispose();
for(const [before,next] of [['sol','generated'],['generated','sol']]){
  scope(before,before!=='sol');warm();const previous=rt.orbitPreview.stage;
  assert.equal(has(previous),before==='sol');
  scope(next,next!=='sol');
  const after=take();
  assert.notEqual(after,previous);assert.equal(has(after),next==='sol');after.dispose();
}
scope('sol');warm();const old=rt.orbitPreview.stage;
scope('sol',false,'saturn');warm();
assert(rt.orbitPreview.stage!==old && !has(rt.orbitPreview.stage));
rt.discardOrbitPreview();
let rebuilds=0;
const nativeCtx={camera:ctx.camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
  deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},
  buildOrbit(){rebuilds++;this.testStage?.dispose();this.testStage=AtlasScene.prototype.createOrbitStage.call(this,this.state.orbitBody,0,0);}};
const state={...ctx.state,view:'orbit',scaleId:9,orbitBody:target};
for(const [s,natural,n] of [['sol',true,1],['sol',true,1],['generated',false,2],['sol',true,3]]){
  scope(s,!natural);AtlasScene.prototype.setState.call(nativeCtx,state);
  assert.equal(has(nativeCtx.testStage),natural);assert.equal(rebuilds,n);
}
nativeCtx.testStage.dispose();
console.log(JSON.stringify({status:'PASS',nativeRoute:true,entryCamera:true,neptuneCompanionUnchanged:true,
  lowerApproachUnchanged:true,terrainDraws:1,activeSurfaceTriangles:10384,surfaceClock:false,materialOnlyV2:true,
  scopePositives:allowed.length,scopeNegatives:denied.length,canonicalCacheTransfer:true,scopeCacheFlipBothWays:true,
  cameraAltitudesKm:[entry,close,chase].map(x=>Math.round(x*10)/10)}));

