import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3,Matrix4,Box3 } from 'three';
import { createA03Station } from '../../src/explore/a03-station.js';
import { createCityTraveler } from './traveler.mjs';
import { createCivicHeroDirector } from './hero-native.mjs';
const mats=()=>({worldEye:new Vector3(),worldAim:new Vector3(),worldUp:new Vector3()});
function harness(active){
 const hero=createCivicHeroDirector(),station=createA03Station(false,hero),frame=mats(),world=new Matrix4();
 hero.set(active);
 const models=[];
 const r={render(hall,camera){models.push({hall,camera});},clearDepth(){}};
 return {hero,station,frame,world,models,r,
    sim(n,dt=1/60){for(let i=0;i<n;i++)station.pose(dt,9/16,world,frame);},
    pose(dt){station.pose(dt,9/16,world,frame);station.draw(r);return models.at(-1);}
 };
}
const bootNames=hero=>{const b=[];hero.root.traverse(o=>{if(o.name==='LowTransitBoot')b.push(o);});return b;};
test('optional actor does not change normal native walker, rail, camera, or saves',()=>{
 const plain=createA03Station(false),pframe=mats(),h=harness(false);
 plain.walker.key('KeyW',true);h.station.walker.key('KeyW',true);
 for(let i=0;i<180;i++){
   h.station.pose(1/60,9/16,h.world,h.frame);plain.pose(1/60,9/16,h.world,pframe);
 }
 assert.deepEqual(plain.read(),h.station.read());assert.deepEqual(pframe,h.frame);
 assert(!h.hero.root.visible);
 assert(h.pose(1/60).camera!==h.hero.camera);
 h.station.dispose();plain.dispose();
});
test('native approach moves the same actor, plants the feet, and keeps the camera portrait',()=>{
 const h=harness(true),arr=[];
 h.station.walker.key('KeyW',true);
 for(let i=0;i<135;i++){
   const {camera}=h.pose(1/60), actor=h.hero.read();arr.push(actor);
   const {x,y,z}=h.hero.root.position;
   assert.equal(y,0);assert.equal(x,h.station.read().x);assert.equal(z,-h.station.read().d);
   assert(camera===h.hero.camera&&camera.aspect===9/16);
   assert(Math.abs(camera.position.x)<=1.69&&camera.position.distanceTo(h.hero.root.position)>.8);
 }
 assert(arr.at(-1).z< -4.9);assert(arr.some(p=>p.effort>.98));
 const [a,b]=bootNames(h.hero);assert.equal(a.parent,b.parent);
 let grounded=0,trail=[];
 for(let i=0;i<90;i++){
   h.sim(1);const foot=a.getWorldPosition(new Vector3());
   if(i&&foot.y===0&&trail.at(-1)?.y===0){assert(Math.abs(foot.z-trail.at(-1).z)<.00035);grounded++;}
   trail.push(foot);
 }
 assert(grounded>25);
 h.station.walker.key('KeyW',false);h.station.look(175,0);h.sim(54);
 assert(Math.abs(h.hero.read().gaze)>.30,'stop to look at the bay, torso remains still');
 assert.equal(h.hero.read().effort,0);
 assert(bootNames(h.hero).every(b=>b.position.y===0));
 h.station.dispose();
});
test('actual train door gate, board command, step inside, off and return use the same model',()=>{
 const h=harness(true);const group=h.hero.root;assert(!h.station.boardTrain());
 h.station.walker.guide(1);h.sim(470);assert(h.station.read().atLookout);assert(h.station.callTrain());
 h.sim(254);assert.equal(h.station.read().rail.phase,'ready');assert(!h.station.boardTrain(),'cannot fake board before the player reaches actual door');
 h.station.walker.guide(2);h.sim(340);assert(h.station.read().atTrain);assert(h.station.boardTrain());
 h.pose(1/60);assert(h.station.read().rail.aboard);assert(h.hero.read().aboard);
 assert.equal(group,h.hero.root);
 const first=group.position.clone(),clips=[];
 for(let i=0;i<170;i++){h.sim(1);clips.push(group.position.clone());}
 assert(first.distanceTo(clips.at(-1))>.84);assert(clips.every(p=>p.y===0&&p.x>.46&&p.z>-.86));
 assert(h.hero.read().gaze<-.20);assert(h.hero.read().effort===0);
 // Playing the entire native trip, not changing the transport or itinerary.
 h.sim(1300);assert.equal(h.station.read().rail.phase,'returned');assert(h.station.getOffTrain());
 h.pose(1/60);assert(!h.hero.read().aboard);assert(h.station.read().atTrain);
 h.station.walker.guide(-1);h.sim(740);assert(h.station.read().atGate);
 h.hero.set(false);assert(h.pose(1/60).camera!==h.hero.camera);
 h.station.dispose();assert(!group.parent);
});
test('authentic adult model is visible and stopped gaze preserves shared anatomical collar',()=>{
 const {root,pose}=createCityTraveler();
 const head=root.getObjectByName('UncoveredHumanHead');
 const garment=root.getObjectByName('SoftLowCollar');
 const n=new Vector3(0,1.463,-.024),gap=new Vector3(0,-.0065,0);
 for(const gazeYaw of [-.63,0,.64]){
  pose({gazeYaw,gazePitch:.12});root.updateMatrixWorld(true);
  assert(Math.abs(head.rotation.y-gazeYaw)<.001);
  assert(head.localToWorld(n.clone()).distanceTo(garment.localToWorld(n.clone()).add(gap))<1e-8);
 }
 const size=new Box3().setFromObject(root).getSize(new Vector3());
 assert(size.y>1.72&&size.y<1.82);
});