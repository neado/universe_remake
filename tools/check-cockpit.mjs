import assert from 'node:assert/strict';
import { createEarthCockpit } from '../src/scene/earth-cockpit.js';
import { earthHelmStatus, takeEarthHelm, stepEarthHelm } from '../src/scene/planet-approach.js';
import { steerWindRoute, WIND_ROUTES } from '../src/scene/earth-wind-route.js';
import { flightDials } from '../src/ui/flight-console.js';

const deck=createEarthCockpit();
const route={world:'earth',level:0,direction:1,tilt:0};
assert(takeEarthHelm(route));
const p=route.manual;
assert.equal(earthHelmStatus(route).contact,true);
const task={flight:'ground',done:{ground:true,gallery:true}};
const nav=steerWindRoute(p,task);
assert.equal(nav.cue.key,'ground');
assert.equal(nav.cue.error,0);
assert.equal(nav.cue.distance,520);
assert.equal(nav.complete,false);
const player={}, flat=()=>0;
for(let i=0;i<100;i++) stepEarthHelm(route,player,1/60,new Set(['Space']),flat);
assert(p.height>10 && !earthHelmStatus(route).contact);
const dials=flightDials(route,100,{height:p.height,speed:20});
assert.equal(dials.velocity,'72');
assert.equal(dials.altitude,Math.round(p.height).toString());
assert.equal(dials.altitudeUnit,'m');
const disposals=new Set();
deck.root.traverse(o=>{
  if(!o.geometry)return;
  const positions=o.geometry.getAttribute('position');
  assert(positions.array.every(Number.isFinite));
  for(let i=0;i<positions.count;i++){
    assert(positions.getZ(i)<-deck.camera.near || !o.position.equals(deck.root.position));
  }
  o.geometry.addEventListener('dispose',()=>disposals.add(o.geometry));
});
const renderer={autoClear:true,clearDepth(){this.cleared=true;},render(scene,camera) {
  assert(this.cleared && !this.autoClear);
  assert.equal(scene,deck.scene); assert.equal(camera,deck.camera);
}};
for(const aspect of [16/9,390/844,844/390]){
  deck.update(p,.12,true,aspect);
  deck.render(renderer,aspect);
  assert.equal(deck.camera.aspect,aspect);
  assert(renderer.autoClear && deck.root.visible);
  assert(Math.abs(deck.root.scale.x/aspect-9/16)<.0001);
  assert.equal(deck.root.rotation.x,0);
}
deck.dispose();
assert(disposals.size>18 && deck.scene.children.length===0);
for (const key of ['ground','gallery']){
  if(key==='gallery') steerWindRoute(p,task,true);
  for (let i=0;i<3;i++){
    const next=WIND_ROUTES[key].points[i];
    Object.assign(p,{x:next.x,z:next.z,height:next.altitude});
    assert.equal(steerWindRoute(p,task).cue.index,i+1);
  }
  assert.equal(nav.cue.returning,true);
  Object.assign(p,{x:0,z:7,height:0,groundHeight:0,vx:0,vy:0,vz:0});
  assert.equal(steerWindRoute(p,task).complete,true);
}
assert.equal(steerWindRoute(p,task,true).key,'home');
const fresh=steerWindRoute({...p,nav:null},null);
assert(!fresh.switchable && fresh.cue.arrived && fresh.key==='home');
console.log('GARDEN_HELM_PASS',disposals.size,'meshes released, desktop and portrait optics, height, contact and six gates');
