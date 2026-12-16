import assert from 'node:assert/strict';
import { ACEN_II_ID, ACEN_II_SYSTEM, ACEN_II_PARENT, ACEN_II_DISCLOSURE,
  ACEN_II_REGIONS, ACEN_II_COMPONENT_VIEWS, isTolimanIITarget,
  createTolimanIIObservation, createTolimanIIGlobe,
} from '../../../src/celestial-observers/acen-ii/observer.mjs';

const body = {id:ACEN_II_ID};
const target = {id:ACEN_II_ID, systemId:ACEN_II_SYSTEM, parentId:ACEN_II_PARENT,isMoon:true,body};
assert.equal(isTolimanIITarget(target),true);
assert.equal(isTolimanIITarget({...target,body:undefined}),true);
for (const bad of [null,{...target,body:{id:'acen-iii'}},{...target,id:'acen-i'},
  {...target,parentId:'earth'},{...target,systemId:'sol'},{...target,body:{...body,systemId:'sol'}},
  {...target,body:{...body,parentId:'earth'}},{...target,isMoon:false},
  {...target,body:{...body,isMoon:false}},{...target,isStar:true},
  {...target,procedural:true},{...target,body:{...body,procedural:true}},
  {...target,parentId:undefined},
]) assert.equal(isTolimanIITarget(bad),false);
assert.match(ACEN_II_DISCLOSURE,/虚构/);

const [shear,basin,plains]=ACEN_II_REGIONS.map(x=>x.normal);
const session=createTolimanIIObservation();
assert.equal(session.inspect([0,0,0].map((_,i)=>-shear[i])),null);
assert.equal(session.inspect(shear).id,'shear');
const r=session.record(shear);
assert.equal(r.evidence,'fictional-model');
assert.equal(session.record(shear),r);
assert.equal(session.snapshot().records.length,1);
assert.equal(session.snapshot().complete,false);
session.record(basin);
session.setMode('relief');
session.record(shear);
assert.equal(session.snapshot().complete,false);
session.setMode('survey');
session.record(plains);
assert.equal(session.snapshot().complete,true);
assert(Object.isFrozen(session.snapshot().records));
assert.throws(()=>session.setMode('thermal'),RangeError);
assert.throws(()=>session.inspect([NaN,0,0]),TypeError);
assert.throws(()=>session.inspect([0,0,0]),RangeError);
session.close();
session.close();
assert.equal(session.snapshot().closed,true);
assert.throws(()=>session.record(plains),/ended/);
assert.equal(createTolimanIIObservation().snapshot().records.length,0);

class Value {constructor(value){this.value=value;} normalize(){return this;}}
class Mesh {constructor(geometry,material){Object.assign(this,{geometry,material,userData:{}});}}
class Material {constructor(params){Object.assign(this,params);}}
const THREE={Vector3:Value,SphereGeometry:Value,ShaderMaterial:Material,Mesh};
const mesh=createTolimanIIGlobe(THREE,42);
assert.equal(mesh.geometry.value,42);
assert.equal(mesh.name,'acen-ii-faulted-ice-globe');
assert.equal(mesh.material.uniforms.uMode.value,0);
mesh.userData.setTolimanIIMode('relief');
assert.equal(mesh.material.uniforms.uMode.value,1);
assert.throws(()=>mesh.userData.setTolimanIIMode('bogus'),RangeError);
assert.throws(()=>createTolimanIIGlobe(THREE,0),RangeError);
assert(ACEN_II_COMPONENT_VIEWS.length>=8 && ACEN_II_COMPONENT_VIEWS.length<=16);
assert.equal(new Set(ACEN_II_COMPONENT_VIEWS.map(x=>x.id)).size,ACEN_II_COMPONENT_VIEWS.length);
console.log('Toliman II contract: positive/negative route gate, observation sequence and state, mesh mode API, capture-view identity PASS');
