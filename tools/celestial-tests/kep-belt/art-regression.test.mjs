import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { ID,SYSTEM,makeFamily } from '../../../src/celestial-observers/kep-belt/model.mjs';
import {attachFamily,flightPose} from '../../../src/celestial-observers/kep-belt/native.mjs';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
const target=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=target.wonders.find(w=>w.id===ID);
function fixture(){
  const body=new T.Group(),canonical=new T.InstancedMesh(new T.IcosahedronGeometry(),new T.MeshBasicMaterial(),420);
  body.position.fromArray(spec.pos);body.rotation.set(...spec.tilt);body.add(canonical);body.userData.rockInst=canonical;
  const o=attachFamily(SYSTEM,spec,body);body.updateMatrixWorld(true);
  return {body,o,r:body.getObjectByName('kep-belt:collision-family'),hero:body.getObjectByName('kep:parent-keel')};
}
function poseAt(body,t,aspect){
  const p=flightPose(spec,t,{THREE:T,systemId:SYSTEM,wonders:[{id:ID,mesh:body}],aspect});
  const c=new T.PerspectiveCamera(40,aspect,.1,10000);c.position.copy(p.camWorld);c.up.copy(p.camUpWorld);c.lookAt(p.lookWorld);c.updateMatrixWorld(true);
  return {p,c};
}
test('asymmetric eight-knot fan, physical depth planes and mineral albedos are present in the drawn objects',tc=>{
  const f=makeFamily(),{o,hero,r}=fixture();
  const pop=Array(8).fill(0),sheets=new Set();
  for(const n of f.fine){pop[n.knot]++;sheets.add(Math.floor(n.p[2]/9));}
  assert.ok(Math.min(...pop)>=4&&Math.max(...pop)>2.4*Math.min(...pop),'asymmetric populated knots, not ranks');
  assert.ok(sheets.size>=5);assert.ok(f.fine.some((v,i,a)=>i>0&&v.p[0]<a[i-1].p[0]-30));
  const color=hero.geometry.attributes.color,lum=[];
  for(let i=0;i<color.count;i+=3)lum.push(.2126*color.getX(i)+.7152*color.getY(i)+.0722*color.getZ(i));
  lum.sort((a,b)=>a-b);const ratio=lum[Math.floor(.94*lum.length)]/lum[Math.floor(.10*lum.length)];
  assert.ok(ratio>3,'true mineral contrast on the mesh');
  const t=hero.material.map;assert.equal(t,hero.material.bumpMap);assert.equal(t.image.width,128);assert.equal(t.image.height,128);
  assert.ok(new Set(t.image.data.filter((v,i)=>i%4===0)).size>45);assert.ok(hero.material.bumpScale>0);
  let dispose=0;t.addEventListener('dispose',()=>dispose++);o.dispose();o.dispose();assert.equal(dispose,1);
  tc.diagnostic('fine knot populations '+pop.join('/')+'; '+sheets.size+' depth bins; facet albedo P94:P10 '+ratio.toFixed(2));
});
test('native 40-degree framing retains full hero, both cluster planes, and a separate lower ship silhouette',tc=>{
  const {body,o,hero}=fixture(),pos=hero.geometry.attributes.position;
  let minExtent=Infinity,maxExtent=0,maxEdge=0,minClusters=100,spacing=Infinity;
  for(const aspect of [21/9,16/9,4/3,1,390/844])for(const t of [0,.2,.34,.46,.58,.73,1]){
    const {p,c}=poseAt(body,t,aspect);assert.equal(p.fov,40);
    const box=new T.Box2(),point=new T.Vector3();
    for(let i=0;i<pos.count;i+=3){
      for(let k=0;k<3;k++){point.fromBufferAttribute(pos,i+k).applyMatrix4(hero.matrixWorld).project(c);box.expandByPoint(new T.Vector2(point.x,point.y));}
    }
    const span=box.max.x-box.min.x;
    minExtent=Math.min(minExtent,span);maxExtent=Math.max(maxExtent,span);
    maxEdge=Math.max(maxEdge,...[box.min.x,box.max.x,box.min.y,box.max.y].map(Math.abs));
    assert.ok(box.min.x>-.99&&box.max.x<.99&&box.min.y>-.90&&box.max.y<.90,'entire fractured profile '+JSON.stringify({aspect,t,box}));
    const f=makeFamily().fine;const local=body.getObjectByName('kep-belt:collision-family');
    const inFrame=f.filter(n=>{point.fromArray(n.p).applyMatrix4(local.matrixWorld).project(c);return Math.abs(point.x)<.95&&Math.abs(point.y)<.92});
    minClusters=Math.min(minClusters,new Set(inFrame.map(k=>k.knot)).size);
    const ship=p.shipWorld.clone().project(c);
    spacing=Math.min(spacing,box.min.y-ship.y);
  }
  o.dispose();assert.ok(minClusters>=7,'at least 7 distinct clumps remain in frame even in portrait');
  assert.ok(spacing>.11,'ship stays below the hero');assert.ok(minExtent>.18&&maxExtent<1.1);
  tc.diagnostic('35 FOV-40 poses: horizontal profile NDC span '+minExtent.toFixed(3)+'..'+maxExtent.toFixed(3)+', max edge '+maxEdge.toFixed(3)+', min visible knots '+minClusters+', min vertical ship-centre separation '+spacing.toFixed(3));
});
test('exposed fracture receives the actual Kepler directional key at arrival; real triangle/draw budget',tc=>{
  const {body,o,r,hero}=fixture();
  const light=new T.Vector3(...target.keyLightPos).normalize(),normalMat=new T.Matrix3().getNormalMatrix(hero.matrixWorld);
  const n=hero.geometry.attributes.normal,p=hero.geometry.attributes.position;
  const {c}=poseAt(body,0,16/9);const cameraDir=c.position.clone().sub(hero.getWorldPosition(new T.Vector3())).normalize();
  let lit=0,facing=0;
  for(let i=0;i<n.count;i+=3){
    const v=new T.Vector3().fromBufferAttribute(n,i).applyNormalMatrix(normalMat);
    const a=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(hero.matrixWorld);
    const b=new T.Vector3().fromBufferAttribute(p,i+1).applyMatrix4(hero.matrixWorld);
    const d=new T.Vector3().fromBufferAttribute(p,i+2).applyMatrix4(hero.matrixWorld);
    const area=b.sub(a).cross(d.sub(a)).length()*.5*Math.max(0,v.dot(cameraDir));
    facing+=area;lit+=area*Math.max(0,v.dot(light));
  }
  assert.ok(lit/facing>.40,'visible key-light exposure '+lit/facing);
  const budget=[];
  for(const mode of [0,1]){o.setMode(mode);let calls=0,triangles=0;
    r.traverseVisible(m=>{if(!m.isMesh)return;calls++;assert.equal(m.material.transparent,false);assert.equal(m.material.depthWrite,true);
      triangles+=(m.geometry.attributes.position.count/3)*(m.isInstancedMesh?m.count:1);});
    assert.equal(calls,4);assert.ok(triangles<=23000);budget.push(triangles);}
  o.dispose();
  tc.diagnostic('projected-area weighted key cosine '+(lit/facing).toFixed(3)+'; coarse/fine submitted triangles '+budget.join('/')+'; four depth-writing draws, zero transparent target layers');
});
