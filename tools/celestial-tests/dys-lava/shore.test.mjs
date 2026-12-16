import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {STAR_SYSTEMS} from '../../../src/explore/explore-systems-catalog.js';
import {getBodyShowcaseMeta,sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {getCelestialPhenomenonTag} from '../../../src/explore/celestial-phenomena.js';
import {skyFamily,skyLabel,createPass} from '../../../src/explore/sky-pass.js';
import {buildSkyEffects} from '../../../src/explore/sky-effects.js';
import {BOUNDARY,exact,ID,SYSTEM,SOURCE,VIEWS} from '../../../src/celestial-observers/dys-lava/model.js';
import {buildRiftLake} from '../../../src/celestial-observers/dys-lava/globe.js';
import {W,H,R,bake,profile,average} from '../../../src/celestial-observers/dys-lava/terrain.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM),spec=system.wonders.find(s=>s.id===ID);
const center=new T.Vector3(...spec.pos),star=new T.Vector3(...system.starPos);

test('only the registered natural body is wired; the scientific limit is explicit',()=>{
 assert.ok(exact(SYSTEM,spec));
 for (const sys of STAR_SYSTEMS)for (const item of sys.wonders)assert.equal(exact(sys.id,item),item===spec);
 for(const change of [{terrainSignature:null},{planetType:'gas'},{procedural:true},{parentId:'other'},{isStarAnchor:true},{isStation:true}]){
  assert.equal(exact(SYSTEM,{...spec,...change}),false);
 }
 assert.equal(exact('gargantua-bh',spec),false);
 assert.match(getBodyShowcaseMeta(spec).subtitle,/双湾/);
 assert.match(getCelestialPhenomenonTag(spec),/虚构熔岩星/);
 assert.ok(SOURCE.startsWith('https://science.nasa.gov/photojournal/'));
 assert.match(BOUNDARY,/虚构行星.*木卫一.*不是可见光照片或测温.*不推断成分/);
});

test('sliding mean exactly matches independent direct averaging, including wrap and polar clamp',()=>{
 const w=19,h=13,map=new Uint8Array(4*w*h);
 for(let i=0;i<w*h;i++){map[4*i+2]=(i*91+13)%256;map[4*i]=i;}
 const before=map.slice();
 average(map,w,h,R);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const k=4*(y*w+x);let sum=0;
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){
   const row=Math.min(h-1,Math.max(0,y+j)),col=(x+i+w)%w;
   sum+=before[4*(row*w+col)+2];
  }
  assert.equal(map[k+3],Math.round(sum/(2*R+1)**2));
  assert.deepEqual(map.subarray(k,k+3),before.subarray(k,k+3));
 }
});
test('one fixed transect: averaging lowers the peak and increases the apparent FWHM',()=>{
 const {map,fine,coarse}=bake();assert.equal(map.length,W*H*4);
 assert.deepEqual(fine,profile(map,2));assert.deepEqual(coarse,profile(map,3));
 assert.equal(fine.x,coarse.x);assert.equal(fine.y,coarse.y);
 assert.equal(fine.width,5);assert.equal(coarse.width,14);
 assert.equal(fine.peak,1);assert.equal(coarse.peak.toFixed(2),'0.55');
});
test('every interpolated cinematic pose stays clear of the moving body at desktop and portrait',()=>{
 const mesh=new T.Group();mesh.position.copy(center).addScalar(5);
 for(const aspect of [.53,1.6]){
  const ctx={THREE:T,systemId:SYSTEM,aspect,starPos:system.starPos,wonders:[{...spec,mesh}]};
  for(let i=0;i<=100;i++){
   const p=sampleBodyShowcase(spec,i/100,ctx);
   assert.equal(p.riftLake,true);
   assert.ok(p.camWorld.distanceTo(mesh.position)>1.6*spec.radius);
   assert.ok(p.shipWorld.distanceTo(mesh.position)>1.23*spec.radius);
   assert.ok(Math.abs(p.fwdWorld.length()-1)<1e-7&&p.fov>36&&p.fov<=62);
  }
  const poses=Object.values(VIEWS).map(([u])=>sampleBodyShowcase(spec,u,ctx));
  for(let j=1;j<poses.length;j++)assert.ok(poses[j].camWorld.distanceTo(poses[j-1].camWorld)>7);
 }
});
test('single globe carries real thermal uniforms; only this exact sky pass suppresses vent FX',()=>{
 const o=buildRiftLake(T,spec,star),u=o.mesh.material.uniforms,live=o.group.userData.riftLake;
 const g=o.mesh.geometry;
 assert.equal(u.uRock.value.image.data,bake().map);assert.equal(u.uRiftLakeMode.value,0);
 for (const [i,key] of ['natural','relief','fine','coarse'].entries()){
  assert.ok(live.set(key));assert.equal(u.uRiftLakeMode.value,i);
  assert.equal(o.mesh.geometry,g);
 }
 assert.equal(live.set('invalid'),false);assert.equal(live.set('__proto__'),false);
 const item={spec,mesh:o.group},layer=buildSkyEffects(item,system.starPos),pass=createPass(item,system.starPos);
 assert.equal(layer.root.children.length,0);assert.equal(skyFamily(spec),'rift-lake');
 assert.equal(skyLabel(spec),'双湾碎岸');assert.equal(skyFamily({...spec,id:'bh-lava'}),'lava');
 assert.equal(skyFamily(system.wonders.find(w=>w.id==='dys-desert')),'desert');
 assert.equal(skyFamily(system.wonders.find(w=>w.id==='dys-ice')),'ice');
 for(let i=0;i<3;i++)assert.ok(pass.at(i).distanceTo(center)>1.3*spec.radius);
 layer.dispose();for(const d of o.disposables)d.dispose();
});
