import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { sampleBodyShowcase } from '../src/explore/cinematic-dives.js';
import { ID, SYSTEM, BOUNDARY, SOURCES, exact, pose, MODE, VIEWS } from '../src/celestial-observers/dys-belt/model.js';
import { attachDustFan } from '../src/celestial-observers/dys-belt/art.js';

const system=STAR_SYSTEMS.find(x=>x.id===SYSTEM),spec=system.wonders.find(x=>x.id===ID);
function fixture(){
 const group=new T.Group();group.rotation.set(...spec.tilt);group.position.set(...spec.pos);
 const stock=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),spec.count);
 group.add(stock);
 const before=stock.instanceMatrix.array.slice(),disposables=attachDustFan(T,group,stock);
 return {group,stock,before,disposables,art:group.userData.dustFan};
}
test('exact registered route; no automatic trigger on synthetic systems, structures, moons or sibling belts',()=>{
 for(const s of STAR_SYSTEMS)for(const w of s.wonders)assert.equal(exact(s.id,w),s===system&&w===spec);
 for(const patch of [{procedural:true},{parentId:'dys-ice'},{isAsteroidBelt:false},{isStation:true},{isComet:true}])
  assert(!exact(SYSTEM,{...spec,...patch}));
 assert(!exact('cygnus-binary',spec));
 const {group,art}=fixture();
 const ctx={systemId:SYSTEM,THREE:T,wonders:[{...spec,mesh:group}]};
 assert(sampleBodyShowcase(spec,.45,ctx).dustFan);
 assert(!sampleBodyShowcase(spec,.45,{...ctx,systemId:'cygnus-binary'}).dustFan);
 assert(!art.frame.visible&&!art.dust&&!art.rock);
 assert.equal(spec.count,480);assert.match(BOUNDARY,/虚构/);assert.match(BOUNDARY,/Scheila/);
 assert(SOURCES.every(([,url])=>url.startsWith('https://science.nasa.gov/')));
});
test('native path stays in the moving annulus; camera up and starboard are well-defined across angles',()=>{
 const {group,stock}=fixture();
 for(const aspect of [.49,1.48,2.1]){
  let prev;
  for(let i=0;i<=512;i++){
   const p=pose(T,group,i/512,aspect);
   const aim=group.worldToLocal(p.lookWorld.clone()),radius=Math.hypot(aim.x,aim.z);
   assert(Math.abs(aim.y)<28 && radius>spec.innerR && radius<spec.outerR);
   assert(Math.abs(p.camUpWorld.dot(p.fwdWorld))<1e-6);
   if(prev)assert(p.camWorld.distanceTo(prev)<20);
   prev=p.camWorld;
  }
 }
 const origin=pose(T,group,VIEWS.plume[0]).camWorld;stock.rotateY(.33);
 assert(origin.distanceTo(pose(T,group,VIEWS.plume[0]).camWorld)>400);
});
test('solid is displaced geometry; two volumetric wings and a narrow spine occupy different depths',()=>{
 const {art,disposables}=fixture();art.ensure();
 const p=art.dust.geometry.attributes.position,k=art.dust.geometry.attributes.scatter;
 assert(art.rock.isMesh&&art.dust.isPoints&&art.rock.geometry.attributes.position.count>50000);
 assert(p.count>20000&&p.count<40000);
 let high=0,low=0,tail=0,top=0,bottom=0,bright=0,faint=0;
 for(let i=0;i<p.count;i++){
  if(k.getX(i)===1){if(p.getX(i)>20)tail++;continue;}
  const y=p.getY(i),z=p.getZ(i);
  if(y>10){high++;top+=z;bright+=k.getZ(i);}
  if(y< -10){low++;bottom+=z;faint+=k.getZ(i);}
 }
 assert(top/high>3&&bottom/low< -3);assert(bright>faint&&faint>0);
 assert(high>2000&&low>2000&&tail>1000);
 assert(!art.dust.material.depthWrite&&art.dust.material.depthTest);
 let released=0;
 for(const o of [art.dust.geometry,art.rock.geometry,art.dust.material,art.rock.material,art.rock.material.uniforms.uDustRockDepth.value])
  o.addEventListener('dispose',()=>released++);
 disposables.forEach(d=>d.dispose());assert.equal(released,5);
});
test('intensity and component changes keep all original rock matrices, camera and grain trajectories fixed',()=>{
 const {group,stock,before,art}=fixture();
 art.ensure();const solid=art.rock.geometry.attributes.position.array.slice(),cloud=art.dust.geometry.attributes.position.array.slice();
 assert.equal(art.ensure(),art);
 const view=pose(T,group,VIEWS.plume[0]),u=art.dust.material.uniforms;
 for(const [key,[,,weight,mask]] of Object.entries(MODE)){
  assert(art.setMode(key));assert.equal(u.uFanLuminosity.value,weight);assert.equal(u.uFanLayer.value,mask);
  assert.deepEqual(art.rock.geometry.attributes.position.array,solid);
  assert.deepEqual(art.dust.geometry.attributes.position.array,cloud);
  assert.deepEqual(stock.instanceMatrix.array,before);
  assert(view.camWorld.distanceTo(pose(T,group,VIEWS.plume[0]).camWorld)<1e-6);
 }
 assert(!art.setMode('__proto__'));assert.equal(art.mode,'spine');
});
