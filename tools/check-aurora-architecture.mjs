import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createExpeditionStation } from '../src/scene/expedition-station.js';
import { createElysanthemSkiff } from '../src/scene/elysanthem-skiff.js';
import { createAuroraField } from '../src/scene/aurora-field.js';
import { createSurvey } from '../src/aurora-survey.js';
import { terrainHeight } from '../src/world-data.js';
import { createParkourCourse } from '../src/scene/aurora-course.js';
import { placePads } from '../src/aurora-motion.js';

function checkModel(root) {
  let meshes = 0, triangles = 0;
  const geometry = new Set();
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    assert(o.matrixWorld.elements.every(Number.isFinite));
    if (!o.isMesh) return;
    meshes++;
    const g=o.geometry;
    triangles+=(g.index?.count ?? g.attributes.position.count)/3;
    if (geometry.has(g)) return;
    geometry.add(g);
    assert(g.attributes.position.array.every(Number.isFinite));
    if(g.attributes.normal) assert(g.attributes.normal.array.every(Number.isFinite));
    if(g.index) assert(g.index.array.every(i=>i<g.attributes.position.count));
  });
  assert(meshes>0);
  return {meshes,triangles};
}

const summary={};
for(const id of ['mars','earth','moon']) {
  const seed='ATLAS-7:'+id;
  const station = createExpeditionStation(seed,terrainHeight);
  const a=station.userData.stationAnchor;
  assert.equal(a.ground,terrainHeight(a.x,a.z,seed));
  const shoes=station.getObjectByName('Recessed footing');
  const blade=station.getObjectByName('Tapered pier');
  const collisions=station.userData.obstacles.filter(o=>o.kind==='station-pier');
  assert(shoes.isInstancedMesh && blade.isInstancedMesh);
  assert.equal(shoes.count,3);
  assert.equal(blade.count,3);
  assert.equal(collisions.length,3);
  for(let instance=0;instance<shoes.count;instance++){
    const matrix=new THREE.Matrix4();
    shoes.getMatrixAt(instance,matrix);
    const foot=shoes.localToWorld(new THREE.Vector3().setFromMatrixPosition(matrix));
    const support=collisions.find(o=>Math.hypot(o.x-foot.x,o.z-foot.z)<1e-5);
    assert(support && support.r>=.79);
    assert(Math.abs(foot.y-terrainHeight(foot.x,foot.z,seed))<1e-5);
    blade.getMatrixAt(instance,matrix);
    assert(matrix.determinant()>0);
    const pos=blade.geometry.attributes.position;
    const center=i=>{
      const v=new THREE.Vector3();
      for(let j=0;j<18;j++) v.add(new THREE.Vector3().fromBufferAttribute(pos,i+j));
      return blade.localToWorld(v.divideScalar(18).applyMatrix4(matrix));
    };
    const root=center(0), top=center(pos.count-18);
    assert(root.y>foot.y && root.y<foot.y+.194);
    assert(Math.hypot(root.x-foot.x,root.z-foot.z)<.1);
    // Upper centre must be inside the ellipsoidal pressure hull.
    blade.parent.worldToLocal(top);
    assert((top.x/5.92)**2+((top.y-3.38)/.67)**2+(top.z/3.57)**2<1);
  }
  assert.equal(station.getObjectByName('Elysanthem crest'),undefined);
  const spans=station.getObjectByName('Twin arc observatory').children
    .flatMap(g=>g.children).filter(o=>o.name.startsWith('Observatory span'));
  assert.equal(spans.length,2);
  assert.notEqual(spans[0].position.y,spans[1].position.y);
  for(const span of spans){
    const p=span.geometry.attributes.position;
    const section=(i)=>new THREE.Vector3().fromBufferAttribute(p,i)
      .distanceTo(new THREE.Vector3().fromBufferAttribute(p,i+8));
    assert(section(0)<section((p.count-18)/2)*.08);
    assert(section(p.count-18)<section((p.count-18)/2)*.08);
  }
  station.userData.update(0,0);
  station.userData.update(.22,1);
  summary[id]=checkModel(station);
}
const seed='ATLAS-7:mars';
const survey=createSurvey({seed},new Set());
const ship=createElysanthemSkiff();
const shipStar=ship.getObjectByName('MultiAxisCrystalCore');
assert.ok(shipStar,'landing ship must keep its original core');
const scene=new THREE.Scene();
const field=createAuroraField(seed,terrainHeight,survey.sites,ship,()=>()=>{},scene);
const relay=field.group.getObjectByName('Aurora split relay');
assert.equal(relay.getObjectByName('Aurora suspended Elysanthem star'),undefined);
assert.equal(relay.children.filter(o=>o.name==='Relay vane').length,2);
const signal=relay.getObjectByName('Relay signal');
const dock=ship.parent;
assert.equal(relay.position.x,survey.sites[3].x);
assert.equal(relay.position.z,survey.sites[3].z);
assert.equal(dock.position.z,survey.sites[0].z);
const player={x:0,z:0,altitude:0,flying:false};
field.update(survey,player,1,.2,false);
summary.field=checkModel(field.group);
const idle=signal.scale.y;
survey.step=4;
field.update(survey,player,2,.2,false);
assert(signal.scale.y>idle*2);
field.update(survey,player,3,.2,true);
const still=signal.scale.y;
field.update(survey,player,4,.2,true);
assert.equal(signal.scale.y,still);
const feet = ship.getObjectByName('LandingGear').children.filter(o=>o.name==='LandingContactPad');
assert.equal(feet.length,3);
const deck = dock.children.filter(o=>o.geometry?.type==='CylinderGeometry');
for (const foot of feet) {
  const p=new THREE.Box3().setFromObject(foot).min;
  const ray=new THREE.Raycaster(new THREE.Vector3(p.x,p.y+.5,p.z),new THREE.Vector3(0,-1,0));
  const surface=ray.intersectObjects(deck,false)[0].point;
  assert(Math.abs(p.y-surface.y)<.001,'foot must rest on the deck');
}
const course=createParkourCourse();
const trial={pads:placePads(()=>0),index:0};
course.update(trial,.2,{x:-5,z:0},0,new THREE.Vector3(-3,5,4),false);
assert(course.group.visible && course.group.children[6].visible);
summary.course=checkModel(course.group);
const {x,y,z}=trial.pads[0];
course.update(trial,.2,{x,z},y,new THREE.Vector3(x,4,z+6),true);
assert(course.group.children[0].visible && !course.group.children[6].visible);
trial.index=6;
course.update(trial,.4,{x,z},y,new THREE.Vector3(x,4,z+6),true);
assert(!course.group.children[6].visible);
console.log(JSON.stringify({status:'PASS',summary,shipFeet:feet.length,originalSkiff:true}));
