import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { SOLAR_BODIES } from '../src/world-data.js';
import { ENCELADUS_FAULTS, ENCELADUS_RADIUS_KM, enceladusVentNormal } from '../src/scene/enceladus-natural-stage.js';

const saturn=SOLAR_BODIES.find(p=>p.id==='saturn');
const enceladus=saturn.moons.find(m=>m.id==='enceladus');
const titan=saturn.moons.find(m=>m.id==='titan');
const jupiter=SOLAR_BODIES.find(p=>p.id==='jupiter');
const mimas=saturn.moons[0];
const context={state:{seed:'ATLAS-7'},camera:{aspect:1.77}};
const real={id:'enceladus',body:enceladus,isMoon:true,parentId:'saturn',systemId:'sol'};
const current=(target,state={})=>AtlasScene.prototype.createOrbitStage.call(
  {...context,state:{...context.state,...state}},target,0,0);
const has=stage=>!!stage.group.getObjectByName('enceladus-south-polar-ice-filaments');
const moon=current(real),ice=moon.primary;
const plume=ice.getObjectByName('enceladus-south-polar-ice-filaments');
assert(plume?.isMesh && plume.material.transparent && !plume.material.depthWrite && plume.material.depthTest);
assert(plume.material.forceSinglePass);
assert.equal(ENCELADUS_FAULTS.length,4);
assert.equal(plume.geometry.index.count/3,224,'one small plume mesh, no giant halo volume/particle loop');
assert(ice.children.every(o=>o===plume),'no duplicate cyan stripe shell, cone, Rayleigh haze or particles');
assert(ice.material.defines.ENCELADUS_DETAIL_ICE);
const shader=ice.material.fragmentShader;
for(const term of ['faultSection','float frostFall=', 'float hardIce=', 'float strain=', 'cellFootprint(grains)','cellFootprint(clasts)','iceBlocks(grains,finePx)','iceBlocks(clasts,coarsePx)','diffuseFrost','float rough=mix','edgeLight=lip']) assert(shader.includes(term),term);
assert(shader.includes('return exp(-q*q);'));
assert(!/pow\([^;\n]+,\s*2\.?0*\s*\)/.test(shader.replace(/\/\/[^\n]*/g,'')),'no signed-base pow for the ice profile or crater rims');
assert(shader.includes('smoothstep(.012,.24,d)'),'glancing reflection needs sun above the limb');
assert(shader.includes('1.-smoothstep(.13,.48,px)'),'subpixel grains blend into the bulk ice');
assert(!shader.includes('float cut=abs(sin('),'rim detail must not include the unfiltered high-frequency strip');
assert(shader.includes('bankBlend=smoothstep(-.010,.010,off)'),'no subpixel hard split in slope normals');
assert(!ice.material.uniforms.uTime,'no frame-driven material crawl');
assert(plume.material.fragmentShader.includes("float sunlight=") && plume.material.fragmentShader.includes("float phase="));
assert.equal(ice.material.uniforms.uLight,plume.material.uniforms.uLight);
assert.equal(ice.material.uniforms.uLight.value.distanceTo(moon.sunDir),0);
assert.equal(ice.geometry.parameters.radius,moon.scale.radius);
assert(moon.group.getObjectByName('grand-orbit-parent:saturn').getObjectByName('SaturnRingDisk').material.defines.SATURN_MAIN_RINGS);
const positions=plume.geometry.attributes.position;
let i=0,maxHeightKm=0;
for(const f of ENCELADUS_FAULTS){
  for(const [v] of f.vents){
    const start=new THREE.Vector3().fromBufferAttribute(positions,i*30);
    assert(start.clone().normalize().distanceTo(enceladusVentNormal(f,v))<1e-7);
    assert(start.y<-.88*moon.scale.radius);
    const tip=new THREE.Vector3().fromBufferAttribute(positions,i*30+28);
    assert(tip.y<start.y);
    maxHeightKm=Math.max(maxHeightKm,(tip.length()/moon.scale.radius-1)*ENCELADUS_RADIUS_KM);
    i++;
  }
}
assert(i===8 && maxHeightKm>205 && maxHeightKm<240);
moon.update(9,.018,new THREE.Vector3(8,0,0));
assert.equal(plume.material.uniforms.uTime.value,9);
const before=ice.rotation.y;
moon.update(19,.019,new THREE.Vector3(8,0,0),true);
assert.equal(plume.material.uniforms.uTime.value,9);
assert.notEqual(ice.rotation.y,before,'reduce motion should not alter the inherited orbit clock');
moon.update(20,.018,new THREE.Vector3(8,0,0));
assert.equal(plume.material.uniforms.uTime.value,20);
moon.sunDir.set(.31,-.84,.20).normalize();
moon.update(20,0);
assert.equal(ice.material.uniforms.uLight.value.distanceTo(moon.sunDir),0);

// Valid camera angles sweep across the jet altitude and low below the far
// plume. The built-in mesh depth test handles the part behind the near body.
const camera=new THREE.PerspectiveCamera(74,1.77,.22,28000);
const flight={state:{player:{camera:'first'}},camera,time:40,
  data:{grandOrbit:moon,ship:new THREE.Object3D(),cabin:new THREE.Object3D(),stars:new THREE.Object3D(),originX:0,originZ:0},
  angles:new THREE.Euler(),direction:new THREE.Vector3(),offset:new THREE.Vector3(),
  goal:new THREE.Vector3(),target:new THREE.Vector3(),_orbitShipPos:new THREE.Vector3(),
  setFov(fov){camera.fov=fov;camera.updateProjectionMatrix();}};
const flightPitch=-.88;
function fly(t,look=flightPitch,yaw=0,mode='first'){
  Object.assign(flight.state.player,{x:0,orbitY:t*Math.sin(flightPitch),z:-t*Math.cos(flightPitch),pitch:look,yaw,camera:mode});
  AtlasScene.prototype.updateOrbit.call(flight,0);
  camera.position.copy(flight.goal);
  camera.lookAt(flight.target);camera.updateMatrixWorld();
  moon.group.updateMatrixWorld(true);
  return (camera.position.distanceTo(ice.position)/moon.scale.radius-1)*ENCELADUS_RADIUS_KM;
}
const near=fly(177), turn=fly(177,flightPitch,Math.PI), chase=fly(215,flightPitch,0,'third'), invalid=fly(267);
assert(near>20&&near<49 && turn>near && chase>4&&chase<32 && invalid<0);
assert(plume.material.fragmentShader.includes('vEyeRadius<=1.'));
assert(plume.material.vertexShader.includes('edge<.001'));
moon.dispose();

const direct=[real,enceladus,{body:enceladus,isMoon:true}];
const parent={id:'saturn',body:saturn,isMoon:false,systemId:'sol'};
const allowed=[
 ...direct.map(t=>[t,{}]),
 [{...enceladus,isMoon:true,parentId:'saturn'},{selectedMoon:'enceladus'}],
 [{...real,body:{...enceladus}},{systemSpec:{id:'sol',planets:[saturn]}}],
 [parent,{}],
];
const denied=[
 [{...real,id:'foreign'},{}],[{...real,systemId:'generated'},{}],[{...real,parentId:'wrong'},{}],
 [{...real,procedural:true},{}],[{...real,isMoon:false},{}],[{...real,isStar:true},{}],
 [{...real,body:{...enceladus,systemId:'other'}},{}],[{...real,body:{...enceladus,parentId:'jupiter'}},{}],
 [{...real,body:{...enceladus,procedural:true}},{}],[{...real,body:{...enceladus,isMoon:false}},{}],
 [{...real,body:{...enceladus,radius:.212}},{}],[{id:'enceladus',body:{...enceladus},isMoon:true},{}],
 [real,{scaleId:7}],[real,{procedural:true}],[real,{systemSpec:{id:'generated',planets:[saturn]}}],
 [real,{systemSpec:{id:'sol',planets:[{...saturn}]}}],
 [{...parent,systemId:'generated'},{}],[{...parent,procedural:true},{}],[{...parent,parentId:'jupiter'},{}],
 [{...parent,body:{...saturn}},{}],[parent,{systemSpec:{id:'sol',planets:[{...saturn}]}}],
 [{...real,id:'mimas',body:mimas},{}],[{...real,id:'titan',body:titan},{}],
];
for(const a of allowed){const s=current(...a);assert(has(s));s.dispose();}
for(const a of denied){const s=current(...a);assert(!has(s));s.dispose();}
const scopedSaturn=current(parent);
const remote=scopedSaturn.group.getObjectByName('grand-orbit-companion-moon:enceladus');
assert(remote?.userData.naturalEnceladus && !remote.material.defines.ENCELADUS_DETAIL_ICE);
assert(remote.children.length===1,'far companion keeps the two-pass budget without close ice blocks');
scopedSaturn.dispose();
const titanStage=current({...real,id:'titan',body:titan});
assert(titanStage.primary.userData.naturalTitanHaze && !has(titanStage));titanStage.dispose();
const jupiterStage=current({id:'jupiter',body:jupiter,isMoon:false,systemId:'sol'});
assert(jupiterStage.group.getObjectByName('io-pele-ballistic-canopy') && !has(jupiterStage));jupiterStage.dispose();
const approach=AtlasScene.prototype.createApproachGlobe.call(
  {state:{selectedPlanet:'saturn',selectedMoon:'enceladus'}},{...real,visualBody:enceladus});
assert(approach.getObjectByName('enceladus-tiger-stripes') && !approach.userData.naturalEnceladus);

for(const requested of [real,parent]){
  const target={...requested};
  const rt={...context,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
    renderer:{extensions:{has:()=>true},getRenderTarget:()=>null,setRenderTarget(){},compile(){return []}},
    discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
    createOrbitStage:AtlasScene.prototype.createOrbitStage};
  const scope=(systemId,procedural=false)=>Object.assign(target,{systemId,procedural});
  const warm=()=>AtlasScene.prototype.prepareOrbitPreview.call(rt,target);
  const take=()=>AtlasScene.prototype.takeOrbitStage.call(rt,target,0,0);
  for(const [prev,next] of [['sol','forged'],['forged','sol']]){
    scope(prev,prev!=='sol');warm();
    const first=rt.orbitPreview.stage;
    assert.equal(has(first),prev==='sol');
    scope(next,next!=='sol');
    const after=take();
    assert.notEqual(after,first);assert.equal(has(after),next==='sol');
    after.dispose();
  }
  scope('sol');warm();const previous=rt.orbitPreview.stage;
  scope('sol',true);warm();
  assert(rt.orbitPreview.stage!==previous && !has(rt.orbitPreview.stage));
  rt.discardOrbitPreview();
  let rebuilds=0;
  const nativeState={camera:context.camera,sceneRevision:0,renderer:{renderLists:{dispose(){}}},
    deferSystemEntry:()=>false,takeSystemPreview:()=>null,applyQualityUniforms(){},
    buildOrbit(){rebuilds++;this.testStage?.dispose();this.testStage=AtlasScene.prototype.createOrbitStage.call(this,this.state.orbitBody,0,0);}};
  const state={...context.state,view:'orbit',scaleId:9,orbitBody:target};
  for(const [id,procedural,natural,count] of [['sol',false,true,1],['sol',false,true,1],['forged',true,false,2],['sol',false,true,3]]){
    scope(id,procedural);AtlasScene.prototype.setState.call(nativeState,state);
    assert.equal(has(nativeState.testStage),natural);assert.equal(rebuilds,count);
  }
  nativeState.testStage.dispose();
}
console.log(JSON.stringify({status:'PASS',normalScene:true,scopePositives:allowed.length,scopeNegatives:denied.length,
  oldDrawsRemoved:true,activeRibbonTriangles:224,cameraAltitudesKm:[near,turn,chase,invalid].map(n=>Math.round(n*10)/10),
  plumeCount:i,bothCachePaths:true,linkedSun:true,preservedOrbitClock:true,portableGaussians:true,iceFarAndNear:true,footprintFilteredIce:true,noSurfaceClock:true,saturnRings:true,titanAndIo:true,unchangedApproach:true}));

