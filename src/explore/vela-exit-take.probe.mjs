import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { WarpFraming, arrivalDistance } from './warp-framing.js';
import { STAR_SYSTEMS } from './explore-systems-catalog.js';
import { velaExitCue, holdingVelaExit } from './vela-exit-take.js';

const media = { matches: false };
const here = (search) => ({ location: { search }, matchMedia: () => media });
const from = 'imperial-core';
const to = 'vela-pulsar';
const env = here('?take=vela');
const start = 281.25;
for (const search of ['', '?take=Vela', '?take=x', '?take=vela&take=other', '?notake=vela']) {
  assert.equal(velaExitCue(from, to, start, here(search)), null);
}
assert.equal(velaExitCue(from, to, start, {}), null);
for (const route of [[to, from], [to, to], ['ancient-gate', to], [from, 'homeport-interior'], [from, 'gargantua-bh']]) {
  assert.equal(velaExitCue(...route, start, env), null);
}
const cue = velaExitCue(from, to, start, env);
const intro = { t: 0, active: true, velaExit: cue };
assert.equal(holdingVelaExit(intro, start + 1.9999), true);
assert.equal(holdingVelaExit(intro, start + 2), false);
assert.equal(holdingVelaExit({ ...intro, active: false }, start), false);
assert.equal(holdingVelaExit({ ...intro, t: 0.001 }, start), false);
assert.equal(holdingVelaExit({ active: true, t: 0 }, start), false);
media.matches = true;
assert.equal(holdingVelaExit(intro, start), false);
assert.equal(velaExitCue(from, to, start, env), null);
media.matches = false;
const system = STAR_SYSTEMS.find(s => s.id === to);
const center = new Vector3(...system.starPos);
let held = 0;
for (const aspect of [16/9, 1, 9/16, 390/844]) {
  const camera = new PerspectiveCamera(46, aspect, 0.35, 55000);
  const frame = new WarpFraming();
  const preset = { toYaw: -0.82, toPitch: 0.46, toDist: 4250 };
  const yaw = preset.toYaw * 0.18;
  const range = arrivalDistance(system) * Math.min(1.85, Math.max(1, 1 / aspect));
  const ship = center.clone().addScaledVector(new Vector3(Math.sin(yaw), -0.045, Math.cos(yaw)), range);
  camera.fov = frame.arrival(ship, yaw, 0, aspect, 1, false);
  camera.position.copy(frame.eye);
  camera.updateProjectionMatrix();
  camera.lookAt(frame.look);
  camera.updateMatrixWorld();
  const star = center.clone().project(camera);
  const hull = ship.clone().project(camera);
  assert.ok(hull.x > -0.75 && hull.x < -0.12 && hull.y > -0.8 && hull.y < -0.2);
  assert.ok(star.x > 0.08 && star.x < 0.70 && star.y > -0.1 && star.y < 0.5);
  const pose = camera.position.clone();
  const forward = camera.getWorldDirection(new Vector3());
  frame.beginReveal(camera, frame.look, center, center, preset);
  for (const hz of [5, 24, 30, 60]) {
    const si = {...intro, dur: 2.65};
    for (let i = 0; i < hz * 2; ++i) {
      assert.ok(holdingVelaExit(si, start + i / hz));
      frame.reveal(si.t / si.dur, center, center);
      assert.ok(pose.distanceTo(frame.eye) < 1e-8);
      assert.ok(frame.look.clone().sub(pose).normalize().distanceTo(forward) < 1e-8);
      held++;
    }
    assert.equal(holdingVelaExit(si, start + 2), false);
    frame.reveal(1, center, center);
    assert.ok(Math.abs(center.distanceTo(frame.eye) - preset.toDist) < 1e-7);
    assert.ok(center.distanceTo(frame.look) < 1e-7);
  }
}
console.log(JSON.stringify({ result: 'PASS', held, viewports: 4, durationSeconds: 2 }));

