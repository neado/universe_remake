import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {tips,centreLon,unpackParcel,wakeMaps,wakeFunctionsGLSL} from '../../../src/celestial-observers/ori-gas/wake.mjs';
import {parcels,side} from '../../../src/celestial-observers/ori-gas/wake-coefficients.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/ori-gas/native.mjs';
import {fragmentShader} from '../../../src/celestial-observers/ori-gas/shaders.mjs';
import {displacement} from '../../../src/celestial-observers/ori-gas/model.mjs';
const r=Math.PI/180, wrap=x=>x-2*Math.PI*Math.floor((x+Math.PI)/(2*Math.PI));
const rot=(x,y,a)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
const rel=(t,lon,lat,h)=>[wrap(lon-centreLon(t,h))*Math.cos(t.lat*r)/(t.eastRadius*r),
 (Math.sin(lat)-Math.sin(t.lat*r))/(Math.cos(t.lat*r)*t.northRadius*r)];
const sphere=(t,x,y,h)=>[centreLon(t,h)+x*t.eastRadius*r/Math.cos(t.lat*r),Math.asin(Math.sin(t.lat*r)+y*t.northRadius*r*Math.cos(t.lat*r))];
function carry(t,lon,lat,h,inverse=false){
 const [x,y]=rel(t,lon,lat,inverse?h:0),s=x*x+y*y;
 const [u,v]=rot(x,y,(inverse?-1:1)*t.spin*(h/36)*Math.max(0,1-s)**2);
 return sphere(t,u,v,inverse?0:h);
}
test('actual added texture data, bounded optical banks, broken separate high crests, opposite relief directions and mip-safe borders',()=>{
 const pair=wakeMaps(T);assert.equal(pair,wakeMaps(T));assert.notEqual(pair[0],pair[1]);
 assert.notDeepEqual(pair[0].image.data,pair[1].image.data);
 for(let j=0;j<2;j++){
  const buf=unpackParcel(parcels[j]);assert.deepEqual(pair[j].image.data,buf);
  assert.equal(buf.length,4*side*side);assert.equal(pair[j].generateMipmaps,true);
  assert.equal(pair[j].wrapS,T.ClampToEdgeWrapping);assert.equal(pair[j].colorSpace,T.NoColorSpace);
  let under=0,above=0,blank=0,xe=0,xw=0,yn=0,ys=0;
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const k=(y*side+x)*4,[lo,hi,ex,ny]=buf.subarray(k,k+4);
   if(lo>100&&hi<36)under++;if(hi>51&&hi>1.2*lo)above++;
   if(ex>150)xe++;if(ex<106)xw++;if(ny>150)yn++;if(ny<106)ys++;
   if(Math.hypot((x+.5)*2/side-1,(y+.5)*2/side-1)>.999){assert.deepEqual([...buf.subarray(k,k+4)],[0,0,128,128]);blank++;}
  }
  assert.ok(under>750&&above>80&&blank>3000);for(const sign of [xe,xw,yn,ys])assert.ok(sign>250);
 }
 assert.match(fragmentShader,/float relief=clamp\(dot\(normal,L\)-dot\(n,L\)/);
 assert.match(fragmentShader,/xy\+look\*chartMetric\*height\*1\.48/);
 assert.match(wakeFunctionsGLSL,/wakeRot\(gg,-a\)/);
});
test('vortex material parcels travel in longitude AND latitude with an invertible compact twist; physical singular ratio below 4',()=>{
 const eps=1e-5;
 for(const t of tips){
  let maxRatio=1,minDet=1,maxDet=1,dy=0,dx=0;
  for(const h of [0,12,36])for(let u=-.96;u<1;u+=.06)for(let v=-.96;v<1;v+=.06){
   if(u*u+v*v>.96)continue;
   const [lg,lt]=sphere(t,u,v,0),[l2,t2]=carry(t,lg,lt,h),back=carry(t,l2,t2,h,true);
   assert.ok(Math.max(Math.abs(wrap(back[0]-lg)),Math.abs(back[1]-lt))<1e-11);
   if(h===36){dy=Math.max(dy,Math.abs(t2-lt));dx=Math.max(dx,Math.abs(l2-lg-centreLon(t,h)+centreLon(t,0)));}
   const [xa,ya]=carry(t,lg+eps/Math.cos(lt),lt,h),[xb,yb]=carry(t,lg-eps/Math.cos(lt),lt,h);
   const [xc,yc]=carry(t,lg,lt+eps,h),[xd,yd]=carry(t,lg,lt-eps,h);
   const a=(xa-xb)*Math.cos(t2)/(2*eps),b=(xc-xd)*Math.cos(t2)/(2*eps),c=(ya-yb)/(2*eps),d=(yc-yd)/(2*eps);
   const det=a*d-b*c, tr=a*a+b*b+c*c+d*d, ratio=(tr+Math.sqrt(Math.max(0,tr*tr-4*det*det)))/(2*det);
   maxRatio=Math.max(maxRatio,ratio);minDet=Math.min(minDet,det);maxDet=Math.max(maxDet,det);
  }
  // In normalized parcel space the twist is locally a rotation plus shear
  // |r*da/dr| <= |spin| at all radii. Each physical tangent/chart transform
  // contributes at most these analytic condition bounds throughout the parcel.
  const lat0=t.lat*r,cs=Math.cos(lat0),b=t.northRadius*r;
  const extrema=[0,...[-1,1].map(sign=>Math.asin(Math.sin(lat0)+sign*b*cs))];
  const chartBound=Math.max(...extrema.map(lat=>{const v=(t.northRadius/t.eastRadius)*(cs/Math.cos(lat))**2;return Math.max(v,1/v);}));
  const k=Math.abs(t.spin),analyticBound=((Math.sqrt(4+k*k)+k)/2)**2*chartBound**2;
  assert.ok(analyticBound<4 && maxRatio<=analyticBound && minDet>.9999 && maxDet<1.0001);
  assert.ok(dy>1*r && dx>1*r);
  for(const h of [0,12,36]){
   for(const lat of [18,-28,48,-72])assert.ok(Math.abs(rel(t,centreLon(t,h),lat*r,h)[1])>1.18);
   assert.ok(Math.abs((centreLon(t,h)-centreLon(t,0))/r-displacement(t.lat,h))<1e-10);
  }
  console.log('CPU parcel only',{tip:t.lon,maxRatio,analyticBound,minDet,maxDet,maxZonalResidualDeg:dx/r,maxMeridionalDeg:dy/r});
 }
});
test('real material epoch uniforms preserve the reported wind, immutable maps, ring and exact return to 0h',()=>{
 const b=new T.Group(),eq=new T.Group(),g=new T.Mesh(new T.SphereGeometry(34)),L=new T.Vector3(1,.2,.4).normalize();
 b.add(eq);eq.add(g);b.userData.planetBody=g;b.userData.sunDir=L;
 const ring=new T.Mesh(new T.RingGeometry(40,67),new T.MeshBasicMaterial());b.add(ring);const rm=ring.material,rg=ring.geometry;
 const e=createNativeEffect({body:b,id:'ori-gas',systemId:'ancient-gate',route:'deep-approach:ori-gas',radius:34}),uni=g.material.uniforms;
 const start=uni.wakeLon.value.toArray(),maps=[uni.wake0.value,uni.wake1.value],arr=uni.wakeLon.value;
 for(const h of [0,12,36,0]){
  const reading=e.getReadout();assert.equal(reading.elapsedModelHours,h);
  assert.equal(reading.northDegrees,+displacement(18,h).toFixed(2));assert.equal(reading.southDegrees,+displacement(-28,h).toFixed(2));
  assert.deepEqual(arr.toArray(),tips.map(x=>centreLon(x,h)));assert.equal(uni.wakeLon.value,arr);
  assert.equal(uni.wake0.value,maps[0]);assert.equal(uni.wake1.value,maps[1]);assert.equal(ring.material,rm);assert.equal(ring.geometry,rg);e.toggle();
 }
 e.resetDefault();assert.deepEqual(uni.wakeLon.value.toArray(),start);e.dispose();
});
