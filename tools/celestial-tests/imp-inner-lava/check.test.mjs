import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {exact,pose,frame,SYSTEM,ID,VIEWS,LAYERS,BOUNDARY} from '../../../src/celestial-observers/imp-inner-lava/model.js';
import {sample,raster} from '../../../src/celestial-observers/imp-inner-lava/terrain.js';
import {buildLava} from '../../../src/celestial-observers/imp-inner-lava/globe.js';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase,getBodyShowcaseMeta} from '../../../src/explore/cinematic-dives.js';
const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM), spec=sys.wonders.find(s=>s.id===ID);
test('exact authored Explore lava planet; reject all unrelated sites and procedural aliases',()=>{
 assert(exact(SYSTEM,spec));
 for(const row of STAR_SYSTEMS) for(const w of row.wonders) assert.equal(exact(row.id,w),row===sys&&w===spec);
 for(const patch of [{parentId:'foo'},{planetType:'rock'},{procedural:true},{isStation:true},{isStarAnchor:true}] )
   assert(!exact(SYSTEM,{...spec,...patch}));
 assert.match(BOUNDARY,/不是木卫一/);assert.match(BOUNDARY,/红外测温/);
 assert.equal(getBodyShowcaseMeta(spec).bodyId,ID);
});
test('broad, asymmetric dark flow has only sparse exposed apertures; UV wrapping keeps other hemispheres cold',()=>{
 let cooled=0,hot=0,warm=0,older=0;
 for(let i=0;i<156;i++)for(let j=0;j<110;j++){
  const t=sample(i*.014-1.12,j*.014-.76);
  t.forEach(x=>assert(x>=0&&x<=1));
  if(t[3]>.48)cooled++;
  if(t[2]>.12)warm++;
  if(t[2]>.67)hot++;
  if(t[3]<.03)older++;
 }
 assert(cooled>1200&&older>2100&&warm>120&&hot>15,{cooled,older,warm,hot});
 assert(warm<cooled*.53&&hot<warm,{warm,cooled,hot});
 for(let i=0;i<80;i++){
  const lat=(i/79-.5)*Math.PI;
  const a=sample(-Math.PI,lat),b=sample(Math.PI,lat);
  assert(Math.max(...a.map((x,i)=>Math.abs(x-b[i])))<1e-8);
  assert.equal(a[2],0);assert.equal(a[3],0);
 }
 assert.deepEqual(raster(64,32),raster(64,32));
});
test('continuous target-bound native camera and ship both outside body, including portrait and opposite-side bookmarks',()=>{
 const center=new T.Vector3(...spec.pos),sun=new T.Vector3(...sys.starPos).sub(center);
 const basis=frame(T,sun);assert(Math.abs(basis.sun.dot(basis.east))<1e-7);
 const wide=pose(T,center,sun,spec.radius,VIEWS.wide[0],1.5);
 const field=pose(T,center,sun,spec.radius,VIEWS.field[0],1.5);
 const lip=pose(T,center,sun,spec.radius,VIEWS.lip[0],1.5);
 assert(wide.camWorld.distanceTo(field.camWorld)>20);
 assert(field.camWorld.distanceTo(lip.camWorld)>20);
 for(const aspect of [.49,1.56,2.4]){
  let prev=null;
  for(let j=0;j<160;j++){
   const p=pose(T,center,sun,spec.radius,j/159,aspect);
   assert(p.camWorld.distanceTo(center)>spec.radius*1.85);
   assert(p.shipWorld.distanceTo(center)>spec.radius*1.50);
   assert(Math.abs(p.fwdWorld.length()-1)<1e-8);
   if(prev)assert(p.camWorld.distanceTo(prev)<5);
   prev=p.camWorld;
  }
 }
 const p=sampleBodyShowcase(spec,.53,{systemId:SYSTEM,THREE:T,wonders:[spec],starPos:sys.starPos,aspect:1.6});
 assert(p.hephaistos===true);
});
test('native rendered mesh keeps exact geometry and texture in all cooling/emission controls',()=>{
 const star=new T.Vector3(...sys.starPos),a=buildLava(T,spec,star),api=a.group.userData.hephaistosLava;
 assert(a.mesh.geometry.index.count>30000);
 const geo=a.mesh.geometry,p=geo.attributes.position.array.slice(),map=a.mesh.material.uniforms.terrain.value;
 for(const [idx,k] of Object.keys(LAYERS).entries()){
  assert(api.setLayer(k));assert.equal(api.layer,k);assert.equal(a.mesh.material.uniforms.layer.value,idx);
  assert.equal(a.mesh.geometry,geo);assert.equal(a.mesh.material.uniforms.terrain.value,map);
 }
 assert(!api.setLayer('arbitrary'));assert(api.setLayer('natural'));
 assert.deepEqual(geo.attributes.position.array,p);
 assert.deepEqual(a.group.position.toArray(),spec.pos);
 assert.equal(a.disposables.length,3);a.disposables.forEach(d=>d.dispose());
});
