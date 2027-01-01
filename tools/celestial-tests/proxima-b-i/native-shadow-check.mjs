import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets } from '../../../src/scene/atlas-warp-drive.js';
import { CEN_MOON_GLSL, CEN_MOON_MAX_PARENT_LIGHT, CEN_MOON_SUN, CEN_MOON_MODES, isCenMoon } from '../../../src/celestial-observers/proxima-b-i/model.mjs';
import { createCenMoonGlobe, frameCenMoonOrbit, updateCenMoonParentLight, setCenMoonMode } from '../../../src/celestial-observers/proxima-b-i/globe.mjs';
import { MAP_WIDTH, MAP_HEIGHT, TERRAIN_MAP } from '../../../src/celestial-observers/proxima-b-i/terrain-map.mjs';

const spec=getStarSystemPreset('alpha-centauri');
const target=buildIntraSystemWarpTargets(spec).find(x=>x.id==='proxima-b-i');
assert(isCenMoon(target));assert(!isCenMoon({...target,parentId:'proxima-c'}));assert(!isCenMoon({...target,id:'proxima-c-i'}));
assert(isCenMoon({...target,route:'atlas-orbit:proxima-b-i'}));
for(const neg of [{route:'atlas-orbit:proxima-c-i'}, {route:'deep-approach:proxima-b-i'},
  {systemId:'sol'}, {isStar:true}, {isMoon:false}, {procedural:true}]) {
  assert.equal(isCenMoon({...target,...neg}), false, JSON.stringify(neg));
}
const map=Buffer.from(TERRAIN_MAP.split(',')[1],'base64');
assert.equal(map.toString('ascii',8,12),'WEBP');
assert.equal(createHash('sha256').update(map).digest('hex'),'0991ef0f97276c9d10e88e00607b9760bfb36473cc55835aa028c7487067e604');
assert(map.length<1500000);
assert.equal(MAP_WIDTH,1536);assert.equal(MAP_HEIGHT,768);
assert.match(CEN_MOON_GLSL,/vec3 ray=start\+L\*t/);
assert.match(CEN_MOON_GLSL,/terrain-r/);
assert.match(CEN_MOON_GLSL,/cmHeight\(cmFilteredSample\(ray\/r,lod\)\)/);
assert.match(CEN_MOON_GLSL,/if\(mode==2\)return mineral/);
const moon=createCenMoonGlobe(THREE,580),other=createCenMoonGlobe(THREE,580);
const u=moon.material.uniforms;
assert(u!==other.material.uniforms);
assert.equal(moon.geometry.parameters.widthSegments,160);
assert.equal(moon.geometry.parameters.heightSegments,96);
assert.equal(u.uCenMode.value,0);assert.equal(u.uParentLight.value,0);
for(const [i,mode] of CEN_MOON_MODES.entries()){
  assert(setCenMoonMode(moon,mode));assert.equal(u.uCenMode.value,i);
  const expected=new THREE.Vector3(...CEN_MOON_SUN[mode==='grazing'?mode:'natural']).normalize();
  assert(u.uLight.value.distanceTo(expected)<1e-12);
}
assert(!setCenMoonMode(new THREE.Mesh(),'grazing'));
assert(!setCenMoonMode(moon,'not-a-mode'));
const direction=new THREE.Vector3(1,4,-3);
assert(updateCenMoonParentLight(moon,direction,1));
assert.equal(u.uParentLight.value,CEN_MOON_MAX_PARENT_LIGHT);
assert(Math.abs(u.uParentLightDir.value.length()-1)<1e-12);
assert.equal(direction.lengthSq(),26);
assert(updateCenMoonParentLight(moon,new THREE.Vector3(),1));
assert.equal(u.uParentLight.value,0);
for(const vec of [new THREE.Vector3(Infinity,0,1),new THREE.Vector3(NaN,1,0),new THREE.Vector3(1e300,1,0)]){
  assert(updateCenMoonParentLight(moon,vec,1));assert.equal(u.uParentLight.value,0);
}
assert(updateCenMoonParentLight(moon,direction,.12));
assert(Math.abs(u.uParentLight.value-.0336)<1e-10);
assert.equal(other.material.uniforms.uParentLight.value,0);
assert(updateCenMoonParentLight(moon,direction,-1));assert.equal(u.uParentLight.value,0);
const group=new THREE.Group(), context=new THREE.Group();
context.name='grand-orbit-parent:proxima-b';context.position.set(-20,10,-3500);group.add(moon,context);
let updated=0;
const stage={primary:moon,group,scale:{radius:580},update(){++updated;moon.rotation.y+=.25;}};
const effectiveNativeLight=new THREE.Vector3(-.68,.48,.55).normalize();
u.uLight.value.copy(effectiveNativeLight); // native lightGlobe runs before our framing hook
assert(frameCenMoonOrbit(stage,{originX:0,originZ:0,aspect:1.6}));
assert(setCenMoonMode(moon,'grazing'));assert(setCenMoonMode(moon,'natural'));
assert.equal(u.uLight.value.distanceTo(effectiveNativeLight),0);
const selectedYaw=moon.rotation.y;stage.update();assert.equal(moon.rotation.y,selectedYaw);assert.equal(updated,1);
assert(moon.position.z < -580*2.35);
assert(context.position.x>0 && context.scale.x<1);
const pose=moon.position.clone();
stage.frameParent(.65);
assert.equal(moon.position.distanceTo(pose),0);
assert(!frameCenMoonOrbit({primary:new THREE.Mesh()}));
console.log('PASS exact scoped host, embedded terrain hash and size, common-height rays, grayscale reference, lighting isolation and composition');
