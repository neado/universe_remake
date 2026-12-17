import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,SphereGeometry,MeshBasicMaterial,Vector3} from 'three';
import {createNativeEffect,route,system} from '../../../src/celestial-observers/arr-ice/native.mjs';
const host=()=>{const body=new Group(),planet=new Mesh(new SphereGeometry(14),new MeshBasicMaterial());body.add(planet);body.userData.planetBody=planet;body.userData.sunDir=new Vector3(-1,.1,.3).normalize();return {body,id:'arr-ice',radius:14,systemId:system,route};};
test('identity and mesh checks do not affect neighbors',()=>{
 const s=host();for(const o of [{id:'arr-lava'},{systemId:'mars'},{route:'atlas-orbit:arr-ice'},{radius:-1},{radius:NaN}])assert.equal(createNativeEffect({...s,...o}),null);
 s.body.userData.planetBody=host().body.userData.planetBody;assert.equal(createNativeEffect(s),null);
});
test('frost control changes the actual vertex and normal buffers and optical response; resets on reopen',()=>{
 const s=host(), p=s.body.userData.planetBody,stock=p.material;
 const fx=createNativeEffect(s),mesh=p.children[0];assert.equal(createNativeEffect(s),null);
 const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
 const pa=pos.array.slice(),na=norm.array.slice(),v0=fx.getReadout();
 assert.equal(v0.draws,0);assert.ok(v0.vertexCount>30000);assert.equal(fx.setMode(7),false);
 fx.toggle();const v1=fx.getReadout();assert.ok(v1.sampleRadius-v0.sampleRadius>.14);assert.equal(v1.frostUniform,1);
 assert.notDeepEqual(pos.array,pa);assert.notDeepEqual(norm.array,na);assert.equal(p.material,stock);
 fx.toggle();assert.deepEqual(pos.array,pa);assert.deepEqual(norm.array,na);
 fx.dispose();fx.dispose();assert.equal(p.children.length,0);assert.equal(fx.getReadout(),null);assert.equal(fx.setMode(1),false);
 const re=createNativeEffect(s);assert.deepEqual(re.getReadout(),v0);re.dispose();
});
