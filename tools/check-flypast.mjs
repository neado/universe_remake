import assert from 'node:assert/strict';
import { PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import { FlypastField } from '../src/scene/flypast-field.js';
import { chartPassages } from '../src/scene/chart-passage.js';
import { ATLAS_SYSTEMS } from '../src/data/atlas-systems.js';
import { arrivalShots } from '../src/scene/arrival-shots.js';
import { followLimb, frameLimb } from '../src/explore/arrival-clearance.js';
import { FlightController } from '../src/explore/flight-controller.js';
import { createAtlasFreeFlight } from '../src/scene/atlas-free-flight.js';

let cases=0;
const kinds=new Set();
assert.deepEqual(Object.keys(chartPassages).sort(),ATLAS_SYSTEMS.map(s=>s.id).sort());
for(const id of Object.keys(arrivalShots))for(const unit of [1,.036]){
  const scene=new Scene(), camera=new PerspectiveCamera(), pose=new Quaternion();
  const ship=new Vector3(310,100,400), velocity=new Vector3(0,0,-15*unit);
  const field=new FlypastField(scene,id,ship,unit,unit<1);
  const passage=unit<1 ? chartPassages[id] : null;
  assert.equal(field.passage,passage);
  kinds.add(field.kind);
  const advance=dt=>{
    ship.addScaledVector(velocity,dt);
    camera.position.copy(ship).addScaledVector(new Vector3(0,2,18),unit);
    field.update(dt,ship,pose,velocity,camera);
    assert.ok(field.segments*2<=field.lines.geometry.attributes.position.count);
    for(const batch of field.root.children){
      if(!batch.isInstancedMesh)continue;
      assert.ok(batch.count<=batch.instanceMatrix.count);
      assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
    }
  };
  for(let i=0;i<50;i++)advance(.04);
  if(passage?.variant){
    assert.ok(field.wings.count>0 && field.wings.geometry.index.count<=15000);
    for(const attr of Object.values(field.wings.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
  if(passage?.bend)assert.equal(field.flow.material.uniforms.bend.value,passage.bend);
  if(passage?.mass)assert.ok(field.rocks.count>=20);
  assert.ok(field.visible>0&&field.segments>32&&field.passes>0,id);
  const reference=field.clusters[0].items[0].p.clone();
  const shift=new Vector3(25,4,90);
  ship.add(shift);
  field.followAnchor(shift);
  pose.setFromAxisAngle(new Vector3(0,1,0),.52);
  velocity.set(0,0,0);
  advance(0);
  assert.ok(field.clusters[0].items[0].p.distanceTo(reference)<1e-8,'scenery followed camera or jumped in orbit');
  assert.equal(field.segments,(field.ships?.count??0)*2,'dust did not stop');
  velocity.set(0,0,-100*unit).applyQuaternion(pose);
  for(let i=0;i<150;i++)advance(.04);
  assert.ok(field.clusters.length<=5 && field.serial>6);
  const resources=new Set();
  for(const obj of field.root.children){
    for(const res of [obj.geometry,obj.material,obj].filter(x=>x.dispose)){
      resources.add(res);res.addEventListener('dispose',()=>resources.delete(res));
    }
  }
  field.dispose();
  assert.equal(resources.size,0);
  assert.equal(scene.children.length,0);
  cases++;
}
assert.equal(kinds.size,5);

const body={x:0,y:0,z:0,radius:50};
const direction=new Vector3(0,0,-1);
const ship={position:new Vector3(0,60,0),velocity:direction.clone().multiplyScalar(15),yaw:0,pitch:0,roll:0};
followLimb(ship,direction,body,1/60);
assert.ok(ship.pitch<0&&ship.pitch>-.01);
const pitch=ship.pitch;
followLimb(ship,new Vector3(0,1,0),body,1/60);
assert.equal(ship.pitch,pitch,'interfered with a climb');
const eye=new Vector3(0,63,16), look=new Vector3(0,61,-42);
const distance=eye.distanceTo(ship.position);
const landmark={position:new Vector3(),radius:50};
frameLimb(eye,look,ship.position,landmark,direction);
assert.ok(eye.y>63 && look.y<61,'the horizon stayed out of frame');
assert.ok(Math.abs(eye.distanceTo(ship.position)-distance)<1e-7);
const before=eye.clone();
frameLimb(eye,look,ship.position,landmark,new Vector3(0,1,0));
assert.ok(eye.equals(before),'chase camera fought departure');
const dive=new Vector3(0,-.98,-.2).normalize();
const up=new Vector3(0,.2,-.98).normalize();
const pole=up.clone().multiplyScalar(61);
const eyePole=pole.clone().addScaledVector(dive,-16);
const lookPole=pole.clone().addScaledVector(dive,50);
const swungUp=frameLimb(eyePole,lookPole,pole,landmark,dive,up);
const axis=lookPole.sub(eyePole).normalize();
assert.ok(axis.z>0&&Math.abs(axis.dot(swungUp))<1e-6);
assert.ok(axis.cross(swungUp).x>.99,'inverted the polar pass');

const fc=new FlightController();
const env={passage:true,bodies:[{x:0,y:0,z:0,radius:500,landmark:true}]};
const step=(axes,n)=>{for(let i=0;i<n;i++)fc.step(1/60,ship,axes,env);};
step({forward:1},60);
assert.ok(ship.velocity.length()>13,'stuck at docking speed');
step({},30);
assert.ok(ship.velocity.length()>5,'abrupt stop');
step({braking:true},35);
assert.ok(ship.velocity.length()<.05,'brake did not stop');
step({forward:1,fine:true},50);
assert.ok(ship.velocity.length()<=4.51,'precision control unavailable');

// Holding W from a low pass must not transfer control to the surface.
const flight=createAtlasFreeFlight();
const globe={id:'ocean',position:new Vector3(),radius:20,landable:true};
const camera=new PerspectiveCamera();
camera.position.z=24;
const takeover={position:new Vector3(0,0,21),attitude:new Quaternion(),velocity:new Vector3(),scale:.26,bank:0};
flight.activate({camera,position:camera.position,targetPos:globe.position,scaleId:8,takeover});
flight.setKey('KeyW',true);
for(let i=0;i<240;i++){
  const event=flight.update(1/60,{bodies:[globe]});
  assert.ok(!event?.triggerLanding);
  assert.ok(flight.state.position.z>=globe.radius);
}
flight.requestEntry();
assert.equal(flight.update(1/60,{bodies:[globe]}).triggerLanding.id,globe.id);
flight.deactivate();
// Small worlds still allow an extended manual pass. A boost may accelerate
// the pass, but should not catapult a miniature rig across the entire chart.
const island={...globe,radius:1};
const local={...takeover,position:new Vector3(0,1.18,0),scale:.015};
const context={bodies:[island],skimBody:island.id};
flight.activate({camera,scaleId:7,takeover:local,targetPos:island.position});
flight.setKey('KeyW',true);
for(let i=0;i<300;i++)flight.update(1/60,context);
assert.ok(flight.state.position.length()<1.36 && flight.state.position.z<-.8);
assert.ok(flight.computeCameraPose()>59);
flight.setKey('ShiftLeft',true);
for(let i=0;i<33;i++)flight.update(1/60,context);
assert.ok(flight.state.speed/flight.state.rigScale<64);
assert.ok(flight.computeCameraPose()>65);
flight.setKey('ShiftLeft',false);
flight.addLookDelta(0,-325);
for(let i=0;i<180;i++)flight.update(1/60,context);
assert.ok(flight.state.position.length()>1.65,'climb was pulled back');
flight.deactivate();
console.log(JSON.stringify({result:'PASS',cases,kinds:[...kinds]}));
