import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { buildIntraSystemWarpTargets } from '../src/scene/atlas-warp-drive.js';
import { ATGET, CALORIS, CUNNINGHAM, mercuryLandmark, mercuryMapUv, prepareMercuryTerrain } from '../src/scene/mercury-natural-surface.js';

const proto = AtlasScene.prototype;
const mercury = SOLAR_BODIES.find(body => body.id === 'mercury');
const warpTargets = buildIntraSystemWarpTargets(null, SOLAR_BODIES);
const warp = warpTargets.find(target => target.id === 'mercury');
const { id, kind, material, color } = mercury;
const visualBody = { id, kind, material, color };
const surfaceTarget = { id, visualBody, isMoon:false, procedural:false };
const launch = { surfaceTarget, selectedPlanet:id, selectedSystemId:'sol' };
const state = { seed:'ATLAS-7' };
const camera = new THREE.PerspectiveCamera(74,1170/660,.25,34000);
const original = (target, prefs, x=0, z=0) =>
  proto.createOrbitStage.call({state:{...state,...prefs},camera},target,x,z);
const has = stage => !!stage.primary.userData.mercuryRelief;
const valid = [
  [mercury], [warp], [warp,{selectedMoon:'titan'}], [visualBody,launch],
  [warp,{systemSpec:{id:'sol',isSol:true,planets:SOLAR_BODIES}}],
];
for (const [body,prefs] of valid) {
  const stage = original(body,prefs);
  const {primary,scale,sunDir} = stage;
  assert(has(stage) && primary.material.isShaderMaterial);
  assert(primary.material.uniforms.uLight.value.equals(sunDir));
  assert.equal(primary.geometry.parameters.radius,scale.radius);
  assert.equal(primary.children.length,0,'airless primary');
  assert.equal(primary.material.transparent,false);
  assert.equal(stage.wonderSpec.id,'mercury-caloris');
  const angle = primary.rotation.y;
  stage.update(8,.04,null,true);
  assert.notEqual(primary.rotation.y,angle);
  assert(!primary.material.uniforms.uTime && !primary.material.uniforms.uWeatherTime);
  stage.dispose();
}
const invalid = [
  [{...warp,systemId:'another'}], [{...warp,id:'venus'}], [{...warp,parentId:'earth'}],
  [{...warp,isMoon:true}], [{...warp,isStar:true}], [{...warp,procedural:true}],
  [{...warp,body:{...mercury}}], [{...warp,body:{...mercury,systemId:'another'}}],
  [mercury,{selectedMoon:'moon'}], [warp,{scaleId:7}], [warp,{procedural:true}],
  [warp,{selectedSystemId:'another'}], [warp,{systemSpec:{id:'another'}}],
  [warp,{systemSpec:{id:'sol',isSol:false}}], [warp,{systemSpec:{id:'sol',procedural:true}}],
  [warp,{systemSpec:{id:'sol',planets:[{...mercury}]}}],
  [visualBody], [visualBody,{selectedPlanet:id}], [{...visualBody},launch],
  ...[{procedural:true},{isMoon:true},{isStar:true},{id:'other'},{systemId:'other'},{parentId:'venus'}]
    .map(params=>[visualBody,{...launch,surfaceTarget:{...surfaceTarget,...params}}]),
  [visualBody,{...launch,selectedPlanet:'other'}],
  ...['moon','venus','mars','io','enceladus','titan','saturn'].map(key=>[warpTargets.find(d=>d.id===key)]),
];
for (const [body,prefs] of invalid) {
  assert(body);
  const stage = original(body,prefs);
  assert(!has(stage));
  stage.dispose();
}
// A stage abandoned before the request resolves must not be touched afterwards.
const abandoned=original(warp), arriving=original(warp);
const stale=abandoned.primary.material.uniforms, current=arriving.primary.material.uniforms;
assert.equal(stale.uMercuryTerrain.value,null);
assert.equal(current.uPdsReady.value,-1);
abandoned.dispose();
await prepareMercuryTerrain();
assert.equal(stale.uMercuryTerrain.value,null);
assert.equal(stale.uPdsReady.value,-1);
assert.equal(current.uPdsReady.value,0);
assert(current.uMercuryTerrain.value.isDataTexture);
assert.deepEqual([current.uMercuryTerrain.value.image.width,current.uMercuryTerrain.value.image.height],[1024,512]);
assert.deepEqual([current.uMercuryCaloris.value.image.width,current.uMercuryCaloris.value.image.height],[1024,768]);
assert.equal(current.uMercuryTerrain.value.wrapS,THREE.RepeatWrapping);
assert.equal(current.uMercuryTerrain.value.generateMipmaps,true);
assert.equal(current.uMercuryCaloris.value.wrapS,THREE.ClampToEdgeWrapping);
const warmed=original(warp);
assert.equal(warmed.primary.material.uniforms.uPdsReady.value,1);
for (const name of ['uMercuryTerrain','uMercuryCaloris']) {
  const a=warmed.primary.material.uniforms[name].value, b=current[name].value;
  assert.notEqual(a,b);assert.equal(a.source,b.source);
}
arriving.dispose();warmed.dispose();
assert(mercuryMapUv(CALORIS).distanceTo(new THREE.Vector2(.9519444444444445,.675))<1e-10);
assert(mercuryMapUv({east:-180,latitude:0}).equals(mercuryMapUv({east:180,latitude:0})));
const approach = proto.createApproachGlobe.call({state:launch},surfaceTarget);
assert(!approach.userData.mercuryRelief);
const offset = original(visualBody,launch,31,-2);
assert.equal(offset.primary.position.x,31);
offset.dispose();

// Exercise the game camera at the exact first-person exit pose and ensure
// both light and dark named landmarks fit in the initial shot.
const stage = original(warp);
const flight = {
  state:{player:{camera:'first',pitch:-.06}},camera,time:0,
  data:{grandOrbit:stage,ship:new THREE.Object3D(),stars:new THREE.Object3D(),cabin:new THREE.Object3D(),originX:0,originZ:0},
  angles:new THREE.Euler(),direction:new THREE.Vector3(),offset:new THREE.Vector3(),
  goal:new THREE.Vector3(),target:new THREE.Vector3(),_orbitShipPos:new THREE.Vector3(),
  setFov(fov) { camera.fov=fov;camera.updateProjectionMatrix(); },
};
proto.updateOrbit.call(flight,0);
camera.position.copy(flight.goal);
camera.lookAt(flight.target);
camera.updateMatrixWorld();
stage.group.updateMatrixWorld(true);
const projected = {};
for (const [key, landmark] of Object.entries({CALORIS, CUNNINGHAM, ATGET})) {
  const {x,y,z,w} = mercuryLandmark(landmark);
  assert(Math.abs(4*mercury.realRadiusKm*Math.asin(w/2)-landmark.diameterKm) < 1e-8);
  const dir = new THREE.Vector3(x,y,z).transformDirection(stage.primary.matrixWorld);
  const pt = stage.primary.position.clone().addScaledVector(dir,stage.scale.radius);
  assert(dir.dot(stage.sunDir)>.6 && dir.dot(camera.position.clone().sub(pt).normalize())>.35);
  const screen = pt.project(camera);
  assert(Math.max(Math.abs(screen.x),Math.abs(screen.y),Math.abs(screen.z))<1);
  projected[key]=[Math.round(585*(1+screen.x)),Math.round(330*(1-screen.y))];
}
stage.dispose();

// A mutated wrapper cannot smuggle the real Solar shader into a namesake,
// nor can a warmed fallback be re-used when returning to Mercury.
const wrapper = {...warp};
const rt = {state,camera,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:proto.createOrbitStage};
const warm = () => proto.prepareOrbitPreview.call(rt,wrapper);
const take = () => proto.takeOrbitStage.call(rt,wrapper,0,0);
for (const systemId of ['sol','other']) {
  wrapper.systemId=systemId;
  warm();
  const preview=rt.orbitPreview.stage;
  warm();
  assert.equal(preview,rt.orbitPreview.stage);
  wrapper.systemId=systemId==='sol'?'other':'sol';
  const taken=take();
  assert.notEqual(taken,preview);
  assert.equal(has(taken),systemId!=='sol');
  taken.dispose();
}
wrapper.systemId='sol';
warm();
const ready=rt.orbitPreview.stage;
wrapper.procedural=true;
warm();
assert.notEqual(rt.orbitPreview.stage,ready);
assert(!has(rt.orbitPreview.stage));
rt.discardOrbitPreview();
let count=0;
const transitions={camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
  deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},
  buildOrbit(){count++;this.testStage?.dispose();this.testStage=proto.createOrbitStage.call(this,this.state.orbitBody,0,0);}};
for (const [procedural, expected] of [[false,1],[false,1],[true,2],[false,3]]) {
  wrapper.procedural=procedural;
  proto.setState.call(transitions,{...state,view:'orbit',scaleId:9,orbitBody:wrapper});
  assert.equal(has(transitions.testStage),!procedural);
  assert.equal(count,expected);
}
transitions.testStage.dispose();
console.log(JSON.stringify({status:'PASS',positive:valid.length,negative:invalid.length,
  warpPadAndCamera:true,projected,mutableStageKeys:true,unchangedApproach:true,qualifiedPdsOnly:true,cancelledPdsScope:true,trilinearMercury:true}));
