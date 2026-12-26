import assert from 'node:assert/strict';
import { Group, PerspectiveCamera, Vector3 } from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import { createPass, skyFamily } from '../src/explore/sky-pass.js';
import { echoHeading, readBearing, echoReceiver } from '../src/explore/echo-bearing.js';
import { WarpFraming } from '../src/explore/warp-framing.js';
import { distantEchoes, signature, playEcho } from '../src/explore/echo-routes.js';
import { endPass, passScale } from '../src/explore/sky-navigation.js';

const sources = STAR_SYSTEMS.flatMap(s => s.wonders.filter(skyFamily));
const waves = sources.map(s => signature(s.id));
assert.equal(new Set(waves.map(w => w.path)).size,sources.length);
assert.equal(new Set(waves.map(w => [w.tone,w.interval].join('/'))).size,sources.length);
for (const source of sources) {
  const pass = { radius:source.radius };
  const scale = passScale(pass);
  assert.equal(passScale(pass,0),1);
  const shipPos = new Vector3(44,22,35);
  const camera = new PerspectiveCamera();
  camera.position.copy(shipPos).add(new Vector3(0,0,16*scale));
  const scene = {skyPass:pass,cameraMode:'chase',shipScale:1,shipGroup:{scale:new Vector3().setScalar(scale)},
    shipPos,camera,_camLookTarget:shipPos.clone()};
  endPass(scene);
  assert(Math.abs(camera.position.distanceTo(shipPos)-16)<1e-6);
  assert.equal(scene.shipGroup.scale.x,1);
}

let bearings=0;
for (const system of STAR_SYSTEMS) for (const spec of system.wonders.filter(skyFamily)) {
  const item={spec,mesh:new Group()};
  item.mesh.position.set(...spec.pos);
  const known=createPass(item,system.starPos,1);
  assert.equal(echoHeading(known,1.78),known.aim);
  assert.equal(known.receiver,undefined);
  for (const aspect of [.46,1.78]) {
    const p=createPass(item,system.starPos,0);
    const ship=p.startedAt.clone();
    const forward=echoHeading(p,aspect);
    const start=readBearing(p,ship,forward);
    assert.equal(start.aligned,false,spec.id);
    assert(Math.abs(start.yaw)>9 && Math.abs(start.pitch)<.001);
    const notes=[];
    const scene={scene:new Group(),skyPass:p,shipPos:ship,shipForward:forward};
    const receiver=echoReceiver(scene,{tone:(...args)=>notes.push(args)});
    receiver.update();
    receiver.ping();
    assert.equal(notes.length,2);
    assert.equal(Math.sign(notes[1][6]),Math.sign(start.yaw));
    p.receiver.returnAt=performance.now()-450;
    receiver.update();
    const pulse=scene.scene.children[0];
    assert(pulse.visible && pulse.position.equals(p.at(0)));
    p.assist=true;
    receiver.update();
    assert(!pulse.visible);
    p.assist=false;
    forward.applyAxisAngle(new Vector3(0,1,0),-start.yaw*Math.PI/180);
    assert(receiver.update().aligned);
    assert.equal(p.mask,0);
    const offset=new Vector3(0,p.radius*.28,0);
    item.mesh.position.add(offset);
    assert(!receiver.update().aligned);
    assert(pulse.position.equals(p.at(0)));
    ship.add(offset);
    assert(receiver.update().aligned);
    forward.applyAxisAngle(new Vector3(0,1,0),.06);
    assert(receiver.update().aligned);
    ship.addScaledVector(forward,start.distance-p.radius*.21);
    assert(receiver.update().aligned,'retain valid intercept on final approach');
    assert(p.sample(ship.addScaledVector(forward,p.radius*.21),.016));
    assert.equal(p.mask,1);
    receiver.update();
    assert(!pulse.visible);
    item.mesh.position.sub(offset);
    bearings++;
  }
}
console.log({bearings});

let routes = 0;
for (const home of STAR_SYSTEMS) {
  const visited = new Set();
  const expected = STAR_SYSTEMS.filter(s => s !== home).flatMap(s => s.wonders.filter(skyFamily));
  while (visited.size < expected.length) {
    const list = distantEchoes(STAR_SYSTEMS,home.id,id => visited.has(id));
    assert.equal(list.length,Math.min(3,expected.length-visited.size));
    if (!visited.size) assert.equal(new Set(list.map(r => r.systemId)).size,3);
    const {spec,systemId} = list[0];
    assert.notEqual(home.id,systemId);
    assert(!visited.has(spec.id) && expected.includes(spec));
    const wave = signature(spec.id);
    assert.deepEqual(wave,signature(spec.id));
    assert(!wave.path.includes('NaN'));
    const notes = [];
    playEcho({tone:(...args) => notes.push(args)},wave,true);
    assert.deepEqual(notes.map(n => n[5] ?? 0),[0,.19,.4]);
    visited.add(spec.id);
    routes++;
  }
  assert.deepEqual(distantEchoes(STAR_SYSTEMS,home.id,() => 7),[]);
}

// A 180 degree course reversal should orbit around the ship and finish
// at the same pose as the fast chase camera, even in portrait.
let poses = 0;
for (const aspect of [.46,1,1.78,2.35]) {
  const camera = new PerspectiveCamera(45,aspect,.035,55000);
  const ship = new Vector3(123,345,-678);
  camera.position.copy(ship).add(new Vector3(1,5,20));
  camera.lookAt(ship);
  const rig = new WarpFraming();
  rig.begin(camera,ship);
  const goal = ship.clone().add(new Vector3(0,2,-18));
  const aim = ship.clone().add(new Vector3(0,0,85));
  let previous = camera.position;
  for (let i=0;i<=100;i++) {
    const eye=goal.clone(),look=aim.clone();
    const fov=rig.local(ship,aspect,i/100,eye,look,70);
    assert(eye.distanceTo(ship)>16 && eye.distanceTo(previous)<1.1);
    if (!i) assert(eye.distanceTo(camera.position)<1e-6 && fov===45);
    if (i===100) {
      assert(eye.distanceTo(goal)<1e-6 && fov===70);
      assert(look.sub(eye).normalize().distanceTo(aim.clone().sub(goal).normalize())<1e-6);
    }
    previous = eye;
    poses++;
  }
}
console.log(JSON.stringify({result:'PASS',routes,poses}));
