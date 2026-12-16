// The catalog guards the assigned renderer IDs. The isolated and full
// WebGL checks (docs/CENA_TELESCOPE.md) cover the rendered morphology.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CENA_TELESCOPE_FRAGMENT, createCenaTelescopeMaterial } from '../src/explore/cena-telescope.js';

const audit = fileURLToPath(new URL('./audit-celestial-catalog.mjs', import.meta.url));
const { authored } = JSON.parse(execFileSync(process.execPath, [audit, '--rows'], { encoding: 'utf8' }));
const views = authored.flatMap(row => row.views).filter(v => v.route === 'telescope');
const profile = id => views.find(v => v.id === id)?.style;
assert.equal(profile('obs-m104'), 'single-use:scope-1');
assert.equal(profile('obs-cena'), 'single-use:scope-12');

const scene = readFileSync(new URL('../src/explore/explore-scene.js', import.meta.url), 'utf8');
assert.match(scene, /sp\.shaderKind\s*===\s*12\s*\?\s*createCenaTelescopeMaterial\(vertexShader\)/);
assert.match(CENA_TELESCOPE_FRAGMENT, /varying vec2 vUv;/);
assert.match(CENA_TELESCOPE_FRAGMENT, /#include <tonemapping_fragment>\s*#include <colorspace_fragment>/);
assert.deepEqual(CENA_TELESCOPE_FRAGMENT.match(/\buniform\s+\w+\s+\w+;/g), ['uniform int uCenaBand;']);
assert.doesNotMatch(CENA_TELESCOPE_FRAGMENT, /\bgl_FragCoord\b/, 'the static field follows the body, not the screen or a clock');
const material = createCenaTelescopeMaterial('void main(){}');
assert.deepEqual(material.uniforms, { uCenaBand: { value: 0 } });
material.dispose();
console.log('PASS: M104 / Centaurus A telescope separation and fragment interface');
