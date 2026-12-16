import test from 'node:test';
import assert from 'node:assert/strict';
import {Mesh,MeshBasicMaterial,SphereGeometry} from 'three';
import {getStarSystemPreset} from '../../../src/data/star-systems-catalog.js';
import {createGrandOrbitStage} from '../../../src/scene/grand-orbit.js';
import {ID,SYSTEM,HOST,SOURCES,VIEWS,getSanctumIHost} from '../../../src/celestial-observers/scrown-i/model.js';
import {createSanctumIGlobe,frameSanctumI,setSanctumIView,sanctumIFov} from '../../../src/celestial-observers/scrown-i/globe.js';
const s=getStarSystemPreset(SYSTEM),host=s.planets.find(x=>x.id===HOST),moon=host.moons[0];
const raw={id:moon.id,body:moon,isMoon:true,parentId:HOST,systemId:SYSTEM};
test('canonical catalog identity and wrong-host rejection',()=>{
 assert.equal(getSanctumIHost(s,raw),host);
 assert.equal(getSanctumIHost(s,{...raw,body:{...moon}}),host);
 for(const mod of [{parentId:'sanctum-ember'},{id:'scrown-ii'},{body:host.moons[1]},{isStar:true},{isMoon:false},
  {procedural:true},{systemId:'sol'},{body:{...moon,radius:.11}}])
   assert.equal(getSanctumIHost(s,{...raw,...mod}),null);
 assert.equal(getSanctumIHost({...s,procedural:true},raw),null);
 assert.equal(getSanctumIHost({...s,isCatalogPreset:false},raw),null);
 assert.equal(getSanctumIHost(getStarSystemPreset('sol'),raw),null);
 assert.ok(SOURCES.overlap.includes('ejecta-from-copernicus'));
});
const make=()=>createGrandOrbitStage({body:moon,isMoon:true,parentBody:host,airless:true,createSatelliteMesh:(_,r)=>createSanctumIGlobe(r),
 createPlanetMesh:(_,r)=>new Mesh(new SphereGeometry(r,12,12),new MeshBasicMaterial())});
test('real stage keeps radius, parent, light alignment, and same-pose three-layer comparisons',()=>{
 const t=make(),p=t.primary, u=p.material.uniforms;
 assert.equal(p.name,'grand-orbit-primary:'+ID);
 assert.equal(t.scale.radius,p.geometry.parameters.radius);
 assert.ok(t.group.getObjectByName('grand-orbit-parent:'+HOST));
 assert.ok(frameSanctumI(t));
 assert.ok(u.uLight.value.equals(t.sunDir));
 assert.ok(p.material.vertexShader.includes('scRelief(sLocal,uAfter)'));
 assert.ok(p.material.fragmentShader.includes('scShade(normalize(sLocal)'));
 const rot=p.rotation.clone();
 assert.ok(setSanctumIView(t,'overlap')); assert.equal(sanctumIFov(t,true,1.4),43);
 assert.equal(u.uAfter.value,1);assert.equal(u.uRays.value,1);
 assert.ok(setSanctumIView(t,'before'));assert.equal(u.uAfter.value,0);assert.equal(u.uRays.value,0);
 assert.ok(setSanctumIView(t,'relief'));assert.equal(u.uAfter.value,1);assert.equal(u.uRays.value,0);
 assert.ok(rot.equals(p.rotation));assert.ok(u.uLight.value.equals(t.sunDir));
 assert.equal(sanctumIFov(t,true,1.4),43);
 assert.ok(setSanctumIView(t,'peak'));assert.ok(!u.uLight.value.equals(t.sunDir));
 assert.ok(setSanctumIView(t,'secondaries'));assert.ok(!rot.equals(p.rotation));
 const still=p.rotation.clone();t.update(.3,.1);assert.ok(still.equals(p.rotation));
 assert.ok(setSanctumIView(t,'home'));assert.ok(rot.equals(p.rotation));assert.ok(u.uLight.value.equals(t.sunDir));
 let count=0;p.material.addEventListener('dispose',()=>count++);
 t.dispose();assert.equal(count,1);
});
test('optical turn controller does not apply to neighbors',()=>{
 const t=make();t.primary.userData.sanctumI='scrown-ii';
 assert.equal(frameSanctumI(t),false);assert.equal(sanctumIFov(t,true,1.4),null);
 assert.equal(setSanctumIView(t,'home'),false);
 assert.deepEqual(Object.keys(VIEWS),['home','overlap','before','relief','peak','secondaries','limb']);
 t.dispose();
});
