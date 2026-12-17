import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {STAR_SYSTEMS,createCygnusBridgeCurve} from '../../../src/explore/explore-scene.js';
import {sampleBodyShowcase} from '../../../src/explore/cinematic-dives.js';
import {STAGES,ID,SYSTEM,exact} from '../../../src/celestial-observers/bin-lava/model.js';
import {bake,lithology,SIDE,SPAN} from '../../../src/celestial-observers/bin-lava/terrain.js';
import {buildAshIsland} from '../../../src/celestial-observers/bin-lava/globe.js';

const system=STAR_SYSTEMS.find(s=>s.id===SYSTEM);
const spec=system.wonders.find(b=>b.id===ID),moon=system.wonders.find(b=>b.id==='bin-moon');
const star=new T.Vector3(...system.starPos),pair=createCygnusBridgeCurve(star);
const chart=buildAshIsland(T,spec,star,pair),controls=chart.group.userData.ashIsland;
const ctx={THREE:T,systemId:SYSTEM,starPos:system.starPos,wonders:[{...spec,mesh:chart.group},moon]};
test('only the signed, non-procedural native lava body mounts',()=>{
 const matches=STAR_SYSTEMS.flatMap(s=>s.wonders.filter(w=>exact(s.id,w)));
 assert.deepEqual(matches,[spec]);
 for(const fields of [{planetType:'moon'},{planetVariant:0},{terrainSignature:'other'},{parentId:'bin-stars'},{procedural:true},{isStarAnchor:true},{isStation:true},{isAsteroidBelt:true},{ring:true}])assert.equal(exact(SYSTEM,{...spec,...fields}),false);
 assert.equal(exact('sol',spec),false);
 assert.ok(!sampleBodyShowcase(moon,.43,ctx).ashIsland);
});
test('two distinct arrivals detour around immutable terrain and converge east',()=>{
 const {north,south,pixels,end}=bake();
 const pt=(x,y)=>Math.floor((x/SPAN+.5)*SIDE)+SIDE*Math.floor((y/SPAN+.5)*SIDE);
 const t=(x,y)=>pixels[4*pt(x,y)]/255;
 const nw=pt(-.249,.085),sw=pt(-.238,-.108),up=pt(0,.14),down=pt(0,-.14),east=pt(.24,.05),isle=pt(0,0);
 assert.equal(north[nw],0);assert.ok(south[sw]>0&&south[sw]<north[sw]);
 assert.ok(north[up]<south[up]&&north[down]>south[down]);
 assert.ok(Math.abs(north[east]-south[east])/end<.04);
 assert.ok(.8<t(.24,.05)&&t(.24,.05)<.94);
 assert.ok(.41<t(0,.14)&&t(0,.14)<.57);
 assert.equal(north[isle],Infinity);assert.equal(south[isle],Infinity);assert.equal(pixels[4*isle+1],0);
 assert.ok(lithology(0,0,1)[0]>lithology(0,.14,.99)[0]+.025);
});
test('paused optics alter only time; exit restores dual stellar lighting',()=>{
 const {body,group,update}=chart,u=body.material.uniforms;
 const start=[u.uRed.value.clone(),u.uBlue.value.clone()],verts=body.geometry.attributes.position.array.slice();
 assert.ok(start[0].distanceTo(start[1])>.01);
 controls.setObservation(true);
 const pos=group.position.clone();group.position.set(723,115,-502);
 update(50,star.clone().sub(group.position));
 for(const [t] of Object.values(STAGES)){
   assert.ok(controls.setTime(t));assert.equal(u.uIslandTime.value,t);
   assert.deepEqual(start,[u.uRed.value,u.uBlue.value]);
 }
 assert.ok(!controls.setTime(NaN)&&!controls.setTime(1.1));
 assert.deepEqual(verts,body.geometry.attributes.position.array);
 controls.setObservation(false);
 assert.notDeepEqual(start,[u.uRed.value,u.uBlue.value]);assert.equal(u.uIslandTime.value,.5);
 group.position.copy(pos);update(0,star.clone().sub(pos));
});
test('all camera and craft poses outside the terrain but inside the closest possible satellite',()=>{
 const r0=new T.Vector3(...spec.pos).distanceTo(new T.Vector3(...moon.pos));
 const peri=r0*(1-.035)/(1-.035*.25),minClearance=peri-moon.radius*1.3;
 for(const aspect of [.4,.75,1,1.6,2.4])for(let i=0;i<=1000;i++){
  const p=sampleBodyShowcase(spec,i/1000,{...ctx,aspect});
  assert.ok(p.ashIsland);
  for(const eye of [p.camWorld,p.shipWorld]){
   const len=eye.distanceTo(chart.group.position);
   assert.ok(len>spec.radius*1.1&&len<minClearance,'radius '+len);
  }
 }
});

