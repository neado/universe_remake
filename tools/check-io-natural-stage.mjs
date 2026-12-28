import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { IO_RADIUS_KM, IO_PELE, IO_PILLAN, ioDirection, isSolarIo } from '../src/scene/io-natural-surface.js';

const jupiter=SOLAR_BODIES.find(b=>b.id==='jupiter');
const io=jupiter.moons.find(b=>b.id==='io');
const europa=jupiter.moons.find(b=>b.id==='europa');
const p=new THREE.Vector3(...ioDirection(IO_PELE));
const q=new THREE.Vector3(...ioDirection(IO_PILLAN));
assert(Math.abs(p.length()-1)<1e-10 && Math.abs(q.length()-1)<1e-10);
assert(p.angleTo(q)>.22 && p.angleTo(q)<.26);
assert(p.y<q.y && p.z>0 && q.z>0);
for(const body of [null,europa,{id:'io',procedural:true},{id:'io',systemId:'different'},{id:'io',parentId:'saturn'}]) assert(!isSolarIo(body));
assert(!isSolarIo(io));
assert(isSolarIo(io,{canonical:true}));
assert(isSolarIo(io,{target:{systemId:'sol',parentId:'jupiter'}}));
assert(!isSolarIo(io,{target:{systemId:'synthetic',parentId:'jupiter'},canonical:true}));

const scene={state:{seed:'ATLAS-7',selectedPlanet:'jupiter'},camera:{aspect:1.7778}};
const baseTarget = {id:'io', body:io, isMoon:true, parentId:'jupiter', systemId:'sol'};
const actualOrbit = (target, state={}) => AtlasScene.prototype.createOrbitStage.call(
  {...scene,state:{...scene.state,...state}},target,0,0);
const build=b=>actualOrbit({id:b.id,body:b,isMoon:true,parentId:'jupiter',systemId:'sol'});
const actual=build(io),near=actual.primary,plume=near.getObjectByName('io-pele-ballistic-canopy');
assert(plume?.isMesh && plume.material.transparent && !plume.material.depthWrite && plume.material.forceSinglePass);
assert.equal(near.children.length,1,'native Io has one FX pass and no duplicate heat shell');
assert.equal(near.getObjectByName('io-night-lava-hotspots'),undefined);
assert(near.material.fragmentShader.includes('#define IO_NATURAL_SURFACE'));
assert(near.material.fragmentShader.includes('ioSurface(p,iceColor,h0,ioHeat)'));
assert.equal(plume.material.uniforms.uLight,near.material.uniforms.uLight,'plume and terrain must use the same light');
assert(near.material.uniforms.uLight.value.distanceTo(actual.sunDir)<1e-8);
const geo=plume.geometry;
assert(geo.index.count/3<2400,'near-orbit canopy stays below 2400 triangles');
const xyz=geo.attributes.position, vertex=new THREE.Vector3();
assert(vertex.fromBufferAttribute(xyz,0).normalize().distanceTo(p)<1e-7,'Pele vent is above the deposit centre');
let altitude=0;
for(let i=0;i<xyz.count;i++) altitude=Math.max(altitude,(vertex.fromBufferAttribute(xyz,i).length()/actual.scale.radius-1)*IO_RADIUS_KM);
assert(altitude>289&&altitude<315,'bounded canopy height '+altitude);
actual.update(8.5,.016,new THREE.Vector3(15,0,15));
assert.equal(plume.material.uniforms.uTime.value,8.5);
const angle = near.rotation.y;
actual.update(19.0,.016,new THREE.Vector3(16,0,15),true);
assert.equal(plume.material.uniforms.uTime.value,8.5,'new plume only freezes in reduced effects');
assert(near.rotation.y !== angle,'default orbital scene rotation remains live');
actual.update(20.5,.016,new THREE.Vector3(15,0,15),false);
assert.equal(plume.material.uniforms.uTime.value,20.5);
const controls=[build(europa),build({...io,procedural:true,systemId:'fixture'})];
assert(controls[0].primary.material.fragmentShader.includes('europaSurface(p, iceColor, h0)'));
for(const b of controls){
 assert.equal(b.primary.getObjectByName('io-pele-ballistic-canopy'),undefined);
 assert(!b.primary.material.fragmentShader?.includes('#define IO_NATURAL_SURFACE'));
}
assert(controls[1].primary.getObjectByName('io-night-lava-hotspots'),'procedural template remains independent');
const negative=[
  ['outer non-Sol', {...baseTarget,systemId:'generated-namesake'},{}],
  ['outer wrong parent', {...baseTarget,parentId:'saturn'},{}],
  ['outer procedural', {...baseTarget,procedural:true},{}],
  ['nested non-Sol', {...baseTarget,body:{...io,systemId:'generated'}},{}],
  ['nested wrong parent', {...baseTarget,body:{...io,parentId:'saturn'}},{}],
  ['scene non-Sol', baseTarget,{systemSpec:{id:'generated-namesake',planets:[jupiter]}}],
  ['scene procedural', baseTarget,{procedural:true}],
  ['scene procedural chart', baseTarget,{scaleId:7}],
  ['no real provenance', {id:'io',body:{...io},isMoon:true},{selectedPlanet:'jupiter'}],
  ['not orbiting a satellite', {...baseTarget,isMoon:false},{}],
];
const natural = globe=>!!globe.getObjectByName('io-pele-ballistic-canopy');
for(const [name,target,state] of negative){
  const stage=actualOrbit(target,state);
  assert(!natural(stage.primary),name);
  assert(!stage.primary.material.fragmentShader?.includes('#define IO_NATURAL_SURFACE'),name);
  stage.dispose();
}
for(const [target,state] of [
  [io,{}],
  [{body:io,isMoon:true},{}],
  [{...io,isMoon:true,parentId:'jupiter'},{selectedMoon:'io'}],
  [{...io,isMoon:true,parentId:'jupiter',systemId:'sol'},{}],
]){
  const stage=actualOrbit(target,state);assert(natural(stage.primary));stage.dispose();
}

const approach=(target,state={})=>AtlasScene.prototype.createApproachGlobe.call(
  {state:{selectedPlanet:'jupiter',selectedMoon:'io',...state}},target);
const visualBody={id:'io',color:io.color,material:'rocky'};
const approachTarget={id:'io',visualBody,isMoon:true};
assert(natural(approach(approachTarget)),'actual positive surface route may omit formal metadata');
for(const [patch,state] of [
  [{systemId:'generated'},{}],[{parentId:'saturn'},{}],[{procedural:true},{}],
  [{visualBody:{...visualBody,procedural:true}},{}],[{}, {selectedMoon:null}],
  [{}, {systemSpec:{id:'generated',planets:[jupiter]}}],
]) assert(!natural(approach({...approachTarget,...patch},state)),JSON.stringify(patch));

// Native cached-stage handoff still checks provenance even if a caller
// reuses and mutates the exact wrapper object.
const retarget={...baseTarget};
const snapshot=actualOrbit(retarget);
const cacheContext={state:scene.state,orbitPreview:{target:retarget,stage:snapshot,ioNatural:true},
  discardOrbitPreview(){this.orbitPreview.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:AtlasScene.prototype.createOrbitStage,camera:scene.camera};
retarget.parentId='saturn';
const rejected=AtlasScene.prototype.takeOrbitStage.call(cacheContext,retarget,0,0);
assert(!natural(rejected.primary));
rejected.dispose();


// Exact same Jupiter wrapper and canonical parent body reused after a scope
// flip. Exercise both warm compilation and handoff; neither may carry an
// official Io companion across a generated route.
const parentTarget={id:'jupiter',body:jupiter,isMoon:false,systemId:'sol',procedural:false};
const scope=(systemId,procedural)=>Object.assign(parentTarget,{systemId,procedural});
const fakePreview={...scene,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:AtlasScene.prototype.createOrbitStage};
const warm=()=>AtlasScene.prototype.prepareOrbitPreview.call(fakePreview,parentTarget);
const handoff=()=>AtlasScene.prototype.takeOrbitStage.call(fakePreview,parentTarget,0,0);
const hasIoCompanion=stage=>natural(stage.group.getObjectByName('grand-orbit-companion-moon:io'));
for(const change of [[['sol',false],['forged-near',true]], [['forged-near',true],['sol',false]]]){
  scope(...change[0]);warm();
  const old=fakePreview.orbitPreview.stage;
  assert.equal(hasIoCompanion(old),change[0][0]==='sol');
  scope(...change[1]);
  const cold=actualOrbit(parentTarget);
  assert.equal(hasIoCompanion(cold),change[1][0]==='sol');cold.dispose();
  const transferred=handoff();
  assert(transferred!==old,'same-wrapper stage with changed Io provenance must not transfer');
  assert.equal(hasIoCompanion(transferred),change[1][0]==='sol');transferred.dispose();
}
scope('sol',false);warm();const originalWarm=fakePreview.orbitPreview.stage;
scope('sol',true);warm();
assert(fakePreview.orbitPreview.stage!==originalWarm,'warming the same target in procedural mode must replace the official companion');
assert(!hasIoCompanion(fakePreview.orbitPreview.stage));
scope('sol',false);warm();
assert(hasIoCompanion(fakePreview.orbitPreview.stage));
fakePreview.discardOrbitPreview();

// Same fast path as the running AtlasScene. Only unrelated lifecycle
// operations are stubbed; this rebuilds the actual stage when the key flips.
let rebuilds=0;
const realScene={camera:scene.camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
  deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},setShipVariant(){},
  buildOrbit(){
    rebuilds++;this.testStage?.dispose();
    this.testStage=AtlasScene.prototype.createOrbitStage.call(this,this.state.orbitBody,0,0);
  }};
const reusedState={...scene.state,view:'orbit',scaleId:9,orbitBody:parentTarget};
for(const [systemId,procedural,expected,count] of [
  ['sol',false,true,1],['sol',false,true,1],['forged-near',true,false,2],['sol',false,true,3],
]){
  scope(systemId,procedural);
  AtlasScene.prototype.setState.call(realScene,reusedState);
  assert.equal(hasIoCompanion(realScene.testStage),expected);
  assert.equal(rebuilds,count,'only an actual scope change should rebuild with the same wrapper');
}
realScene.testStage.dispose();

// Exercise the real solar chart constructor and its frame loop without a
// browser. The canvas stub is for stock point-sprite textures only.
const oldDocument = globalThis.document;
const gradient = {addColorStop(){}};
const ctx2d = {
  createRadialGradient:()=>gradient, createLinearGradient:()=>gradient,
  fillRect(){}, clearRect(){}, beginPath(){}, arc(){}, fill(){}, stroke(){},
  moveTo(){}, lineTo(){}, putImageData(){}, save(){}, restore(){}, translate(){},
  rotate(){}, createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
};
try {
  globalThis.document={createElement:()=>({getContext:()=>ctx2d})};
  const chart=(procedural,systemSpec)=>{
    const ctx={seed:'ATLAS-7',scene:new THREE.Scene(),picks:[],
      state:{view:'solar',observation:{zoom:1}},ratio:1,qualityTier:'eco',
      qualityConfig:{atmosphereShellsEnabled:false},camera:new THREE.PerspectiveCamera(48,1.77),
      target:new THREE.Vector3(),offset:new THREE.Vector3(),goal:new THREE.Vector3(),
      solarTime:0,freeFlight:{state:{fromArrival:false}},setFov(){},retireMaterial(){}};
    ctx.camera.position.set(0,0,79);
    ctx.data=AtlasScene.prototype.buildSolar.call(ctx,procedural,systemSpec);
    return ctx;
  };
  const solar=chart(false,null);
  const solarIo=solar.data.moonsAll.find(x=>x.id==='io').model;
  const clock=solarIo.getObjectByName('io-pele-ballistic-canopy').material.uniforms.uTime;
  const tick=(reduced)=>{
    solar.state.reduceEffects=reduced;
    AtlasScene.prototype.updateSolar.call(solar,.8);
  };
  tick(false); const prev=solarIo.position.clone();
  assert.equal(clock.value,.8);
  tick(true);
  assert.equal(clock.value,.8);
  assert.equal(solar.data.starClock.value,1.6);
  assert(solarIo.position.distanceTo(prev)>1,'orbital path still moves when the visual plume is frozen');
  tick(false);
  assert.equal(clock.value,solar.solarTime);
  const clone=chart(true,{id:'generated-namesake',planets:[jupiter]});
  assert(!natural(clone.data.moonsAll.find(x=>x.id==='io').model));
} finally {
  if(oldDocument===undefined) delete globalThis.document;
  else globalThis.document=oldDocument;
}

for (const x of [actual,...controls]) x.dispose();
console.log(JSON.stringify({status:'PASS',onlySolarIo:true,ordinaryNearOrbitStage:true,plumeTriangles:geo.index.count/3,
  maxPlumeHeightKm:Math.round(altitude),oneLayer:true,sharedSun:true,scopeNegatives:negative.length,
  scopePositives:4,solarChartAndClock:true,approachRoute:true,previewCacheGuard:true,companionCacheBothDirections:true,reducedEffectsOnlyPlume:true,
  controls:['europa','procedural fixture']}));
