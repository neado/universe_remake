import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {ID,SYSTEM,exact,frame,pose,VIEWS,SOURCES,BOUNDARY,LIGHT} from '../../../src/celestial-observers/dys-comet/model.js';
import {buildDysonComet,point} from '../../../src/celestial-observers/dys-comet/globe.js';

const group=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=group.wonders.find(w=>w.id===ID);
const sun=new T.Vector3(...group.starPos), center=new T.Vector3(...spec.pos);
const light=sun.clone().sub(center);
test('only dyson-horizon’s authored comet gets this camera and fictional label',()=>{
  assert(exact(SYSTEM,spec));
  for (const [sys,obj] of [['imperial-core',spec],[SYSTEM,{...spec,id:'dys-comet-x'}],[SYSTEM,{...spec,parentId:ID}],
    [SYSTEM,{...spec,isComet:0}],[SYSTEM,{...spec,procedural:true}],[SYSTEM,undefined]]) {
    assert(!exact(sys,obj));
  }
  for (const system of STAR_SYSTEMS) for (const body of system.wonders??[]) {
    if (!body.isComet || body.id===ID) continue;
    assert(!sampleBodyShowcase(body,.36,{THREE:T,systemId:system.id,starPos:system.starPos}).dysonComet);
  }
  assert.match(spec.kind,/虚构/); assert.match(spec.desc,/虚构/);
  assert.match(BOUNDARY,/81P\/Wild 2/);assert.match(BOUNDARY,/不是实测/);
  assert(SOURCES.some(([,url])=>url.includes('10.1126/science.1097899')));
});
test('moving reference, no clipped centerline or collisions over full track',()=>{
  for (const v of [light,new T.Vector3(0,1,0),new T.Vector3(-1,0,0)]) {
    const q=frame(T,v);
    assert(new T.Vector3(...LIGHT).normalize().applyQuaternion(q).distanceTo(v.clone().normalize())<1e-8);
  }
  const shifted=center.clone().add(new T.Vector3(7,11,31));
  const ctx={THREE:T,systemId:SYSTEM,starPos:group.starPos,wonders:[{id:ID,mesh:{position:shifted}}]};
  for (const [u] of Object.values(VIEWS)) {
    const shot=sampleBodyShowcase(spec,u,ctx);
    const ref=pose(T,shifted,sun.clone().sub(shifted),u);
    assert(shot.dysonComet);
    assert(shot.camWorld.distanceTo(ref.camWorld)<1e-7);
    assert(shot.lookWorld.distanceTo(ref.lookWorld)<1e-7);
    const portrait=pose(T,shifted,sun.clone().sub(shifted),u,.46);
    assert(portrait.camWorld.distanceTo(shifted)>ref.camWorld.distanceTo(shifted));
  }
  for (let i=0;i<=500;i++) {
    const s=pose(T,center,light,i/500);
    assert(s.camWorld.distanceTo(center)>12);
    assert(s.shipWorld.distanceTo(center)>7);
    assert(Math.abs(s.fwdWorld.dot(s.camUpWorld))<.91);
  }
});
test('recessed flat-floor terrain casts local shadows; ejecta are 3D sheets, not screen overlays',()=>{
  const start=performance.now();
  const {group:g,update}=buildDysonComet(T,spec,sun);
  console.log('One-time CPU nucleus assembly (ms)',Math.round(performance.now()-start));
  const {core,plume}=g.userData.dysonComet;
  assert(core.geometry.attributes.position.count>25_000);
  assert(plume.geometry.attributes.position.count>10_000);
  for (const obj of [core,plume]) assert(obj.geometry.attributes.position.array.every(Number.isFinite));
  const shadow=core.material.uniforms.uSunDepth.value;
  const z=shadow.image.data;
  assert(z.includes(0)&&z.some(v=>v>195));
  let disposed=false;
  shadow.addEventListener('dispose',()=>{disposed=true;});
  core.material.dispose();assert(disposed);
  assert(point(-.24,.18,.96)[3]>.93);
  assert(point(-.24,.18,.96)[2]<point(-.58,.04,.82)[2]);
  assert(plume.material.depthTest && !plume.material.depthWrite);
  const next=new T.Vector3(.68,.17,.165).normalize();
  update(12,next);
  assert(new T.Vector3(...LIGHT).normalize().applyQuaternion(g.quaternion).distanceTo(next)<1e-7);
});
test('relative gains on real materials; composite preserves short rock & long dust with unchanged geometry',()=>{
  const {group:g}=buildDysonComet(T,spec,sun);
  const optics=g.userData.dysonComet;
  const {core,plume}=optics;
  const geom=[core.geometry.uuid,plume.geometry.uuid];
  assert.equal(optics.mode,'composite');
  for (const [mode,a,b] of [['short',1,1],['long',10,10],['composite',1,10]]) {
    assert(optics.setMode(mode));assert.equal(optics.mode,mode);
    assert.equal(core.material.uniforms.uDysRockGain.value,a);
    assert.equal(plume.material.uniforms.uDysJetGain.value,b);
    assert.deepEqual([core.geometry.uuid,plume.geometry.uuid],geom);
    assert(core.visible&&plume.visible);
  }
  assert(!optics.setMode('toString')); assert.equal(optics.mode,'composite');
});
