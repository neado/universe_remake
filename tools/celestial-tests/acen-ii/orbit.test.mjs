import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ACEN_II_REGIONS as sites, isTolimanIITarget, createTolimanIIGlobe,
        createTolimanIIObservation} from '../../../src/celestial-observers/acen-ii/observer.mjs';

const target = {isMoon:true, id:'acen-ii', parentId:'alpha-cen-ab',
                systemId:'alpha-centauri', route:'atlas-orbit:acen-ii'};
test('exact game identity; no planet, route, procedural or sibling fallback',()=>{
  assert.ok(isTolimanIITarget(target));
  assert.ok(isTolimanIITarget({...target,body:{...target}}));
  for (const conflict of [{isMoon:false},{isStar:true},{id:'acen-iii'},
    {parentId:'proxima-c'},{systemId:'sol'},{procedural:true},{route:'telescope:acen-ii'}]) {
    assert.equal(isTolimanIITarget({...target,...conflict}), false);
    assert.equal(isTolimanIITarget({...target,body:{...target,...conflict}}), false);
  }
});

test('independent sessions, actual four sample pairs, duplicates, miss, closure',()=>{
  const session=createTolimanIIObservation();
  assert.equal(session.record([0,-1,0]),null);
  assert.throws(()=>session.record([0,0,0]));
  assert.throws(()=>session.record([0,1,NaN]));
  assert.throws(()=>session.setMode('enhance'));
  const huge=sites[0].normal.map(x=>x*Number.MAX_VALUE);
  assert.equal(session.inspect(huge),sites[0]);
  for (const [i,m] of [[0,'natural'],[0,'relief'],[1,'natural'],[2,'survey']]) {
    assert.equal(session.snapshot().complete,false);
    session.setMode(m);
    assert.equal(session.record(sites[i].normal),session.record(sites[i].normal));
  }
  assert.equal(session.snapshot().records.length,4);
  assert.equal(session.snapshot().complete,true);
  assert.match(session.guidance(),/4\/4/);
  session.close();
  assert.throws(()=>session.record(sites[1].normal));
  const next=createTolimanIIObservation();
  assert.deepEqual(next.snapshot(),{mode:'natural',closed:false,records:[],complete:false});
});

const R=580;
function parked({width=1280,height=800,third=false}={}) {
  const mesh=createTolimanIIGlobe(T,R);
  const group=new T.Group();group.add(mesh);
  mesh.position.set(0,-1.11*R,-Math.sqrt(1.44**2-1.11**2)*R);
  mesh.rotation.set(.18,.45,-.14);
  const camera=new T.PerspectiveCamera(third?58:74,width/height,.22,28000);
  camera.position.set(0,third?3.6:1.05,third?14.2:-.9);
  camera.rotation.x=third?-.17:-.06;
  camera.updateMatrixWorld();
  mesh.updateWorldMatrix(true,false);
  const canvas={getBoundingClientRect:()=>({left:0,top:0,width,height}),
    ownerDocument:{elementFromPoint:(x,y)=>x<Math.min(width-12,623)&&y>height-295&&y<height-102?null:canvas}};
  return {mesh,camera,canvas};
}

test('airless body: displaced basin, finite positions, live mode uniform, disposal',()=>{
  const {mesh}=parked();
  const {position,normal}=mesh.geometry.attributes;
  const n=new T.Vector3(),p=new T.Vector3(),basin=new T.Vector3(...sites[1].normal);
  let low=Infinity,high=0,bottom=Infinity,wall=0;
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    n.fromBufferAttribute(normal,i);
    const r=p.length()/R;assert.ok(Number.isFinite(r));
    const d=n.distanceTo(basin)/.177;
    if(d<.6)bottom=Math.min(bottom,r);if(d>.94&&d<1.06)wall=Math.max(wall,r);
    low=Math.min(low,r);high=Math.max(high,r);
  }
  assert.ok(low>.98&&high<1.02&&wall>bottom+.012);
  assert.equal(mesh.material.uniforms.uMode.value,0);
  for(const [i,mode] of ['natural','relief','survey'].entries()) {
    mesh.userData.setTolimanIIMode(mode);
    assert.equal(mesh.material.uniforms.uMode.value,i);
  }
  assert.throws(()=>mesh.userData.setTolimanIIMode('off'));
  mesh.geometry.dispose();mesh.material.dispose();
});

test('old eye-normal fell below viewport; new aim survives actual displaced raycast, turn & scale',()=>{
  for(const third of [false,true]) for(const width of [1280,960,390]) {
    const {mesh,camera,canvas}=parked({third,width});
    const eye=camera.position.clone().sub(mesh.position).normalize();
    assert.ok(mesh.position.clone().addScaledVector(eye,R).project(camera).y < -1);
    const saved=camera.matrixWorld.clone();mesh.parent.scale.setScalar(1.04);
    for(const region of sites) {
      const hit=mesh.userData.alignTolimanIISite(camera,canvas,region);
      assert.ok(hit,'visible footprint for '+region.id+' @ '+width);
      assert.ok(canvas.ownerDocument.elementFromPoint(width*hit.x,800*hit.y));
      const r=new T.Raycaster();
      r.setFromCamera(new T.Vector2(2*hit.x-1,1-2*hit.y),camera);
      const world=r.intersectObject(mesh,false)[0].point;
      const v=mesh.worldToLocal(world.clone()).normalize().toArray();
      assert.equal(createTolimanIIObservation().record(v).id,region.id);
      assert.ok(camera.matrixWorld.equals(saved));
    }
    mesh.geometry.dispose();mesh.material.dispose();
  }
});
test('blocked viewport or camera looking away cannot rotate or record the moon',()=>{
  const {mesh,camera,canvas}=parked();
  const q=mesh.quaternion.clone();
  camera.rotation.y=Math.PI;
  assert.equal(mesh.userData.alignTolimanIISite(camera,canvas,sites[0]),null);
  camera.rotation.y=0;
  canvas.ownerDocument.elementFromPoint=()=>null;
  assert.equal(mesh.userData.alignTolimanIISite(camera,canvas,sites[0]),null);
  assert.ok(mesh.quaternion.equals(q));
  mesh.geometry.dispose();mesh.material.dispose();
});
