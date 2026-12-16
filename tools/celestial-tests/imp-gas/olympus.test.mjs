import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import { createOlympusGlobeMaterial } from '../../../src/celestial-observers/imp-gas/globe.js';
import { ID,SYSTEM,ROUTE,VIEWS,LAT_A,LAT_B,driftAt,sampleTracers,exact,pose,DEFAULT } from '../../../src/celestial-observers/imp-gas/model.js';

const home=STAR_SYSTEMS.find(s=>s.id===SYSTEM), body=home.wonders.find(w=>w.id===ID);
const moon=home.wonders.find(w=>w.id==='imp-gas-moon');
test('isolates exact native giant, rejecting orbiting moon, other system/route and generated lookalikes',()=>{
 assert(exact(SYSTEM,body));assert(exact(SYSTEM,{...body,route:ROUTE}));
 for(const a of [moon,{...body,route:'atlas-orbit:imp-gas'},{...body,isStarAnchor:true},{...body,procedural:true},{...body,ring:false},{...body,parentId:'imp-station'}])assert(!exact(SYSTEM,a));
 assert(!exact('sol',body));assert(!exact('imperial-core',null));
});
test('two model bands at fixed latitude move in opposite directions; same-direction control does not separate tracers',()=>{
 const s0=sampleTracers(DEFAULT);assert.equal(s0.separation,0);
 const A=driftAt(LAT_A,{phase:1}),B=driftAt(LAT_B,{phase:1});
 assert(A>.39&&B<-.36);assert.equal(driftAt(LAT_A,{phase:-1}),-A);
 assert.equal(driftAt(LAT_B,{phase:4}),B);
 const s=sampleTracers({phase:1,reference:'solid'});
 assert.equal(s.A,s.B);assert.equal(s.separation,0);
});
test('all real orbit sample positions clear the globe and ring plane; pause coordinates and narrow views are reversible',()=>{
 const center=new T.Vector3(...body.pos),sun=new T.Vector3(...home.starPos).sub(center),n=new T.Vector3(0,0,1).applyEuler(new T.Euler(...body.ringTilt));
 for(const ratio of [.44,1.52]){
  let last=null;
  for(let i=0;i<=130;i++){
   const u=i/130;
   const v=pose(T,center,sun,body,u,ratio);
   const c=v.camWorld.clone().sub(center), altitude=c.dot(n);
   const cylindrical=c.addScaledVector(n,-altitude).length();
   assert(v.camWorld.distanceTo(center)>body.radius*2.15);
   assert(v.shipWorld.distanceTo(center)>body.radius*1.90);
   if(Math.abs(altitude)<body.radius*.11)assert(cylindrical>body.radius*2.65);
   assert(Math.abs(v.fwdWorld.dot(v.camUpWorld))<1e-9);
   if(last)assert(v.camWorld.distanceTo(last)<body.radius*.50);
   last=v.camWorld;
  }
 }
 const ctx={THREE:T,systemId:SYSTEM,starPos:home.starPos,aspect:1.52,wonders:[body,moon]};
 const P=sampleBodyShowcase(body,VIEWS.track[0],ctx);
 assert(P.olympusFlow);assert(!sampleBodyShowcase(moon,.45,ctx).olympusFlow);
 assert(!sampleBodyShowcase(body,.45,{...ctx,systemId:'sol'}).olympusFlow);
});
test('native material motion changes actual sampled field coordinates and resets independently of fixed rings',()=>{
 const m=createOlympusGlobeMaterial(T,body,new T.Vector3(1,0,0));
 const u=m.uniforms,c=m.userData.olympus,map=u.clouds.value;
 try {
  assert.equal(map.image.width,1152);assert.equal(map.image.height,576);
  assert.deepEqual(c.settings(),DEFAULT);
  const span=u.uRingSpan.value.clone();
  c.set({phase:1,guides:true});
  assert.equal(u.phase.value,1);assert.equal(u.showTracers.value,1);
  assert.equal(u.referenceMode.value,0);
  c.set({reference:'solid'});
  assert.equal(u.referenceMode.value,1);
  assert.equal(u.clouds.value,map);assert(u.uRingSpan.value.equals(span));
  assert.match(m.fragmentShader,/lon-shift\(lat\)/);
  assert.match(m.fragmentShader,/anchor\+shift\(b\)/);
  assert.deepEqual(c.reset(),DEFAULT);
  assert.equal(u.phase.value,0);
 }finally{m.dispose();}
});
