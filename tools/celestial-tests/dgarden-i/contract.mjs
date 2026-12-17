import assert from 'node:assert/strict';
import { DG_ID,DG_SYSTEM,DG_PARENT,DG_DISCLOSURE,DG_SITES,DG_VIEWS,
  isAureliaDTarget,createAureliaDObservation,createAureliaDGlobe,prewarmAureliaD,
} from '../../../src/celestial-observers/dgarden-i/observer.mjs';
import { getStarSystemPreset } from '../../../src/data/star-systems-catalog.js';
import { buildIntraSystemWarpTargets,createAtlasWarpDrive } from '../../../src/scene/atlas-warp-drive.js';

const targets=buildIntraSystemWarpTargets(getStarSystemPreset(DG_SYSTEM));
const selected=targets.filter(isAureliaDTarget);
assert.equal(selected.length,1);
const [target]=selected;
assert.deepEqual([target.id,target.parentId,target.name], [DG_ID,DG_PARENT,'Aurelia-D']);
const excluded=['dyson-horizon-star','dyson-relay-inner','dyson-garden','dyson-ice-outpost','dice-i','dyson-shepherd','dshep-i','dshep-ii'];
for(const id of excluded) {
  const actual=targets.find(x=>x.id===id);
  assert(actual,id);
  assert.equal(isAureliaDTarget(actual),false,id);
}
for(const wrong of [null,{...target,parentId:'dyson-relay-inner'},{...target,isMoon:false},
  {...target,isStar:true},{...target,procedural:true},{...target,systemId:'generated-H'},
  {...target,body:{...target.body,id:'dice-i'}},{...target,body:{...target.body,parentId:'dyson-relay-inner'}},
  {...target,body:{...target.body,systemId:'other'}},{...target,body:{...target.body,isMoon:false}},
]) assert.equal(isAureliaDTarget(wrong),false);
assert.equal(isAureliaDTarget({...target.body,parentId:DG_PARENT,systemId:DG_SYSTEM,isMoon:true}),true);
assert.match(DG_DISCLOSURE,/虚构/);

const arrivals=[];
const warp=createAtlasWarpDrive({onSwitchDestination:(dest,mode)=>arrivals.push([dest,mode])});
function begin(){assert.equal(warp.start(target,{mode:'intra',reducedMotion:true}),true);}
function drain(){for(let i=0;i<120;i++)warp.step(.016);}
begin();
warp.step(.012);
warp.cancel();
drain();
assert.equal(arrivals.length,0);
for(let index=0;index<2;index++){
  begin();
  drain();
  assert.equal(arrivals.length,index+1);
  assert.deepEqual(arrivals[index],[target,'intra']);
  assert.equal(warp.isActive(),false);
}

const [crown,terrace,rays]=DG_SITES.map(x=>x.normal);
const run=createAureliaDObservation();
assert.equal(run.inspect(crown).id,'bright-crown');
assert.equal(run.inspect(crown.map(x=>-x)),null);
assert.throws(()=>run.inspect([0,0,0]),RangeError);
assert.throws(()=>run.inspect([1,NaN,0]),TypeError);
assert.equal(run.record(crown).evidence,'fictional-model');
run.record(crown);
assert.equal(run.snapshot().records.length,1);
run.setMode('relief');
run.record(crown);
run.record(terrace);
assert.equal(run.snapshot().complete,false);
run.setMode('ejecta');
run.record(rays);
assert.equal(run.snapshot().complete,true);
assert(Object.isFrozen(run.snapshot().records));
run.close();
run.close();
assert.throws(()=>run.record(rays),/closed/);
assert.throws(()=>run.setMode('relief'),/closed/);
assert.equal(createAureliaDObservation().snapshot().records.length,0);

class Vec {normalize(){return this;}}
class Sphere {
  constructor(radius){this.radius=radius;}
  computeBoundingSphere(){this.boundingSphere={radius:this.radius};}
}
class Material {
  constructor(params){Object.assign(this,params);}
  addEventListener(k,cb){this[k]=cb;}
  removeEventListener(k,cb){assert.equal(this[k],cb);delete this[k];}
}
class DataTexture {
  constructor(array,w,h){this.array=array;this.w=w;this.h=h; this.released=0;}
  dispose(){this.released++;}
}
class Mesh {constructor(geometry,material){Object.assign(this,{geometry,material,userData:{}});}}
const THREE={Sphere,DataTexture,Vector3:Vec,SphereGeometry:Sphere,ShaderMaterial:Material,Mesh};
const prewarms=prewarmAureliaD();
assert.strictEqual(prewarmAureliaD(),prewarms);
await prewarms;
const m=createAureliaDGlobe(THREE,20);
assert.equal(m.geometry.radius,20);
assert.equal(m.material.uniforms.uMode.value,0);
m.userData.setAureliaDMode('ejecta');
assert.equal(m.material.uniforms.uMode.value,2);
assert.throws(()=>m.userData.setAureliaDMode('heat-map'),RangeError);
assert.throws(()=>createAureliaDGlobe(THREE,-1),RangeError);
assert.equal(new Set(DG_VIEWS.map(x=>x.id)).size,12);
const second=createAureliaDGlobe(THREE,11);
const a=m.material.uniforms.uTerrain.value,b=second.material.uniforms.uTerrain.value;
assert.notEqual(a,b);
assert.equal(a.array,b.array);
assert.equal(a.mipmaps.length,12);
let bytes=0;
for(const [level,item] of a.mipmaps.entries()) {
  assert.equal(item.width,2048>>level);
  assert.equal(item.height,Math.max(1,1024>>level));
  assert(item.data instanceof Uint16Array);
  bytes+=item.data.byteLength;
  for(const bits of item.data)if((bits&0x7c00)===0x7c00)throw Error('Non-finite terrain');
}
assert.equal(bytes,22369624);
assert.equal(a.generateMipmaps,false);
m.material.dispose();
assert.equal(a.released,1);
assert.equal(b.released,0);
second.material.dispose();
assert.equal(b.released,1);
assert.equal(createAureliaDObservation().inspect(crown.map(x=>x*1.6e308)).id,'bright-crown');
console.log('Aurelia-D: pinned catalog gate, eight native negatives, warp arrival & cancel/re-entry, observation lifecycle, component mode API & shot inventory PASS');
