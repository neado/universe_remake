import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,VIEWS,MODE,SOURCES,BOUNDARY,exact,pose} from '../../../src/celestial-observers/bh-outer-belt/model.js';
import {attachOuterShape} from '../../../src/celestial-observers/bh-outer-belt/art.js';
const sys=STAR_SYSTEMS.find(x=>x.id===SYSTEM),spec=sys.wonders.find(w=>w.id===ID);
const group=new T.Group();group.position.set(...spec.pos);group.rotation.set(...spec.tilt);
const stock=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),spec.count);
group.add(stock);
const start=stock.instanceMatrix.array.slice(),mat=stock.material,geom=stock.geometry;
const resources=attachOuterShape(T,group,stock,spec);
const art=group.userData.outerShape;
test('only exact Explore ID + system; observation is not a dark-matter or tidal claim',()=>{
 for(const s of STAR_SYSTEMS)for(const w of s.wonders)assert.equal(exact(s.id,w),s===sys&&w===spec);
 for(const patch of [{procedural:true},{parentId:'bh-belt'},{isStation:true},{isAsteroidBelt:false}])assert(!exact(SYSTEM,{...spec,...patch}));
 assert(!exact('imperial-core',spec));
 assert.equal(SOURCES.length,3);assert.match(BOUNDARY,/虚构/);assert.match(BOUNDARY,/不是实测/);assert.match(BOUNDARY,/暗物质探测或黑洞潮汐证据/);
 const other=sys.wonders.find(w=>w.id==='bh-belt');
 assert.equal(sampleBodyShowcase(other,.3,{systemId:SYSTEM,THREE:T,wonders:[other]}).outerShape,undefined);
 assert(sampleBodyShowcase(spec,.3,{systemId:SYSTEM,THREE:T,wonders:[{...spec,mesh:group}]}).outerShape);
});
test('live world transform, smooth track and physical stock belt clearance at three aspect ratios',()=>{
 for(const a of [.48,1.53,2.1]){
  let prev;
  for(let i=0;i<=512;i++){
   const q=pose(T,group,i/512,a);
   assert(group.worldToLocal(q.camWorld.clone()).y>57);
   assert(group.worldToLocal(q.shipWorld.clone()).y>51);
   assert(Math.abs(q.camUpWorld.dot(q.fwdWorld))<.94);
   if(prev)assert(q.camWorld.distanceTo(prev)<17);
   prev=q.camWorld;
  }
 }
 const old=pose(T,group,.43).camWorld;group.rotateY(.31);
 assert(pose(T,group,.43).camWorld.distanceTo(old)>400);
});
test('rotation, not editing scale or moving the camera, explains the projected widths',()=>{
 const geometry=art.body.geometry,p=geometry.attributes.position,vertex=new T.Vector3();
 const points=p.array.slice(),camera=new T.PerspectiveCamera(),aspect=1.53;
 const entering=pose(T,group,VIEWS.broad[0],aspect);
 const widths=[];
 for(const mode of Object.keys(MODE)){
  assert(art.setMode(mode));group.updateMatrixWorld(true);
  const q=pose(T,group,VIEWS.broad[0],aspect);
  assert(q.camWorld.distanceTo(entering.camWorld)<1e-5);
  camera.fov=q.fov;camera.aspect=aspect;camera.up.copy(q.camUpWorld);camera.position.copy(q.camWorld);
  camera.updateProjectionMatrix();camera.lookAt(q.lookWorld);camera.updateMatrixWorld(true);
  const v=new T.Box3();
  for(let i=0;i<p.count;i++)v.expandByPoint(vertex.fromBufferAttribute(p,i).applyMatrix4(art.body.matrixWorld).project(camera));
  assert(v.min.x>-.95&&v.max.x<.95&&v.min.y>-.96&&v.max.y<.96,JSON.stringify(v));
  widths.push((v.max.x-v.min.x)/2);
 }
 assert(widths[0]>.65&&widths[0]>widths[1]&&widths[1]>widths[2]&&widths[2]<widths[0]*.70,JSON.stringify(widths));
 assert(!art.setMode('toString'));assert.equal(art.mode,'end');
 assert.deepEqual(p.array,points);
 assert.deepEqual(stock.instanceMatrix.array,start);assert.equal(stock.count,380);
 assert.equal(stock.material,mat);assert.equal(stock.geometry,geom);
 for(const obj of resources)assert.equal(typeof obj.dispose,'function');
});
