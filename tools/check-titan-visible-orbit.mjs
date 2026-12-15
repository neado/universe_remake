import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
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
for(const [target,state] of fails){const v=build(target,state);assert(!has(v));v.dispose();}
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
 noAnimationInHaze:true,unchangedApproach:true}));
