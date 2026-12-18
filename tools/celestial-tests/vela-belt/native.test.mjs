import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import{createNativeEffect,flamePoint}from '../../../src/celestial-observers/vela-belt/native.mjs';import{renderHeldVela}from '../../../src/celestial-observers/vela-belt/hold.mjs';
const args=()=>{const body=new T.Group();body.userData.rockInst=new T.InstancedMesh(new T.IcosahedronGeometry(),new T.MeshBasicMaterial(),440);body.add(body.userData.rockInst);return {body,id:'vela-belt',systemId:'vela-pulsar',route:'deep-approach:vela-belt',radius:850}};
test('two line responses switch separate meshes but never stock stones',()=>{const x=args(),s=createNativeEffect(x),f=x.body.children[1];assert.equal(s.getReadout().band,'Hα');assert.equal(f.children.length,2);assert.deepEqual(f.children.map(v=>v.visible),[true,false]);assert.equal(s.toggle().band,'O III');assert.deepEqual(f.children.map(v=>v.visible),[false,true]);assert.equal(s.setMode(8),null);assert.equal(s.toggle().mode,0);assert(!createNativeEffect(x));s.dispose();s.dispose();assert.deepEqual(x.body.children,[x.body.userData.rockInst]);assert.equal(s.getReadout(),null);});
test('surfaces are independently located in depth; scope rejects wrong system, target or route',()=>{for(const a of [.12,.56,1,1.45])assert.notDeepEqual(flamePoint(a,0,1,0),flamePoint(a,0,1,1));const x=args();for(const k of ['id','systemId','route'])assert.equal(createNativeEffect({...x,[k]:'elsewhere'}),null);});
test('a held transform still redraws the real scene; no effect outside target',()=>{let n=0;const d={active:true,paused:true,bodyId:'vela-belt',systemId:'vela-pulsar',u:.3},s={wonderDive:d,nativeObservationHold:{dive:d},currentSystemId:d.systemId,warpState:'idle',clock:{elapsedTime:5,getDelta(){this.elapsedTime+=.3;}},renderSnapshotFrame(){n++;return true;}};assert.equal(renderHeldVela(s),false);assert.equal(renderHeldVela(s),true);assert.equal(s.clock.elapsedTime,5);d.bodyId='vela-toxic';assert.equal(renderHeldVela(s),false);assert.equal(n,1);});
test('broken shock fans have different filament counts/positions and line exposure is scoped',()=>{
 const x=args(),star=new T.Group(),m=new T.ShaderMaterial({fragmentShader:'float coreBeam;void main(){gl_FragColor=vec4(col, clamp(a, 0.0, 0.85));}'}),jet=new T.Mesh(new T.ConeGeometry(),m);star.add(jet);
 const s=createNativeEffect({...x,pulsar:star}),h=s.getReadout().strands,o=s.toggle().strands;assert(h>o&&o>40);
 assert.notEqual(jet.material,m);assert.match(jet.material.fragmentShader,/0\.088/);s.dispose();assert.equal(jet.material,m);
});
test('returning to H-alpha retains the same geometry and beam material until leaving',()=>{
 const x=args(),star=new T.Group(),base=new T.ShaderMaterial({fragmentShader:'float coreBeam;void main(){gl_FragColor=vec4(col, clamp(a, 0.0, 0.85));}'}),jet=new T.Mesh(new T.ConeGeometry(),base);
 star.add(jet);const effect=createNativeEffect({...x,pulsar:star});
 const group=x.body.children[1],geometries=group.children.map(v=>v.geometry),materials=group.children.map(v=>v.material),beam=jet.material;
 let freed=0;for(const resource of [...geometries,...materials,beam])resource.addEventListener('dispose',()=>freed++);
 for(let i=0;i<3;++i){
  assert.equal(effect.toggle().band,'O III');assert.equal(effect.resetDefault().band,'Hα');
  assert.equal(x.body.children[1],group);assert.equal(jet.material,beam);assert.equal(freed,0);
  assert.deepEqual(group.children.map(v=>v.geometry),geometries);
  assert.deepEqual(group.children.map(v=>v.visible),[true,false]);
 }
 effect.dispose();effect.dispose();assert.equal(freed,5);assert.equal(jet.material,base);
 assert.deepEqual(x.body.children,[x.body.userData.rockInst]);const next=createNativeEffect({...x,pulsar:star});assert.equal(next.getReadout().band,'Hα');next.dispose();
});
