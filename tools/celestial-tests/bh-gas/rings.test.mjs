import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ID,SYSTEM,ROUTE,exact,pose,frame,depth,sine,shadow,reading,INNER,OUTER,POLAR,MARK} from '../../../src/celestial-observers/bh-gas/model.js';
import {buildUmbraRing} from '../../../src/celestial-observers/bh-gas/globe.js';
const spec={id:ID,planetType:'gas',ring:true,ringTilt:[-Math.PI*.42,-.18,.30,'ZXY'],radius:32.5,pos:[2120,38,-2140]};
const center=new T.Vector3(...spec.pos),star=new T.Vector3(0,12,-260);
test('only Gargantua authored deep-approach:bh-gas',()=>{
 assert.ok(exact(SYSTEM,spec));assert.ok(exact(SYSTEM,{...spec,route:ROUTE}));
 for(const x of [{id:'bh-ice'},{id:'car-gas'},{id:'bh-outer-belt'},{parentId:'bh-lava'},{planetType:'iceGiant'},{ring:false},{isStarAnchor:true},{isStation:true},{procedural:true},{route:'atlas-orbit:bh-gas'}])
  assert.equal(exact(SYSTEM,{...spec,...x}),false);
 assert.equal(exact('imperial-core',spec),false);
});
test('ray crosses equator at same ring marker: latitude flips, near-equinoctial band contracts',()=>{
 const [a,b,c]=['north','equinox','south'].map(m=>{
  const s=sine(m),{latitudeDeg,point:[x,y,z]}=shadow(s);
  assert.ok(Math.abs(x*x+(z/POLAR)**2-1)<1e-9&&z*s<0&&y===0);
  assert.ok(Math.abs(x-z*Math.sqrt(1-s*s)/s-MARK)<1e-9);
  return latitudeDeg;
 });
 assert.ok(a< -20&&a> -21&&Math.abs(a+c)<1e-9&&b< -1&&b> -2);
 assert.ok(reading('north').includes('南纬20.5°')&&reading('south').includes('北纬20.5°'));
 assert.ok(depth(MARK)>1&&depth(1.69)<.05&&depth(1.89)<.001&&depth(1.95)>.24);
 assert.equal(shadow(1),null);assert.equal(shadow(NaN),null);
});
test('shared optical strip, live daylight restores; on tour only the local light changes',()=>{
 const {group,body,ring,update,disposables}=buildUmbraRing(T,spec,star);
 const c=group.userData.umbraRing,u=body.material.uniforms;
 assert.equal(c.mode(),null);assert.equal(u.umbraColumn,ring.material.uniforms.umbraColumn);
 assert.equal(u.umbraElevation,ring.material.uniforms.umbraElevation);
 c.setMode('clear');assert.equal(u.umbraCast.value,0);assert.equal(u.umbraElevation.value,sine('north'));
 c.setMode('south');update(100,new T.Vector3(0,1,0));assert.equal(u.umbraCast.value,1);
 assert.equal(u.umbraElevation.value,sine('south'));
 c.reset();assert.equal(c.mode(),null);assert.equal(u.umbraElevation.value,frame(T,spec).north.y);
 assert.equal(new Set(disposables).size,5);
});
test('flight and ship clear both the oblate globe and ring on landscape and narrow screens',()=>{
 const {north}=frame(T,spec);
 for(const aspect of [.46,1,1.5,2.1])for(let i=0;i<=320;i++){
  const p=pose(T,center,spec,i/320,aspect);
  assert.ok(Math.abs(p.fwdWorld.dot(p.camUpWorld))<1e-10);
  for(const v of [p.camWorld,p.shipWorld]){
   const q=v.clone().sub(center).divideScalar(spec.radius);
   const h=q.dot(north),r=Math.hypot(...q.clone().addScaledVector(north,-h).toArray());
   assert.ok(q.length()>1.25&&(r>OUTER+.02||r<INNER-.02||Math.abs(h)>.055),JSON.stringify({i,r,h,aspect}));
  }
 }
});
test('full ring, reverse shadow and southern distant lenses contain the outer rim',()=>{
 const {north,noon,east}=frame(T,spec);
 for(const aspect of [.38,.51,.78,1,1.28,1.49,1.8,2.35])for(const t of [.16,.81,.93]){
  const p=pose(T,center,spec,t,aspect),c=new T.PerspectiveCamera(p.fov,aspect,.1,20000);
  c.position.copy(p.camWorld);c.up.copy(p.camUpWorld);c.lookAt(p.lookWorld);c.updateMatrixWorld(true);
  for(let i=0;i<640;i++){
   const a=i*Math.PI/320;
   const P=center.clone().addScaledVector(noon,OUTER*spec.radius*Math.cos(a)).addScaledVector(east,OUTER*spec.radius*Math.sin(a)).project(c);
   assert.ok(Math.abs(P.x)<.94&&Math.abs(P.y)<.94&&P.z<1,JSON.stringify({aspect,t,i,P}));
  }
 }
});
