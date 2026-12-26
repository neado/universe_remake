import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { WarpFraming } from '../src/explore/warp-framing.js';
import { arrivalShots } from '../src/scene/arrival-shots.js';
import { ArrivalPilot } from '../src/scene/arrival-pilot.js';
import { createAtlasFreeFlight } from '../src/scene/atlas-free-flight.js';

const shots = Object.entries(arrivalShots);
assert.equal(shots.length, 23, 'all interstellar arrivals need a shot');
for (const [id, shot] of shots) {
  assert.ok(shot.keys.length >= 5, `${id}: insufficient keys`);
  for (const [i, key] of shot.keys.entries()) {
    assert.equal(key.length, 8, `${id}: key width`);
    assert.ok(key.every(Number.isFinite), `${id}: non-finite key`);
    if (i) assert.ok(key[0] > shot.keys[i - 1][0], `${id}: key order`);
  }
}

// Use the same framing for every shot so differences come from the path.
function fixture(scale, aspect, shot) {
  const center = new Vector3(0, 12, -280).multiplyScalar(scale);
  const origin = new Vector3(980, 18, 420).multiplyScalar(scale);
  const offset = new Vector3(-0.8, -0.13, 0.6).normalize().multiplyScalar(64 * scale);
  const camera = new PerspectiveCamera(46, aspect, 0.35 * scale, 55000 * scale);
  camera.position.copy(origin).add(offset);
  camera.lookAt(origin);
  const endOffset = new Vector3(-0.52, 0.5, 1).normalize().multiplyScalar(4250 * scale);
  const preset = {
    toYaw: Math.atan2(endOffset.x, endOffset.z),
    toPitch: Math.atan2(endOffset.y, Math.hypot(endOffset.x, endOffset.z)),
    toDist: endOffset.length(),
    bodyRadius: shot.skim ? 15 * scale : 0,
    shot,
  };
  const endEye = center.clone().add(endOffset);
  const rig = new WarpFraming();
  rig.beginReveal(camera, origin, origin, center, preset);

  function sample(progress) {
    // Move the foreground object with its orbit throughout the reveal.
    const anchor = origin.clone().addScaledVector(
      new Vector3(0.055, 0.012, -0.035), 64 * scale * Math.sin(progress * Math.PI),
    );
    rig.reveal(progress, anchor, center);
    for (const value of [...rig.eye.toArray(), ...rig.look.toArray(), rig.bank, rig.lens]) {
      assert.ok(Number.isFinite(value), `non-finite pose at ${progress}`);
    }
    const direction = rig.look.clone().sub(rig.eye);
    assert.ok(direction.lengthSq() > 0, `undefined view direction at ${progress}`);
    return {
      eye: rig.eye.clone(), direction: direction.normalize(),
      bank: rig.bank, lens: rig.lens, anchor, rig,
    };
  }
  return { sample, camera, center, origin, endEye, scale };
}

function angle(a, b) {
  return Math.atan2(new Vector3().crossVectors(a, b).length(), a.dot(b));
}

function comparePoses(a, b, tolerance, label) {
  assert.ok(a.eye.distanceTo(b.eye) <= tolerance, `${label}: eye`);
  assert.ok(angle(a.direction, b.direction) <= 1e-8, `${label}: direction`);
  assert.ok(Math.abs(a.bank - b.bank) <= 1e-8, `${label}: bank`);
  assert.ok(Math.abs(a.lens - b.lens) <= 1e-8, `${label}: lens`);
}

// The map used to spawn the hull at the eye and apply the chase offset twice.
// Compare both transforms and the lens before letting the controller advance.
function checkHandoff(sample,camera,t,dt=1/60) {
  const pilot = new ArrivalPilot();
  const aim = new Vector3();
  const release = sample(t).rig.shot.keys.at(-2)[0];
  const times = t>=release ? [release-1/600,t] : [t-1/600,t];
  let berth;
  for (const time of times) {
    const pose = sample(time);
    camera.position.copy(pose.eye);
    camera.fov = 45 + pose.lens;
    aim.copy(pose.eye).add(pose.direction);
    camera.lookAt(aim);
    camera.rotateZ(pose.bank);
    pilot.update(camera,pose.eye.distanceTo(pose.anchor),time,pose.bank,dt,pose.rig);
    const local = pilot.position.clone().sub(pose.anchor);
    if (berth && time>=release) assert.ok(local.distanceTo(berth)<1e-7,'hull retreated with camera');
    berth = local;
    const radius = pose.rig.bodyRadius;
    if (radius) {
      const r = local.length();
      assert.ok(r >= radius*1.23-1e-7,'surface clearance');
      if (time>.29) {
        const forward = new Vector3(0,0,-1).applyQuaternion(pilot.attitude);
        assert.ok(forward.negate().angleTo(local) <= Math.asin(radius/r)+.066,'limb lost at helm');
      }
    }
  }
  const flight = createAtlasFreeFlight({chaseDistance:7.6,chaseHeight:2.15,lookAhead:12});
  flight.activate({camera,position:camera.position,targetPos:aim,takeover:pilot,scaleId:7});
  const eye = new Vector3(), target = new Vector3();
  assert.equal(flight.computeCameraPose(eye,target),camera.fov);
  assert.equal(flight.state.cameraBank,pilot.bank);
  assert.ok(eye.distanceTo(camera.position)<1e-7);
  assert.ok(angle(target.sub(eye).normalize(),aim.sub(eye).normalize())<1e-6);
  assert.ok(flight.state.position.equals(pilot.position));
  assert.ok(flight.state.quaternion.equals(pilot.attitude));
  assert.ok(flight.state.velocity.equals(pilot.velocity));
  const delta = new Vector3(.1,.3,-.08);
  flight.followAnchor(delta);
  flight.computeCameraPose(eye,target);
  assert.ok(eye.distanceTo(camera.position.clone().add(delta))<1e-7);
  const start = flight.state.position.clone();
  flight.setKey('KeyW',true);
  for (let i=0;i<12;i++) flight.update(1/60,{});
  assert.ok(flight.state.position.distanceTo(start)>.001);
  flight.deactivate();
  assert.equal(flight.state.fromArrival,false);
}

let checked = 0, handoffs = 0;
for (const [scale, aspect] of [[1, 16 / 10], [7, 9 / 19]]) {
  const signatures = new Set();
  for (const [id, shot] of shots) {
    try {
      const { sample, camera, center, origin, endEye } = fixture(scale, aspect, shot);
      const first = sample(0);
      const last = sample(1);
      const initialDirection = origin.clone().sub(camera.position).normalize();
      const finalDirection = center.clone().sub(endEye).normalize();
      assert.ok(first.eye.distanceTo(camera.position) < 1e-6 * scale, 'starting eye');
      assert.ok(angle(first.direction, initialDirection) < 1e-6, 'starting direction');
      assert.ok(last.eye.distanceTo(endEye) < 1e-5 * scale, 'panorama eye');
      assert.ok(angle(last.direction, finalDirection) < 1e-6, 'panorama direction');
      for (const pose of [first, last]) {
        assert.ok(Math.abs(pose.bank) < 1e-6, 'handoff bank');
        assert.ok(Math.abs(pose.lens) < 1e-6, 'handoff lens');
      }

      let nearest = Infinity;
      for (let i = 0; i <= 64; i++) {
        const p = i / 64;
        const pose = sample(p);
        if (p <= 0.55) nearest = Math.min(nearest, pose.eye.distanceTo(pose.anchor));
        // Probe both sides of each sample to detect jumps in any pose channel.
        const before = sample(Math.max(0, p - 1e-5));
        const after = sample(Math.min(1, p + 1e-5));
        const distance = Math.max(scale, pose.eye.distanceTo(pose.anchor));
        assert.ok(before.eye.distanceTo(after.eye) < distance * 0.005, `eye jump at ${p}`);
        assert.ok(angle(before.direction, after.direction) < 0.01, `direction jump at ${p}`);
        assert.ok(Math.abs(before.bank - after.bank) < 0.02, `bank jump at ${p}`);
        assert.ok(Math.abs(before.lens - after.lens) < 0.1, `lens jump at ${p}`);
      }
      assert.ok(nearest < first.eye.distanceTo(first.anchor) * 0.995, 'no near approach');
      if (shot.portal) {
        const axis = first.eye.clone().sub(first.anchor).normalize();
        const relative = t => { const p=sample(t); return p.eye.sub(p.anchor); };
        assert.ok(relative(.32).dot(axis)>0 && relative(.46).dot(axis)<0, 'did not cross the gate');
        assert.ok(relative(.39).length()<.1*64*scale, 'missed the opening');
        assert.ok(sample(.61).direction.dot(axis)>.85, 'no reverse view of the gate');
      }

      const points = [0.17, 0.37, 0.58, 0.79];
      for (const t of points) { checkHandoff(sample,camera,t); handoffs++; }
      // Include ignition and the final chart blend, plus every authored key.
      const denseTimes = [...new Set([0.002, 0.01, 0.04, 0.96, 0.99, 0.998,
        ...shot.keys.map(key => key[0]).filter(t => t > 0 && t < 1),
        ...Array.from({ length: 31 }, (_, i) => (i + 1) / 32)])];
      for (const t of denseTimes) { checkHandoff(sample,camera,t); handoffs++; }
      for (const t of [0.01, 0.42, 0.99]) { checkHandoff(sample,camera,t,0.25); handoffs++; }
      // A bank must rotate the actual camera's up vector and a lens change
      // must affect projection, as opposed to merely changing reported values.
      const banked = Array.from({length: 101}, (_, i) => sample(i / 100))
        .reduce((a, b) => Math.abs(a.bank) > Math.abs(b.bank) ? a : b);
      const zoomed = Array.from({length: 101}, (_, i) => sample(i / 100))
        .reduce((a, b) => Math.abs(a.lens) > Math.abs(b.lens) ? a : b);
      assert.ok(Math.abs(banked.bank) > 0.02, 'no visible bank');
      assert.ok(Math.abs(zoomed.lens) > 0.5, 'no lens variation');
      const unrolled = new PerspectiveCamera(45, aspect, 0.35 * scale, 55000 * scale);
      unrolled.position.copy(banked.eye);
      unrolled.lookAt(banked.eye.clone().add(banked.direction));
      const rolled = unrolled.clone();
      rolled.rotateZ(banked.bank);
      const up = new Vector3(0, 1, 0);
      assert.ok(angle(up.clone().applyQuaternion(unrolled.quaternion),
        up.clone().applyQuaternion(rolled.quaternion)) > 0.02, 'camera roll absent');
      const narrowLens = unrolled.clone();
      narrowLens.fov += zoomed.lens;
      unrolled.updateProjectionMatrix();
      narrowLens.updateProjectionMatrix();
      assert.ok(Math.abs(narrowLens.projectionMatrix.elements[5] -
        unrolled.projectionMatrix.elements[5]) > 0.01, 'projection unchanged');
      // Low frame rates can span a large part of the reveal in one update.
      const slowPilot = new ArrivalPilot();
      for (const t of [0, 0.18, 0.42, 0.67, 0.89, 1]) {
        const pose = sample(t);
        camera.position.copy(pose.eye);
        camera.fov = 45 + pose.lens;
        camera.lookAt(pose.eye.clone().add(pose.direction));
        camera.rotateZ(pose.bank);
        slowPilot.update(camera, pose.eye.distanceTo(pose.anchor), t, pose.bank, 0.25);
        assert.ok(slowPilot.velocity.toArray().every(Number.isFinite), 'slow velocity');
        assert.ok(slowPilot.velocity.length() <= 6 * slowPilot.scale + 1e-7, 'slow speed limit');
      }
      const poses = points.map(sample);
      for (const index of [2, 0, 3, 1]) {
        comparePoses(poses[index], sample(points[index]), 1e-8 * scale, 'random access');
      }
      const signature = poses.flatMap(({ eye, direction, bank, lens }, index) => [
        ...eye.clone().sub(origin).divideScalar((index < 2 ? 64 : 4250) * scale).toArray(),
        ...direction.toArray(), bank, lens / 60,
      ]).map(value => Math.round(value * 1000)).join(',');
      signatures.add(signature);
      checked++;
    } catch (error) {
      throw new Error(`${id} (scale ${scale}, aspect ${aspect}): ${error.message}`, { cause: error });
    }
  }
  assert.ok(signatures.size > shots.length / 2, 'most routes must differ');
}

console.log(JSON.stringify({ result: 'PASS', shots: shots.length, fixtures: checked, handoffs }));
