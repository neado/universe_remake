import assert from 'node:assert/strict';
import { BASIN, RIGIL_STATIONS, createRigilOrbitGlobe, resolveRigilI, sampleRigilNormal, sampleRigilTerrain, target, uvDirection } from '../../../src/celestial-observers/acen-i/rigil-i.mjs';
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
assert.deepEqual(disposal,{texture:2,material:1,geometry:1});
console.log(JSON.stringify({status:'PASS',target:target.id,checks:'routing, terrain feature range, UV seam, unit normals, opposite raking lights, sphere/resource contract',peakEjecta,peakRim}));
