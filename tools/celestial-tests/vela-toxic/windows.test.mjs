import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { field,frontAt } from '../../../src/celestial-observers/vela-toxic/front.mjs';
import { createNativeEffect, replacesAutomaticSky, id, route, systemId } from '../../../src/celestial-observers/vela-toxic/native.mjs';

const TAU=2*Math.PI;
// Angular samples pinned to old independently measured field (donor 8d95a8e1, front blob 9880ab37).
// These are MODEL samples, never pixels or native acceptance. h=altitude above stock sphere in R.
const holes=[
 [.76,.3406975,.03310638,.03379910],
 [2.08,.3553612,.02265281,.02683955],
 [3.62,-.3360089,.03087991,.03489427],
 [5.34,.0194404,.02466377,.02388211,.0314404]
];
test('four bounded upper-cloud breaks separated by retained banks; advect with the front, not the camera',()=>{
 const counts=[];
 for(const mode of [0,1]){
  let low=0,high=0,prev=false,runs=[];const end=720;
  for(let i=0;i<end;i++){
   const a=i*TAU/end,x=a+.176*mode;let max=0;
   for(let j=-50;j<=50;j++){max=Math.max(max,field(x,frontAt(a)+.004*j,mode).crest);}
   const open=max<.08;
   if(open&&!prev)runs.push([i]);if(!open&&prev)runs.at(-1).push(i);
   low+=+open;high+=+(max>.50);prev=open;
  }
  assert.equal(runs.length,4);
  assert(runs.every(([a,b])=>b-a>=18&&b-a<=50));
  assert(new Set(runs.map(([a,b])=>b-a)).size>=3);
  assert(low>=100&&low<=165);assert(high>=450);counts.push(runs);
 }
 assert.deepEqual(counts[0],counts[1]);
});
test('exposed lower deck retains relief and emerald pigment, unaffected banks and off-front controls remain',()=>{
 for(let mode of [0,1]) {
  for(const [a,y0,h0,h1,y1=y0] of holes){
   const f=field(a+.176*mode,mode?y1:y0,mode),h=mode?h1:h0;
   assert(f.crest<.004);assert(f.height>.0001 && f.height<.009);assert(h-f.height>.015);
   assert(f.rgb[1]>f.rgb[0]*1.9 && f.rgb[1]>f.rgb[2]*1.10);
  }
  // Same physical longitude changes between epochs while the openings move east.
  const mid=field(.76+.176*mode,.3406975,mode),other=field(.76+.176*mode,.3406975,1-mode);
  assert(Math.abs(mid.height-other.height)>.002);
 }
 const colors=(f)=>f.rgb.map(x=>Math.round(255*x));
 // Non-window donor controls: near the front and outside it at a mouth longitude.
 for(const [x,y,m,h,quant] of NEG){
  const f=field(x,y,m);assert(Math.abs(f.height-h)<1e-12);assert.deepEqual(colors(f),quant);
 }
});
// Donor data at exact UV, not values sampled from revised code.
const NEG=[[0.2,0.23,0,0.033874127406994324,[169,122,48]],[0.376,0.23,1,0.03157039517748797,[139,98,37]],[2.69,0.045,0,0.024476787781936887,[103,74,30]],[2.866,0.045,1,0.030853534961271308,[127,95,40]],[0.76,-1.1,0,0.003910989728929775,[1,11,9]],[0.936,-1.1,1,0.004548229624380162,[8,22,15]],[3.62,1.1,0,0.0075255224940801125,[14,35,21]],[3.796,1.1,1,0.006015917853334416,[9,25,16]]];
test('GPU-bound mesh topology, real texture bytes, mode identity and target isolation (CPU objects, not a render)',()=>{
 const body=new T.Group(),g=new T.SphereGeometry(1,16,8),mat=new T.MeshBasicMaterial(),planet=new T.Mesh(g,mat);
 const layer=new T.Group();layer.name='PlanetaryDynamicCloudShell';planet.add(layer);body.add(planet);body.userData={planetBody:planet,sunDir:new T.Vector3(1,0,0)};
 const ctx={id,systemId,route,body};
 for(const bad of [{id:'vela-moon'},{id:'vela-belt'},{systemId:'arrakis-dune'},{route:'deep-approach:vela-moon'}])assert.equal(createNativeEffect({...ctx,...bad}),null);
 const active=createNativeEffect(ctx);assert(active);
 const scene={wonderDive:{active:true,systemId,bodyId:id},currentSystemId:systemId,warpState:'idle',skyPass:null,wonderMeshes:[{spec:{id},mesh:body}]};
 assert.equal(replacesAutomaticSky(scene),true);
 for(const patch of [{currentSystemId:'arrakis-dune'},{wonderDive:{active:true,systemId,bodyId:'vela-moon'}},{skyPass:{}},{warpState:'warp'}])
   assert.equal(replacesAutomaticSky({...scene,...patch}),false);
 const topology=new T.SphereGeometry(1,216,132),g0=planet.geometry,t0=planet.material.uniforms.deck.value;
 assert.equal(layer.visible,false);
 for(const mode of [0,1]){
  active.setMode(mode);const geom=planet.geometry,idx=geom.index,p=geom.attributes.position,uv=geom.attributes.uv;
  assert.equal(p.count,28861);assert.deepEqual(idx.array,topology.index.array);assert.equal(planet.material.wireframe,false);
  const actual=planet.material.uniforms.deck.value.image;
  assert.equal(actual.width,1280);assert.equal(actual.height,640);assert.equal(actual.data.length,1280*640*4);
  for(const [a,y] of holes){
   const u=(a+.176*mode)/TAU,v=y/Math.PI+.5;
   const i=Math.floor(u*1280),j=Math.floor(v*640),z=(j*1280+i)*4;
   const f=field(TAU*(i+.5)/1280,Math.PI*((j+.5)/640-.5),mode);
   assert.deepEqual(Array.from(actual.data.subarray(z,z+4)),[...f.rgb.map(x=>Math.round(255*x)),255]); // no alpha holes
   assert(actual.data[z+1]>actual.data[z]+5);
   const vertex=Math.round((1-v)*132)*217+Math.round(u*216),v0=new T.Vector3().fromBufferAttribute(p,vertex);
   const ff=field(uv.getX(vertex)*TAU,(uv.getY(vertex)-.5)*Math.PI,mode);
   assert(Math.abs(v0.length()-(1+ff.height))<1e-6);assert(ff.height<.009);
  }
 }
 active.resetDefault();assert.equal(planet.geometry,g0);assert.equal(planet.material.uniforms.deck.value,t0);
 active.dispose();assert.equal(replacesAutomaticSky(scene),false);assert.equal(layer.visible,true);assert.equal(planet.geometry,g);assert.equal(planet.material,mat);
 topology.dispose();g.dispose();mat.dispose();
});
