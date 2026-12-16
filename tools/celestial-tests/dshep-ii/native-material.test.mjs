import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,SphereGeometry,MeshBasicMaterial} from 'three';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {createGrandOrbitStage} from '../../../src/scene/grand-orbit.js';
import {getHeliosM2,SOURCES,HELIOS_M2_PRESETS,ID,SYSTEM,PARENT} from '../../../src/celestial-observers/dshep-ii/model.js';
import {createHeliosM2Globe,frameHeliosM2,setHeliosM2Preset,heliosM2Fov} from '../../../src/celestial-observers/dshep-ii/globe.js';
const system=getStarSystemPreset(SYSTEM), host=system.planets.find(p=>p.id===PARENT), moon=host.moons[1];
const raw={id:moon.id,systemId:SYSTEM,isMoon:true,parentId:PARENT,body:moon};
test('exact catalog identity refuses sibling, wrong parent, system, and procedural collisions',()=>{
 assert.equal(getHeliosM2(system,raw),host);
 assert.equal(getHeliosM2(system,{...raw,body:{...moon}}),host);
 for(const r of [{...raw,isMoon:false},{...raw,parentId:'dyson-garden'},{...raw,systemId:'sol'},
   {...raw,procedural:true},{...raw,isStar:true},{...raw,body:host.moons[0]},{...raw,id:'dshep-i'}])assert.equal(getHeliosM2(system,r),null);
 assert.equal(getHeliosM2({...system,procedural:true},raw),null);
 assert.equal(getHeliosM2(getStarSystemPreset('sol'),raw),null);
 assert.deepEqual(Object.values(SOURCES).map(url=>new URL(url).hostname),['science.nasa.gov','science.nasa.gov']);
});
function create(){
 return createGrandOrbitStage({body:moon,isMoon:true,parentBody:host,airless:true,createSatelliteMesh:(_,r)=>createHeliosM2Globe(r),
  createPlanetMesh:(_,r)=>new Mesh(new SphereGeometry(r),new MeshBasicMaterial())});
}
test('native stage scopes framing, controls geometry and reverses light without rotating the target',()=>{
 const s=create(),p=s.primary, radius=s.scale.radius, before=p.material.uniforms.uLight.value.clone();
 assert.equal(p.name,'grand-orbit-primary:'+ID);
 assert.equal(p.geometry.parameters.radius,radius);
 assert.ok(s.group.getObjectByName('grand-orbit-parent:'+PARENT));
 assert.equal(frameHeliosM2(s),true);
 const original=p.rotation.clone();
 assert.equal(p.position.z,-2.55*radius);
 assert.equal(heliosM2Fov(s,true,1.6),66);
 assert.equal(heliosM2Fov(s,true,.60),83);
 setHeliosM2Preset(s,'west');const sameLight=p.material.uniforms.uLight.value.clone();
 assert.equal(heliosM2Fov(s,true,1.6),43);
 assert.equal(p.material.uniforms.uM2Mode.value,1);
 setHeliosM2Preset(s,'bare');
 assert.equal(p.material.uniforms.uLight.value.distanceTo(sameLight),0);
 assert.ok(p.rotation.equals(original));
 setHeliosM2Preset(s,'east');
 assert.ok(p.material.uniforms.uLight.value.distanceTo(sameLight)>1);
 assert.ok(p.rotation.equals(original));
 setHeliosM2Preset(s,'old');
 assert.notEqual(p.rotation.y,original.y);
 const old=p.rotation.clone();
 s.update(.2,.1);assert.ok(p.rotation.equals(old));
 setHeliosM2Preset(s,'home');
 assert.equal(p.material.uniforms.uLight.value.distanceTo(before),0);
 assert.ok(p.rotation.equals(original));
 assert.equal(heliosM2Fov(s,true,1.6),66);
 const v=p.material.vertexShader;
 assert.ok(v.includes('hmRelief(hmLocal)'));
 assert.ok(!v.includes('dFdx'));
 assert.ok(p.material.fragmentShader.includes('dFdx'));
 assert.ok(p.material.fragmentShader.includes('mode==3?0.:land.y'));
 assert.ok(setHeliosM2Preset(s,'not-a-mode')===false);
 let disposal=0;p.material.addEventListener('dispose',()=>disposal++);
 s.dispose();assert.equal(disposal,1);
});
test('non-target stages keep stock optical framing',()=>{
 assert.equal(heliosM2Fov(null,true,1.6),null);
 const s=create();s.primary.userData.heliosM2='dshep-i';
 assert.equal(frameHeliosM2(s),false);
 assert.equal(setHeliosM2Preset(s,'home'),false);
 assert.equal(heliosM2Fov(s,true,1.6),null);
 assert.equal(Object.keys(HELIOS_M2_PRESETS).length,8);
 s.dispose();
});
