// The G → 猎户座冰岩主带 rail is anchored in the system's axes, not the
// rotating stock asteroid frame. This is an inclined fan of wreckage crossing
// that rail. It stays fixed in 3-D across camera moves, pause, and comparison.
import * as T from 'three';
import { outcrop } from './drift.js';
import { rockMaterial, noiseSheet } from './light.js';
import { wreckage } from './relic.js';
import { rng, radius as sampleRadius, ID, SYSTEM, ROUTE } from './survey.js';

const MODES = ['反射光', '露冰示踪 · 青绿露冰 / 赭色覆尘（推演）', '大块筛选 · 仅显示半径 ≥ 2.4 的模型碎块'];
const LIMIT = 2.4;
// x, y, z relative to the belt origin, nominal radius, geology seed, ice.
// No impostor planes for the boulders: all silhouettes withstand parallax.
const blocks = [
  [1555, 40, 181, 22, 7, false], [1525, 64, 309, 19, 54, true],
  [1482, 84, 162, 11, 35, true], [1441, 29, 295, 7, 5, false],
  [1529, 3, 276, 8, 13, true], [1537, 10, 326, 6, 52, false],
  [1478, 1, 350, 15, 17, true], [1401, 49, 387, 24, 42, false],
  [1361, 17, 311, 13, 8, true], [1393, -29, 421, 22, 19, false],
  [1372, 12, 454, 14, 46, true], [1310, -14, 399, 12, 32, false],
  [1324, 29, 513, 18, 71, false], [1288, -28, 529, 27, 30, true],
  [1334, 8, 604, 12, 23, true], [1284, -17, 635, 18, 55, false],
  [1256, 24, 600, 29, 90, true], [1304, 34, 669, 19, 3, false],
  [1290, -13, 700, 11, 15, true], [1190, 13, 676, 16, 19, true],
  [1202, -26, 735, 25, 78, false], [1200, 17, 782, 20, 33, true],
  [1148, 21, 819, 26, 6, false], [1167, -12, 870, 14, 86, true],
  [1104, -29, 891, 27, 55, false], [1142, 39, 924, 28, 38, true],
  [1133, 3, 978, 15, 46, true], [1070, 64, 982, 30, 7, false],
  [1153, 54, 1080, 13, 97, true], [1033, 12, 1056, 23, 19, true],
  [1076, 81, 1111, 21, 72, false], [1108, 24, 1152, 17, 39, false],
];

class InertialFan extends T.Group {
  updateMatrix() {
    // Counter only the stock belt spin/tilt. Never read or write a camera,
    // move the anchor, freeze native flight or hide existing rocks.
    if (this.parent) this.quaternion.copy(this.parent.quaternion).invert();
    super.updateMatrix();
  }
}

function populate(layer, u, observe) {
  const rand = rng(96540);
  const detailed = rockMaterial(u, true, true), chunk = rockMaterial(u, false, true);
  const v = new T.Vector3(), light = new T.Vector3(), to = new T.Vector3();
  // The native catalogue star is two units above the belt's origin.
  const star = new T.Vector3(0, 2, 0);
  const cores = blocks.map(([x, y, z, r]) => ({ p: new T.Vector3(x, y, z), r: r * 0.6 }));
  // Visibility approximation: penumbra of major rocks, cached per hero vertex
  // or per small instance. Not a measurement of surface composition.
  const exposure = (p, candidates = cores) => {
    light.subVectors(star, p).normalize();
    let fraction = 1;
    for (const core of candidates) {
      to.subVectors(core.p, p);
      const along = to.dot(light);
      if (along <= 0) continue;
      const sep = to.addScaledVector(light, -along).length() - core.r;
      const width = 0.06 + 0.091 * along;
      fraction = Math.min(fraction, T.MathUtils.smoothstep(sep, -width, width));
    }
    return fraction;
  };
  let major = 0;
  for (const [x, y, z, size, seed, ice] of blocks) {
    const geom = outcrop(size >= 18 ? 13 : 8, seed, ice);
    const hero = new T.Mesh(geom, detailed);
    hero.name = 'ori:outcrop-' + major++;
    hero.position.set(x, y, z);
    hero.scale.setScalar(size);
    hero.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    hero.updateMatrix();
    // Reject distant shadow casters once per boulder, conservatively allowing
    // for the boulder's displacement and the broad penumbra.
    const axis = star.clone().sub(hero.position).normalize();
    const casters = cores.filter((core) => {
      to.subVectors(core.p, hero.position);
      const along = to.dot(axis);
      if (along < -2 * size) return false;
      return to.addScaledVector(axis, -along).length() < core.r + size * 2.5 + 0.1 * Math.abs(along);
    });
    const p = geom.attributes.position;
    const sun = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      sun[i] = exposure(v.fromBufferAttribute(p, i).applyMatrix4(hero.matrix), casters);
    }
    geom.setAttribute('visibility', new T.BufferAttribute(sun, 1));
    hero.onAfterRender = observe;
    layer.add(hero);
  }

  const fine = new T.Group();
  fine.name = 'ori:fine-fragments';
  layer.add(fine);
  const stamp = new T.Object3D();
  // Particle centres are chosen in model coordinates, not view coordinates.
  // Preserve an open corridor for the native rail and an empty deck throat.
  function placement(i) {
    const [x, y, z, r] = blocks[Math.floor(rand() * blocks.length)];
    const angle = rand() * Math.PI * 2;
    const spread = i % 3 ? r * (1.1 + 1.8 * rand() ** 2) : r + rand() * 113;
    const dz = Math.sin(angle) * spread;
    const dx = Math.cos(angle) * spread;
    const dy = (rand() + rand() - 1) * (r + 0.29 * spread);
    const point = stamp.position.set(x + dx, y + dy + 0.32 * dz, z + dz);
    if (point.x > 1480 && point.x < 1582 && point.z > 205 && point.z < 278 &&
        Math.abs(point.y - 46) < 21) point.x -= 120;
    // Nominal inner/outer belt radii are 1360 and 1720. Rare escaping shards
    // follow the same inward-sloping fan but don't cross into the ship lane.
    const maxX = point.z < 315 ? 1596 - 0.64 * (point.z - 220)
      : point.z < 475 ? 1535 - (point.z - 315) : point.z < 680 ? 1360
      : point.z < 840 ? 1340 - 0.88 * (point.z - 680) : 1198 - 0.20 * (point.z - 840);
    if (point.x > maxX) point.x = maxX - rand() * 83;
  }
  let small = 0;
  for (let k = 0; k < 8; k++) {
    const isFine = k < 4;
    const count = isFine ? 705 : 76;
    const geometry = outcrop(isFine ? 0 : 2, 35 + k, k % 2 === 0);
    const mesh = new T.InstancedMesh(geometry, chunk, count);
    mesh.name = 'ori:shards-' + k;
    mesh.onAfterRender = observe;
    const sun = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      placement(i);
      const size = isFine ? sampleRadius(rand(), 0.44, LIMIT) : sampleRadius(rand(), LIMIT, 8.8);
      stamp.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);
      stamp.scale.setScalar(size);
      stamp.updateMatrix();
      mesh.setMatrixAt(i, stamp.matrix);
      sun[i] = exposure(stamp.position);
    }
    geometry.setAttribute('visibility', new T.InstancedBufferAttribute(sun, 1));
    mesh.instanceMatrix.needsUpdate = true;
    (isFine ? fine : layer).add(mesh);
    if (isFine) small += count;
    else major += count;
  }
  // Native hull fragments share the stock depth buffer. No added world lights.
  const frame = new T.Group();
  frame.name = 'ori:keel-frame';
  frame.position.set(1538, 42, 245);
  frame.rotation.y = Math.PI / 2;
  frame.scale.setScalar(11.2);
  wreckage(frame, u, { flight: true });
  layer.add(frame);
  return { fine, major, small };
}

export function createNativeEffect({ body, id, systemId, route } = {}) {
  const stock = body?.userData?.rockInst;
  if (id !== ID || systemId !== SYSTEM || route !== ROUTE ||
      !body?.isObject3D || !stock?.isInstancedMesh || stock.parent !== body || stock.count !== 460) return null;
  const fan = new InertialFan();
  fan.name = 'ori-belt:inclined-trail';
  const u = {
    grains: { value: noiseSheet() },
    starPosition: { value: new T.Vector3() },
    band: { value: 0 },
  };
  let disposed = false, draws = 0, drawnMode = null;
  function observe(renderer, scene, camera, geometry, material) {
    if (!disposed && material?.uniforms?.band === u.band) {
      draws++;
      drawnMode = material.uniforms.band.value;
    }
  }
  const { fine, major, small } = populate(fan, u, observe);
  body.add(fan);
  function update() {
    if (disposed) return;
    body.getWorldPosition(u.starPosition.value);
    u.starPosition.value.y += 2;
  }
  update();
  function getReadout() {
    if (disposed) return null;
    const mode = u.band.value;
    return {
      id, route, mode, label: MODES[mode], channel: 'main-renderer',
      fragments: major + (fine.visible ? small : 0),
      fineVisible: fine.visible, drawnMode, draws,
    };
  }
  function setMode(mode) {
    if (disposed || !Number.isInteger(mode) || mode < 0 || mode >= MODES.length) return null;
    if (mode !== u.band.value) {
      draws = 0;
      drawnMode = null;
    }
    u.band.value = mode;
    fine.visible = mode !== 2;
    return getReadout();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    fan.removeFromParent();
    const resources = new Set([u.grains.value]);
    fan.traverse((obj) => {
      if (obj.isInstancedMesh) resources.add(obj);
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) resources.add(obj.material);
    });
    resources.forEach((resource) => resource.dispose());
    fan.clear();
  }
  return { toggle: () => setMode((u.band.value + 1) % MODES.length), setMode, update, getReadout, dispose };
}
