// Exercise the real CPU baker, gallery adapter, camera and two disposal paths.
// GL upload and interaction are covered separately in the integrated gallery.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { compileFunction } from 'node:vm';
import * as THREE from 'three';
import { createSolarCallistoGlobe } from '../src/celestial-observers/sol-moons/callisto-globe.mjs';
import { SHOWCASE_WORLDS } from '../src/gallery/solar-worlds.js';
import { disposeResource } from '../src/scene/dispose-utils.js';

const entries = SHOWCASE_WORLDS.filter(w => w.id === 'sol-callisto');
assert.equal(entries.length, 1);
const [entry] = entries;
assert.equal(entry.systemId, 'sol');
assert.match(entry.desc, /程序模拟/);
const radius = 2.8;
const open = async () => {
  globalThis.window = {}; // Native scheduling is enabled only in the browser.
  try { return await entry.load(THREE, radius); }
  finally { delete globalThis.window; }
};
function disposals(texture) {
  let count = 0;
  texture.addEventListener('dispose', () => count++);
  return () => count;
}

const cancelled = await open();
const preview = cancelled.material.uniforms;
const previewNoise = disposals(preview.uNoiseTex.value);
const previewMap = disposals(preview.uAtlasTex.value);
assert.equal(cancelled.userData.galleryAtlas.ready(), false);
assert.equal(preview.uAtlasTex.value.image.width, 1);
assert.equal(preview.uCraterTex.value, preview.uAtlasTex.value);
disposeResource(cancelled);
await wait(35);
assert.deepEqual([previewNoise(), previewMap()], [1, 1]);

const mesh = await open();
const { galleryView: view, galleryModes: modes, galleryAtlas: atlas } = mesh.userData;
const { uHasAtlas, uAtlasTex, uCraterTex, uIceMode, uLight, uNoiseTex } = mesh.material.uniforms;
const native = createSolarCallistoGlobe(THREE, radius);
assert(mesh.userData.solarCallistoNative && mesh.userData.airless);
assert.equal(mesh.userData.galileanGuide, 'callisto');
assert.equal(native.material.uniforms.uIceMode, undefined);
assert.equal(native.userData.galleryAtlas, undefined);
assert.equal(mesh.userData.galleryOrbitRadius, radius);
assert.equal(mesh.userData.fitRadius, radius);
assert.deepEqual(mesh.geometry.index.array, native.geometry.index.array);
assert.equal(uHasAtlas.value, 0);
assert.equal(atlas.ready(), false);
const noiseDisposals = disposals(uNoiseTex.value);
const placeholderDisposals = disposals(uAtlasTex.value);
const t0 = performance.now();
while (!atlas.ready() && performance.now() - t0 < 15000) await wait(10);
const elapsedMs = Math.round(performance.now() - t0);
assert.equal(uHasAtlas.value, 1, 'Callisto atlas timed out');
assert.equal(atlas.ready(), true);
assert.equal(preview.uHasAtlas.value, 0, 'late upgrade touched a closed preview');
assert.equal(native.material.uniforms.uAtlasTex.value, uAtlasTex.value);
assert.equal(native.material.uniforms.uCraterTex.value, uCraterTex.value);
assert.equal(preview.uCraterTex.value, preview.uAtlasTex.value, 'cancelled crater binding');
const craterTexture = uCraterTex.value;
assert.equal(craterTexture.type, THREE.FloatType);
assert.equal(craterTexture.minFilter, THREE.NearestFilter);
assert.equal(craterTexture.magFilter, THREE.NearestFilter);
assert.equal(craterTexture.generateMipmaps, false);
assert.equal(craterTexture.userData.shared, true);
const texture = uAtlasTex.value;
const { width, height, data } = texture.image;
assert.deepEqual([width, height, data.length], [2048, 1024, 2048 * 1024 * 4]);
assert.equal(texture.wrapS, THREE.RepeatWrapping);
assert.equal(texture.wrapT, THREE.ClampToEdgeWrapping);
assert.equal(texture.flipY, false);
uHasAtlas.value = 0;
assert.equal(atlas.ready(), false, 'an unbound atlas cannot pass readiness');
uHasAtlas.value = 1;
uAtlasTex.value = preview.uAtlasTex.value;
assert.equal(atlas.ready(), false, 'a placeholder cannot pass readiness');
uAtlasTex.value = texture;

const sun = uLight.value.clone();
const version = mesh.material.version;
assert.deepEqual(modes.options.map(o => o.id), ['natural', 'left', 'right', 'albedo']);
for (const mode of [0, 1, 2, 3, 0]) {
  const { id } = modes.options[mode];
  modes.set(id);
  assert.equal(modes.current, id);
  assert.equal(uIceMode.value, mode);
  assert.equal(mesh.material.version, version);
  assert(uLight.value.equals(sun));
}
modes.set('invalid');
assert.equal(uIceMode.value, 0);
assert.equal(modes.current, 'natural');

// Derive the sub-camera point from the actual pose, then sample the baker's
// south-first 2:1 grid. A camera aimed at a flipped UV should fail here.
const camera = new THREE.PerspectiveCamera(view.fov, 1, .01, 1000);
camera.position.fromArray(view.direction).normalize()
  .multiplyScalar(radius * view.padding / Math.sin(THREE.MathUtils.degToRad(view.fov / 2)));
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const initial = mesh.quaternion.clone();
const axis = new THREE.Vector3(0, 1, 0);
const ray = new THREE.Raycaster();
const centre = new THREE.Vector2(0, 0);
const directions = [[-31, 3], [-56, 15], [-35, 15], [124, -15]];
function texelOffset(p) {
  const x = THREE.MathUtils.euclideanModulo(Math.floor(Math.atan2(p.z, p.x) * width / (2 * Math.PI)), width);
  const y = Math.floor((.5 + Math.asin(p.y) / Math.PI) * height);
  return 4 * (y * width + x);
}
const iceAt = i => data[i + 3] / 255;
const reliefAt = i => (data[i] * 256 + data[i + 1]) * .064 / 65535 - .032;
assert.equal(view.sites.length, 4);
const snapshots = view.sites.map((site, index) => {
  view.focus(index);
  const zoom = view.zoomForAspect(camera.aspect);
  assert.equal(zoom, view.zoomForAspect(.6));
  camera.zoom = zoom;
  camera.updateProjectionMatrix();
  mesh.updateMatrixWorld(true);
  ray.setFromCamera(centre, camera);
  const [hit] = ray.intersectObject(mesh);
  assert(hit, site);
  const p = mesh.worldToLocal(hit.point.clone()).normalize();
  const [lon, lat] = directions[index].map(THREE.MathUtils.degToRad);
  const expected = new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
  const angularError = Math.atan2(p.clone().cross(expected).length(), p.dot(expected));
  assert(angularError < 1e-10 && p.distanceTo(expected) < 1e-10, site);
  const screenNorth = new THREE.Vector3(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon));
  assert(screenNorth.applyQuaternion(mesh.quaternion).distanceTo(axis) < 1e-10, site);
  const note = view.readout(camera);
  assert.match(note, /程序地貌/);
  assert.doesNotMatch(note, /°|海拔|高程/);
  const sample = offset => iceAt(texelOffset(p.clone().applyAxisAngle(axis, offset)));
  const mean = Array.from({ length: 11 }, (_, i) => sample((i - 5) * .004))
    .reduce((sum, v) => sum + v, 0) / 11;
  return { site, note, zoom, p, mean, angularError };
});
const [global, core, ring, other] = snapshots;
assert.equal(global.zoom, 1);
assert(core.zoom > 1 && ring.zoom > 1 && other.zoom > 1);
assert.match(core.note, /中央亮区/);
assert.match(ring.note, /环带/);
assert.match(other.note, /坑群/);
assert(core.p.clone().add(other.p).length() < 1e-10);

// Decode the texture actually bound to both materials. Probe every seeded
// cap near its outer limit, including crossings of the longitude seam.
function verifyCraterIndex({ width: cols, data: table }) {
  const rows = cols / 2;
  const records = new Map();
  let cursor = cols * rows, maxPerBin = 0;
  for (let i = 0; i < cols * rows; i++) {
    const start = table[i * 4], count = table[i * 4 + 1];
    assert.equal(start, cursor);
    maxPerBin = Math.max(count, maxPerBin);
    for (let n = 0; n < count; n++, cursor += 2) {
      const key = table.subarray(cursor * 4, cursor * 4 + 4).join(',');
      if (!records.has(key)) records.set(key, { offset: cursor * 4, bins: new Set() });
      const record = records.get(key);
      assert(!record.bins.has(i), 'duplicated crater in a bin');
      record.bins.add(i);
    }
  }
  assert.equal(records.size, 2900);
  assert(cursor * 4 <= table.length && table.byteLength <= 512 * 1024 && maxPerBin <= 8);
  let samples = 0, wrapCrossings = 0;
  for (const { offset, bins } of records.values()) {
    const centre = new THREE.Vector3().fromArray(table, offset);
    const flank = new THREE.Vector3().fromArray(table, offset + 4);
    const radius = table[offset + 3];
    assert(Math.abs(centre.length() - 1) < 1e-6 && Math.abs(centre.dot(flank)) < 1e-6);
    assert(radius >= .0034 && radius <= .07 && flank.length() > .44 && flank.length() < 1.41);
    centre.normalize();
    flank.normalize();
    for (let j = -1; j < 16; j++) {
      const p = centre.clone().applyAxisAngle(flank, j < 0 ? 0 : 1.445 * radius)
        .applyAxisAngle(centre, j * Math.PI / 8);
      const u = (Math.atan2(p.z, p.x) / (2 * Math.PI) + 1) % 1;
      const v = Math.asin(p.y) / Math.PI + .5;
      const cell = Math.min(rows - 1, Math.floor(v * rows)) * cols + Math.floor(u * cols);
      assert(bins.has(cell), 'crater support clipped by a bin boundary');
      if (p.x > 0 && p.z * centre.z < 0) wrapCrossings++;
      samples++;
    }
  }
  assert(wrapCrossings > 0, 'no longitude wrap samples');
  return { bytes: table.byteLength, craters: records.size, maxPerBin, samples, wrapCrossings };
}
const craterIndex = verifyCraterIndex(craterTexture.image);

// A scarp is a change of height, not a stripe in the frost mask. Compare
// azimuth-averaged cross sections around the targeted basin and its antipode.
function basinProfile(origin) {
  const east = axis.clone().cross(origin).normalize();
  const north = origin.clone().cross(east);
  const sample = new THREE.Vector3();
  const bands = [];
  let sum = 0, squares = 0, count = 0, maxCoverage = 0, maxMean = 0;
  for (let r = .005; r < .82; r += .004) {
    let h = 0, ice = 0, bright = 0;
    for (let j = 0; j < 256; j++) {
      const a = j * Math.PI / 128;
      sample.copy(origin).multiplyScalar(Math.cos(r))
        .addScaledVector(east, Math.cos(a) * Math.sin(r))
        .addScaledVector(north, Math.sin(a) * Math.sin(r));
      const i = texelOffset(sample);
      const frost = iceAt(i);
      if (r < .095) { sum += frost; squares += frost ** 2; count++; }
      h += reliefAt(i);
      ice += frost;
      if (frost > .12) bright++;
    }
    bands.push({ r, h: h / 256 });
    if (r > .21) {
      maxCoverage = Math.max(maxCoverage, bright / 256);
      maxMean = Math.max(maxMean, ice / 256);
    }
  }
  // Compare each radial band with neighbours 0.012 radians either side.
  const contrast = [];
  for (let i = 3; i < bands.length - 3; i++) {
    const { r, h } = bands[i];
    if (r > .21 && r < .70) contrast.push((h - .5 * (bands[i - 3].h + bands[i + 3].h)) / .012);
  }
  const relief = contrast.reduce((s, v) => s + Math.abs(v), 0) / contrast.length;
  const peaks = contrast.filter((v, i) => v > .012 && v > contrast[i - 1] && v > contrast[i + 1]).length;
  return { coreMean: sum / count, coreStd: Math.sqrt(squares / count - (sum / count) ** 2),
    maxCoverage, maxMean, relief, peaks };
}
const basin = basinProfile(core.p);
const control = basinProfile(other.p);
assert(basin.coreMean > control.coreMean + .10 && basin.coreMean < .32, 'distinct, unsaturated central plain');
assert(basin.coreStd > .02, 'central plain must retain mottling');
assert(basin.maxCoverage < .25 && basin.maxMean < .09, 'avoid continuous bright rings');
assert(basin.peaks >= 3 && basin.relief > control.relief * 1.7, 'retain several concentric scarps');

// Probe the same seeded craters as the close-up review. These are unit
// directions and radii in the procedural model, not lunar survey data.
const rimProfiles = [
  [-.679123, .379579, .628261, .01024],  // ring view, upper left
  [-.602478, .170034, .779813, .00792],  // ring view, below centre
  [.762352, -.223820, -.607227, .01889], // opposite hemisphere
].map(([x, y, z, r]) => {
  const centre = new THREE.Vector3(x, y, z).normalize();
  const tangent = axis.clone().cross(centre).normalize();
  let bright = 0, wallSlope = 0;
  for (let j = 0; j < 64; j++) {
    const point = d => texelOffset(centre.clone().applyAxisAngle(tangent, d * r)
      .applyAxisAngle(centre, j * Math.PI / 32));
    const rim = point(.94);
    if (iceAt(rim) > .08) bright++;
    wallSlope += (reliefAt(rim) - reliefAt(point(.38))) / (.56 * r);
  }
  wallSlope /= 64;
  assert(bright > 12 && bright < 59, 'retain patches of exposed rim, avoid full white halos');
  assert(wallSlope > .08 && wallSlope < .55, 'keep uphill inner crater walls');
  return { bright, wallSlope };
});

// Count extreme slopes using actual angular spacing away from polar caps.
// Compare the wrap boundary with all other adjacent column pairs. The CPU
// atlas alone cannot catch implicit GPU derivatives at the atan discontinuity.
let cliffCount = 0, wrapDelta = 0, interiorDelta = 0;
for (let y = height / 8; y < height * 7 / 8; y++) {
  const cosLat = Math.cos(((y + .5) / height - .5) * Math.PI);
  for (let x = 0; x < width; x++) {
    const i = 4 * (y * width + x);
    const left = reliefAt(x ? i - 4 : i + 4 * (width - 1));
    const right = reliefAt(x < width - 1 ? i + 4 : i - 4 * (width - 1));
    const dx = (right - left) / cosLat;
    const dy = reliefAt(i + width * 4) - reliefAt(i - width * 4);
    if (dx * dx + dy * dy > (.7 * 2 * Math.PI / height) ** 2) cliffCount++;
    const delta = Math.abs(reliefAt(i) - left);
    if (x === 0) wrapDelta += delta;
    else interiorDelta += delta;
  }
}
const cliffFraction = cliffCount / (width * height * .75);
const wrapRatio = wrapDelta * (width - 1) / interiorDelta;
assert(cliffFraction < .005, 'excessively steep crater walls');
assert(wrapRatio > .35 && wrapRatio < 2, 'atlas longitude boundary');
for (const { material } of [native, mesh]) {
  const shader = material.fragmentShader;
  const modern = shader.replace(/#if __VERSION__ >= 300\s*([\s\S]*?)(?:#else[\s\S]*?)?#endif/g, '$1');
  const legacy = shader.replace(/#if __VERSION__ >= 300[\s\S]*?(?:#else([\s\S]*?))?#endif/g, '$1');
  assert.match(modern, /textureGrad\(uAtlasTex,/);
  assert.match(modern, /resolveCraterWalls\(p, footprint, grain, macroSlope, dustTone, iceSpot\)/);
  assert.match(modern, /texelFetch\(uCraterTex,/);
  assert.doesNotMatch(modern, /\btexture(?:2D)?\(\s*uAtlasTex\b/);
  assert.match(legacy, /texture2D\(uAtlasTex,/);
  assert.doesNotMatch(legacy, /textureGrad\(|dFd[xy]\(|uCraterTex|texelFetch\(|textureLod\(/);
}

const wallBody = mesh.material.fragmentShader.match(/vec3 wallProfile\([^{}]*\)\s*\{([^{}]+)\}/)?.[1];
assert(wallBody, 'missing seeded crater wall profile');
const wall = compileFunction(wallBody.replace(/\bfloat\b/g, 'const'),
  ['smoothstep', 'abs', 'vec3', 'd', 'pixelInRadii', 'large', 'intact', 'chip']).bind(null,
    (lo, hi, x) => THREE.MathUtils.smoothstep(x, lo, hi), Math.abs, (x, y, z) => [x, y, z]);
let wallSamples = 0;
for (const size of [0, .5, 1]) {
  for (const chip of [-.5, 0, .5]) {
    const profile = d => wall(d, .045, size, 1, chip);
    const bench = profile(.66 + .075 * chip + .031);
    assert(profile(.84)[0] > .39 && profile(1.04)[0] < -.20, 'opposite inner and outer slopes');
    assert(bench[0] < profile(.60)[0] * .45, 'preserved wall must have a flatter bench');
    assert.equal(profile(0)[2], 0, 'leave central peaks to the baker');
    assert.equal(profile(1.24)[2], 0, 'avoid an exterior halo');
    for (let i = 0; i <= 145; i++) {
      let previous = 1;
      for (const span of [.01, .05, .08, .10, .14, .19, .205]) {
        const [slope, tone, cover] = wall(i / 100, span, size, 1, chip);
        assert(Math.abs(slope) < .65 && Math.abs(tone) < .15, 'wall response out of range');
        assert(cover >= 0 && cover <= previous, 'coverage must fade at distance');
        if (span >= .205) assert.equal(cover, 0, 'unresolved wall');
        previous = cover;
        wallSamples++;
      }
    }
  }
}

// Run the emitted scalar profile with simulated pixel footprints, following
// the same approach as check-ganymede-impact. This excludes GPU derivatives.
const body = mesh.material.fragmentShader.match(/vec2 impactProfile\([^{}]*\)\s*\{([^{}]+)\}/)?.[1];
assert(body, 'missing small impact profile');
const impact = compileFunction(body.replace(/\bfloat\b/g, 'const'),
  ['smoothstep', 'abs', 'vec2', 'd', 'pixelInRadii']).bind(null,
    (lo, hi, x) => THREE.MathUtils.smoothstep(x, lo, hi), Math.abs, (x, y) => [x, y]);
assert(impact(0, .2)[0] < -.2 && impact(.90, .2)[0] > .1, 'resolved floor and rim');
assert(impact(.62, .2)[1] > .1 && impact(1.03, .2)[1] < -.05, 'opposite signed slopes');
let smallImpactSamples = 0;
for (const d of [0, .62, .90, 1.03, 1.26]) {
  let previous = Infinity;
  for (let step = 0; step <= 100; step++) {
    const span = step / 100;
    const magnitude = Math.hypot(...impact(d, span));
    smallImpactSamples++;
    assert(magnitude <= previous + 1e-9, 'small impacts must fade monotonically');
    if (span >= .66 || d >= 1.26) assert.equal(magnitude, 0, 'unresolved mark or hard cutoff');
    previous = magnitude;
  }
}
view.focus(0);
assert(mesh.quaternion.equals(initial));
const defaultCore = core.p.clone().applyQuaternion(mesh.quaternion);
assert(defaultCore.z > .8 && defaultCore.x < -.2 && defaultCore.y > .1);
camera.position.negate();
assert.match(view.readout(camera), /坑群/);

const atlasDisposals = disposals(texture);
const craterDisposals = disposals(craterTexture);
const coldVersion = craterTexture.version;
disposeResource(mesh);
assert.equal(atlas.ready(), false);
modes.set('left');
assert.equal(uIceMode.value, 0);
assert.deepEqual([noiseDisposals(), placeholderDisposals(), atlasDisposals()], [1, 1, 0]);
assert.equal(craterDisposals(), 0);
native.material.dispose();
native.geometry.dispose();
assert.equal(atlasDisposals(), 1);
assert.equal(craterDisposals(), 1);
const warm = await open();
assert.equal(warm.userData.galleryAtlas.ready(), true);
assert.equal(warm.material.uniforms.uAtlasTex.value, texture);
assert.equal(warm.material.uniforms.uCraterTex.value, craterTexture);
assert(craterTexture.version > coldVersion, 'warm reopen must schedule a re-upload');
assert.equal(warm.material.uniforms.uIceMode.value, 0);
assert(warm.quaternion.equals(initial));
disposeResource(warm);
assert.equal(atlasDisposals(), 2);
assert.equal(craterDisposals(), 2);

console.log(JSON.stringify({
  status: 'PASS', scope: 'CPU only', width, height, elapsedMs,
  atlasSha256: createHash('sha256').update(data).digest('hex'),
  basin, control, rimProfiles, cliffFraction, wrapRatio, smallImpactSamples,
  craterIndex, wallSamples, craterDisposals: craterDisposals(),
  snapshots: snapshots.map(({ site, note, zoom, mean, angularError }) =>
    ({ site, note, zoom, iceMaskMean: mean, angleErrorRadians: angularError })),
  modeCount: modes.options.length, atlasDisposals: atlasDisposals(),
}, null, 2));
