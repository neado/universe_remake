// CPU guard only. See docs/M87_TELESCOPE.md for the live telescope route.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { createM87TelescopeMaterial } from '../src/explore/m87-telescope.js';

const audit = fileURLToPath(new URL('./audit-celestial-catalog.mjs', import.meta.url));
const { authored } = JSON.parse(execFileSync(process.execPath, [audit, '--rows'], { encoding: 'utf8' }));
const views = authored.flatMap(o => o.views).filter(v => v.route === 'telescope');
const profile = id => views.find(v => v.id === id)?.style;
assert.equal(profile('obs-3c273'), 'single-use:scope-3');
assert.equal(profile('obs-m87'), 'single-use:scope-13');
const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
assert.match(scene, /sp\.shaderKind\s*===\s*13\s*\?\s*createM87TelescopeMaterial\(vertexShader\)/);

const vertex = 'varying vec2 vUv; void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const material = createM87TelescopeMaterial(vertex);
assert.ok(material.isShaderMaterial);
assert.equal(material.vertexShader, vertex);
assert.equal(material.depthWrite, false);
assert.equal(material.transparent, true);
assert.equal(material.side, THREE.DoubleSide);
assert.equal(material.blending, THREE.AdditiveBlending);
assert.match(material.fragmentShader, /#include <tonemapping_fragment>/);
assert.match(material.fragmentShader, /#include <colorspace_fragment>/);
material.dispose();
console.log('PASS: M87 and 3C 273 telescope profiles and material contract');
