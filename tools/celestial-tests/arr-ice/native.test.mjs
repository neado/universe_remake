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
 const fx=createNativeEffect(s),mesh=s.body.children.find(x=>x.name==='arr-ice:double-ridge-sheet');assert.equal(createNativeEffect(s),null);
 const pos=mesh.geometry.attributes.position,norm=mesh.geometry.attributes.normal;
 const pa=pos.array.slice(),na=norm.array.slice(),v0=fx.getReadout();
 assert.equal(v0.draws,0);assert.ok(v0.vertexCount>30000);assert.equal(fx.setMode(7),false);
 fx.toggle();const v1=fx.getReadout();assert.ok(v1.sampleRadius-v0.sampleRadius>.14);assert.equal(v1.frostUniform,1);
 assert.notDeepEqual(pos.array,pa);assert.notDeepEqual(norm.array,na);assert.equal(p.material,stock);
 fx.toggle();assert.deepEqual(pos.array,pa);assert.deepEqual(norm.array,na);
 fx.dispose();fx.dispose();assert.equal(s.body.children.length,1);assert.equal(fx.getReadout(),null);assert.equal(fx.setMode(1),false);
 const re=createNativeEffect(s);assert.deepEqual(re.getReadout(),v0);re.dispose();
});
test('hierarchy leaves substantial plate interiors with near-zero frost and joins intermittently, not globally',async()=>{
 const {surface,dir,trace,rafts}=await import('../../../src/celestial-observers/arr-ice/terrain.mjs');
 const cells=[];for(let i=0;i<140;i++)for(let j=0;j<75;j++)cells.push(surface(...dir(-2+4*i/139,-.95+1.9*j/74)));
 assert.ok(cells.filter(c=>c.snow<.0004).length/cells.length>.70);
 for(const r of rafts){const u=r[0]+.49*(r[1]-r[0]),q=trace(r,u);
   const crest=surface(...dir(u,q.zc)),toe=surface(...dir(u,q.zc-.77*q.turn*q.w));
   assert(crest.exposed>toe.exposed+.015);assert(toe.snow>crest.snow+.008);
   assert(trace(r,r[0]).h===0 && trace(r,r[1]).h===0);
 }
 const left=trace(rafts[3],.792),right=trace(rafts[4],.792);
 assert(Math.abs(left.zc-right.zc)>.045 && left.h>0 && right.h>0);
 assert(cells.filter(c=>c.fan>.16).length>4 && cells.filter(c=>c.old>.45&&c.crest<.1).length>8);
});
test('survey tracks younger ridge through its junction, always outside bedrock and with bounded pose increments',async()=>{
 const T=await import('three'),{survey}=await import('../../../src/celestial-observers/arr-ice/survey.mjs');
 const g=new T.Group(),R=14;let last,closest=1e9,maxAngle=0;
 for(let n=0;n<=240;n++){
  const pose=survey(T,g,R,n/240);closest=Math.min(closest,pose.camWorld.length()/R);
  assert(pose.camWorld.length()>R*1.05);assert(pose.shipWorld.length()>R*1.04);
  assert(Math.abs(pose.fwdWorld.dot(pose.camUpWorld))<1e-6);
  if(last){assert(pose.camWorld.distanceTo(last.camWorld)<R*.07);maxAngle=Math.max(maxAngle,pose.fwdWorld.angleTo(last.fwdWorld));}
  last=pose;
 }
 assert(closest<1.75);assert(maxAngle<.03);
});
test('three bonded plates and localized debris stay at their original terminal; isolated cleanup',()=>{
 const h=host(),fx=createNativeEffect(h),mesh=h.body.getObjectByName('arr-ice:imbricated-toe'),g=mesh.geometry;
 const attr=g.attributes.position,part=mesh.userData.groupAtTriangle;assert.equal(attr.count,part.length*3);assert.equal(new Set(part).size,4);
 const v=new Vector3();for(let i=0;i<attr.count;i++){v.fromBufferAttribute(attr,i);const u=Math.atan2(v.z,v.x)-Math.atan2(-2860,1120),lat=Math.asin(v.y/v.length());
 assert(u>.70&&u<.93&&lat>-.07&&lat<.20&&v.length()>14&&v.length()<15.5);}
 const arr=attr.array.slice();fx.toggle();assert.deepEqual(attr.array,arr);fx.dispose();assert(!mesh.parent);
});
test('bed and bonded roots share the lighting/frost material; contact shade is local',()=>{
 const h=host(),fx=createNativeEffect(h),p=h.body.getObjectByName('arr-ice:imbricated-toe'),bed=p.parent;
 assert.equal(p.material,bed.material);assert.notEqual(bed.material,h.body.userData.planetBody.material);
 const geo=bed.geometry.attributes.geology,gt=p.geometry.attributes.geology,ns=p.geometry.attributes.normal;
 let count=0,peak=0;for(let i=0;i<geo.count;i++){const x=geo.getW(i);count+=x>.001;peak=Math.max(x,peak);}
 assert(count>10&&count<geo.count*.01);assert(peak>.07&&peak<=.131);
 for(let i=0;i<ns.count;i+=17){
   assert(Math.abs(Math.hypot(ns.getX(i),ns.getY(i),ns.getZ(i))-1)<.001);
   assert(gt.getW(i)>=0&&gt.getW(i)<.06);
 }
 fx.toggle();assert.equal(p.material.uniforms.covered.value,1);
 let disposed=0;p.material.addEventListener('dispose',()=>disposed++);fx.dispose();assert.equal(disposed,1);
});
