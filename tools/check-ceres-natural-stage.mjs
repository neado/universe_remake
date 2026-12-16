import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { AtlasScene } from '../src/scene.js';
import { AU_KM, SOLAR_BODIES } from '../src/world-data.js';
import { CERES, SOLAR_CHART_BODIES, ceresPhase, isAtlasCeres } from '../src/data/ceres.js';
import { createDestinations, searchDestinations } from '../src/atlas-destinations.js';
import { canSoundJupiter, orbitControlHint, orbitOnly } from '../src/orbit-instrument.js';
import { buildIntraSystemWarpTargets, createAtlasWarpDrive } from '../src/scene/atlas-warp-drive.js';
import {
  CEREALIA, THOLUS, VINALIA, OCCATOR, ceresDirection, loadOccator, makeCeresGlobe,
} from '../src/scene/ceres-surface.js';

assert.equal(SOLAR_BODIES.length,8);
assert.deepEqual(SOLAR_CHART_BODIES.slice(0,8),SOLAR_BODIES);
assert.equal(SOLAR_CHART_BODIES.filter(p=>p.id==='ceres').length,1);
assert.equal(CERES.landable,false);
assert(CERES.orbit>SOLAR_BODIES[3].orbit && CERES.orbit<SOLAR_BODIES[4].orbit);
assert(Math.abs(ceresPhase((2461200.5-2440587.5)*86400000)*180/Math.PI-274)<1e-8);
const entries=createDestinations();
const entry=searchDestinations(entries,'谷神星')[0];
assert.equal(entry.key,'body:sol:ceres');
assert.equal(searchDestinations(entries,'Ceres')[0].key,entry.key);
const warpTargets=buildIntraSystemWarpTargets(null,SOLAR_CHART_BODIES);
const target=warpTargets.find(t=>t.id==='ceres');
assert.equal(target.body,CERES);
assert(orbitOnly(target));
assert(!canSoundJupiter(target));
assert(!buildIntraSystemWarpTargets({id:'other',planets:[]},SOLAR_CHART_BODIES).some(t=>t.id==='ceres'));

// Exercise actual chart/search, selection, orbit-only action and its warp
// callback. Stub UI output, audio & animation scheduling, not destination logic.
const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
assert.match(main,/SOLAR_CHART_BODIES as SOLAR_BODIES/);
const section=(a,b)=>{
  const from=main.indexOf(a), to=main.indexOf(b,from);
  assert(from>=0&&to>from,a);
  return main.slice(from,to);
};
const take=name=>section('function '+name+'(','\n}\n')+'\n}\n';
const buttons=[], host={replaceChildren(){buttons.length=0;},append(el){buttons.push(el);}};
const noop=()=>{};
const state={seed:'ATLAS-7',view:'galaxy',player:{},orbitMode:'au',warpCamera:'first'};
const api=runInNewContext([
  'let systemRequestToken=0,surfaceRequestToken=0;',
  section('const SOLAR_WORLD_ZH','function worldDisplayName'),
  section('function worldDisplayName','function catalogName'),take('catalogName'),
  section('const atlasWarpDrive = createAtlasWarpDrive','function formatWarpTargetName'),
  ...['formatWarpTargetName','resolveCurrentOrbitWarpTarget','startIntraWarpToTarget','selectedBody',
    'currentMoonEntries','selectedMoonEntry','renderPlanetList','showSolarSystem','updateDestination',
    'selectPlanet','captureSolarContext','resolveLandingTarget','enterSurface','enterOrbitMode','returnToObservation'].map(take),
  'async '+take('navigate'),
  '({showSolarSystem,navigate,selectPlanet,enterSurface,atlasWarpDrive,returnToObservation})'
].join('\n'),{
  state,AU_KM,SOLAR_BODIES:SOLAR_CHART_BODIES,createAtlasWarpDrive,orbitControlHint,orbitOnly,canSoundJupiter,
  document:{createElement:()=>({dataset:{},setAttribute:noop})},$:id=>id==='#planet-list'?host:{},
  ledger:{visit:()=>false},scene:null,toast:noop,updateInterface:noop,warmSelectedOrbit:noop,
  observationDestination:noop,voyage:{stop:noop},resetNavigationInput:noop,audio:{play:noop},
  reduceFlightMotion:()=>false,requestAppFrame:noop,updateWarpBanner:noop,
});
api.showSolarSystem();
const row=buttons.find(b=>b.dataset.planet==='ceres');
assert.match(row.innerHTML,/谷神星 Ceres.*2.77 AU/);
api.selectPlanet(row.dataset.planet);
assert.match(state.message,/奥卡托/);
state.selectedMoon='io';
await api.navigate(entry);
assert.equal(state.selectedMoon,null);
assert(api.enterSurface());
for(let i=0;i<600 && api.atlasWarpDrive.isActive();i++) api.atlasWarpDrive.step(1/30);
assert(!api.atlasWarpDrive.isActive());
assert.equal(state.view,'orbit');
assert.equal(state.orbitBody.body,CERES);
assert.equal(state.player.camera,'first');
assert.match(state.message,/仅近轨观测/);
assert.equal(api.enterSurface(),false);
assert.equal(state.orbitReturnContext.selectedPlanet,'ceres');

// Retain the same catalog selection after leaving orbit; exercise another
// arrival through the real control path, not by assigning state.view.
api.returnToObservation();
assert.equal(state.view,'solar');
assert.equal(state.scaleId,8);
assert.equal(state.catalogOpen,true);
assert.equal(state.orbitReturnContext,null);
assert.equal(state.selectedPlanet,'ceres');
assert.equal(state.player.flying,false);
assert.equal(buttons.filter(b=>b.dataset.planet==='ceres').length,1);
assert.deepEqual(buttons.map(b=>b.dataset.planet).filter(id=>id && id!=='ceres'),
                 SOLAR_BODIES.map(b=>b.id));
assert(api.enterSurface());
for(let i=0;i<600 && api.atlasWarpDrive.isActive();i++) api.atlasWarpDrive.step(1/30);
assert(!api.atlasWarpDrive.isActive());
assert.equal(state.view,'orbit');
assert.equal(state.orbitBody.body,CERES);
assert.equal(state.orbitReturnContext.selectedPlanet,'ceres');
assert.equal(api.enterSurface(),false);
for (const b of SOLAR_BODIES) {
  const builtin = warpTargets.find(t => t.id === b.id);
  assert.equal(builtin?.body,b);
  assert(!isAtlasCeres(builtin, state));
}

const camera=new THREE.PerspectiveCamera(74,1170/660,.25,34000);
const scene={state,camera};
const stage=(t,context={})=>AtlasScene.prototype.createOrbitStage.call({camera,state:{...state,...context}},t,0,0);
const chart=makeCeresGlobe(1,{chart:true});
assert.equal(chart.material.uniforms.uOccator.value,null);
chart.geometry.dispose(); chart.material.dispose();
const cold=stage(state.orbitBody);
assert(cold.primary.userData.ceresDawn);
const uniforms=cold.primary.material.uniforms;
cold.dispose();
const source=loadOccator();
assert.equal(source,loadOccator());
const bytes=await source;
assert.equal(bytes.length,512*512*4);
assert.equal(uniforms.uMapped.value,0,'late delivery must not revive a retired mesh');
assert.equal(uniforms.uOccator.value,null);
const height=({east,lat})=>{
  const i=4*(Math.floor((27.5-lat)*32)*512+Math.floor((east-231.5)*32));
  return (bytes[i+2]*256+bytes[i+3]-2048)*2;
};
const ba=Buffer.alloc(512*512*2);
for(let i=0;i<512*512;i++) ba.writeUInt16BE(bytes[i*4+2]*256+bytes[i*4+3],i*2);
assert.equal(createHash('sha256').update(ba).digest('hex'),'db6135b73933a573a7a0e085efa6c198e0d6119a7d9de65fc6f94e29cb07a346');
const rise=height(THOLUS)-height({...THOLUS,east:239.35});
assert(rise>250&&rise<500,'local positive relief within depression');
assert(height(THOLUS)<-2600);
assert(Math.abs(ceresDirection(THOLUS).length()-1)<1e-9);
assert(ceresDirection(CEREALIA).angleTo(ceresDirection(VINALIA))*470>18);

const g=stage(state.orbitBody);
await Promise.resolve();
assert.equal(g.primary.children.length,0);
assert.equal(g.primary.material.uniforms.uMapped.value,1);
assert.equal(g.primary.material.uniforms.uOccator.value.image.data,bytes);
assert(g.primary.material.uniforms.uLight.value.distanceTo(g.sunDir)<1e-7);
assert(g.primary.geometry.index.count/3<43000);
const obj=()=>new THREE.Object3D(), vec=()=>new THREE.Vector3();
const frame={...scene,data:{grandOrbit:g,ship:obj(),cabin:obj(),stars:obj(),originX:0,originZ:0},
  time:0,angles:new THREE.Euler(),direction:vec(),offset:vec(),goal:vec(),target:vec(),_orbitShipPos:vec(),
  setFov:AtlasScene.prototype.setFov};
AtlasScene.prototype.updateOrbit.call(frame,0);
camera.position.copy(frame.goal);camera.lookAt(frame.target);camera.updateMatrixWorld(true);
g.group.updateMatrixWorld(true);
for(const feature of [OCCATOR,CEREALIA,THOLUS,VINALIA]){
  const pt=ceresDirection(feature).multiplyScalar(g.scale.radius).applyMatrix4(g.primary.matrixWorld);
  const ray=new THREE.Raycaster(camera.position,pt.clone().sub(camera.position).normalize());
  const hit=ray.intersectObject(g.primary,false)[0];
  assert(hit && hit.point.distanceTo(pt)<1,'on camera-facing hemisphere');
  pt.project(camera);
  assert(Math.max(Math.abs(pt.x),Math.abs(pt.y))<.82,'framed on initial arrival');
}
let disposals=0;
g.primary.material.uniforms.uOccator.value.addEventListener('dispose',()=>disposals++);
g.dispose();
assert.equal(disposals,1);

for(const [t,context] of [
  [{...target,body:{...CERES}},{}],[{...target,isMoon:true},{}],[{...target,parentId:'jupiter'},{}],
  [{...target,systemId:'other'},{}],[{...target,id:'foreign'},{}],[{...target,procedural:true},{}],
  [target,{systemSpec:{id:'sol',planets:[{...CERES}]}}],[target,{scaleId:7}],
  [target,{selectedSystemId:'other'}],[target,{procedural:true}],[CERES,{selectedMoon:'io'}],
  ...['mars','jupiter','io','mercury'].map(id=>[warpTargets.find(t=>t.id===id),{}])
]){
  assert(!isAtlasCeres(t,{...state,...context}));
  const other=stage(t,context);
  assert(!other.primary.userData.ceresDawn);
  other.dispose();
}
const preview={...scene,view:'solar',envTargetCache:new Map([['orbit',{texture:null}]]),
  renderer:{extensions:{has:()=>true},getRenderTarget:noop,setRenderTarget:noop,compile:()=>[]},
  discardOrbitPreview(){this.orbitPreview?.stage.dispose();this.orbitPreview=null;},
  createOrbitStage:AtlasScene.prototype.createOrbitStage};
const warm=t=>AtlasScene.prototype.prepareOrbitPreview.call(preview,t);
const handoff=t=>AtlasScene.prototype.takeOrbitStage.call(preview,t,0,0);
const mutable={...target};
warm(target);
const first=preview.orbitPreview.stage;
warm(mutable);
assert.equal(preview.orbitPreview.stage,first);
mutable.systemId='other';
const other=handoff(mutable);
assert.notEqual(other,first);
assert(!other.primary.userData.ceresDawn);
other.dispose();
mutable.systemId='sol';
warm(mutable);
assert(preview.orbitPreview.stage.primary.userData.ceresDawn);
mutable.procedural=true;
warm(mutable);
assert(!preview.orbitPreview.stage.primary.userData.ceresDawn);
preview.discardOrbitPreview();

// Run all adjacent system selections through the real intra-system warp
// callback and return handler to catch stale orbitBody and index drift.
api.returnToObservation();
for (const planet of [...SOLAR_BODIES, CERES]) {
  const nextEntry = entries.find(e=>e.key==='body:sol:'+planet.id);
  assert(nextEntry,planet.id);
  await api.navigate(nextEntry);
  assert.equal(state.selectedPlanet,planet.id);
  const destination=warpTargets.find(t=>t.id===planet.id);
  api.atlasWarpDrive.start(destination);
  for(let i=0;i<600 && api.atlasWarpDrive.isActive();i++) api.atlasWarpDrive.step(1/30);
  assert(!api.atlasWarpDrive.isActive());
  assert.equal(state.view,'orbit');
  assert.equal(state.orbitBody.body,planet);
  assert.equal(state.orbitReturnContext.selectedPlanet,planet.id);
  api.returnToObservation();
  assert.equal(state.view,'solar');
  assert.equal(state.selectedPlanet,planet.id);
}

console.log('Ceres: atlas search, catalog, warp, native orbit, return/re-entry, eight planets, camera, no landing, DTM, lifecycle, provenance and cache PASS');
