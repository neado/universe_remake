import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import * as THREE from 'three';
import { createSolarGanymedeGlobe } from '../src/celestial-observers/sol-moons/ganymede-globe.mjs';

// Exercise both the first-frame material and the factory's asynchronous atlas upgrade.
const mesh = createSolarGanymedeGlobe(THREE, 2.8);
const { fragmentShader: shader, uniforms } = mesh.material;
assert.equal(uniforms.uHasAtlas.value, 0);
assert.equal(uniforms.uReliefTex.value, uniforms.uFeatureTex.value);
assert.deepEqual([...uniforms.uReliefTex.value.image.data], [128, 128, 128, 128]);
const fallback = shader.match(/if \(uHasAtlas < 0\.5\) \{([^{}]+)\}\s*vec2 uv = dirToEquirect\(p\);/)?.[1];
assert.ok(fallback?.includes('mix(darkRegio, sulciBase, smoothstep(0.30, 0.70, c))'));
assert.match(fallback, /gl_FragColor = [^;]+;[^{}]+return;\s*$/);
assert.doesNotMatch(fallback, /uReliefTex|uFeatureTex/);

// In Node the first material is queued until a window is available.
globalThis.window = {};
const trigger = createSolarGanymedeGlobe(THREE, 1);
delete globalThis.window;
const deadline = performance.now() + 15000;
while (!uniforms.uHasAtlas.value && performance.now() < deadline) await delay(10);
assert.equal(uniforms.uHasAtlas.value, 1, 'Ganymede atlas did not finish baking');
const { width, height, data } = uniforms.uReliefTex.value.image;
assert.deepEqual([width, height], [1536, 768]);
for (const name of ['uReliefTex', 'uFeatureTex']) {
  const tex = uniforms[name].value;
  assert.equal(tex, trigger.material.uniforms[name].value);
  assert.equal(tex.wrapS, THREE.RepeatWrapping);
  assert.equal(tex.wrapT, THREE.ClampToEdgeWrapping);
  assert.equal(tex.flipY, false);
}

// The normal uses the same UV as the feature map. The only other relief read is
// the eight-step shadow march, which takes the height from the blue channel.
assert.equal(shader.match(/texture2D\s*\(\s*uReliefTex/g)?.length, 2);
for (const expr of [
  'atan(p.x, p.z) : 0.0', 'asin(clamp(p.y, -1.0, 1.0))',
  'return vec2(0.5 + lon / TAU, 0.5 - lat / PI)',
  'relief = texture2D(uReliefTex, uv)', 'feat = texture2D(uFeatureTex, uv).rgb',
  'capBlend = smoothstep(0.955, 0.992, abs(p.y))',
  'east = (abs(p.x) + abs(p.z)) > 1e-5 ? normalize(vec3(p.z + (1.0 - capBlend) * 1e-6, 0.0, -p.x)) : vec3(1.0, 0.0, 0.0)',
  'north = normalize(cross(p, east))',
  'reliefSlope = (relief.g - 0.502) * north - (relief.r - 0.502) * east',
  'nDetail = normalize(N + reliefSlope * 1.48)', 'if (abs(p.y) > 0.955)',
  `poleFade = smoothstep(0.0, PI / ${height}.0, length(p.xz))`,
  'capN = normalize(N + reliefSlope * (1.38 * poleFade))',
  'nDetail = normalize(mix(nDetail, capN, capBlend))',
  'for (int i = 0; i < 8; i++)', 'hRay = texture2D(uReliefTex, uv + stepDir * marchPx).b',
  'polarCap * 0.40', 'pureIceRay, sat(iceSpots * 0.94)',
]) assert.ok(shader.replace(/\s+/g, ' ').includes(expr), expr);

const { sin, cos, abs, PI, floor } = Math;
const { clamp, euclideanModulo: mod, smoothstep, lerp } = THREE.MathUtils;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const position = (y, lon) => {
  const r = Math.sqrt(1 - y * y);
  return vec(r * sin(lon), y, r * cos(lon));
};

// CPU bilinear sampling of the baked base level. Longitude wraps, latitude clamps.
function rg(u, v) {
  const x = u * width - 0.5, y = v * height - 0.5;
  const at = (i, j, c) => data[4 * (clamp(j, 0, height - 1) * width + mod(i, width)) + c] / 255;
  const row = (j, c) => lerp(at(floor(x), j, c), at(floor(x) + 1, j, c), x - floor(x));
  return [0, 1].map(c => lerp(row(floor(y), c), row(floor(y) + 1, c), y - floor(y)));
}

let samples = 0, maxLengthError = 0, maxNonPolarDelta = 0;
function normal(p) {
  const hasLon = abs(p.x) + abs(p.z) > 1e-5;
  const lon = hasLon ? Math.atan2(p.x, p.z) : 0;
  const [red, green] = rg(0.5 + lon / (2 * PI), 0.5 - Math.asin(p.y) / PI);
  const blend = smoothstep(abs(p.y), 0.955, 0.992);
  const east = hasLon ? vec(p.z + (1 - blend) * 1e-6, 0, -p.x).normalize() : vec(1, 0, 0);
  const north = p.clone().cross(east).normalize();
  assert.ok(east.length() > 0.99999 && north.length() > 0.99999, 'Degenerate tangent');
  const slope = vec().addScaledVector(north, green - 0.502).addScaledVector(east, 0.502 - red);
  const n = p.clone().addScaledVector(slope, 1.48).normalize();
  if (abs(p.y) > 0.955) {
    const fade = smoothstep(Math.hypot(p.x, p.z), 0, PI / height);
    const cap = p.clone().addScaledVector(slope, 1.38 * fade).normalize();
    n.lerp(cap, blend).normalize();
  } else {
    const e = vec(p.z + 1e-6, 0, -p.x).normalize(), b = p.clone().cross(e).normalize();
    const old = p.clone().addScaledVector(b, (green - 0.502) * 1.48)
      .addScaledVector(e, (0.502 - red) * 1.48).normalize();
    maxNonPolarDelta = Math.max(maxNonPolarDelta, n.distanceTo(old));
  }
  samples++;
  maxLengthError = Math.max(maxLengthError, abs(n.length() - 1));
  assert.ok(maxLengthError < 1e-12 && p.dot(n) > 0, 'Invalid normal');
  return n;
}

// Project the normal back onto independent analytic tangents and compare with the
// original RG bytes in mirrored rows. A patch shared by both poles cannot pass.
let maxSlopeError = 0, distinctPairs = 0;
for (let x = 0; x < width; x += 32) {
  const lon = 2 * PI * ((x + 0.5) / width - 0.5);
  const pair = [24, height - 25].map(row => {
    const p = position(cos(PI * (row + 0.5) / height), lon), n = normal(p);
    const east = vec(cos(lon), 0, -sin(lon)), north = p.clone().cross(east);
    const off = 4 * (row * width + x);
    const dr = n.dot(east) / n.dot(p) / 1.38 - (0.502 - data[off] / 255);
    const dg = n.dot(north) / n.dot(p) / 1.38 - (data[off + 1] / 255 - 0.502);
    maxSlopeError = Math.max(maxSlopeError, abs(dr), abs(dg));
    return data[off] * 256 + data[off + 1];
  });
  if (pair[0] !== pair[1]) distinctPairs++;
}
assert.ok(distinctPairs > 0 && maxSlopeError < 1e-10, 'Polar slopes disagree with atlas rows');

const eps = 1e-8;
let maxSeamDelta = 0, maxTransitionDelta = 0;
for (const sign of [-1, 1]) {
  const pole = vec(0, sign, 0);
  assert.equal(normal(pole).distanceTo(pole), 0);
  const singular = vec(0, sign * Math.sqrt(1 - 1e-12), -1e-6);
  assert.ok(normal(singular).distanceTo(singular) < 1e-7, 'Old tangent singularity');
  for (const lon of [-PI, -1.2, 0, 0.8, PI]) {
    for (const boundary of [0.955, 0.992, cos(PI / height)]) {
      const a = normal(position(sign * (boundary - eps), lon));
      const b = normal(position(sign * (boundary + eps), lon));
      maxTransitionDelta = Math.max(maxTransitionDelta, a.distanceTo(b));
    }
  }
  for (const y of [0, 0.25, 0.955, 0.975, 0.992, 0.997, 0.999999]) {
    const a = normal(position(sign * y, -PI + eps)), b = normal(position(sign * y, PI - eps));
    maxSeamDelta = Math.max(maxSeamDelta, a.distanceTo(b));
  }
}
assert.ok(maxNonPolarDelta < 1e-12, 'Non-polar normal changed');
assert.ok(maxTransitionDelta < 1e-4 && maxSeamDelta < 1e-5, 'Normal discontinuity');
for (const globe of [mesh, trigger]) {
  globe.geometry.dispose();
  globe.material.dispose();
}
console.log(JSON.stringify({ result: 'PASS', mode: 'shader-source+cpu-atlas', atlas: [0, 1],
  samples, distinctPairs, maxSlopeError, maxLengthError, maxNonPolarDelta, maxSeamDelta, maxTransitionDelta }));
