// Node-only guard: keep Triangulum distinct from Andromeda without touching the lens.
// For actual sky images and the control comparisons, see docs/M33_TELESCOPE.md.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createM33TelescopeMaterial } from '../src/explore/m33-telescope.js';

const audit = fileURLToPath(new URL('./audit-celestial-catalog.mjs', import.meta.url));
const { authored } = JSON.parse(execFileSync(process.execPath, [audit, '--rows'], { encoding: 'utf8' }));
const views = authored.flatMap(o => o.views).filter(v => v.route === 'telescope');
const profile = id => views.find(v => v.id === id)?.style;
assert.equal(profile('obs-m31'), 'single-use:scope-0');
assert.equal(profile('obs-m33'), 'single-use:scope-11');
const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
assert.match(scene, /sp\.shaderKind\s*===\s*11\s*\?\s*createM33TelescopeMaterial\(vertexShader\)/);

const vertex = 'varying vec2 vUv; void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const material = createM33TelescopeMaterial(vertex);
assert.ok(material.isShaderMaterial);
assert.equal(material.vertexShader, vertex);
assert.equal(material.depthWrite, false);
assert.equal(material.transparent, true);
assert.equal(material.side, THREE.DoubleSide);
assert.equal(material.blending, THREE.AdditiveBlending);
assert.match(material.fragmentShader, /#include <tonemapping_fragment>/);
assert.match(material.fragmentShader, /#include <colorspace_fragment>/);
material.dispose();
console.log('PASS: M31 / M33 profiles and M33 telescope material contract');
