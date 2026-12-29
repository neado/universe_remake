import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { MercuryThreadWorker } from './mercury-thread-worker.mjs';
import { runMercuryAssetWorker } from '../src/scene/mercury-pds-worker.js';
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
let importedOnCspFailure=false;
globalThis.Worker=class { constructor(){throw new DOMException('blocked by worker-src','SecurityError');} };
await assert.rejects(runMercuryAssetWorker(async ()=>{
  importedOnCspFailure=true;return [];
}).promise,{name:'SecurityError'});
assert(!importedOnCspFailure,'Worker denial must not start the data requests or synchronous fallback');

// A separate module instance models a page where the worker fails. A second
// visit on that page must settle too, without corrupting the successful page.
const deniedPage=await import('../src/scene/mercury-natural-surface.js?denied');
for (let i=0;i<2;i++) {
  const globe=deniedPage.makeMercuryGlobe(1,'');
  const terrain=globe.userData.mercuryTerrain;
  assert.equal(terrain.state,'pending');
  assert.equal(terrain.needsRender,false);
  await assert.rejects(deniedPage.prepareMercuryTerrain(),{name:'SecurityError'});
  assert.equal(terrain.state,'fallback');
  assert.equal(globe.material.uniforms.uPdsReady.value,0);
  assert.equal(globe.material.uniforms.uMercuryTerrain.value,null);
  assert.equal(globe.material.uniforms.uMercuryCaloris.value,null);
  globe.geometry.dispose();
  globe.material.dispose();
  assert.equal(terrain.state,'disposed');
}
globalThis.Worker=MercuryThreadWorker;
MercuryThreadWorker.block=true;
const aborted=original(warp);
const blocked=aborted.primary.material.uniforms;
const unownedTerrain=aborted.primary.userData.mercuryTerrain;
assert.equal(unownedTerrain.state,'pending');
aborted.dispose();
await delay(210);
assert.equal(MercuryThreadWorker.terminated,1,'an unowned job was aborted and released');
assert.equal(blocked.uMercuryTerrain.value,null);
assert.equal(unownedTerrain.state,'disposed','late abort cannot replace a cancelled globe with fallback');
MercuryThreadWorker.block=false;

const start=performance.now(), gaps=[];
let previous=start;
const timer=setInterval(()=>{const now=performance.now();gaps.push(now-previous);previous=now;},4);
await prepareMercuryTerrain();
clearInterval(timer);
const wallMs=performance.now()-start;
gaps.push(performance.now()-previous);
const heartbeatMs=Math.round(Math.max(...gaps));
assert(heartbeatMs<600,'Mercury asset processing paused the main event loop: '+heartbeatMs+'ms');
assert.equal(MercuryThreadWorker.created,2,'only one real decoder after immediate re-entry');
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
// Cached CPU arrays do not cause a second worker or duplicate GPU mip
// uploads in one rendering opportunity, even if this mesh is rendered twice.
const stale=original(warp), slow=original(warp), arriving=original(warp);
const staleUniforms=stale.primary.material.uniforms;
const terrain=arriving.primary.userData.mercuryTerrain;
const timeout=slow.primary.userData.mercuryTerrain;
assert.equal(terrain.state,'pending');
assert.equal(terrain.needsRender,false);
timeout.useFallback();
stale.dispose();
await Promise.resolve();
assert.equal(timeout.state,'fallback','a late decode cannot change the timeout result');
assert.equal(slow.primary.material.uniforms.uPdsReady.value,0);
assert.equal(terrain.needsRender,true,'re-entry can still upload the shared source');
slow.dispose();
assert.equal(timeout.state,'disposed');
assert.equal(staleUniforms.uMercuryTerrain.value,null);
assert.equal(staleUniforms.uPdsReady.value,-1);
const current=arriving.primary.material.uniforms;
const uploads=[];
const renderer={info:{render:{frame:1}},initTexture(tex){uploads.push(tex);}};
arriving.primary.onBeforeRender(renderer);
arriving.primary.onBeforeRender(renderer);
assert.equal(uploads.length,1);
assert.equal(current.uPdsReady.value,-1);
assert.equal(terrain.state,'pending');
renderer.info.render.frame++;
arriving.primary.onBeforeRender(renderer);
assert.equal(uploads.length,2);
assert.equal(current.uPdsReady.value,-1);
assert.equal(current.uMercuryTerrain.value,null);
assert.equal(current.uMercuryCaloris.value,null);
assert.equal(terrain.state,'pending');
renderer.info.render.frame++;
arriving.primary.onBeforeRender(renderer);
assert.equal(current.uPdsReady.value,1);
assert.equal(terrain.state,'measured');
assert.equal(terrain.needsRender,false);
terrain.useFallback();
assert.equal(terrain.state,'measured','a stale timeout cannot downgrade a ready globe');
assert(current.uMercuryTerrain.value.isDataTexture);
assert.deepEqual([current.uMercuryTerrain.value.image.width,current.uMercuryTerrain.value.image.height],[1024,512]);
assert.deepEqual([current.uMercuryCaloris.value.image.width,current.uMercuryCaloris.value.image.height],[1024,768]);
assert.equal(current.uMercuryTerrain.value.wrapS,THREE.RepeatWrapping);
assert.equal(current.uMercuryTerrain.value.generateMipmaps,true);
assert.equal(current.uMercuryCaloris.value.wrapS,THREE.ClampToEdgeWrapping);
const hashes=[current.uMercuryTerrain.value,current.uMercuryCaloris.value]
  .map(x=>createHash('sha256').update(x.image.data).digest('hex'));
assert.deepEqual(hashes,['d401b6a1da7e7bf83b22b49bb1d60912a0fdb3e6286958046055260d3cf9fa27',
  '4626ef9bc7eb67ed93d5b9ac4420d9808e6443d54ef557a7d520ad57e50e3943']);
const warmed=original(warp);
await Promise.resolve();
const retained=uploads.map(x=>x.source.version);
for(let i=0;i<3;i++){renderer.info.render.frame++;warmed.primary.onBeforeRender(renderer);}
assert.equal(warmed.primary.material.uniforms.uPdsReady.value,1);
const disposed=[];
for (const name of ['uMercuryTerrain','uMercuryCaloris']) {
  const a=warmed.primary.material.uniforms[name].value, b=current[name].value;
  assert.notEqual(a,b);assert.equal(a.source,b.source);
  a.addEventListener('dispose',()=>disposed.push(a.name));
}
assert.deepEqual(uploads.slice(0,2).map(x=>x.source.version),retained,'stage wrappers do not cause source re-uploads');
arriving.dispose();warmed.dispose();
assert.equal(disposed.length,2);
assert.equal(terrain.state,'disposed');

// An upload exception or cancellation after the first upload must free all
// staged wrappers exactly once and must never bind a partially uploaded pair.
for (const reason of ['upload','timeout','dispose']) {
  const test=original(warp);
  const globe=test.primary, status=globe.userData.mercuryTerrain;
  await Promise.resolve();
  const staged=[], released=[];
  const gpu={info:{render:{frame:1}},initTexture(tex) {
    staged.push(tex);
    tex.addEventListener('dispose',()=>released.push(tex));
    if (staged.length===2) throw new Error('second upload failed');
  }};
  globe.onBeforeRender(gpu);
  if (reason==='timeout') status.useFallback();
  if (reason==='dispose') test.dispose();
  for(let i=0;i<3;i++){gpu.info.render.frame++;globe.onBeforeRender(gpu);}
  assert.equal(status.state,reason==='dispose'?'disposed':'fallback');
  assert.equal(status.needsRender,false);
  assert.equal(globe.material.uniforms.uPdsReady.value,reason==='dispose'?-1:0);
  assert.equal(globe.material.uniforms.uMercuryTerrain.value,null);
  assert.equal(globe.material.uniforms.uMercuryCaloris.value,null);
  assert.equal(staged.length,reason==='upload'?2:1);
  if (reason!=='dispose') test.dispose();
  assert.equal(status.state,'disposed');
  assert.deepEqual(released,staged);
}
assert.equal(MercuryThreadWorker.created,2,'warm re-entry kept decoded data');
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
  setShipVariant:proto.setShipVariant,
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
  pdsStateSequence:['pending','pending','measured'],workerFallback:true,uploadFallback:true,timeoutIsolation:true,stagedTextureCleanup:true,
  warpPadAndCamera:true,projected,mutableStageKeys:true,unchangedApproach:true,qualifiedPdsOnly:true,cancelledPdsScope:true,trilinearMercury:true,workerTransfer:true,gpuUploadFrames:2,atomicShader:true,cspNoDownload:true,workerWallMs:Math.round(wallMs),heartbeatMaxMs:heartbeatMs}));
