import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { releaseDormantHomeportAurora, updateSkyLayer } from './sky-navigation.js';
import { skyFrame } from './sky-pass.js';

const star=[-980,140,-1080];
const make=(id='imp-ecum')=>({spec:{id,radius:400,planetType:'ecumenopolis'},mesh:new T.Group()});
const start=()=>({currentSystemId:'imperial-core',camera:{position:new T.Vector3()},shipPos:new T.Vector3(),
  wonderMeshes:[make()], clock:{elapsedTime:2}, skyLayer:null, skyPass:null, homeportArrival:{curve:{},started:true}});
const pose=(s,x)=>{s.shipPos.set(x,0,0);s.camera.position.copy(s.shipPos);};
const sync=s=>updateSkyLayer(s,star,true);
const observe=layer=>{
  const stats={geometries:0,materials:0};
  layer.root.traverse(o=>{
    o.geometry?.addEventListener('dispose',()=>stats.geometries++);
    o.material?.addEventListener('dispose',()=>stats.materials++);
  });
  return stats;
};

test('guided route keeps one invisible aurora and reuses its exact material/buffers at the native range',()=>{
  const s=start();
  sync(s);
  const layer=s.skyLayer, plane=layer.root.children[0], {geometry,material}=plane;
  const stats=observe(layer);
  const exact=400*6.5+15;
  assert.equal(s.wonderMeshes[0].mesh.children.length,1);
  assert.equal(layer.root.children.length,1);
  assert.equal(material.uniforms.surge.value,0);
  assert.equal(material.uniforms.t.value,2);
  pose(s,exact);
  sync(s);
  assert(layer.root.visible);
  pose(s,exact+1);
  for(let i=0;i<30;i++)sync(s);
  assert(!layer.root.visible && layer.guidedDormant);
  assert.equal(s.skyLayer,layer);
  let drawn=0;
  s.wonderMeshes[0].mesh.traverseVisible(o=>{if(o.isMesh)drawn++;});
  assert.equal(drawn,0);
  s.clock.elapsedTime=16;
  s.wonderMeshes[0].mesh.position.x=5;
  pose(s,exact);
  sync(s);
  assert(layer.root.visible && !layer.guidedDormant);
  assert.equal(s.skyLayer,layer);
  assert.equal(plane.geometry,geometry);
  assert.equal(plane.material,material);
  assert.deepEqual(stats,{geometries:0,materials:0});
  assert.equal(plane.material.uniforms.t.value,16);
  const wanted=skyFrame(s.wonderMeshes[0],star);
  assert(layer.root.quaternion.angleTo(wanted)<1e-7);
  assert.equal(material.uniforms.surge.value,0);
  assert.equal(s.wonderMeshes[0].mesh.children.length,1);
});

test('waiting cache is released once on cancellation, docking, visit, context loss, leaving or suspended session',()=>{
  const exits=[
    s=>{ releaseDormantHomeportAurora(s); s.homeportArrival=null; },
    s=>{ s.dockedAtPort=true; }, s=>{ s.homeportArrival.visit={}; },
    s=>{ s._webglContextLost=true;releaseDormantHomeportAurora(s); },
    s=>{ s.currentSystemId='other'; }, s=>{ s.sessionSuspended=true; },
    s=>{ s.homeportCityFailed=true; }, s=>{ s.homeportArrival=null; },
  ];
  for(const exit of exits){
    const s=start();sync(s);
    const layer=s.skyLayer,stats=observe(layer);pose(s,5000);sync(s);
    assert(layer.guidedDormant);
    exit(s);sync(s);releaseDormantHomeportAurora(s);
    assert.equal(s.skyLayer,null);
    assert.equal(s.wonderMeshes[0].mesh.children.length,0);
    assert.deepEqual(stats,{geometries:1,materials:1});
  }
});

test('cancellation cleanup never disposes an already visible effect; other worlds and direct routes keep eager cleanup',()=>{
  const active=start();sync(active);const layer=active.skyLayer,stats=observe(layer);
  releaseDormantHomeportAurora(active);
  assert.equal(active.skyLayer,layer);
  assert.deepEqual(stats,{geometries:0,materials:0});
  const cases=[
    s=>{s.wonderMeshes=[make('demo-world')];},s=>{s.homeportArrival.direct=true;},
    s=>{s.homeportArrival=null;},s=>{s.currentSystemId='other';},
  ];
  for(const set of cases){
    const s=start();set(s);sync(s);const old=s.skyLayer;
    assert(old && old.root.visible);
    pose(s,5000);sync(s);
    assert.equal(s.skyLayer,null);
    assert(!old.root.parent);
  }
});

test('a dormant aurora does not bias the prior target score or accumulate beside another active one',()=>{
  const s=start();
  sync(s);
  const dormant=s.skyLayer;
  const stats=observe(dormant);
  pose(s,5000);
  sync(s);
  const other=make('demo-world');
  other.mesh.position.set(1,0,0);
  s.wonderMeshes.push(other);
  pose(s,35); // 35 vs 34; a stale 0.92 bonus would wrongly keep the old target.
  sync(s);
  assert.equal(s.skyLayer.item,other);
  assert.deepEqual(stats,{geometries:1,materials:1});
  assert(!dormant.root.parent);
  assert.equal(other.mesh.children.length,1);
});

test('native context, stop, lock and visit paths explicitly retire dormant resources; system change already disposes the layer',()=>{
  const src=readFileSync(new URL('./explore-scene.js',import.meta.url),'utf8');
  assert.match(src,/this\._webglContextLost = true;\s+releaseDormantHomeportAurora\(this\)/);
  assert.match(src,/stopHomeportArrival\(\) \{[^}]*releaseDormantHomeportAurora\(this\)/);
  assert.match(src,/this\.dockedPortId = this\.carrierAtBerth \? null : port;\s+releaseDormantHomeportAurora\(this\)/);
  assert.match(src,/disembarkHomeport\([^)]*\) \{[^}]*releaseDormantHomeportAurora\(this\)/);
  assert.match(src,/endPass\(this\);\s+this\.skyLayer\?\.dispose\(\);\s+this\.skyLayer = null/);
  assert.match(src,/skyEffect: this\.skyLayer\?\.guidedDormant \? null/);
});
