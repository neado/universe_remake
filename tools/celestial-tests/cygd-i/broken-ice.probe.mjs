import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {CYGD_I, FEATURE, LIGHT_MODES, CYGNUS_LIGHTS, matchesCygnusM1, sampleBrokenIce, uvDirection, surfaceNormal, dot, createCygnusM1Observer, createCygnusM1Globe, prewarmCygnusM1} from '../../../src/celestial-observers/cygd-i/broken-ice.mjs';
const valid={...CYGD_I,isMoon:true};
const negative=[null,{},CYGD_I,{...valid,id:'cygd-ii'},{...valid,id:'cygc-i'},
 {...valid,id:'m1'},{...valid,systemId:'sol'},{...valid,parentId:'cygnus-c'},
 {...valid,route:'deep-approach:cygd-i'},{...valid,procedural:true}];
assert.equal(matchesCygnusM1(valid),true);
for(const other of negative)assert.equal(matchesCygnusM1(other),false);
assert.ok(dot(CYGNUS_LIGHTS.warm,CYGNUS_LIGHTS.cool)<-.4);
assert.deepEqual(LIGHT_MODES.warm,[1,0]);assert.deepEqual(LIGHT_MODES.cool,[0,1]);

let peakScarp=0,peakHollow=0,peakFault=0,peakRelict=0,count=0;
for(let j=0;j<=48;j++) {
  const v=j/48, first=sampleBrokenIce(uvDirection(0,v)), last=sampleBrokenIce(uvDirection(1,v));
  assert.ok(Math.abs(first.height-last.height)<1e-10);
  assert.ok(first.albedo.every((c,i)=>Math.abs(c-last.albedo[i])<1e-10));
  for(let i=0;i<96;i++){
    const p=uvDirection(i/96,v),r=sampleBrokenIce(p),n=surfaceNormal(p);
    assert.ok(Math.abs(r.height)<.06&&r.albedo.every(c=>c>=0&&c<=1));
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-11&&dot(n,p)>.5);
    peakScarp=Math.max(peakScarp,r.scarp);peakHollow=Math.max(peakHollow,r.hollow);
    peakFault=Math.max(peakFault,r.crossFault);peakRelict=Math.max(peakRelict,r.relictRim);
    if(r.scarp>.25)count++;
  }
}
assert.ok(peakScarp>.57&&peakHollow>.61&&peakFault>.90&&peakRelict>.96&&count>35,JSON.stringify({peakScarp,peakHollow,peakFault,peakRelict,count}));
assert.equal(sampleBrokenIce(FEATURE.map(c=>-c)).crossFault,0);

// Four simultaneous signatures of this moon, not merely a texture checksum.
const traverse = (a,b) => {
  const axis=[.8109312679268579,-.5526964723906147,-.1921382005367733];
  const side=[.45328036933165705,.8010093802762532,-.3910509934625015];
  return sampleBrokenIce(FEATURE.map((x,i)=>x+a*axis[i]+b*side[i]));
};
const edges=[-.18,.24].map(a=>{
  const section=Array.from({length:241},(_,k)=>traverse(a,(k-120)/320));
  const center=section.reduce((best,s,k)=>s.hollow>section[best].hollow?k:best,0);
  assert.ok(section[center].hollow>.6);
  assert.ok(Math.abs(section[center].distance)<.5);
  assert.ok(section.some(s=>s.scarp>.5&&s.height>section[center].height+.009));
  return (center-120)/320;
});
assert.ok(edges[1]-edges[0]>.095);
assert.ok(traverse(-.18,0).side<.01&&traverse(.24,0).side>.99);

const disposed={texture:0,material:0,geometry:0}, made={texture:0,material:0,geometry:0};
class DataTexture{
  constructor(bytes,w,h){this.bytes=bytes;this.w=w;this.h=h;++made.texture;}
  dispose(){++disposed.texture;}
}
class SphereGeometry{
  constructor(radius){this.radius=radius;++made.geometry;}
  dispose(){++disposed.geometry;}
}
class ShaderMaterial{
  constructor(props){Object.assign(this,props);++made.material;}
  addEventListener(name,fn){assert.equal(name,'dispose');this.onDispose=fn;}
  dispose(){++disposed.material;this.onDispose?.();}
}
class Mesh{
  constructor(geometry,material){Object.assign(this,{geometry,material,userData:{}});}
}
class Vec{
  constructor(...a){this.set(...a);}
  set(...a){this.values=a;}
}
const THREE={DataTexture,SphereGeometry,ShaderMaterial,Mesh,Vector2:Vec,Vector3:Vec,SRGBColorSpace:'srgb',NoColorSpace:'',RepeatWrapping:1,LinearMipmapLinearFilter:2};
const obs=createCygnusM1Observer(THREE,{radius:.36,width:64});
assert.equal(obs.observe('warm'),false);assert.equal(obs.exit(),false);assert.equal(obs.mesh,null);
for(const bad of negative) assert.equal(obs.enter(bad),false);
assert.deepEqual(made,{texture:0,material:0,geometry:0});
assert.equal(obs.enter(valid),true);assert.equal(obs.enter(valid),false);assert.equal(obs.mode,'survey');
assert.equal(obs.mesh.geometry.radius,.36);assert.equal(obs.mesh.userData.cygnusM1.route,'atlas-orbit:cygd-i');
assert.equal(obs.observe('warm'),true);assert.equal(obs.mode,'warm');
assert.deepEqual(obs.mesh.material.uniforms.iceWeights.value.values,LIGHT_MODES.warm);
assert.equal(obs.observe('toString'),false);assert.equal(obs.observe(Object.create(null)),false);assert.equal(obs.mode,'warm');
assert.equal(obs.observe('cool'),true);assert.deepEqual(obs.mesh.material.uniforms.iceWeights.value.values,LIGHT_MODES.cool);
assert.match(obs.mesh.material.fragmentShader,/#include <colorspace_fragment>/);
assert.equal(obs.exit(),true);assert.equal(obs.exit(),false);assert.equal(obs.mesh,null);assert.equal(obs.mode,null);
assert.equal(obs.enter(valid),true);assert.equal(obs.mode,'survey');assert.equal(obs.exit(),true);
assert.deepEqual(disposed,made);

const now=()=>performance.now();
let start=now();prewarmCygnusM1();const coldMs=now()-start;
const content=globe=>['iceAlbedo','iceTangentNormals','iceRubble'].map(k=>globe.mesh.material.uniforms[k].value);
const gib=tex=>createHash('sha256').update(tex.bytes).digest('hex');
const a=createCygnusM1Globe(THREE,.36),b=createCygnusM1Globe(THREE,.71);
const A=content(a),B=content(b),digest=A.map(gib);
assert.deepEqual(A.map(x=>[x.w,x.h,x.bytes.length]),[[512,256,524288],[512,256,524288],[256,256,262144]]);
assert.deepEqual(A.map(x=>[x.colorSpace,x.wrapS,x.generateMipmaps]),[['srgb',1,true],['',1,true],['',1,true]]);
assert.deepEqual(B.map(gib),digest);
for(const [i,tex] of A.entries()){assert.notStrictEqual(tex.bytes.buffer,B[i].bytes.buffer);tex.bytes[14]^=0xff;}
assert.notDeepEqual(A.map(gib),digest);assert.deepEqual(B.map(gib),digest);
assert.equal(a.selectLighting('warm'),true);assert.equal(b.mode,'survey');
a.dispose();a.dispose();assert.equal(a.selectLighting('cool'),false);assert.deepEqual(B.map(gib),digest);
// Emulate an engine-owned stage which retires its geometry and material, without the wrapper.
b.mesh.geometry.dispose();b.mesh.material.dispose();assert.equal(b.selectLighting('warm'),false);
assert.deepEqual(disposed,made);
assert.throws(()=>createCygnusM1Globe(THREE,0),RangeError);
assert.throws(()=>createCygnusM1Globe(THREE,1,300),RangeError);
assert.throws(()=>createCygnusM1Globe(THREE,1,512,'unknown'),RangeError);
const compact=createCygnusM1Globe(THREE,.36,512,'compact');
assert.deepEqual(compact.mesh.material.defines,{ICE_COMPACT:1});
assert.equal(compact.mesh.material.uniforms.iceRubble.value,null);
assert.deepEqual(content(compact).slice(0,2).map(gib),digest.slice(0,2));
compact.dispose();
assert.deepEqual(disposed,made);
const warmMs=[];
for(let i=0;i<9;i++){start=now();const g=createCygnusM1Globe(THREE,.36);warmMs.push(now()-start);if(i===0)assert.deepEqual(content(g).map(gib),digest);g.dispose();}
assert.deepEqual(disposed,made);
const median=warmMs.slice().sort((a,b)=>a-b)[4];
console.log(JSON.stringify({status:'PASS',node:process.version,target:CYGD_I.id,grid:96*49,peakScarp,peakHollow,peakFault,peakRelict,samples:count,edges,digest,coldMs,median,warmMs,allocation:made,benchScope:'CPU + Three test double. No GPU, native atlas build, or frames benchmarked.'}));

