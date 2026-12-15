import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { KIVU_IR, kivuUnitNormal } from '../src/scene/titan-kivu-optics.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { TITAN_RADIUS_KM, TITAN_HAZE_TOP_KM, TITAN_REFERENCE_DETACHED_HAZE_KM } from '../src/scene/titan-visible-atmosphere.js';

const saturn=SOLAR_BODIES.find(p=>p.id==='saturn');
const titan=saturn.moons.find(m=>m.id==='titan');
const jupiter=SOLAR_BODIES.find(p=>p.id==='jupiter');
const europa=jupiter.moons.find(m=>m.id==='europa');
const real={id:'titan',body:titan,isMoon:true,systemId:'sol',parentId:'saturn'};
const context={state:{seed:'ATLAS-7'},camera:{aspect:1.77}};
const build=(target=real,prefs={})=>AtlasScene.prototype.createOrbitStage.call(
  {...context,state:{...context.state,...prefs}},target,0,0);
const has=stage=>!!stage.primary.userData.naturalTitanHaze;
const native=build();
const core=native.primary;
const air=core.getObjectByName('titan-stratified-visible-haze');
assert(air?.isMesh && air.material.transparent && !air.material.depthWrite);
assert(core.material.fragmentShader.includes('opaque photosphere'));
assert(core.material.uniforms.uLight===air.material.uniforms.uLight);
const optics=core.userData.titanObservation;
assert.equal(optics.channel,0);
assert.equal(core.material.uniforms.uKivuInfrared,air.material.uniforms.uKivuInfrared);
assert.equal(core.material.uniforms.uKivuInfrared.value,false);
assert.equal(optics.setChannel(1),true);
assert.equal(core.material.uniforms.uKivuInfrared.value,true);
for(const n of ['1',2,-1,NaN])assert.equal(optics.setChannel(n),false);
assert.equal(optics.channel,1);
assert.equal(optics.setChannel(0),true);
assert.equal(air.material.uniforms.uKivuInfrared.value,false);
const k=kivuUnitNormal();
assert(Math.abs(THREE.MathUtils.radToDeg(Math.asin(k.y))-KIVU_IR.latitude)<1e-8);
assert(Math.abs(360+THREE.MathUtils.radToDeg(Math.atan2(k.z,k.x))-KIVU_IR.longitudeEast)<1e-8);
assert.equal(KIVU_IR.widthKm,77.5);
assert.equal(KIVU_IR.titanRadiusKm,TITAN_RADIUS_KM);
assert.equal(KIVU_IR.bandMicrometers,5);

assert.equal(core.material.uniforms.uLight.value.distanceTo(native.sunDir),0);
assert.equal(core.geometry.parameters.radius,native.scale.radius);
assert(Math.abs((air.geometry.parameters.radius/native.scale.radius-1)*TITAN_RADIUS_KM-TITAN_HAZE_TOP_KM)<1e-5);
assert.equal(TITAN_REFERENCE_DETACHED_HAZE_KM,500);
assert.equal(core.children.length,1,'one composed haze; no stock cap or double halo');
assert(native.group.getObjectByName('grand-orbit-parent:saturn').getObjectByName('SaturnRingDisk').material.defines.SATURN_MAIN_RINGS);
const orbitPose = core.rotation.y;
native.update(37,.031,new THREE.Vector3(5,2,1),true);
assert.notEqual(core.rotation.y,orbitPose,'reduced effects do not alter inherited body clock');
assert(!('uTime' in air.material.uniforms) && !('uTime' in core.material.uniforms));
assert.equal(core.material.uniforms.uLight.value.distanceTo(native.sunDir),0);
// Use the normal orbit camera rig (not the ship position), including its
// first/chase offsets. The flight input pitch is within the player's clamp.
const flightCamera = new THREE.PerspectiveCamera(74,1.77,.22,28000);
const pitch=-.8801;
const flight={
  state:{player:{camera:'first'},reduceEffects:true},camera:flightCamera,
  data:{grandOrbit:native,ship:new THREE.Object3D(),cabin:new THREE.Object3D(),stars:new THREE.Object3D(),originX:0,originZ:0},
  time:14,angles:new THREE.Euler(),direction:new THREE.Vector3(),offset:new THREE.Vector3(),
  goal:new THREE.Vector3(),target:new THREE.Vector3(),_orbitShipPos:new THREE.Vector3(),
  setFov(fov){this.camera.fov=fov;this.camera.updateProjectionMatrix();},
};
const center=core.position.clone();
const aim=new THREE.Vector3();
const intersections=(mesh)=>new THREE.Raycaster(flightCamera.position,aim,flightCamera.near).intersectObject(mesh,false);
function flightPose(travel,viewPitch=pitch,yaw=0,camera='first'){
  Object.assign(flight.state.player,{x:0,orbitY:travel*Math.sin(pitch),z:-travel*Math.cos(pitch),camera,pitch:viewPitch,yaw});
  AtlasScene.prototype.updateOrbit.call(flight,0);
  flightCamera.position.copy(flight.goal);
  flightCamera.lookAt(flight.target);
  flightCamera.updateMatrixWorld(true);
  native.group.updateMatrixWorld(true);
  air.onBeforeRender(null,null,flightCamera);
  flightCamera.getWorldDirection(aim);
  assert.equal(air.material.uniforms.uWorldTitanRadius.value,native.scale.radius);
  const eye=flightCamera.position.clone().sub(center).divideScalar(native.scale.radius);
  assert(eye.distanceTo(air.material.uniforms.uEyeOnTitan.value)<1e-12);
  return (eye.length()-1)*TITAN_RADIUS_KM;
}
const beforeKm=flightPose(113);
assert(beforeKm>610 && air.material.side===THREE.FrontSide);
assert.equal(intersections(air).length,1);
const bufferedKm=flightPose(117.5);
assert(bufferedKm>TITAN_HAZE_TOP_KM && air.material.side===THREE.BackSide);
assert.equal(intersections(air).length,1,'back face covers near-plane approach');
const afterKm=flightPose(121);
assert(afterKm<TITAN_HAZE_TOP_KM && air.material.side===THREE.BackSide);
assert.equal(intersections(air).length,1);
const interiorKm=flightPose(180);
assert(interiorKm>330 && interiorKm<340 && air.material.uniforms.uExitProxy.value);
const bodyHit=intersections(core), exitHit=intersections(air);
assert(bodyHit.length===1 && exitHit.length===1 && bodyHit[0].distance<exitHit[0].distance);
air.material.side=THREE.FrontSide;
assert.equal(intersections(air).length,0,'old front-only proxy disappears here');
flightPose(180,pitch,Math.PI);
assert(aim.dot(flightCamera.position.clone().sub(center).normalize())>.99);
assert(air.material.side===THREE.BackSide && intersections(air).length===1);
assert.equal(intersections(core).length,0,'reverse eye sees only incoming clear sky through residual haze');
const clippedKm=flightPose(260);
assert(clippedKm<0 && air.material.uniforms.uExitProxy.value,'sub-photosphere ray exercises opacity guard');
const chaseKm=flightPose(185,pitch,0,'third');
assert(chaseKm>0 && chaseKm<605 && air.material.side===THREE.BackSide);
flightPose(0);
assert(air.material.side===THREE.FrontSide && !air.material.uniforms.uExitProxy.value,'flight out restores exterior pass');
// Simulate magnified normal camera + orbit coordinates without introducing a
// second object or requiring a particular view transition timing.
native.group.scale.setScalar(.41);
native.group.updateMatrixWorld(true);
flightCamera.position.copy(center).multiplyScalar(.41).addScaledVector(aim,-native.scale.radius*.41*1.1);
flightCamera.updateMatrixWorld(true);
air.onBeforeRender(null,null,flightCamera);
assert(air.material.uniforms.uExitProxy.value);
assert(Math.abs(air.material.uniforms.uWorldTitanRadius.value-native.scale.radius*.41)<1e-9);
assert(Math.abs(air.material.uniforms.uEyeOnTitan.value.length()-1.1)<1e-9);
native.dispose();

const passes=[[titan,{}],[{body:titan,isMoon:true},{}],
  [{...titan,isMoon:true,parentId:'saturn'},{selectedMoon:'titan'}],
  [{...titan,isMoon:true,parentId:'saturn',systemId:'sol'},{}]];
for(const [target,state] of passes){const v=build(target,state);assert(has(v));v.dispose();}
const fails=[
  [{...real,systemId:'generated-namesake'},{}],[{...real,parentId:'jupiter'},{}],
  [{...real,procedural:true},{}],[{...real,id:'not-titan'},{}],[{...real,isMoon:false},{}],
  [{...real,body:{...titan,procedural:true}},{}],[{...real,body:{...titan,parentId:'jupiter'}},{}],
  [{...real,body:{...titan,systemId:'other'}},{}],[real,{systemSpec:{id:'not-sol',planets:[saturn]}}],
  [real,{systemSpec:{id:'sol',planets:[{...saturn}]}}],
  [{body:{...titan},isMoon:true},{selectedPlanet:'saturn'}],[real,{scaleId:7}],
  [{id:'europa',body:europa,isMoon:true,parentId:'jupiter',systemId:'sol'},{}],
];
for(const [target,state] of fails){const v=build(target,state);assert(!has(v));assert(!v.primary.userData.titanObservation);v.dispose();}
const legacy=AtlasScene.prototype.createApproachGlobe.call(
  {state:{selectedPlanet:'saturn',selectedMoon:'titan'}},
  {id:'titan',isMoon:true,visualBody:titan,systemId:'sol',parentId:'saturn'});
assert(!legacy.userData.naturalTitanHaze);
assert(legacy.getObjectByName('titan-methane-haze') && legacy.getObjectByName('titan-north-polar-vortex'));

// Cache proof uses the same mutable destination wrapper / exact body.
const wrapper={...real};
const rt={...context,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:AtlasScene.prototype.createOrbitStage};
const warm=()=>AtlasScene.prototype.prepareOrbitPreview.call(rt,wrapper);
const take=()=>AtlasScene.prototype.takeOrbitStage.call(rt,wrapper,0,0);
const scope=(sys,proc)=>Object.assign(wrapper,{systemId:sys,procedural:proc});
for(const change of [[['sol',false],['forged',true]],[['forged',true],['sol',false]]]){
  scope(...change[0]);warm();const before=rt.orbitPreview.stage;
  scope(...change[1]);const after=take();
  assert(after!==before && has(after)===!change[1][1]);after.dispose();
}
scope('sol',false);warm();const before=rt.orbitPreview.stage;
scope('sol',true);warm();
assert(rt.orbitPreview.stage!==before && !has(rt.orbitPreview.stage));
rt.discardOrbitPreview();
let rebuilds=0;
const transitions={camera:context.camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
  deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},
  buildOrbit(){rebuilds++;this.testStage?.dispose();this.testStage=AtlasScene.prototype.createOrbitStage.call(this,this.state.orbitBody,0,0);}};
const state={...context.state,view:'orbit',scaleId:9,orbitBody:wrapper};
for(const [sys,proc,natural,count] of [['sol',false,true,1],['sol',false,true,1],['forged',true,false,2],['sol',false,true,3]]){
  scope(sys,proc);AtlasScene.prototype.setState.call(transitions,state);
  assert.equal(has(transitions.testStage),natural);assert.equal(rebuilds,count);
}
transitions.testStage.dispose();
console.log(JSON.stringify({status:'PASS',ordinaryNearOrbit:true,parentRingPreserved:true,nativeHazePasses:1,
 scopedPositives:passes.length,scopedNegatives:fails.length,scopeFlipBothWays:true,
 noAnimationInHaze:true,unchangedApproach:true,cameraThroughHaze:true,reverseAndScaled:true,
 cameraAltitudesKm:[beforeKm,bufferedKm,afterKm,interiorKm,clippedKm,chaseKm].map(x=>Math.round(x*10)/10)}));
