import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3 } from 'three';
import { FlightLens, FLIGHT_LENSES } from '../src/scene/flight-lens.js';
import { skimArrivalBody } from '../src/explore/arrival-clearance.js';

const dt = 1 / 60;
const baseFov = 56;
const epsilon = 1e-8;

// Generate a moving and rotating reference frame. Rebuild the chase pose on
// every sample so a previous lens result cannot become the next input.
function frame(index, radius) {
  const t = index * dt;
  const position = new Vector3(Math.sin(t * .4), Math.cos(t * .3), t).multiplyScalar(radius);
  const rotation = new Quaternion().setFromEuler(new Euler(
    Math.sin(t * .3) * .35, t * .2, Math.cos(t * .4) * .3, 'YXZ'));
  const world = (x, y, z) => new Vector3(x, y, z).multiplyScalar(radius).applyQuaternion(rotation).add(position);
  return { position, rotation, eye: world(0, .9, 6), look: world(0, .1, -2) };
}

function sample(lens, index, radius, aspect, pace, reduced = false, obstacles) {
  const { position, rotation, eye, look } = frame(index, radius);
  const originalPosition = position.clone(), originalRotation = rotation.clone();
  const originalEye = eye.clone(), originalLook = look.clone();
  const fov = lens.compose(dt, position, rotation, radius, aspect, pace, eye, look, baseFov, reduced, obstacles);
  assert(position.equals(originalPosition) && rotation.equals(originalRotation), 'ship pose changed');
  assert([...eye, ...look, ...lens.up, fov].every(Number.isFinite), 'non-finite lens output');
  assert(fov > 0 && fov < 180, 'invalid field of view');
  assert(Math.abs(lens.up.length() - 1) < 1e-5, 'invalid camera up');
  const view = look.clone().sub(eye).normalize();
  assert(view.lengthSq() > .99 && Math.abs(view.dot(lens.up)) < .9999, 'degenerate camera basis');
  const distance = eye.distanceTo(position) / radius;
  assert(distance > .05, 'external camera crossed the ship center');
  // Compare in ship space to remove the motion of the reference frame.
  const inverse = rotation.clone().invert();
  const local = eye.clone().sub(position).applyQuaternion(inverse).divideScalar(radius);
  const target = look.clone().sub(position).applyQuaternion(inverse).divideScalar(radius);
  const baseDistance = originalEye.distanceTo(position) / radius;
  const unchanged = eye.distanceTo(originalEye) < epsilon * radius &&
    look.distanceTo(originalLook) < epsilon * radius && Math.abs(fov - baseFov) < epsilon;
  return { local, target, distance, fov, unchanged, baseDistance };
}

for (const aspect of [16 / 9, 390 / 844]) {
  for (const radius of [.12, 1.5]) {
    const lens = new FlightLens();
    assert(sample(lens, 0, radius, aspect, 0).unchanged, 'default chase changed');
    const distances = new Map(), views = new Map();
    let previous, index = 0;
    // Repeated cuts and a sustained sample in each mode exercise blending
    // without assuming a particular shot duration or framing bounds.
    for (const mode of [1, 3, 2, 4, 1, 4, 2, 0]) {
      lens.setMode(mode);
      for (let step = 0; step < 240; step++, index++) {
        const result = sample(lens, index, radius, aspect, .7);
        if (previous) {
          assert(result.local.distanceTo(previous.local) < result.baseDistance * .35,
            `camera jump in mode ${mode} at sample ${index}`);
          assert(result.target.distanceTo(previous.target) < result.baseDistance * .5,
            `target jump in mode ${mode} at sample ${index}`);
        }
        if (step === 239) {
          distances.set(mode, result.distance);
          views.set(mode, [result.local.clone(), result.target.clone(), result.fov]);
        }
        previous = result;
      }
    }
    const close = views.get(2), wide = views.get(4);
    assert(close[0].distanceTo(wide[0]) > .1 || Math.abs(close[2] - wide[2]) > .1,
      'close and distant shots have the same framing');
    assert(distances.get(4) > distances.get(2), 'distant shot is not farther from the ship');
    lens.setMode(3);
    sample(lens, index++, radius, aspect, 1);
    lens.reset();
    assert(sample(lens, index, radius, aspect, 1).unchanged, 'reset did not restore chase');

    // Cross the closed rail's seam at speed. Test against ship-relative
    // coordinates, since the ship itself moves during the 28 second loop.
    lens.setMode(1);
    let first;
    previous = null;
    for (let i=0; i<=30*60; i++) {
      const pose=sample(lens, i, radius, aspect, 1);
      if (i===120) first=pose;
      if (previous) {
        assert(pose.local.distanceTo(previous.local)<.05*previous.distance, 'rail jumped');
        assert(Math.abs(pose.fov-previous.fov)<1, 'lens jumped');
      }
      previous=pose;
    }
    assert(previous.local.distanceTo(first.local)<epsilon, 'rail did not close');
    assert(previous.target.distanceTo(first.target)<epsilon, 'framing did not close');
    const still=sample(lens,0,radius,aspect,0,true);
    for (let i=1; i<=120; i++) {
      const pose=sample(lens,i,radius,aspect,1,true);
      assert(pose.local.distanceTo(still.local)<epsilon && pose.fov===still.fov, 'reduced motion moved');
    }

    lens.setMode(4);
    const wideShot=sample(lens,0,radius,aspect,0,true);
    const { position, rotation }=frame(0,radius);
    const center=wideShot.local.clone().applyQuaternion(rotation).multiplyScalar(.55*radius).add(position);
    const body={...center,radius:radius*2,landmark:true};
    assert(sample(lens,0,radius,aspect,0,true,[body]).distance===wideShot.distance, 'a light cone blocked the shot');
    body.landmark=false;
    const limited=sample(lens,0,radius,aspect,0,true,[body]);
    assert(Math.abs(limited.distance-(wideShot.distance*.55-2.16))<epsilon, 'camera crossed the planet');
    const clearing=sample(lens,0,radius,aspect,0,true);
    assert(clearing.distance>limited.distance && clearing.distance<wideShot.distance, 'abrupt arm extension');
  }
}

// Move the observer's planet and fly through the camera plane. The dolly
// must stay fixed relative to the planet, even while the ship changes size.
for (const aspect of [16 / 9, 390 / 844]) {
  const lens=new FlightLens();
  const velocity=new Vector3(0,0,-8);
  const drift=new Vector3(.02,.01,0);
  const attitude=new Quaternion();
  const pass=FLIGHT_LENSES.indexOf('掠过');
  lens.setMode(pass);
  let fixed, closest=Infinity, ahead=false, behind=false;
  for (let i=0; i<360; i++) {
    const position=velocity.clone().multiplyScalar(i*dt).addScaledVector(drift,i);
    const eye=position.clone().add(new Vector3(0,.9,6));
    const look=position.clone().add(new Vector3(0,0,-2));
    lens.followAnchor(drift);
    lens.compose(dt,position,attitude,1,aspect,.5,eye,look,baseFov,false,[],velocity);
    if (lens.mode===pass && i>70) {
      const anchored=eye.clone().addScaledVector(drift,-i);
      fixed ??= anchored;
      assert(anchored.distanceTo(fixed)<epsilon, 'fixed shot moved with the ship');
      closest=Math.min(closest,eye.distanceTo(position));
      ahead ||= eye.z<position.z;
      behind ||= eye.z>position.z;
    }
  }
  assert(ahead && behind && closest>2 && closest<5.1, 'no near pass');
  assert(!lens.active, 'pass did not hand back chase');
  assert.deepEqual(velocity.toArray(),[0,0,-8]);
  lens.setMode(pass);
  sample(lens,0,1,aspect,1,true);
  assert(!lens.placed, 'reduced motion started a pass');
}

{
  const body = { x: 700, y: 18, z: 600, radius: 22 };
  const center = new Vector3(body.x,body.y,body.z);
  const position = center.clone().add(new Vector3(0,25,0));
  const velocity = new Vector3(0,-4,-2);
  skimArrivalBody(position,velocity,body,1.5);
  assert(position.distanceTo(center) > 25 && velocity.y===0 && velocity.z===-2, 'cloud deck penetration');
  velocity.y=3;
  position.y-=.01;
  skimArrivalBody(position,velocity,body,1.5);
  assert(velocity.y===3, 'outward thrust was blocked');
  const lens=new FlightLens();
  lens.setMode(FLIGHT_LENSES.indexOf('掠过'));
  const view=new Quaternion();
  velocity.set(0,-5,-2);
  for(let i=0; i<120; i++) {
    const eye=position.clone().add(new Vector3(0,.9,6));
    const look=position.clone().add(new Vector3(0,0,-2));
    lens.compose(dt,position,view,1.5,1.7,.25,eye,look,baseFov,false,[body],velocity);
    assert(eye.distanceTo(center)>body.radius,'low-altitude camera inside planet');
  }
}
console.log('FLIGHT_LENS_PASS', JSON.stringify({ modes: FLIGHT_LENSES, aspects: ['16:9', '390x844'], radii: [.12, 1.5] }));
