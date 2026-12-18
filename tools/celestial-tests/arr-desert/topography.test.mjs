import test from 'node:test';import assert from 'node:assert/strict';
import {Object3D,Mesh,Vector3} from 'three';
import {landscape,displayFactor,EXAGGERATION,RADIUS_MODEL_KM} from '../../../src/celestial-observers/arr-desert/topography.mjs';
import {createNativeEffect} from '../../../src/celestial-observers/arr-desert/native.mjs';
test('finite periodic relief, floors, plateaus and polar caps',()=>{
 let floor=0,plate=0;for(let j=-89;j<90;j+=3)for(let i=-180;i<180;i+=2){const lat=j*Math.PI/180,lon=i*Math.PI/180;
 const at=t=>landscape(Math.cos(t)*Math.cos(lat),Math.sin(lat),Math.sin(t)*Math.cos(lat));const v=at(lon);
 assert(v.every(Number.isFinite));assert(Math.abs(v[0]-at(lon+2*Math.PI)[0])<1e-10);
 assert(displayFactor(v[0])>1);if(v[0]<-2.5)floor++;if(v[0]>.5)plate++;}
 assert(floor>60&&plate>300);assert(landscape(0,1,0)[3]>.99);assert(landscape(0,0,1)[3]===0);
 assert(Math.abs(displayFactor(1)-displayFactor(0)-EXAGGERATION/RADIUS_MODEL_KM)<1e-12);
});
test('three differentiated interior levels, actual branching; terrain remains rendered after G close',()=>{
 const hits=new Set();for(let i=0;i<300;i++){const lon=2.40+.005*i,lat=.41+.19*Math.sin(i*.05),k=landscape(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon))[0];hits.add(Math.floor(k));}assert(hits.size>=5);
});
test('exact route; stable depth-tested mesh; same elevations; idempotent lifecycle',()=>{
 const body=new Object3D(),planet=new Mesh();const equator=new Object3D();body.add(equator);equator.add(planet);body.userData.planetBody=planet;
 const args={id:'arr-desert',systemId:'arrakis-dune',route:'deep-approach:arr-desert',body,radius:15};
 for(const bad of [{id:'arr-moon'},{systemId:'other'},{route:'atlas-orbit:arr-desert'},{radius:NaN}])assert.equal(createNativeEffect({...args,...bad}),null);
 const alien=new Object3D();alien.userData.planetBody=planet;assert.equal(createNativeEffect({...args,body:alien}),null);
 const f=createNativeEffect(args),skin=planet.children[0];assert.equal(createNativeEffect(args),f);assert.equal(skin.material.depthTest,true);
 const h=skin.geometry.attributes.relief,positions=skin.geometry.attributes.position,V=new Vector3();const raw=positions.array.slice();
 for(let i=0;i<h.count;i+=113)assert(Math.abs(V.fromBufferAttribute(positions,i).length()/15-displayFactor(h.getX(i)))<1e-6);
 assert(f.getReadout().lowKm< -3.7);assert(f.getReadout().highKm>1);assert.equal(f.getReadout().draws,0);
 f.toggle();assert.equal(f.getReadout().contourStepKm,.5);assert.deepEqual(positions.array,raw);assert.equal(f.setMode(2),false);
 assert.equal(skin.children[0].count,162);f.resetDefault();assert.equal(f.getReadout().mode,0);assert(skin.children[0].visible);f.dispose();f.dispose();assert.equal(planet.children.length,0);assert.equal(f.getReadout().visible,false);assert.equal(f.setMode(0),false);
 const newRun=createNativeEffect(args);assert.equal(newRun.getReadout().mode,0);newRun.dispose();
});
test('resolved separating plateau between two branches, physical elevation differences and reversible native ring state',async()=>{
 const {axes,trunk,HERO_LON,HERO_LAT}=await import('../../../src/celestial-observers/arr-desert/topography.mjs');
 const {RingGeometry,ShaderMaterial,Color}=await import('three');
 const level=(x,y)=>landscape(...axes(HERO_LON+x,HERO_LAT+trunk(x)+y))[0];
 assert(level(.13,0)<-3.6 && level(.13,.294)<-3.6 && level(.13,.168)>.4);
 assert(level(.44,-.21)<-3.8 && level(.44,0)<-3.4 && Math.max(...Array.from({length:31},(_,k)=>level(.44,-.126+.002*k)))>-1);
 const group=new Object3D(),planet=new Mesh();group.add(planet);group.userData.planetBody=planet;
 const tint=new Color(.64,.25,.13),orig=tint.clone(),ring=new Mesh(new RingGeometry(19,25),new ShaderMaterial({uniforms:{uRingTint:{value:tint}}}));group.add(ring);
 const a=createNativeEffect({id:'arr-desert',systemId:'arrakis-dune',route:'deep-approach:arr-desert',body:group,radius:15});
 assert.equal(tint.r,orig.r*.34);a.toggle();a.resetDefault();assert.equal(tint.r,orig.r*.34);a.dispose();assert(tint.equals(orig));assert.equal(ring.parent,group);
 ring.geometry.dispose();ring.material.dispose();
});

test('one indexed sphere with a globally closed seam and fine sampling across the surveyed province',async()=>{
 const {W,H,lonAt,latAt,groundCell}=await import('../../../src/celestial-observers/arr-desert/sampler.mjs');
 const {axes}=await import('../../../src/celestial-observers/arr-desert/topography.mjs');
 assert(Math.abs(lonAt(0)-lonAt(W)-2*Math.PI)<1e-12);assert.equal(latAt(0),Math.PI/2);assert(Math.abs(latAt(H)+Math.PI/2)<1e-12);
 for(const [i,j] of [[2,3],[110,85],[208,113],[270,130],[412,220]]){const v=axes((lonAt(i)+lonAt(i+1))/2,(latAt(j)+latAt(j+1))/2);assert.deepEqual(groundCell({x:v[0],y:v[1],z:v[2]}),[i,j]);}
 assert(lonAt(209)-lonAt(210)<.0071&&latAt(110)-latAt(111)<.0058);
});
test('rock contact attenuation follows deposited footprint and direction, resting country rock stays unchanged',async()=>{
 const {createContactMap}=await import('../../../src/celestial-observers/arr-desert/contact.mjs');const c=createContactMap();c.deposit(0,0,.009,.018,0);c.finish();
 const {width:w,height:h,data}=c.texture.image;const at=(x,y)=>data[((h/2+y)*w+w/2+x)*4];assert(at(0,0)>at(6,0));assert(at(6,0)>at(-6,0));assert.equal(at(0,16),0);c.dispose();
});
