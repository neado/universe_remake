import assert from 'node:assert/strict';
import { createExpeditionEcology } from '../src/scene/expedition-ecology.js';
import { terrainHeight } from '../src/world-data.js';
import { Group } from 'three';
import { inEstate, addEstate } from '../src/scene/earth-estate.js';
import { createExpeditionGeology } from '../src/scene/surface-expedition.js';

const seed='ATLAS-7:earth';
const earth={name:'earth-alpine',floraStyle:'lush'};
let calls=0;
const flora=createExpeditionEcology(seed,earth,(...args)=>{
  calls++;
  return terrainHeight(...args);
});
const banks=flora.getObjectByName('alpine-meadow-banks');
const beds=flora.getObjectByName('observatory-parterres');
const flowers=flora.getObjectByName('garden-blossoms');
assert(!flora.getObjectByName('alpine-boughs') && !flora.getObjectByName('alpine-canopy'));
assert(!flora.getObjectByName('alpine-meadow'));
assert(banks.isInstancedMesh && beds.isMesh && flowers.isMesh);
assert(calls<banks.count,'terrain grid samples should be shared');
let triangles=0;
for(const mesh of flora.children) {
  const {index,attributes}=mesh.geometry;
  triangles+=(index?.count??attributes.position.count)/3*(mesh.count??1);
  assert(attributes.position.array.every(Number.isFinite));
  assert(attributes.normal.array.every(Number.isFinite));
  if(index)assert(index.array.every(i=>i<attributes.position.count));
  else assert.equal(attributes.position.count%3,0);
  if(mesh===banks || mesh===flowers) {
    assert.equal(attributes.flex.count,attributes.position.count);
    assert(attributes.flex.array.some(i=>i>0));
  }
  if(mesh.isInstancedMesh)assert(mesh.instanceMatrix.array.every(Number.isFinite));
}
assert(triangles<150000,'the maintained grounds should not need a dense lawn mesh');
for(const mesh of [beds,flowers]){
  const pos=mesh.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i);
    assert(Math.abs(x-.5*Math.sin(.18*z))>1.4,'planting encroaches on walkway');
    assert(Math.hypot(x,z-7)>3.5,'planting encroaches on pad');
  }
}
for(let i=0;i<banks.count;i++){
    const offset=16*i+12;
    const x=banks.instanceMatrix.array[offset],z=banks.instanceMatrix.array[offset+2];
    assert(Math.hypot(x,z)>=48 && !inEstate(x,z),'wild grass inside grounds or estate');
}
const estate=new Group();
for(const value of [seed,'sol:earth','lake:earth']){
  const rockField=createExpeditionGeology(value,{...earth,basaltColor:'#526060'},terrainHeight);
  for(const mesh of rockField.children){
    assert(mesh.count>0);
    for(let i=0;i<mesh.count;i++){
      const offset=16*i+12, m=mesh.instanceMatrix.array;
      const x=m[offset],z=m[offset+2];
      assert(Math.hypot(x,z)>71 && !inEstate(x,z),'basalt on the lawn or in the fields');
    }
  }
}
const rotor=addEstate(estate,(x,z)=>terrainHeight(x,z,seed));
assert(estate.getObjectByName('Valley farm and sky terrace'));
assert(estate.children.includes(rotor) && rotor.position.z< -48);
for(const m of estate.children)assert(m.geometry.attributes.position.array.every(Number.isFinite));
const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <normal_fragment_begin>'};
banks.material.onBeforeCompile(shader);
flora.userData.update(5,.65,1);
assert.equal(shader.uniforms.uBreeze.value.y,.65);
assert(banks.visible);
flora.userData.update(7,0,.2);
assert.equal(shader.uniforms.uBreeze.value.y,0);
assert(!banks.visible && beds.visible && flowers.visible);
const barren=createExpeditionEcology(seed,{airless:true},terrainHeight);
assert.equal(barren.children.length,0);
const alien=createExpeditionEcology('alien',{name:'test',floraStyle:'xeno'},terrainHeight);
assert(!alien.getObjectByName('alpine-meadow') && alien.getObjectByName('meadow-blades'));
console.log(JSON.stringify({status:'PASS',calls,triangles,outerTufts:banks.count,meshes:flora.children.length}));
