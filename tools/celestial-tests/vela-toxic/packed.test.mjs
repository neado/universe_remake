import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import * as T from 'three';
import {bakeVelaFront,tagID} from '../../bake-vela-front.mjs';
import {decodeFrontPayload} from '../../../src/celestial-observers/vela-toxic/packed.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const factors=['5087210fa6fbadfc73813fde4f3eb53b047fff50e07055d90438eca902eec2ae','451e4ca04674e3a1bc87dde4ae766f87beb6f75aeb6bb0d4a7d4c233b31feb23'];
const pixels=['3b3dce4eb1d525ced7931743259fa130283ebe3aadd4b2b58e52f8326f545214','9b8f2079ae2904ca772c33e6b8594aea0fd4b0eadd1b464dd0dc9ee32252cb6d'];
const fixture=r=>{const body=new T.Group(),stock=new T.SphereGeometry(r,24,16),mat=new T.MeshBasicMaterial(),sphere=new T.Mesh(stock,mat),layer=new T.Group();
 layer.name='PlanetaryDynamicCloudShell';sphere.add(layer);body.add(sphere);body.userData={planetBody:sphere,sunDir:new T.Vector3(1,0,0)};return {stock,mat,sphere,layer,ctx:{body,id:'vela-toxic',systemId:'vela-pulsar',route:'deep-approach:vela-toxic'}};};
const cpuMs=s=>{const t=process.cpuUsage(s);return +(0.001*(t.user+t.system)).toFixed(2);};
const saved=Object.getOwnPropertyDescriptor(globalThis,'document');
test('lossless offline bake, target-only reads, full geometry/colour parity, exact disposal across both modes',async()=>{
 let tag=null,reads=0; const counts=[];
 Object.defineProperty(globalThis,'document',{configurable:true,value:{getElementById(id){assert.equal(id,tagID);reads++;return tag;}}});
 try{
  const {createNativeEffect}=await import('../../../src/celestial-observers/vela-toxic/native.mjs');
  assert.equal(reads,0,'module import/ordinary flight must not read payload');
  const c0=process.cpuUsage(),t0=performance.now(),payload=bakeVelaFront(),bakedMs=performance.now()-t0,bakeCpuMs=cpuMs(c0),ds=[];
  const b64len=payload.length-5;
  assert(payload.startsWith('AVF1:'));assert(b64len<=1750000,'per-target standalone HTML growth must not silently expand');
  for(let i=0;i<3;i++){const c=process.cpuUsage(),s=performance.now(),xs=decodeFrontPayload(payload);ds.push({wallMs:+(performance.now()-s).toFixed(2),processCpuMs:cpuMs(c)});
   for(let m=0;m<2;m++){assert.equal(digest(xs[m].rgba),pixels[m]);assert.equal(digest(new Uint8Array(xs[m].factors.buffer)),factors[m]);}}
  const damaged=Buffer.from(payload.slice(5),'base64');damaged[damaged.length-1]^=1;
  assert.throws(()=>decodeFrontPayload('AVF1:'+damaged.toString('base64')),/checksum/);
  const realTag={type:'application/octet-stream',textContent:payload};
  for(const [radius,sequence] of [[15.2,['old','packed']],[3,['packed','old']],[15.2,['packed','old']],[1,['old','packed']]]){
   let snapshot=null;const round=[];
   for(const variant of sequence){
    const {ctx,sphere,stock,mat,layer}=fixture(radius);
    tag=variant==='packed'?realTag:null;const oldReads=reads;
    for(const bad of [{id:'vela-moon'},{id:'vela-belt'},{route:'deep-approach:vela-moon'},{systemId:'arrakis-dune'}])assert.equal(createNativeEffect({...ctx,...bad}),null);
    assert.equal(reads,oldReads);
    const c=process.cpuUsage(),start=performance.now(),eff=createNativeEffect(ctx),ms=performance.now()-start,procMs=cpuMs(c);
    // Report timings only, not a portable threshold or a claim about entry/game/UI.
    round.push({variant,wallMs:+ms.toFixed(2),processCpuMs:procMs});assert.equal(reads,oldReads+1);
    assert.equal(createNativeEffect(ctx),null);assert.equal(reads,oldReads+1);
    const g0=sphere.geometry,m0=sphere.material,t0=m0.uniforms.deck.value;
    let disp=0;const pair=[];
    for(let m=0;m<2;m++){
     const read=eff.setMode(m),g=sphere.geometry,map=sphere.material.uniforms.deck.value;
     g.addEventListener('dispose',()=>disp++);map.addEventListener('dispose',()=>disp++);
     assert.equal(map.format,T.RGBAFormat);assert.equal(map.wrapS,T.RepeatWrapping);assert(map.generateMipmaps);assert.equal(map.minFilter,T.LinearMipmapLinearFilter);assert.equal(map.magFilter,T.LinearFilter);
     const row={attrs:{},index:g.index.array,rgba:map.image.data,probe:read.actualProbeR,vertex:read.crestVertex,radius:g.boundingSphere.radius,center:g.boundingSphere.center.toArray()};
     assert.deepEqual([map.image.width,map.image.height],[1280,640]);assert.equal(digest(row.rgba),pixels[m]);
     for(const [key,attr] of Object.entries(g.attributes))row.attrs[key]=attr.array;
     pair.push(row);
    }
    if(snapshot)assert.deepEqual(pair,snapshot);else snapshot=pair;
    assert.equal(reads,oldReads+1);eff.resetDefault();assert.equal(sphere.geometry,g0);assert.equal(sphere.material,m0);assert.equal(m0.uniforms.deck.value,t0);
    m0.addEventListener('dispose',()=>disp++);eff.dispose();eff.dispose();assert.equal(sphere.material,mat);assert.equal(sphere.geometry,stock);assert(layer.visible);
    assert.equal(disp,5,'both geometry/map resources and owned material disposed exactly once');
    stock.dispose();mat.dispose();
   }
   counts.push({radius,round});
  }
  // Build step and mounted CPU objects only; exclude GPU and standalone HTML parser/transport.
  console.log(JSON.stringify({packagedBase64Bytes:b64len,compressedBytes:Buffer.from(payload.slice(5),'base64').length,payloadSHA256:digest(payload),buildWallMs:bakedMs,buildProcessCpuMs:bakeCpuMs,threeDecodes:ds,mounts:counts}));
 }finally{if(saved)Object.defineProperty(globalThis,'document',saved);else delete globalThis.document;}
});
