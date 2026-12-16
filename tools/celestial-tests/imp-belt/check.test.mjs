import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,VIEWS,BOUNDARY,exact,pose,incline} from '../../../src/celestial-observers/imp-belt/model.js';
import {MAX_ADDED_SURFACE_Y,attachBeltSurvey,positions} from '../../../src/celestial-observers/imp-belt/art.js';
const sector=STAR_SYSTEMS.find(x=>x.id===SYSTEM), spec=sector.wonders.find(x=>x.id===ID);
test('only exact authored Explore belt and no aliases or impacted siblings',()=>{
 assert(exact(SYSTEM,spec));
 for(const row of STAR_SYSTEMS)for(const w of row.wonders)assert.equal(exact(row.id,w),row===sector&&w===spec);
 assert(!exact(SYSTEM,{...spec,procedural:true}));assert(!exact(SYSTEM,{...spec,isAsteroidBelt:false}));
 assert.match(BOUNDARY,/不能用来反算距离/);assert.match(BOUNDARY,/虚构/);
});
test('all native camera points retain clearance and project the same inclined belt in different ways',()=>{
 const group=new T.Group(),camera=new T.PerspectiveCamera();
 group.position.set(...spec.pos);group.rotation.set(.06,.72,-.05);group.updateMatrixWorld(true);
 for(const aspect of [.48,1.6,2.1]){
  let vp;
  for(let j=0;j<=420;j++){
   const u=j/420,p=pose(T,group,u,aspect),eye=group.worldToLocal(p.camWorld.clone()),ship=group.worldToLocal(p.shipWorld.clone());
   // Ground truth diagnostic baseline records stock full rock extent +39.074u.
   // 50u reserves 10u for hull and leaves margin for the synthetic additions.
   assert(eye.y>52&&ship.y>50,{u,eye:eye.y,ship:ship.y});
   if(vp)assert(p.camWorld.distanceTo(vp)<13);
   vp=p.camWorld;
  }
 }
 function angle(t){const p=pose(T,group,t,1.53);camera.position.copy(p.camWorld);camera.up.copy(p.camUpWorld);
  camera.lookAt(p.lookWorld);camera.updateMatrixWorld();return incline(T,group,camera);}
 assert(angle(VIEWS.edge[0])<15);assert(angle(VIEWS.face[0])>80);
 const old=pose(T,group,.4,1.5).camWorld;group.rotateY(.24);group.updateMatrixWorld(true);
 const live=pose(T,group,.4,1.5).camWorld;
 assert(old.distanceTo(live)>50);
 group.userData.beltSurvey={};
 const p=sampleBodyShowcase(spec,.61,{THREE:T,systemId:SYSTEM,wonders:[{...spec,mesh:group}],aspect:1.6});
 assert(p.beltSurvey);
 const q=STAR_SYSTEMS.find(x=>x.id==='carina-pillars').wonders.find(x=>x.id==='car-belt');
 assert(!sampleBodyShowcase(q,.4,{THREE:T,systemId:'carina-pillars',wonders:[q],aspect:1.6}).beltSurvey);
});
test('actual generated mesh extent and non-destructive size visibility',()=>{
 const group=new T.Group(),stock=new T.Group();group.add(stock);
 const dispose=attachBeltSurvey(T,group,stock,spec),art=group.userData.beltSurvey;
 const before=art.large.map(m=>m.instanceMatrix.array.slice()),minor=art.small.map(m=>m.instanceMatrix.array.slice());
 const {large,small}=positions();assert(large.length>=20&&small.length>=145);
 const M=new T.Matrix4(),vec=new T.Vector3();let upper=0;
 for(const mesh of [...art.large,...art.small])for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,M);
  const center=vec.setFromMatrixPosition(M).y;
  const s=Math.max(...[0,1,2].map(i=>vec.setFromMatrixColumn(M,i).length()));
  upper=Math.max(upper,Math.abs(center)+mesh.geometry.boundingSphere.radius*s);
 }
 assert(upper<MAX_ADDED_SURFACE_Y,upper);
 assert.equal(art.mode,'all');assert(art.setMode('coarse'));assert(art.small.every(m=>!m.visible)&&art.large.every(m=>m.visible));
 assert.deepEqual(before,art.large.map(m=>m.instanceMatrix.array));assert.deepEqual(minor,art.small.map(m=>m.instanceMatrix.array));
 assert(art.setMode('all'));assert(art.small.every(m=>m.visible));assert(!art.setMode('not-a-mode'));
 dispose.forEach(d=>d.dispose());
});
