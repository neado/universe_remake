import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import {
  approachDistance, BRAKE_EXPONENT, OPEN_APPROACH, RING_APPROACH, STREAK_SECONDS, WarpFraming,
} from './warp-framing.js';
import { layoutSystemMarkers } from './system-marker-layout.js';

for (const path of [OPEN_APPROACH, RING_APPROACH]) {
  assert.equal(approachDistance(path, 1), path.slide);
  const dt = 1e-5;
  const incoming = (approachDistance(path, 1 - dt / STREAK_SECONDS) - path.slide) / dt;
  const braking = path.slide * (1 - (1 - dt / path.brakeSeconds) ** BRAKE_EXPONENT) / dt;
  assert.ok(Math.abs(incoming - braking) < 0.002, 'velocity discontinuity on exit');
  let previous = Infinity;
  for (let i = 0; i <= 120; i++) {
    const d = approachDistance(path, path.start + i * (1 - path.start) / 120);
    assert.ok(d < previous && d >= path.slide - 1e-8);
    previous = d;
  }
}

const preset = { toYaw: -0.52, toPitch: 0.5, toDist: 4250 };
const center = new Vector3(0, 16, -280);
const planet = new Vector3(980, 18, 420);
const yaw = -1.18;
const ship = planet.clone().add(new Vector3(Math.sin(yaw) * 57, -6, Math.cos(yaw) * 57));
const framing = new WarpFraming();
let projections = 0;

for (const [width, height] of [[1280, 800], [390, 844], [844, 390]]) {
  const aspect = width / height;
  const camera = new PerspectiveCamera(46, aspect, 0.35, 55000);
  const renderPose = (fov) => {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.copy(framing.eye);
    camera.lookAt(framing.look);
    camera.updateMatrixWorld();
    const projected = ship.clone().project(camera);
    assert.ok(Math.max(Math.abs(projected.x), Math.abs(projected.y), Math.abs(projected.z)) < 1);
    projections++;
    return projected;
  };

  camera.position.set(3820, 1850, -1450);
  camera.lookAt(center);
  framing.begin(camera, ship);
  for (let i = 0; i <= 60; ++i) renderPose(framing.departure(ship, yaw, aspect, i / 60, 0));
  const before = renderPose(framing.departure(ship, yaw, aspect, 1, 1));
  const after = renderPose(framing.arrival(ship, yaw, 0, aspect, 0, false));
  assert.ok(before.distanceTo(after) < 1e-8, 'ship jumps on exit');
  for (let i = 1; i <= 90; ++i) renderPose(framing.arrival(ship, yaw, 0, aspect, i / 90, false));

  const first = camera.position.clone();
  const facing = camera.getWorldDirection(new Vector3());
  framing.beginReveal(camera, framing.look, planet, center, preset);
  let radius = first.distanceTo(planet);
  for (let i = 0; i <= 120; ++i) {
    framing.reveal(i / 120, planet, center);
    if (!i) {
      assert.ok(framing.eye.distanceTo(first) < 1e-8);
      assert.ok(framing.look.clone().sub(first).normalize().distanceTo(facing) < 1e-8);
    }
    const next = framing.eye.distanceTo(planet);
    assert.ok(next >= radius - 1e-8, 'pullback moves through foreground planet');
    radius = next;
  }
  const end = new Vector3().setFromSphericalCoords(preset.toDist, Math.PI / 2 - preset.toPitch, preset.toYaw).add(center);
  assert.ok(framing.eye.distanceTo(end) < 1e-8 && framing.look.distanceTo(center) < 1e-8);

  const x = width / 2, y = height / 2;
  const markers = [
    { id: 'bh-core', name: '卡冈图雅奇点', x, y, ax: x, ay: y, priority: 4, keepClearRadius: 60 },
    { id: 'flagship', name: '阿特拉斯旗舰 · 所在坐标', x: x - 12, y: y + 15, priority: 2 },
  ];
  const placed = layoutSystemMarkers(markers, width, height);
  assert.deepEqual(placed.map(m => m.id), markers.map(m => m.id));
  for (const label of placed) assert.ok(Math.abs(label.y - y) >= 74, 'label covers central object');
}
console.log(JSON.stringify({ projections, viewports: 3, result: 'PASS' }));
