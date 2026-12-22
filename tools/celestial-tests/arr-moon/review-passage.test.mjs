import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {buildTerrain} from '../../../src/celestial-observers/arr-moon/native.mjs';
import {basinLeg} from '../../../src/celestial-observers/arr-moon/passage.mjs';
const sys=STAR_SYSTEMS.find(s=>s.id==='arrakis-dune'), hero=new T.Vector3(-.90,.30,.30).normalize();
const geometry=buildTerrain(3.1),pos=geometry.attributes.position;
let central=new T.Vector3(),max=-Infinity;
const index=geometry.index;for(let i=0;i<index.count;i+=3){const v=new T.Vector3();for(let j=0;j<3;j++)v.add(new T.Vector3().fromBufferAttribute(pos,index.getX(i+j)));v.divideScalar(3);const dot=v.clone().normalize().dot(hero);if(dot>max){max=dot;central.copy(v)}}
function scene(aspect=16/9,yaw=0){
 const ctx={THREE:T,systemId:sys.id,starPos:sys.starPos,aspect,wonders:sys.wonders.map(s=>({...s,mesh:new T.Group()}))};
 for(const x of ctx.wonders)x.mesh.position.fromArray(x.pos);
 const b=ctx.wonders.find(s=>s.id==='arr-moon'),r=b.radius,g=new T.Mesh(geometry,new T.MeshBasicMaterial());b.mesh.add(g);b.mesh.userData.planetBody=g;g.rotation.y=yaw;b.mesh.updateMatrixWorld(true);return {ctx,b,r,g};
}
function camera(p,aspect,fov){const c=new T.PerspectiveCamera(fov,aspect,.06,1e5);c.position.copy(p.camWorld);c.up.copy(p.camUpWorld);c.lookAt(p.lookWorld);c.updateMatrixWorld(true);return c;}
function project(s,p,aspect,fov){
 const cam=camera(p,aspect,fov),box=new T.Box3(),v=new T.Vector3(),{g}=s;
 for(let i=0;i<pos.count;i++)box.expandByPoint(v.fromBufferAttribute(pos,i).applyMatrix4(g.matrixWorld).project(cam));
 const primary=g.localToWorld(central.clone()),hit=new T.Raycaster(cam.position,primary.clone().sub(cam.position).normalize()).intersectObject(g)[0];
 return {box,mark:primary.clone().project(cam),rayErrorR:hit?primary.distanceTo(hit.point)/s.r:Infinity};
}
const vclose=(a,b,e=2e-8)=>assert(a.distanceTo(b)<e,JSON.stringify({a,b,e}));
test('30% medium view: project every displaced vertex and raycast the named basin, under both parked and moving FOV',()=>{
 for(const aspect of [16/9,4/3,390/844])for(const yaw of [0,.81,2.7,4.6]){
  const s=scene(aspect,yaw),p=sampleBodyShowcase(s.b,.30,s.ctx);
  for(const fov of [34,40,p.fov]){
   const {box,mark,rayErrorR}=project(s,p,aspect,fov);assert(box.min.x>-.90&&box.max.x<.90&&box.min.y>-.90&&box.max.y<.90,JSON.stringify({aspect,yaw,fov,box}));
   assert(Math.abs(mark.x)<.30&&Math.abs(mark.y)<.20,JSON.stringify({mark,aspect,fov}));
   assert(rayErrorR<.065,JSON.stringify({rayErrorR,aspect,yaw}));
   assert(box.max.y-box.min.y>.36); // meaningful height; inflating distance alone cannot pass.
  }
 }
});
test('current game catalog (not detached preview): reversible route still returns stock on missing globe and for another world',()=>{
 const {b,ctx}=scene();const p=sampleBodyShowcase(b,.3,ctx);for(const [other,k] of [[{...b,id:'arr-desert'},ctx],[b,{...ctx,systemId:'vela-pulsar'}],[{...b,mesh:null},{...ctx,wonders:[]}],[{...b,radius:NaN},ctx]]){
   const cp=p.camWorld.clone(),look=p.lookWorld.clone(),sp=p.shipWorld.clone();assert.equal(basinLeg(other,.30,k,p),p);vclose(cp,p.camWorld,0.0000001);vclose(look,p.lookWorld);vclose(sp,p.shipWorld);
 }
});
test('66% retains the reviewed near pass, not a zoomed-out workaround',()=>{
 const {b,r,ctx}=scene(),c=b.mesh.position,p=sampleBodyShowcase(b,.66,ctx);
 // Golden poses independently computed by the donor terraces-r2 basinLeg at 66%, identity body and catalog radius.
 for(const [v,ref] of [[p.camWorld,[-2.145066713,.803967451,1.073883203]],[p.shipWorld,[-3.794813430,1.368393631,1.408186741]],[p.lookWorld,[-.739321697,.288392920,.246440566]]])vclose(v.clone().sub(c).divideScalar(r),new T.Vector3(...ref));
});
test('path is bounded and smooth through the join at 60 samples/second; retain real spacecraft translation, no point crosses displaced terrain',()=>{
 for(const aspect of [16/9,390/844]){const {b,ctx,r}=scene(aspect,.45),c=b.mesh.position,p0=sampleBodyShowcase(b,0,ctx),steps=Math.round(p0.dur*60),dt=1/steps;let last=p0,lc=camera(last,aspect,last.fov),travel=0;
 for(let i=1;i<=steps;i++){const p=sampleBodyShowcase(b,i*dt,ctx),cam=camera(p,aspect,p.fov),ds=last.shipWorld.distanceTo(p.shipWorld)/r;
   assert(p.camWorld.distanceTo(c)>2.50*r&&p.shipWorld.distanceTo(c)>4.20*r);assert(ds<.08&&p.camWorld.distanceTo(last.camWorld)/r<.07);
   assert(cam.quaternion.angleTo(lc.quaternion)<.009&&Math.abs(p.fov-last.fov)<.10);
   travel+=ds;last=p;lc=cam;
 }
 assert(travel>12);
 let d=1e-5,L=sampleBodyShowcase(b,.5-d,ctx),M=sampleBodyShowcase(b,.5,ctx),R=sampleBodyShowcase(b,.5+d,ctx);
 for(const key of ['shipWorld','camWorld','lookWorld','fwdWorld','camUpWorld'])assert(R[key].clone().sub(M[key]).sub(M[key].clone().sub(L[key])).length()/(r*d)<.008);
 }
});
