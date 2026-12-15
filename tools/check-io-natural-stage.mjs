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
assert(isSolarIo(io));

const scene={state:{seed:'ATLAS-7',selectedPlanet:'jupiter'},camera:{aspect:1.7778}};
const build=b=>AtlasScene.prototype.createOrbitStage.call(scene,{body:b,isMoon:true,parentId:'jupiter',systemId:'sol'},0,0);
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
const controls=[build(europa),build({...io,procedural:true,systemId:'fixture'})];
assert(controls[0].primary.material.fragmentShader.includes('europaSurface(p, iceColor, h0)'));
for(const b of controls){
 assert.equal(b.primary.getObjectByName('io-pele-ballistic-canopy'),undefined);
 assert(!b.primary.material.fragmentShader?.includes('#define IO_NATURAL_SURFACE'));
}
assert(controls[1].primary.getObjectByName('io-night-lava-hotspots'),'procedural template remains independent');
for (const x of [actual,...controls]) x.dispose();
console.log(JSON.stringify({status:'PASS',onlySolarIo:true,ordinaryNearOrbitStage:true,plumeTriangles:geo.index.count/3,
  maxPlumeHeightKm:Math.round(altitude),oneLayer:true,sharedSun:true,controls:['europa','procedural fixture']}));
