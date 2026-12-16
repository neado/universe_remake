import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { BASIN, RIGIL_STATIONS, createRigilOrbitGlobe, prewarmRigilOrbitTextures, resolveRigilI, sampleRigilNormal, sampleRigilTerrain, target, uvDirection } from '../../../src/celestial-observers/acen-i/rigil-i.mjs';
assert.strictEqual(resolveRigilI(target),target);
for(const item of [
 {}, {...target,systemId:'sol'}, {...target,parentId:'proxima-b'}, {...target,id:'acen-ii'},
 {...target,id:'acen-iii'}, {...target,id:'proxima-b-i'}, {...target,route:'atlas-orbit:acen-ii'}, {...target,procedural:true},
]) assert.equal(resolveRigilI(item),null);

const sample=sampleRigilTerrain(BASIN);
assert.ok(sample.floor>.96 && sample.height<-.013, JSON.stringify(sample));
assert.ok(sampleRigilTerrain(BASIN.map(x=>-x)).floor===0);
assert.deepEqual(sample,sampleRigilTerrain(BASIN));
const scaled=sampleRigilTerrain(BASIN.map(x=>x*3));
assert.ok(Math.abs(sample.height-scaled.height)<1e-12);
assert.ok(sample.albedo.every((x,i)=>Math.abs(x-scaled.albedo[i])<1e-12));
let peakEjecta=0, peakRim=0;
for(let j=0;j<=48;j++) {
  const v=j/48,b=sampleRigilTerrain(uvDirection(0,v)),c=sampleRigilTerrain(uvDirection(1,v));
  assert.ok(Math.abs(b.height-c.height)<1e-10);
  assert.ok(b.albedo.every((ch,i)=>Math.abs(ch-c.albedo[i])<1e-10));
  for(let i=0;i<96;i++) {
    const p=uvDirection(i/96,v), s=sampleRigilTerrain(p), n=sampleRigilNormal(p);
    assert.ok(Math.abs(s.height)<.065);
    assert.ok(s.albedo.every(x=>x>=0&&x<=1));
    assert.ok(Math.abs(Math.hypot(...n)-1)<1e-10);
    assert.ok(n.reduce((a,x,k)=>a+x*p[k],0)>.48);
    peakEjecta=Math.max(peakEjecta,s.ejecta);
    peakRim=Math.max(peakRim,s.rim);
  }
}
assert.ok(peakEjecta>.44&&peakRim>.65, JSON.stringify({peakEjecta,peakRim}));
assert.equal(new Set(RIGIL_STATIONS.map(p=>p.id)).size,8);
assert.deepEqual(RIGIL_STATIONS.slice(3,5).map(p=>p.azimuth),[27,27]);
assert.notDeepEqual(RIGIL_STATIONS[3].light,RIGIL_STATIONS[4].light);

// Reason about resource ownership independently of a browser/WebGL context.
const disposal={};
function res(kind,args){return {args,dispose(){disposal[kind]=(disposal[kind]??0)+1;}};}
function DataTexture(...args){Object.assign(this,res('texture',args));}
function SphereGeometry(...args){Object.assign(this,res('geometry',args));}
function MeshStandardMaterial(props){
 const resource=res('material',[props]); let onDispose;
 Object.assign(this,props,{addEventListener(type,fn){assert.equal(type,'dispose');onDispose=fn;},dispose(){resource.dispose();onDispose?.();}});
}
function Mesh(geometry,material){Object.assign(this,{geometry,material,userData:{}});}
const T={DataTexture, SphereGeometry, MeshStandardMaterial, Mesh, RGBAFormat:1,
 SRGBColorSpace:'srgb', NoColorSpace:'', LinearFilter:2,LinearMipmapLinearFilter:3,RepeatWrapping:4};
const {mesh,dispose}=createRigilOrbitGlobe(T,.38,64);
assert.equal(mesh.name,'acen-i-rigil-impact-observer');
assert.equal(mesh.geometry.args[0],.38);
assert.equal(mesh.material.map.args[0].length,64*32*4);
assert.equal(mesh.material.normalMap.args[0].length,64*32*4);
assert.equal(mesh.material.map.colorSpace,'srgb');
assert.equal(mesh.material.normalMap.colorSpace,'');
assert.equal(mesh.material.map.wrapS,T.RepeatWrapping);
assert.equal(mesh.material.normalMap.generateMipmaps,true);
assert.strictEqual(mesh.userData.rigilIObservation,target);
assert.throws(()=>createRigilOrbitGlobe(T,0));
assert.throws(()=>createRigilOrbitGlobe(T,1,51));
dispose();dispose();
assert.deepEqual(disposal,{texture:3,material:1,geometry:1});
// The templates must never alias upload memory owned by an independent orbit stage.
let t=performance.now();
prewarmRigilOrbitTextures();
const bakeMs=performance.now()-t;
const expected=[
  '1d63c78d918bbd0d45aec015ecf7a0be3aabfe19d12f2be4b2923f146d6b2f80',
  '74d69f73158ee58e5171ff0c7eeb3d7ca02f4c637be0bb7d6ce6758ec5e7833d',
];
const contents=c=>[c.mesh.material.map,c.mesh.material.normalMap].map(tex=>tex.args[0]);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const first=createRigilOrbitGlobe(T,.38),second=createRigilOrbitGlobe(T,.7);
const firstBytes=contents(first), secondBytes=contents(second);
assert.ok(first.mesh.userData.setRigilGeology('survey'));
assert.equal(sha(first.mesh.material.map.args[0]), '6c46257e0f0a2a6a7a7aaf74ca538adbb6bd8aab07fdea97d47cd0aad95eef60');
assert.equal(first.mesh.userData.setRigilGeology('planet'),false);
assert.ok(first.mesh.userData.setRigilGeology('natural'));
assert.equal(sha(first.mesh.material.map.args[0]),expected[0]);
assert.notStrictEqual(first.mesh.material.map,second.mesh.material.map);
assert.notStrictEqual(first.mesh.material.normalMap,second.mesh.material.normalMap);
assert.deepEqual(firstBytes.map(sha),expected);
assert.deepEqual(secondBytes.map(sha),expected);
for(const [i,bytes] of firstBytes.entries()){assert.notStrictEqual(bytes.buffer,secondBytes[i].buffer);bytes[10]^=0xff;}
assert.deepEqual(secondBytes.map(sha),expected);
assert.notDeepEqual(firstBytes.map(sha),expected);
first.dispose();
assert.deepEqual(disposal,{texture:6,material:2,geometry:2});
assert.deepEqual(secondBytes.map(sha),expected);
second.dispose();
assert.deepEqual(disposal,{texture:9,material:3,geometry:3});

const warmMs=[];
for(let i=0;i<8;i++) {
  t=performance.now();
  const globe=createRigilOrbitGlobe(T,.38);
  warmMs.push(performance.now()-t);
  if(i===0)assert.deepEqual(contents(globe).map(sha),expected);
  // Stage's own normal route disposes via the material event.
  globe.mesh.material.dispose();globe.mesh.geometry.dispose();
}
assert.deepEqual(disposal,{texture:33,material:11,geometry:11});
console.log(JSON.stringify({status:'PASS',target:target.id,checks:'routing, terrain and UV, stable baseline texel SHA-256, isolated mutable uploads, disposal across mounts',peakEjecta,peakRim,...(process.argv.includes('--bench')?{node:process.version,bakeMs,warmMs,scope:'CPU bake/upload-copy with Three stub; no GPU'}:{})}));
