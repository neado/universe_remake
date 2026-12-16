// CPU integration and geometry checks. See docs/M31_TELESCOPE.md for WebGL checks.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createM31TelescopeMaterial } from '../src/explore/m31-telescope.js';

const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
const entry = scene.match(/id:\s*'obs-m31'([^}]+)/)?.[1] ?? '';
assert.match(entry, /shaderKind:\s*0\b/);
assert.match(entry, /77°.*光学示意.*远红外/);
assert.match(scene, /sp\.shaderKind\s*===\s*0\s*\?\s*createM31TelescopeMaterial\(vertexShader\)/);
const vertex = scene.match(/const vertexShader = \x60(varying vec2 vUv;[^\x60]*?)\x60/)?.[1];
assert.ok(vertex);
const mat = createM31TelescopeMaterial(vertex);
assert.equal(mat.vertexShader, vertex);
assert.equal(mat.side, THREE.DoubleSide);
assert.equal(mat.blending, THREE.AdditiveBlending);
assert.equal(mat.transparent, true);
assert.equal(mat.depthWrite, false);
const fragment = mat.fragmentShader;
assert.match(fragment, /#include <tonemapping_fragment>\s*#include <colorspace_fragment>/);
const cosI = +fragment.match(/p\.y \/ ([\d.]+)/)?.[1];
assert.ok(Math.abs(cosI - Math.cos(77 * Math.PI / 180)) < 1e-7);
assert.match(fragment, /length\(q \+ vec2\(1\.5, 0\.3\)\) - 10\.52/);
assert.match(fragment, /length\(q \+ vec2\(0\.3\)\) - 15\.50/);

// Project the outer fitted ring and ensure it fits the 15 degree camera.
const factor = +fragment.match(/framing = clamp\(([\d.]+) \* projectionMatrix/)?.[1];
const size = +entry.match(/size:\s*(\d+)/)?.[1];
for (const aspect of [1200 / 820, 390 / 844, 320 / 720]) {
  const p = new THREE.PerspectiveCamera(15, aspect).projectionMatrix.elements;
  const framing = THREE.MathUtils.clamp(factor * p[0] / p[5], 1, 1.8);
  const k = Math.round(size * 1.55 * 22000 / 2350) / (44000 * 25 * framing);
  for (let i = 0; i < 360; ++i) {
    const a = i * Math.PI / 180;
    const x = 15.50 * Math.cos(a) - 0.3;
    const y = (15.50 * Math.sin(a) - 0.3) * cosI;
    assert.ok(Math.abs(k * p[0] * (0.84 * x + 0.54 * y)) < 0.95);
    assert.ok(Math.abs(k * p[5] * (0.84 * y - 0.54 * x)) < 0.95);
  }
}
mat.dispose();
console.log('PASS: M31 material, inclined ring fits, landscape and portrait framing');
