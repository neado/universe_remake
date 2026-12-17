import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { STAR_SYSTEMS } from '../../../src/explore/explore-systems-catalog.js';
import { sampleBodyShowcase } from '../../../src/explore/cinematic-dives.js';
import { ID, SYSTEM, VIEWS, MODE, SOURCES, BOUNDARY, exact, pose, companion, ORBIT } from '../../../src/celestial-observers/bin-belt/model.js';
import { attachTwinTransit, RED, BLUE } from '../../../src/celestial-observers/bin-belt/art.js';

const sys=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=sys.wonders.find(w=>w.id===ID);
function fixture(){
  const group=new T.Group();
  group.rotation.set(...spec.tilt);group.position.set(...spec.pos);
  const stock=new T.InstancedMesh(new T.DodecahedronGeometry(1,1),new T.MeshStandardMaterial(),spec.count);
  group.add(stock);
  const orig=stock.instanceMatrix.array.slice(),mat=stock.material,geo=stock.geometry;
  const resources=attachTwinTransit(T,group,stock);
  return {group,stock,orig,mat,geo,resources,art:group.userData.twinTransit};
}
test('Only registered belt in the Cygnus scene, never a sibling, parent or synthetic selection',()=>{
  for(const s of STAR_SYSTEMS)for(const w of s.wonders)assert.equal(exact(s.id,w),s===sys&&w===spec);
  for(const patch of [{procedural:true},{parentId:'bin-lava'},{isStation:true},{isComet:true},{isAsteroidBelt:false}])
    assert(!exact(SYSTEM,{...spec,...patch}));
  assert(!exact('dyson-horizon',spec));assert.match(BOUNDARY,/虚构/);assert.match(BOUNDARY,/不是真实/);
  assert(SOURCES.some(([,url])=>url.startsWith('https://www.esa.int/')));
  assert(SOURCES.some(([,url])=>url.startsWith('https://science.nasa.gov/')));
  const {group,art}=fixture();
  const body=sampleBodyShowcase(spec,.3,{systemId:SYSTEM,THREE:T,wonders:[{...spec,mesh:group}]});
  assert(body.twinTransit);assert(!art.frame.visible && !art.body);
  const neighbor=sys.wonders.find(w=>w.id==='bin-comet');
  assert(!sampleBodyShowcase(neighbor,.3,{systemId:SYSTEM,THREE:T,wonders:[neighbor]}).twinTransit);
});
test('Belt-local path follows tilt and rotation; the reference epoch recovers both authored emitters',()=>{
  const {group,art}=fixture();group.updateMatrixWorld(true);
  for(const [light,offset] of [[BLUE,[142,-16,48]],[RED,[-186,26,-62]]]){
    const coord=new T.Vector3(...sys.starPos).add(new T.Vector3(...offset));
    const dir=art.frame.worldToLocal(coord).normalize();
    assert(dir.distanceTo(new T.Vector3(...light))<1e-6);
  }
  for(const a of [.48,1.53,2.1]){
    let prev;
    for(let i=0;i<=512;i++){
      const q=pose(T,group,i/512,a);
      const aim=group.worldToLocal(q.lookWorld.clone()),rho=Math.hypot(aim.x,aim.z);
      assert(Math.abs(aim.y)<28 && rho>spec.innerR && rho<spec.outerR);
      assert(Math.abs(q.camUpWorld.dot(q.fwdWorld))<1e-6);
      if(prev)assert(q.camWorld.distanceTo(prev)<17);
      prev=q.camWorld;
    }
  }
  const old=pose(T,group,.43).camWorld;group.rotateY(.31);
  assert(pose(T,group,.43).camWorld.distanceTo(old)>400);
});
test('Ray projection produces two distinct moving footprints; cancel removes occultation, not the solids',()=>{
  const {group,art,stock,orig,geo,mat,resources}=fixture();
  art.ensure();assert.equal(art.ensure(),art);
  const {uTwinMoon,uTwinShadow,uTwinFootprint,uTwinRelief}=art.body.material.uniforms;
  const p=art.body.geometry.attributes.position,shape=p.array.slice(),moon=art.moon.geometry.attributes.position.array.slice();
  const camera=pose(T,group,VIEWS.ridge[0]);
  const projected=[];
  for(const [k,[,,angle]] of Object.entries(MODE)){
    assert(art.setMode(k));
    assert.deepEqual(art.moon.position.toArray(),companion(angle));
    assert(Math.abs(Math.hypot(art.moon.position.x,art.moon.position.z)-ORBIT)<1e-6);
    assert(uTwinMoon.value.equals(art.moon.position));
    assert.equal(uTwinShadow.value,k==='clear'?0:1);
    assert(camera.camWorld.distanceTo(pose(T,group,VIEWS.ridge[0]).camWorld)<1e-7);
    const shadows=[BLUE,RED].map(L=>uTwinMoon.value.z+(-12-uTwinMoon.value.x)*L[2]/L[0]);
    assert(shadows[0]-shadows[1]>4);projected.push(shadows);
  }
  assert(projected[0][0]<projected[1][0]&&projected[1][0]<projected[2][0]);
  assert.deepEqual(projected[1],projected[3]);
  for (const {value:{image}} of [uTwinFootprint,uTwinRelief])for(const j of [0,1]){
    const centers=(image.width/2*image.height+image.width/2)*4+j;
    assert(image.data[centers]>150);assert.equal(image.data[j],0);
  }
  assert(!art.setMode('toString'));assert.equal(art.mode,'clear');
  assert.deepEqual(p.array,shape);assert.deepEqual(art.moon.geometry.attributes.position.array,moon);
  assert.deepEqual(stock.instanceMatrix.array,orig);assert.equal(stock.count,440);
  assert.equal(stock.geometry,geo);assert.equal(stock.material,mat);
  for(const x of resources)x.dispose();
});
test('Every parked view stays clear of both modeled bodies for every orbital choice',()=>{
  const {group,art,resources}=fixture();art.ensure();
  for(const k in MODE){
    assert(art.setMode(k));group.updateMatrixWorld(true);
    const bodies=[art.moon,art.body].map(m=>m.geometry.boundingSphere.clone().applyMatrix4(m.matrixWorld));
    for(const [t] of Object.values(VIEWS))for(const aspect of [.48,.95,1.25,1.53,2.1]){
      const q=pose(T,group,t,aspect);
      for(const body of bodies)assert(body.distanceToPoint(q.shipWorld)>12 && body.distanceToPoint(q.camWorld)>12);
    }
  }
  for(const x of resources)x.dispose();
});

