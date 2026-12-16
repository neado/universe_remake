import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createNebulaM2Globe,frameNebulaM2,nebulaM2Fov,resolveNebulaM2Mother} from '../../../src/celestial-observers/ctitan-ii/globe.js';
test('only exact authored Crab Titan ice moon qualifies, including explicit parent',()=>{
 const moon={id:'ctitan-ii'},mother={id:'crab-titan',moons:[moon,{id:'ctitan-i'}]};
 const sys={id:'crab-nebula',planets:[mother,{id:'crab-frost',moons:[]}]};
 const here={body:moon,id:moon.id,systemId:sys.id,parentId:mother.id,isMoon:true};
 assert.equal(resolveNebulaM2Mother(sys,here),mother);
 for(const d of [{id:'ctitan-i'},{body:{id:'ctitan-i'}},{isMoon:false},{isStar:true},{parentId:'crab-frost'},{systemId:'sol'},{procedural:true}])
  assert.equal(resolveNebulaM2Mother(sys,{...here,...d}),null);
 assert.equal(resolveNebulaM2Mother({...sys,procedural:true},here),null);
 assert.equal(resolveNebulaM2Mother({...sys,planets:[{id:'crab-titan',moons:[{id:'ctitan-i'}]}]},here),null);
});
test('raking and albedo change the same material, and framing is scoped',()=>{
 const primary=createNebulaM2Globe(THREE,580), light=primary.material.uniforms.uLight.value;
 let baseline=light.toArray();
 assert.ok(primary.userData.setNebulaM2('east'));assert.ok(light.x>0 && baseline[0]<0);
 assert.ok(primary.userData.setNebulaM2('albedo'));assert.equal(primary.material.uniforms.uAlbedo.value,1);
 assert.equal(primary.userData.setNebulaM2('synthetic-invalid'),false);
 assert.ok(primary.userData.setNebulaM2('west'));assert.deepEqual(light.toArray(),baseline);
 const group=new THREE.Group(),mother=new THREE.Object3D();mother.name='grand-orbit-parent:crab-titan';group.add(primary,mother);
 const stage={group,primary,scale:{radius:580}};
 assert.ok(frameNebulaM2(THREE,stage,{originX:0,originZ:0,aspect:1.6}));
 assert.ok(mother.position.length()>10000);
 assert.equal(nebulaM2Fov(null,true,1.6),null);
 assert.equal(nebulaM2Fov(stage,true,1.6),null);
 stage.nebulaM2Lens.near=true;assert.equal(nebulaM2Fov(stage,true,1.6),44);
});
