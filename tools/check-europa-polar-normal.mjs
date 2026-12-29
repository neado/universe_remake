import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import * as THREE from 'three';
import { createSolarEuropaGlobe } from '../src/celestial-observers/sol-moons/europa-globe.mjs';

// Enable the factory's deferred atlas bake in Node. No renderer or DOM is used.
globalThis.window = {};
const mesh = createSolarEuropaGlobe(THREE, 2.8);
delete globalThis.window;
const { uniforms, fragmentShader: shader } = mesh.material;
const deadline = performance.now() + 15000;
while (!uniforms.uHasAtlas.value && performance.now() < deadline) await delay(10);
assert.equal(uniforms.uHasAtlas.value, 1, 'Europa atlas did not finish baking');
const relief = uniforms.uReliefTex.value;
const { width, height } = relief.image;
assert.deepEqual([width, height], [1024, 512]);
for (const tex of [relief, uniforms.uAlbedoTex.value]) {
  assert.equal(tex.wrapS, THREE.RepeatWrapping);
  assert.equal(tex.wrapT, THREE.ClampToEdgeWrapping);
  assert.equal(tex.flipY, false);
}

// Bind the CPU checks below to the actual shader, including the unchanged low-latitude path.
assert.equal(shader.match(/texture2D\s*\(\s*uReliefTex/g)?.length, 1);
for (const expr of [
  'atan(p.x, p.z) : 0.0', 'asin(clamp(p.y, -1.0, 1.0))',
  'vec2 uv = vec2(0.5 + lon / TAU, 0.5 - lat / PI)',
  'alb = texture2D(uAlbedoTex, uv)', 'rel = texture2D(uReliefTex, uv)',
  'east = vec3(cos(lon), 0.0, -sin(lon))', 'north = cross(p, east)',
  'reliefSlope = (rel.g - 0.5) * north - (rel.r - 0.5) * east',
  'normalize(N + reliefSlope * 0.78 + (iceBumpN * north + iceBumpE * east) * 0.22)',
  'if (abs(p.y) > 0.955)', 'blend = smoothstep(0.955, 0.992, abs(p.y))',
  `poleFade = smoothstep(0.0, PI / ${height}.0, length(p.xz))`,
  'capN = normalize(N + reliefSlope * (0.72 * poleFade))',
  'nDetail = normalize(mix(nDetail, capN, blend))',
]) assert.ok(shader.includes(expr), expr);

const { PI, sin, cos, abs, floor } = Math;
const { lerp, smoothstep, euclideanModulo: mod, clamp } = THREE.MathUtils;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);

// Bilinear base-level samples of the actual RG bytes, using the material's wrap modes.
function rg(tex, u, v) {
  const { width: w, height: h, data } = tex.image;
  const x = u * w - 0.5, y = v * h - 0.5;
  const pixel = (i, j, c) => {
    const row = tex.wrapT === THREE.RepeatWrapping ? mod(j, h) : clamp(j, 0, h - 1);
    return data[(row * w + mod(i, w)) * 4 + c] / 255;
  };
  const row = (j, c) => lerp(pixel(floor(x), j, c), pixel(floor(x) + 1, j, c), x - floor(x));
  return [0, 1].map(c => lerp(row(floor(y), c), row(floor(y) + 1, c), y - floor(y)));
}

function noise(p) {
  const [x, y, z] = p.toArray().map(n => n * 44);
  const f = n => smoothstep(n - floor(n), 0, 1);
  const [a, b] = rg(uniforms.uNoiseTex.value, (floor(x) + f(x) + 37 * floor(z) + 0.5) / 256,
    (floor(y) + f(y) + 17 * floor(z) + 0.5) / 256);
  return lerp(a, b, f(z));
}

let samples = 0, maxLengthError = 0;
function sample(y, longitude) {
  const r = Math.sqrt(1 - y * y);
  const p = vec(sin(longitude) * r, y, cos(longitude) * r);
  const lon = abs(p.x) + abs(p.z) > 1e-5 ? Math.atan2(p.x, p.z) : 0;
  const [red, green] = rg(relief, 0.5 + lon / (2 * PI), 0.5 - Math.asin(y) / PI);
  const east = vec(cos(lon), 0, -sin(lon)), north = p.clone().cross(east);
  const slope = vec().addScaledVector(north, green - 0.5).addScaledVector(east, 0.5 - red);
  const bump = axis => noise(p.clone().addScaledVector(axis, 0.0035)) - noise(p);
  const ice = vec().addScaledVector(north, bump(north)).addScaledVector(east, bump(east));
  const n = p.clone().addScaledVector(slope, 0.78).addScaledVector(ice, 0.22).normalize();
  if (abs(y) > 0.955) {
    const cap = p.clone().addScaledVector(slope, 0.72 * smoothstep(r, 0, PI / height)).normalize();
    n.lerp(cap, smoothstep(abs(y), 0.955, 0.992)).normalize();
  } else {
    const old = p.clone().addScaledVector(north, 0.78 * (green - 0.5))
      .addScaledVector(east, -0.78 * (red - 0.5)).addScaledVector(ice, 0.22).normalize();
    assert.ok(old.distanceTo(n) < 1e-12, 'Non-polar normal changed');
  }
  samples++;
  maxLengthError = Math.max(maxLengthError, abs(n.length() - 1));
  assert.ok(maxLengthError < 1e-12 && p.dot(n) > 0, 'Invalid normal');
  return { n, p, east, north };
}

// Recover signed east/north slopes from the polar normals and compare directly
// with raw texels at mirrored latitudes. A shared patch cannot pass this test.
let maxSlopeError = 0, distinctPairs = 0;
for (let x = 0; x < width; x += 32) {
  const pair = [16, height - 17].map(row => {
    const { n, p, east, north } = sample(cos(PI * (row + 0.5) / height), 2 * PI * ((x + 0.5) / width - 0.5));
    const off = 4 * (row * width + x);
    const dr = n.dot(east) / n.dot(p) / 0.72 - (0.5 - relief.image.data[off] / 255);
    const dg = n.dot(north) / n.dot(p) / 0.72 - (relief.image.data[off + 1] / 255 - 0.5);
    maxSlopeError = Math.max(maxSlopeError, abs(dr), abs(dg));
    return relief.image.data[off] * 256 + relief.image.data[off + 1];
  });
  if (pair[0] !== pair[1]) distinctPairs++;
}
assert.ok(distinctPairs > 0 && maxSlopeError < 1e-10, 'Polar slopes mismatch their atlas rows');

let maxSeamDelta = 0, maxTransitionDelta = 0;
const eps = 1e-8;
for (const sign of [-1, 1]) {
  for (const lon of [-PI, -1.2, 0, 0.8, PI]) {
    assert.equal(sample(sign, lon).n.distanceTo(vec(0, sign, 0)), 0);
    const near = sample(sign * cos(1e-6), lon);
    assert.ok(near.n.distanceTo(near.p) < 1e-7, 'Pole did not converge');
    for (const boundary of [0.955, 0.992, cos(PI / height)]) {
      const a = sample(sign * (boundary - eps), lon).n, b = sample(sign * (boundary + eps), lon).n;
      maxTransitionDelta = Math.max(maxTransitionDelta, a.distanceTo(b));
    }
  }
  for (const y of [0.25, 0.955, 0.975, 0.992, 0.997, 0.999999]) {
    const a = sample(sign * y, -PI + eps).n, b = sample(sign * y, PI - eps).n;
    maxSeamDelta = Math.max(maxSeamDelta, a.distanceTo(b));
  }
}
assert.ok(maxTransitionDelta < 1e-4 && maxSeamDelta < 1e-5, 'Normal discontinuity');
mesh.geometry.dispose();
mesh.material.dispose();
console.log(JSON.stringify({ result: 'PASS', mode: 'shader-source+cpu-atlas', samples, distinctPairs,
  maxSlopeError, maxLengthError, maxSeamDelta, maxTransitionDelta }));
