import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {SYSTEM,ID,ROUTE,exact,pose,VIEWS,MODES,depthAt,singleScatter,OUTER} from '../../../src/celestial-observers/car-gas/model.js';
import {buildCarinaGas} from '../../../src/celestial-observers/car-gas/globe.js';

const spec={id:ID,planetType:'gas',ring:true,ringTilt:[-Math.PI*.435,.04,.42,'ZXY'],radius:34,pos:[1760,22,-1580]};
const center=new T.Vector3(...spec.pos),star=new T.Vector3(0,16,-260),sun=star.clone().sub(center);

test('exact authored fictional planet, not either child, a generated alias or a different route',()=>{
 assert.ok(exact(SYSTEM,spec));assert.ok(exact(SYSTEM,{...spec,route:ROUTE}));
 for(const y of [{id:'car-rock-moon',parentId:ID},{id:'car-ice-moon',parentId:ID},{id:'imp-gas'},{ring:false},
  {procedural:true},{planetType:'iceGiant'},{isStarAnchor:true},{route:'atlas-orbit:'+ID}])
  assert.equal(exact(SYSTEM,{...spec,...y}),false,JSON.stringify(y));
 assert.equal(exact('imperial-core',spec),false);
});

test('same slab: dense reflects more, thin transmits/scatters more, the fixed gap does neither',()=>{
 const dense=depthAt(.39),thin=depthAt(.18),gap=depthAt(.574);
 assert.ok(dense>1.9&&thin>.1&&thin<.35&&gap<.001);
 const D=singleScatter(dense),F=singleScatter(thin),G=singleScatter(gap);
 assert.ok(D.reflection>1.4*F.reflection);
 assert.ok(F.transmission>4*D.transmission);
 assert.deepEqual(G,{reflection:0,transmission:0});
 const limit=singleScatter(.25,.5,.5),lim2=singleScatter(.25,.499999,.5);
 assert.ok(Math.abs(limit.transmission-lim2.transmission)<1e-5);
});

test('continuous moving live approach and all parked camera/ship positions clear the ring and globe',()=>{
 for(const aspect of [1120/745,390/844]){
  let prev=null;
  for(let i=0;i<=400;i++){
   const p=pose(T,center,sun,spec,i/400,aspect);
   assert.ok(p.camWorld.distanceTo(center)>spec.radius*OUTER);
   const off=p.shipWorld.clone().sub(center);
   const n=new T.Vector3(0,0,1).applyEuler(new T.Euler(...spec.ringTilt));
   assert.ok(off.length()>OUTER*spec.radius||Math.abs(off.dot(n))>6);
   assert.ok(Math.abs(p.fwdWorld.dot(p.camUpWorld))<1e-6);
   assert.ok(!prev||p.camWorld.distanceTo(prev.camWorld)<6.5);
   prev=p;
  }
 }
 for(const [a] of Object.values(VIEWS)){
  const shift=new T.Vector3(80,75,-30),p=pose(T,center,sun,spec,a),p2=pose(T,center.clone().add(shift),sun,spec,a);
  assert.ok(p2.camWorld.clone().sub(p.camWorld).distanceTo(shift)<1e-6);
 }
});

test('native mode uses one fixed ring mesh, optical-depth texture, world anchor and independent planet material',()=>{
 const out=buildCarinaGas(T,spec,star),c=out.group.userData.carinaRing;
 const ring=out.ring,body=out.body,geom=ring.geometry,tex=ring.material.uniforms.ringDepth.value,sunU=body.material.uniforms.sunDir.value;
 assert.equal(out.group.position.distanceTo(center),0);assert.equal(tex,body.material.uniforms.ringDepth.value);
 for(const [id,[i]] of Object.entries(MODES)){
  assert.equal(c.setMode(id),id);
  assert.equal(ring.material.uniforms.opticsMode.value,i);
  assert.equal(ring.geometry,geom);assert.equal(ring.material.uniforms.ringDepth.value,tex);
  assert.equal(body.material.uniforms.sunDir.value,sunU);assert.ok(!('opticsMode' in body.material.uniforms));
 }
 assert.equal(c.reset(),'native');assert.equal(c.setMode('void'),'native');
 const direction=new T.Vector3(0,1,0);out.update(0,direction);
 assert.ok(ring.material.uniforms.sunDir.value.equals(direction));assert.ok(sunU.equals(direction));
 assert.equal(new Set(out.disposables).size,5);
});
