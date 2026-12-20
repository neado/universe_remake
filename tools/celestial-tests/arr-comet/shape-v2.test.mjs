import assert from 'node:assert/strict';
import test from 'node:test';import * as T from 'three';
import {createNativeEffect,target} from '../../../src/celestial-observers/arr-comet/native.mjs';
import {point,fragments} from '../../../src/celestial-observers/arr-comet/flow.mjs';
import {arrival} from '../../../src/celestial-observers/arr-comet/camera.mjs';
const eps=1e-7;
test('open arcs have separate boundaries, depth turns and one-sided coverage, not hidden hemispheres',()=>{
 for(let j=0;j<2;j++){
 const q=fragments.flatMap(([lo,hi])=>Array.from({length:41},(_,i)=>point(j,lo+(hi-lo)*i/40,.1)));
 assert(q.every(p=>p[0]>-.20));assert(Math.max(...q.map(p=>p[2]))-Math.min(...q.map(p=>p[2]))>.45);
 assert(fragments.every(([lo,hi],i)=>hi>lo&&(!i||lo>fragments[i-1][1])));
 }});
test('core depth preserved, anchored age change and default reset/disposal',()=>{
 const b=new T.Group();for(const g of [new T.IcosahedronGeometry(),new T.PlaneGeometry(),new T.CylinderGeometry(),new T.CylinderGeometry()])b.add(new T.Mesh(g));const original=b.children.slice();
 const fx=createNativeEffect({body:b,id:target.id,systemId:target.system,route:target.route,radius:5.5});
 const [a,z]=b.children.at(-1).children;const p=new T.Vector3().fromBufferAttribute(z.geometry.attributes.position,83);
 b.updateMatrixWorld();const u=z.localToWorld(p.clone()).length();fx.toggle();b.updateMatrixWorld();assert(Math.abs(z.localToWorld(p.clone()).length()/u-1.72)<eps);
 assert(z.material.depthTest&&a.material.depthTest&&!a.material.depthWrite&&original[0].material.depthWrite);
 assert.equal(fx.resetDefault().mode,0);fx.dispose();assert.deepEqual(b.children,original);assert.equal(b.children[0].scale.x,1);
});
test('live camera tracks moving nucleus without inside-out approach; no neighbor override',()=>{
 const mesh=new T.Group();mesh.position.set(100,320,618);const spec={id:'arr-comet',radius:5.5};const ctx={systemId:'arrakis-dune',THREE:T,wonders:[{id:spec.id,mesh}]};
 let prev;for(let k=0;k<=180;k++){const pose=arrival(spec,k/180,ctx);assert(pose.camWorld.distanceTo(mesh.position)>4*5.5);assert(pose.lookWorld.distanceTo(mesh.position)<.75*5.5);if(prev)assert(pose.camWorld.distanceTo(prev)<1.3);prev=pose.camWorld;}
 assert.equal(arrival({...spec,id:'ori-comet'},.5,ctx),null);
});
test('vent roots track core surface rotation while anti-solar tails and front targets remain body-local',()=>{
 const b=new T.Group();for(const g of [new T.IcosahedronGeometry(2,3),new T.PlaneGeometry(),new T.CylinderGeometry(),new T.CylinderGeometry()])b.add(new T.Mesh(g));const core=b.children[0],geo=core.geometry,mat=core.material;
 const fx=createNativeEffect({body:b,id:target.id,systemId:target.system,route:target.route,radius:5.5});
 const stars=b.children[4].children[3],u=stars.material.uniforms,roots=u.roots.value.map(p=>p.clone()),ends=u.ends.value.map(p=>p.clone());assert.equal(roots.length,3);assert(roots.every(p=>p.length()>2.7&&p.length()<3.9));
 core.rotation.y=.8;fx.update();for(let i=0;i<3;i++){assert(roots[i].clone().applyQuaternion(core.quaternion).distanceTo(u.roots.value[i])<1e-5);assert(ends[i].equals(u.ends.value[i]));}fx.toggle();assert.equal(u.age.value,1.72);fx.dispose();assert.equal(core.geometry,geo);assert.equal(core.material,mat);assert(b.children[2].visible&&b.children[3].visible);
});
