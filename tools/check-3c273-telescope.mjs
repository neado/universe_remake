// Offline guards. The rendered, camera-centred A/B is described in docs/3C273_TELESCOPE.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { create3C273TelescopeMaterial } from '../src/explore/3c273-telescope.js';

const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
const entry = scene.match(/id:\s*'obs-3c273'([^}]+)/)?.[1] ?? '';
assert.match(entry, /shaderKind:\s*3\b/);
assert.match(entry, /光学示意/);
assert.match(scene, /sp\.shaderKind\s*===\s*3\s*\?\s*create3C273TelescopeMaterial\(\)/);
assert.doesNotMatch(scene, /uKind\s*==\s*3\b/);
const mat = create3C273TelescopeMaterial();
assert.equal(mat.side, THREE.DoubleSide);
assert.equal(mat.blending, THREE.AdditiveBlending);
assert.equal(mat.transparent, true);
assert.equal(mat.depthWrite, false);
assert.match(mat.fragmentShader, /#include <tonemapping_fragment>\s*#include <colorspace_fragment>/);
assert.equal(mat.uniforms.uFeatureContrast.value, false);
assert.match(mat.fragmentShader, /uniform bool uFeatureContrast/);
assert.doesNotMatch(mat.fragmentShader.replace('uniform bool uFeatureContrast;', ''), /\b(?:uniform|gl_FragCoord)\b/);

// Keep the nine HST apertures contiguous and use their optical, not far-UV, weights.
const bins = [...mat.fragmentShader.matchAll(/knot\(q, blur, ([\d.]+), ([\d.]+), ([\d.]+),/g)]
  .map(m => m.slice(1).map(Number));
assert.deepEqual(bins.map(b => b[0]), [11, 12.9, 13.8, 14.9, 15.6, 16.5, 17.6, 18.5, 20]);
assert.deepEqual(bins.map(b => b[1]), [...bins.slice(1).map(b => b[0]), 21.1]);
assert.deepEqual(bins.map(b => b[2]), [4.93, 1.83, 3.86, 1.37, 2.93, 3.93, 3.56, 7.68, 1.29]);

// Glare must be independent of aspect ratio, canvas resolution and time.
const zoom = mat.vertexShader.match(/smoothstep\(([\d.]+), ([\d.]+), projectionMatrix\[1\]\[1\]\)/);
assert.ok(zoom);
for (const aspect of [1200 / 820, 390 / 844]) {
  const focus = fov => new THREE.PerspectiveCamera(fov, aspect).projectionMatrix.elements[5];
  assert.ok(focus(34) < +zoom[1] && +zoom[1] < +zoom[2] && +zoom[2] < focus(15));
}
mat.dispose();
console.log('PASS: 3C 273 integration, optical apertures and perspective-dependent glare');
