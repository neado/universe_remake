import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import { performance } from 'node:perf_hooks';
import { buildFrostSurface } from '../../../src/celestial-observers/vela-moon/surface-mesh.mjs';
import { frostSite, scarpBand, frostPockets } from '../../../src/celestial-observers/vela-moon/model.mjs';
import { riftPass } from '../../../src/celestial-observers/vela-moon/flight.mjs';

const W=640,H=480;
const sun = new T.Vector3(-.86,.42,.28).normalize();
const source47={build:'47f5e1aa1237925a1ab90cd1aa046a0ca2bccc9d04fbd6b4f6f01c9e5ce72136',frameSHA:'afacfaf966aaa237323899915717cc44adf4ca1949f32e78b183821c3d301f1c',camera:[1590.359055,13.217681,323.600239],worldQ:[-.093827,-.180525,-.017303,.978932],fov:40,ship:[1588.8814807170932,13.477599302453704,325.3043572739693]};
const root=new T.Group();
const rock = new T.Mesh(new T.BufferGeometry());
root.add(rock);root.userData.planetBody=rock;
const route=u=>riftPass({mesh:root,id:'vela-moon',radius:1},u,{systemId:'vela-pulsar'});

const time=f=>{const a=performance.now(),data=f();return {ms:performance.now()-a,data};};
const before=time(()=>buildFrostSurface(1,{refine:false,pockets:false}));
const after=time(()=>buildFrostSurface(1));
const old=before.data.g,next=after.data.g;
const triangles=g=>g.index.count/3;
const p95=x=>x.toSorted((a,b)=>a-b)[Math.floor((x.length-1)*.95)];
const mean=x=>x.reduce((a,b)=>a+b,0)/x.length;
const frac=(a,b)=>b?1-a/b:0;

function fitObserved47(){
 // The real flight pose maps both the local camera forward and local
 // ship-to-camera offset by the physical moon rotation. Recover that
 // transform from the observed held camera + ship; no DOM or fake images.
 const pose=route(.47),r=3.1;
 const camWorld=new T.Vector3(...source47.camera);
 const actualQ=new T.Quaternion(...source47.worldQ).normalize();
 const worldLook=new T.Vector3(0,0,-1).applyQuaternion(actualQ);
 const localLook=pose.lookWorld.clone().sub(pose.camWorld).normalize();
 const offset=pose.shipWorld.clone().sub(pose.camWorld);
 const observedOffset=new T.Vector3(...source47.ship).sub(camWorld).divideScalar(r);
 assert(Math.abs(offset.length()-observedOffset.length())<3e-7);
 const basis=(front,dp)=>{
  const right=dp.clone().addScaledVector(front,-dp.dot(front)).normalize();
  return new T.Matrix4().makeBasis(right,front.clone().cross(right),front);
 };
 const rotation=new T.Quaternion().setFromRotationMatrix(basis(worldLook,observedOffset).multiply(basis(localLook,offset).transpose()));
 assert(offset.clone().applyQuaternion(rotation).distanceTo(observedOffset)<1e-6);
 const localCamQ=rotation.clone().invert().multiply(actualQ);
 const syntactic=new T.PerspectiveCamera(source47.fov,W/H,.025,1600);
 syntactic.position.copy(pose.camWorld);syntactic.up.copy(pose.camUpWorld);syntactic.lookAt(pose.lookWorld);
 assert(syntactic.quaternion.angleTo(localCamQ)<.00001);
 return {position:pose.camWorld.clone(),q:localCamQ};
}
const fit=fitObserved47();
function camera(u){
 const p=route(u), c=new T.PerspectiveCamera(40,W/H,.025,1600);
 if(u===.47){c.position.copy(fit.position);c.quaternion.copy(fit.q);}
 else{c.position.copy(p.camWorld);c.up.copy(p.camUpWorld);c.lookAt(p.lookWorld);}
 c.updateMatrixWorld();return c;
}
const srcMeshes=[new T.Mesh(old),new T.Mesh(next)];
function analyticHit(ray){
 const o=ray.origin,d=ray.direction,s=o.dot(d),rr=o.lengthSq()-s*s,q=1.12**2-rr;
 if(q<0)return null;
 const point=new T.Vector3();
 const toSurface=t=>{
  point.copy(o).addScaledVector(d,t);const r=point.length();point.divideScalar(r);
  return r-1-frostSite(point.x,point.y,point.z)[0];
 };
 let hi=-s,lo=-s-Math.sqrt(q),p=lo;
 for(let n=1;n<=250;n++){
  const t=lo+(hi-lo)*n/250;
  if(toSurface(t)<=0){
   for(let i=0,a=p,b=t;i<21;i++){
    const m=(a+b)/2;if(toSurface(m)>0)a=m;else b=m;
    if(i===20)return a;
   }
  }
  p=t;
 }
 return null;
}
function analyticNormal(direction){
 const d=direction.clone().normalize(),u=new T.Vector3(d.z,0,-d.x).normalize(),v=d.clone().cross(u);
 const move=(axis,sign)=>{
  const p=d.clone().addScaledVector(axis,.00027*sign).normalize();
  return p.multiplyScalar(1+frostSite(p.x,p.y,p.z)[0]);
 };
 return move(u,1).sub(move(u,-1)).cross(move(v,1).sub(move(v,-1))).normalize();
}
function projectedEmission(mesh,hit,newSide){
 const g=mesh.geometry,p=g.attributes.position,f=g.attributes.facies,{a,b,c}=hit.face;
 const A=new T.Vector3().fromBufferAttribute(p,a),B=new T.Vector3().fromBufferAttribute(p,b),C=new T.Vector3().fromBufferAttribute(p,c);
 const v=T.Triangle.getBarycoord(hit.point,A,B,C,new T.Vector3());
 const emissivity=v.x*f.getY(a)+v.y*f.getY(b)+v.z*f.getY(c);
 const cosine=Math.max(0,hit.normal.clone().normalize().dot(sun));
 const illum=newSide?1-.86*T.MathUtils.smoothstep(cosine,.20,.66):1-.38*cosine;
 return emissivity*illum; // angle/coverage proxy; no fragment noise, color or renderer.
}
function metrics(u,rect,grid,where){
 const c=camera(u), ndc=new T.Vector2(), rc=new T.Raycaster(), point=new T.Vector3(), all=[];
 let misses=0;
 for(let j=0;j<grid[1];j++)for(let i=0;i<grid[0];i++){
  const x=rect[0]+rect[2]*(i+.5)/grid[0],y=rect[1]+rect[3]*(j+.5)/grid[1];
  ndc.set(2*x/W-1,1-2*y/H);rc.setFromCamera(ndc,c);
  const expected=analyticHit(rc.ray);
  if(expected==null)continue;
  rc.ray.at(expected,point).normalize();
  const band=scarpBand(point.x,point.y,point.z);
  if(!where(band))continue;
  const hits=srcMeshes.map(m=>rc.intersectObject(m,false)[0]);
  if(!hits[0]||!hits[1]){misses++;continue;}
  const err=hits.map(h=>Math.abs(h.distance-expected));
  const radial=hits.map(h=>{const r=h.point.length();const u=h.point.clone().divideScalar(r);return Math.abs(r-1-frostSite(u.x,u.y,u.z)[0]);});
  const n=analyticNormal(point);
  const angle=hits.map(h=>T.MathUtils.radToDeg(h.normal.clone().normalize().angleTo(n)));
  const projected=hits.map((h,i)=>projectedEmission(srcMeshes[i],h,i===1));
  all.push({x,y,err,radial,angle,projected,hitDelta:hits[1].distance-hits[0].distance});
 }
 return {misses,all};
}
function report(u,key,result){
 const {all,misses}=result;
 if(!all.length)return {u,key,n:0,misses};
 const depth=all.map(x=>x.err),radial=all.map(x=>x.radial);
 return {u,key,n:all.length,misses,depthP95:[p95(depth.map(x=>x[0])),p95(depth.map(x=>x[1]))],radialP95:[p95(radial.map(x=>x[0])),p95(radial.map(x=>x[1]))],angularP95:[p95(all.map(x=>x.angle[0])),p95(all.map(x=>x.angle[1]))], maxDelta:Math.max(...all.map(x=>Math.abs(x.hitDelta)))};
}

test('local conforming rift refinement keeps outward faces and closes original longitude seam/poles',()=>{
 const p=next.attributes.position, q=next.attributes.normal, at=next.index.array;
 assert(p.count>old.attributes.position.count);
 console.log(JSON.stringify({kind:'budget',triangles:[triangles(old),triangles(next)],coldSingleProcessMs:[before.ms,after.ms]}));
 assert(triangles(next)<=triangles(old)*1.11);
 const k=new Uint32Array(p.count), identities=new Map(), edges=new Map(), used=new Set(at);
 for(let i=0;i<p.count;i++){
  const id=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e7)).join(',');
  if(!identities.has(id))identities.set(id,identities.size);
  k[i]=identities.get(id);
  if(used.has(i))assert(Math.abs(Math.hypot(q.getX(i),q.getY(i),q.getZ(i))-1)<1e-5);
  else assert(i<old.attributes.position.count); // A stock duplicated UV pole can be unreferenced.
  if(i>=old.attributes.position.count){
   const v=new T.Vector3().fromBufferAttribute(p,i).normalize();
   assert(scarpBand(v.x,v.y,v.z)>.18);
  }
 }
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3();
 const stride=identities.size, put=(a,b)=>{
  assert.notEqual(a,b);const key=Math.min(a,b)*stride+Math.max(a,b),s=edges.get(key)??[0,0];
  s[0]++;s[1]+=a<b?1:-1;edges.set(key,s);
 };
 for(let i=0;i<at.length;i+=3){
  a.fromBufferAttribute(p,at[i]);b.fromBufferAttribute(p,at[i+1]);c.fromBufferAttribute(p,at[i+2]);
  assert(v1.subVectors(b,a).cross(v2.subVectors(c,a)).dot(a)>0);
  put(k[at[i]],k[at[i+1]]);put(k[at[i+1]],k[at[i+2]]);put(k[at[i+2]],k[at[i]]);
 }
 for(const [n,dir] of edges.values()){assert.equal(n,2);assert.equal(dir,0);}
 console.log(JSON.stringify({kind:'mesh',triangles:[triangles(old),triangles(next)],vertices:[old.attributes.position.count,p.count],testedManifoldEdges:edges.size,legacyUnweightedVertexSum:before.data.sum,candidateUnweightedVertexSum:after.data.sum,peak:after.data.peak,probeTimingMs:[before.ms,after.ms]}));
});

test('camera-pose projected terrain under-sampling improves on native held ROI and production route samples',()=>{
 const samples=[
  report(.47,'raw47-paper-fold',metrics(.47,[375,19,102,67],[9,7],()=>true)),
  report(.47,'raw47-dry-control',metrics(.47,[429,267,47,48],[4,4],()=>true)),
  report(.22,'route22-analytic-scarp',metrics(.22,[42,37,556,386],[16,13],b=>b>.60)),
  report(.65,'route65-analytic-scarp',metrics(.65,[42,37,556,386],[16,13],b=>b>.60)),
  report(.85,'route85-analytic-scarp',metrics(.85,[42,37,556,386],[16,13],b=>b>.60)),
 ];
 const fluxROI=metrics(.47,[171,231,65,58],[9,8],()=>true).all;
 console.log(JSON.stringify({kind:'projection',source47,samples}));
 console.log(JSON.stringify({kind:'frost-proxy-47',rect:[171,231,65,58],n:fluxROI.length,median:[fluxROI.map(x=>x.projected[0]).toSorted((a,b)=>a-b)[Math.floor(fluxROI.length/2)],fluxROI.map(x=>x.projected[1]).toSorted((a,b)=>a-b)[Math.floor(fluxROI.length/2)]],max:[Math.max(...fluxROI.map(x=>x.projected[0])),Math.max(...fluxROI.map(x=>x.projected[1]))],newAbovePoint1:fluxROI.filter(x=>x.projected[1]>.1).length}));
 assert(fluxROI.some(x=>x.projected[1]>.20));
 assert(samples[0].n>=36);
 assert.equal(samples[0].misses,0);
 assert(frac(samples[0].radialP95[1],samples[0].radialP95[0])>=.24);
 assert(frac(samples[0].angularP95[1],samples[0].angularP95[0])>=.20);
 assert(samples.slice(2).filter(x=>x.n>=6 && x.misses===0 && frac(x.radialP95[1],x.radialP95[0])>=.18).length>=2);
 assert.equal(samples[1].maxDelta,0);
});

test('three separated recessed salt deposits; outside terrain/equivalent satellite reflection unchanged',()=>{
 const [p0,p1]=[old.attributes.position,next.attributes.position];
 const [n0,n1]=[old.attributes.normal,next.attributes.normal];
 const [f0,f1]=[old.attributes.facies,next.attributes.facies];
 const ds=new T.Vector3();let unchanged=0;
 const counts=[0,0,0];
 for(let i=0;i<p1.count;i++){
  ds.fromBufferAttribute(p1,i).normalize();
  const model=frostSite(ds.x,ds.y,ds.z),lon=Math.atan2(ds.x,ds.z),emission=f1.getY(i);
  if(emission>.025){
   const inPocket=frostPockets.findIndex(([mid,half])=>Math.abs(lon-mid)<half);
   assert(inPocket>=0 && model[0]<.0041);counts[inPocket]++;
  }
  if(i<p0.count){
   const u0=old.attributes.uv,u1=next.attributes.uv;
   assert.equal(u0.getX(i),u1.getX(i));assert.equal(u0.getY(i),u1.getY(i));
   assert.deepEqual([p0.getX(i),p0.getY(i),p0.getZ(i)],[p1.getX(i),p1.getY(i),p1.getZ(i)]);
   assert.deepEqual([f0.getX(i),f0.getZ(i),f0.getW(i)],[f1.getX(i),f1.getZ(i),f1.getW(i)]);
   if(scarpBand(ds.x,ds.y,ds.z)===0){
    // Ignore ~1° neighboring faces along the local transition, where
    // shared indexed normals remain continuous.
    if(Math.abs(lon)>1.43 || Math.abs(ds.y)>.85){
     assert.deepEqual([n0.getX(i),n0.getY(i),n0.getZ(i)],[n1.getX(i),n1.getY(i),n1.getZ(i)]);unchanged++;
    }
   }
  }
 }
 assert(unchanged>40000);
 assert(counts.every(n=>n>25));
 const integral=(g,recessed)=>{
  const p=g.attributes.position,norm=g.attributes.normal, f=g.attributes.facies, ids=g.index.array;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),sun=new T.Vector3(-.86,.42,.28).normalize();
  const e=i=>{
   if(!recessed)return f.getY(i);
   n.fromBufferAttribute(norm,i);
   const t=T.MathUtils.smoothstep(Math.max(0,n.dot(sun)),.20,.66);
   return f.getY(i)*(1-.86*t);
  };
  let value=0;
  for(let i=0;i<ids.length;i+=3){
   const [u,v,w]=[ids[i],ids[i+1],ids[i+2]];
   a.fromBufferAttribute(p,u);b.fromBufferAttribute(p,v);c.fromBufferAttribute(p,w);
   value+=b.sub(a).cross(c.sub(a)).length()*.5*(e(u)+e(v)+e(w))/3;
  }
  return value;
 };
 const melt=[integral(old,false),integral(next,true)];
 assert(after.data.peak>.5 && melt[1]<melt[0]*.5);
 console.log(JSON.stringify({kind:'emissive-area',beforeAfter:melt}));
 console.log(JSON.stringify({kind:'emission',counts,unchangedDistantNormals:unchanged}));
});
