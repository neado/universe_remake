import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as T from 'three';
import { buildPortCityBatches } from './orbital-port-city.js';
import { createHomeportApproach } from './homeport-approach.js';

// Real city geometry and route camera; canvas pixels aren't needed for
// submitting mesh bounds. This check is not a renderer or a frame timer.
function build(buildBatches) {
  const oldDocument=globalThis.document;
  const nothing=()=>{};
  const ctx=new Proxy({}, {get(t,k) {return t[k] ?? (/Gradient$/.test(k) ? () => ({addColorStop:nothing}) : nothing);}});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try {
    const ring=new T.Group();
    // Use a translated, oblique ring rather than a specially aligned camera.
    ring.position.set(-2150,140,-320);
    ring.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(.38,.16,-.91).normalize());
    const gen=buildBatches({THREE:T,ringRoot:ring,animatedObjects:[]});
    let step;
    do {step=gen.next();} while (!step.done);
    ring.updateMatrixWorld(true);
    return {ring,lod:step.value};
  } finally {globalThis.document=oldDocument;}
}

const candidate=build(buildPortCityBatches);
const probe=createHomeportApproach();
const view=new T.PerspectiveCamera(50,1,.35,55000), proj=new T.Matrix4(), sphere=new T.Sphere(), local=new T.Matrix4();
const frustum=new T.Frustum();
function count(city, time, aspect, conservative=false) {
  const {ring,lod}=city;
  const pose=probe.sample(time,aspect);
  view.aspect=aspect;view.fov=pose.fov;
  view.position.copy(pose.eye).applyMatrix4(ring.matrixWorld);
  view.up.copy(pose.up).transformDirection(ring.matrixWorld);
  view.lookAt(pose.aim.clone().applyMatrix4(ring.matrixWorld));
  view.updateProjectionMatrix();view.updateMatrixWorld();
  frustum.setFromProjectionMatrix(proj.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
  const d=Math.hypot(Math.abs(Math.hypot(pose.eye.x,pose.eye.z)-1390),Math.max(0,Math.abs(pose.eye.y)-140));
  const {tier}=lod.updateLod(d);
  let calls=0, triangles=0, checked=0;
  ring.traverseVisible(mesh=>{
    if(!mesh.isMesh || !mesh.material.visible) return;
    if(mesh.frustumCulled && !frustum.intersectsObject(mesh)) {
      if(conservative && mesh.isInstancedMesh && mesh.parent===lod.microGroup) {
        mesh.geometry.computeBoundingSphere();
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,local);
          sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(local).applyMatrix4(mesh.matrixWorld);
          assert(!frustum.intersectsSphere(sphere), 'batch dropped a potentially visible building');
          checked++;
        }
      }
      return;
    }
    calls++;
    triangles += (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count)/3*(mesh.count ?? 1);
  });
  return {tier,calls,triangles,checked};
}

const fixture=[3.2,14.5,19,21.3,23.5,26,31];
test('real camera: same outer budgets; district avoids at least 21% triangle submissions with bounded extra draw calls',()=>{
  const stats=fixture.map(t=>count(candidate,t,5/3,true));
  const untouched=stats.slice(0,2).map(({tier,calls,triangles})=>[tier,calls,triangles]);
  assert.deepEqual(untouched,[['macro',0,0],['meso',46,448988]]);
  const before=[2887380,2887380,2887380,2886708,2884020];
  const referenceCalls=[70,70,70,68,60];
  stats.slice(2).forEach((after,i)=>{
    assert.equal(after.tier,'micro');
    assert(after.triangles<before[i]*(i<3 ? .75 : .79));
    assert(after.calls<=referenceCalls[i]+44);
    assert(after.checked>0);
  });
  console.log('city submission counts:',JSON.stringify(stats));
});

test('swept desktop and narrow camera views keep culling bounds conservative',()=>{
  let checked=0;
  for(const aspect of [.55,5/3,2.1])
    for(let time=16;time<=31;time+=.25)
      checked+=count(candidate,time,aspect,true).checked;
  assert(checked>100000);
});

function hashBytes(a) {
  return createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
}
function appearance(city) {
  const placement=[];
  const colors=new T.Color();const mats=new T.Matrix4();
  const layers=[city.lod.mesoGroup,city.lod.microGroup];
  for(const layer of layers) {
    for(const obj of layer.children) {
      if(!obj.isInstancedMesh) continue;
      const geo=obj.geometry;
      const material=obj.material;
      const offsets=hashBytes(geo.attributes.position.array);
      const normal=geo.attributes.normal ? hashBytes(geo.attributes.normal.array) : '';
      const iv=geo.index ? hashBytes(geo.index.array) : '';
      const uv=geo.attributes.uv ? hashBytes(geo.attributes.uv.array) : '';
      const mesh=[layer.name,offsets,normal,iv,uv,material.type,material.color.getHex(),material.roughness,material.transparent];
      for(let i=0;i<obj.count;i++) {
        obj.getMatrixAt(i,mats);
        if(obj.instanceColor) obj.getColorAt(i,colors);
        placement.push(JSON.stringify([mesh,mats.elements,obj.instanceColor?colors.toArray():null]));
      }
    }
  }
  return placement.sort();
}

// Optional exact-code A/B: pass an immutable original module copied beside
// orbital-port-city.js so it resolves the same art and Three dependencies.
if(process.env.ATLAS_CITY_BASELINE) {
  const original=await import(pathToFileURL(resolve(process.env.ATLAS_CITY_BASELINE)).href);
  const base=build(original.buildPortCityBatches);
  test('exact pinned A/B keeps all city instance geometry, positions and colours',()=>{
    const before=appearance(base), after=appearance(candidate);
    assert(before.length>3000);
    assert.equal(after.length,before.length);
    assert.equal(createHash('sha256').update(after.join('\n')).digest('hex'),
      createHash('sha256').update(before.join('\n')).digest('hex'));
    for(const aspect of [.55,5/3,2.1]){
      const delta=fixture.map(time=>[time,count(base,time,aspect),count(candidate,time,aspect)]);
      assert(delta.every(([_t,a,b])=>b.triangles<=a.triangles && a.tier===b.tier));
      console.log('exact comparison:',JSON.stringify({aspect,instances:after.length,delta}));
    }
  });
}
