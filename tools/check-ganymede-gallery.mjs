import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import * as THREE from 'three';
import { createSolarGanymedeGlobe } from '../src/celestial-observers/sol-moons/ganymede-globe.mjs';
import { createGalleryGanymede } from '../src/gallery/ganymede.js';
import { disposeResource } from '../src/scene/dispose-utils.js';

// Real shared factory and asynchronous atlas. Browser rendering and catalogue
// navigation are separate checks owned by the integrated gallery.
const radius = 2.8;
async function open() {
  globalThis.window = {};
  try { return await createGalleryGanymede(THREE, radius); }
  finally { delete globalThis.window; }
}
function disposals(texture) {
  let count = 0;
  texture.addEventListener('dispose', () => count++);
  return () => count;
}

const cancelled = await open();
const preview = cancelled.material.uniforms;
assert.equal(preview.uReliefTex.value, preview.uFeatureTex.value);
assert.equal(preview.uWallTex.value, preview.uFeatureTex.value);
assert.equal(preview.uFeatureTex.value.image.width, 1);
assert.equal(cancelled.userData.galleryAtlas.ready(), false);
assert.equal(cancelled.userData.galleryView.readout(), '程序预览');
const cancelledNoise = disposals(preview.uNoiseTex.value);
const cancelledMap = disposals(preview.uFeatureTex.value);
disposeResource(cancelled);
await wait(35);
assert.deepEqual([cancelledNoise(), cancelledMap()], [1, 1]);

const start = performance.now();
const mesh = await open();
const { galleryView: view, galleryModes: modes, galleryAtlas: atlas } = mesh.userData;
const { uHasAtlas, uReliefTex, uFeatureTex, uIceMode, uNoiseTex, uLight } = mesh.material.uniforms;
const initial = mesh.quaternion.clone();
const noiseDisposed = disposals(uNoiseTex.value);
const placeholderDisposed = disposals(uReliefTex.value);
const native = createSolarGanymedeGlobe(THREE, radius);
assert.equal(mesh.name, 'solar-ganymede-native-globe');
assert(mesh.userData.solarGanymedeNative && mesh.userData.airless);
assert.equal(mesh.userData.galileanGuide, 'ganymede');
assert.equal(native.material.uniforms.uIceMode, undefined);
assert.equal(native.userData.galleryAtlas, undefined);
assert.equal(mesh.userData.fitRadius, radius);
assert.equal(mesh.userData.galleryOrbitRadius, radius);
assert.deepEqual(mesh.geometry.index.array, native.geometry.index.array);
assert.equal(uHasAtlas.value, 0);
assert.equal(atlas.ready(), false);
while (!atlas.ready() && performance.now() - start < 15000) await wait(10);
const elapsedMs = Math.round(performance.now() - start);
assert(atlas.ready(), 'Timed out waiting for both Ganymede maps');
assert.equal(preview.uHasAtlas.value, 0, 'Closed preview must not be upgraded');
assert.equal(native.material.uniforms.uHasAtlas.value, 1);
const relief = uReliefTex.value;
const features = uFeatureTex.value;
const walls = mesh.material.uniforms.uWallTex.value;
assert.equal(native.material.uniforms.uWallTex.value, walls);
assert.equal(preview.uWallTex.value, preview.uFeatureTex.value);
assert.equal(walls.type, THREE.FloatType);
assert.equal(walls.magFilter, THREE.NearestFilter);
assert.equal(walls.minFilter, THREE.NearestFilter);
assert.equal(walls.generateMipmaps, false);
assert.equal(walls.userData.shared, true);
assert.notEqual(relief, features);
// A longitude jump from +π to -π is not a whole-texture pixel footprint.
// Check the WebGL 2 path as the polar-normal test also covers legacy GLSL.
const shader = mesh.material.fragmentShader;
assert(shader.includes('float grooves = sat(abs(fault));'));
assert(shader.includes('float fault = (features.a * 255.0 - 128.0) / 127.0;'));
assert(shader.includes('float craters = relief.a * .062;'));
assert(shader.includes('float angle = uRayAngles[i];'));
assert(shader.includes('float pixels = footprint / site.z;'));
assert(shader.includes('delta.x -= floor(delta.x + .5);'));
const frames = mesh.material.uniforms.uRayCentres.value;
const angles = mesh.material.uniforms.uRayAngles.value;
assert.equal(frames.length, 5 * 4);
assert.equal(angles.length, 5);
assert.equal(new Set(angles).size, 5);
assert(angles.every(angle => angle > 0 && angle < 2 * Math.PI));
const { width, height, data: topography } = relief.image;
const masks = features.image.data;
// Reconstruct coverage independently from each record, including the half
// texel offset, clipped latitude, and the opposite side of the antimeridian.
function checkWalls({ width: cols, data }) {
  const rows = cols / 2;
  const cells = new Array(cols * rows);
  const records = new Map();
  let end = cells.length, peak = 0, seam = 0;
  for (let i = 0; i < cells.length; i++) {
    const offset = data[i * 4], count = data[i * 4 + 1];
    assert.equal(offset, end);
    end += 2 * count;
    assert(Number.isInteger(count) && count >= 0 && end * 4 <= data.length);
    peak = Math.max(peak, count);
    const ids = cells[i] = new Set();
    for (let j = 0; j < count; j++) {
      const k = (offset + 2 * j) * 4;
      const record = data.subarray(k, k + 8);
      const id = record[0] + '/' + record[1];
      ids.add(id);
      if (!records.has(id)) records.set(id, record);
      else assert.deepEqual(record, records.get(id));
    }
    assert.equal(ids.size, count);
  }
  for (const [id, record] of records) {
    const [u, v, r, ratio, phase, fresh, depth, central] = record;
    const x = (Math.round(u * width - .5) + width) % width;
    const y = Math.round(v * height - .5);
    assert(topography[(y * width + x) * 4 + 3] > 0, 'Wall centre missed its baked impact');
    assert(r >= 1.5 && phase >= 0 && phase < 2 * Math.PI && fresh >= 0 && fresh <= 1);
    assert(depth === 1 || Math.abs(depth - .22) < 1e-6);
    assert.equal(central, Number(r > 15));
    assert(Math.abs(ratio - Math.max(.20, Math.sin((v - .5 / height) * Math.PI))) < 2e-7);
    for (const radius of [0, r, 1.499 * r]) {
      for (let j = 0; j < (radius ? 16 : 1); j++) {
        const a = j * Math.PI / 8;
        const s = u + radius * Math.cos(a) / (width * ratio);
        const t = v + radius * Math.sin(a) / height;
        if (s < 0 || s >= 1) seam++;
        const col = Math.floor((s - Math.floor(s)) * cols);
        const row = Math.floor(Math.min(1 - 1e-10, Math.max(0, t)) * rows);
        assert(cells[row * cols + col].has(id), 'Missing wall across cell boundary');
      }
    }
  }
  assert.equal(records.size, 3677);
  assert(seam > 0 && peak <= 12 && data.byteLength < 640 * 1024);
  return { count: records.size, peak, seam, bytes: data.byteLength };
}
const wallStats = checkWalls(walls.image);
const rayOrigins = [];
for (let i = 0; i < angles.length; i++) {
  const [u, v, radius] = frames.subarray(i * 4, i * 4 + 3);
  const x = Math.round(u * width - .5), y = Math.round(v * height - .5);
  const index = 4 * (y * width + x);
  const impact = topography[index + 3];
  assert(impact > 180 && masks[index + 1] > 80, 'Ray profile is not over a baked impact');
  assert(radius >= .039 && radius < .060);
  rayOrigins.push({ x, y, impact });
}
assert(Math.abs((frames[0] - .5 - .5 / width) * 360 + 166) < .0001);
assert(Math.abs((.5 - frames[1] + .5 / height) * 180 + 38) < .0001);
let dark = 0, unmarked = 0;
for (let index = 0; index < masks.length; index += 4) {
  if (masks[index] > 63) continue;
  dark++;
  if (topography[index + 3] === 0) unmarked++;
}
assert(unmarked > dark * .70 && unmarked < dark * .95, 'Dark regions need both craters and plain ground');
for (const axis of ['uvDx', 'uvDy']) {
  assert(shader.includes(`${axis}.x -= floor(${axis}.x + 0.5)`));
}
for (const lookup of ['uFeatureTex, uv', 'uReliefTex, uv', 'uReliefTex, uv + stepDir * marchPx']) {
  assert(shader.includes(`textureGrad(${lookup}, uvDx, uvDy)`), lookup);
}
for (const delta of [-.9998, .9998, -.0002, .0002]) {
  assert(Math.abs(Math.abs(delta - Math.floor(delta + .5)) - .0002) < 1e-10);
}

// The old grain hash repeated at roughly 11 columns and 13 rows. Only test
// feature B here, because terrain R and ejected ice G should be correlated.
function grainCorrelation(dx, dy) {
  const { width, height, data } = features.image;
  let ab = 0, aa = 0, bb = 0;
  for (let y = 8; y < height - 14; y += 3) for (let x = 8; x < width - 14; x += 3) {
    const offset = 4 * (y * width + x) + 2;
    const a = data[offset] - 127.5;
    const b = data[offset + 4 * (dy * width + dx)] - 127.5;
    ab += a * b;
    aa += a * a;
    bb += b * b;
  }
  return ab / Math.sqrt(aa * bb);
}
const grain = [[11, 0], [0, 13], [6, 3]].map(([x, y]) => grainCorrelation(x, y));
assert(grain.every(value => Math.abs(value) < .03), 'A repeating lattice is visible in feature B');
assert.equal(native.material.uniforms.uReliefTex.value, relief);
assert.equal(native.material.uniforms.uFeatureTex.value, features);
for (const slot of [uReliefTex, uFeatureTex]) {
  const texture = slot.value;
  const { width, height, data } = texture.image;
  assert.deepEqual([width, height, data.length], [1536, 768, 1536 * 768 * 4]);
  assert.equal(texture.wrapS, THREE.RepeatWrapping);
  assert.equal(texture.wrapT, THREE.ClampToEdgeWrapping);
  assert.equal(texture.flipY, false);
  assert.equal(texture.colorSpace, THREE.NoColorSpace);
  assert.equal(texture.userData.shared, true);
  slot.value = preview.uFeatureTex.value;
  assert.equal(atlas.ready(), false, 'A single full-sized map cannot be ready');
  slot.value = texture;
}
uHasAtlas.value = 0;
assert.equal(atlas.ready(), false);
uHasAtlas.value = 1;
uFeatureTex.value = relief;
assert.equal(atlas.ready(), false, 'Each slot needs its own map');
uFeatureTex.value = features;
assert(atlas.ready());

const version = mesh.material.version;
const light = uLight.value.clone();
assert.deepEqual(modes.options.map(o => o.id), ['natural', 'left', 'right', 'albedo']);
for (const index of [0, 1, 2, 3, 0]) {
  const { id } = modes.options[index];
  modes.set(id);
  assert.equal(modes.current, id);
  assert.equal(uIceMode.value, index);
  assert.equal(mesh.material.version, version);
  assert(uLight.value.equals(light));
}
modes.set('unexpected');
assert.equal(modes.current, 'natural');
assert.equal(uIceMode.value, 0);

// Reconstruct each pose with the gallery's short-side telescope fit. Derive
// the centre from an actual triangle hit, independent of galleryView.readout.
const rad = THREE.MathUtils.degToRad;
const ray = new THREE.Raycaster();
const screenCentre = new THREE.Vector2(0, 0);
const screenUp = new THREE.Vector3(0, 1, 0);
const expected = [
  ['全球', -135, 4, '明暗交界'],
  ['亮纹沟槽', -125, 40],
  ['古老暗地', -120, -15],
  ['射纹撞击坑', -166, -38],
  ['明暗交界', -120, 10],
];
assert.deepEqual(view.sites, expected.map(([name]) => name));
function sample(p) {
  const { width, height, data } = features.image;
  const x = Math.floor((.5 + Math.atan2(p.x, p.z) / (2 * Math.PI)) * width);
  const y = Math.floor((.5 - Math.asin(p.y) / Math.PI) * height);
  let sum = 0, square = 0, rays = 0, faults = 0, count = 0;
  for (let j = -16; j <= 16; j++) for (let i = -16; i <= 16; i++) {
    const offset = 4 * ((y + j) * width + (x + i + width) % width);
    const value = data[offset] / 255;
    sum += value;
    square += value * value;
    rays += data[offset + 1] / 255;
    faults += Math.abs(data[offset + 3] - 128) / 127;
    count++;
  }
  return { bright: sum / count, ray: rays / count, fault: faults / count,
    deviation: Math.sqrt(square / count - (sum / count) ** 2) };
}

function checkCamera(aspect) {
  const half = rad(view.fov * .5);
  const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / Math.min(1, aspect)));
  const camera = new THREE.PerspectiveCamera(fov, aspect, .01, 1000);
  camera.position.fromArray(view.direction).normalize().multiplyScalar(radius * view.padding / Math.sin(half));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const samples = expected.map(([name, longitude, latitude, note = name], index) => {
    view.focus(index);
    camera.zoom = view.zoomForAspect(aspect);
    camera.updateProjectionMatrix();
    assert(index === 0 ? camera.zoom === 1 : camera.zoom > 1);
    mesh.updateMatrixWorld(true);
    ray.setFromCamera(screenCentre, camera);
    const [hit] = ray.intersectObject(mesh);
    assert(hit, name);
    const p = mesh.worldToLocal(hit.point.clone()).normalize();
    const lat = rad(latitude), lon = rad(longitude);
    const target = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - lat, lon);
    const north = new THREE.Vector3(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon));
    const error = Math.atan2(p.clone().cross(target).length(), p.dot(target));
    assert(error < 1e-10, name);
    assert(north.applyQuaternion(mesh.quaternion).distanceTo(screenUp) < 1e-10, name);
    assert.equal(view.readout(camera), '程序地貌 · ' + note);
    return { name, zoom: camera.zoom, error, ...sample(p) };
  });
  const [, bright, dark, crater, boundary] = samples;
  assert(bright.bright > .7 && bright.ray < .05);
  assert(dark.bright < .2 && dark.ray < .05);
  assert(crater.ray > .3);
  assert(boundary.bright > .3 && boundary.bright < .7 && boundary.deviation > .2);
  assert(bright.fault > .50 && dark.fault < .03 && crater.fault < .03, 'Fine grooves must stop at craters and dark terrain');
  view.focus(0);
  assert(mesh.quaternion.equals(initial));
  // Moving the camera without a site change must update the telemetry.
  camera.position.setFromSphericalCoords(50, rad(128), rad(-166)).applyQuaternion(mesh.quaternion);
  assert.equal(view.readout(camera), '程序地貌 · 射纹撞击坑');
  return samples;
}
const samples = checkCamera(1440 / 1000);
checkCamera(430 / 900);

const reliefDisposed = disposals(relief), featuresDisposed = disposals(features);
const wallsDisposed = disposals(walls);
disposeResource(mesh);
assert.equal(atlas.ready(), false);
modes.set('left');
assert.equal(uIceMode.value, 0);
assert.deepEqual([noiseDisposed(), placeholderDisposed(), reliefDisposed(), featuresDisposed()], [1, 1, 0, 0]);
assert.equal(wallsDisposed(), 0);
native.material.dispose();
native.geometry.dispose();
assert.deepEqual([reliefDisposed(), featuresDisposed()], [1, 1]);
assert.equal(wallsDisposed(), 1);
const oldVersions = [relief.version, features.version, walls.version];
const warm = await open();
assert(warm.userData.galleryAtlas.ready());
assert(warm.quaternion.equals(initial));
assert.equal(warm.material.uniforms.uIceMode.value, 0);
assert.equal(warm.material.uniforms.uReliefTex.value, relief);
assert.equal(warm.material.uniforms.uFeatureTex.value, features);
assert.equal(warm.material.uniforms.uWallTex.value, walls);
assert.deepEqual(warm.material.uniforms.uRayAngles.value, angles);
assert.deepEqual(warm.material.uniforms.uRayCentres.value, frames);
assert(relief.version > oldVersions[0] && features.version > oldVersions[1]);
assert(walls.version > oldVersions[2]);
disposeResource(warm);
assert.deepEqual([reliefDisposed(), featuresDisposed()], [2, 2]);
assert.equal(wallsDisposed(), 2);
console.log(JSON.stringify({
  result: 'PASS', scope: 'CPU atlas, camera and resource lifetime', elapsedMs,
  hashes: [relief, features].map(tex => createHash('sha256').update(tex.image.data).digest('hex')),
  samples, grain, rayOrigins, dark, unmarked, aspects: ['1440x1000', '430x900'], modes: modes.options.map(o => o.id),
  wallStats, disposals: [reliefDisposed(), featuresDisposed(), wallsDisposed()],
}, null, 2));
