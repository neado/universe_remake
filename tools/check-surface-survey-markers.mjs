import assert from 'node:assert/strict';
import * as THREE from 'three';
import { advanceSurvey, createSurvey, surveyAction } from '../src/aurora-survey.js';
import { terrainHeight } from '../src/world-data.js';
import { createAuroraField } from '../src/scene/aurora-field.js';
import { createSurfaceWildlife } from '../src/scene/surface-wildlife.js';
import { getExpeditionBiome } from '../src/scene/surface-expedition.js';

const solarTargets = ['mars', 'earth', 'moon', 'mercury', 'europa'].map(id => ({
  id, systemId: 'sol', seed: `ATLAS-7:${id}`,
}));
const countNamed = (root, name) => {
  let count = 0;
  root.traverse(node => { if (node.name === name) count += 1; });
  return count;
};

for (const target of solarTargets) {
  const survey = createSurvey(target, new Set());
  if (target.id === 'earth') survey.sites[0].hatch = { x: 0, z: 6 };
  const terrain = (x, z) => terrainHeight(x, z, target.seed);
  const scene = new THREE.Scene();
  const ship = new THREE.Group();
  ship.userData.animate = () => {};
  let shadowRequests = 0;
  const field = createAuroraField(target.seed, terrainHeight, survey.sites, ship,
    () => { shadowRequests += 1; return () => {}; }, scene, { courtyard: target.id === 'earth' });
  const biome = getExpeditionBiome(target.seed, target.id === 'earth');
  const wildlife = createSurfaceWildlife(target.seed, biome, terrainHeight);

  assert.equal(wildlife.entities.length, 0, `${target.id}: no old drone or rover`);
  assert.equal(field.observationSites.length, 2, `${target.id}: exactly two task plates`);
  assert.equal(countNamed(field.group, 'Grounded ceramic survey plate'), 2);
  assert.equal(shadowRequests, 0, `${target.id}: no following shadows`);

  const fixed = survey.sites.slice(1, 3).map(({ x, z }) => [x, z]);
  for (const t of [0, 2, 19, 91]) {
    advanceSurvey(survey, { x: 14 + t * .1, z: -4, yaw: 1.4, jetpackHeight: 18 }, .1, false, false);
    field.update(survey, { x: 4, z: -7, altitude: 0, flying: false }, t, .1, false);
  }
  for (let i = 0; i < 2; i += 1) {
    const site = survey.sites[i + 1];
    const marker = field.observationSites[i];
    assert.deepEqual([site.x, site.z], fixed[i], `${target.id}: task coordinate remains fixed`);
    assert.deepEqual(marker.position.toArray(), [site.x, terrain(site.x, site.z), site.z]);
    assert.ok(marker.getObjectByName('Grounded ceramic survey plate'));
  }
  assert.equal(countNamed(field.group, 'Grounded ceramic survey plate'), 2,
    `${target.id}: courtyard and survey drawing are not duplicated`);

  const saved = [];
  surveyAction(survey, { x: 0, z: 0 }, 'scan', (...args) => saved.push(args));
  assert.equal(survey.step, 1);
  for (const site of survey.sites.slice(1, 3)) {
    survey.step = site.type === 'ray' ? 1 : 2;
    surveyAction(survey, { x: site.x, z: site.z }, 'use', (...args) => saved.push(args));
  }
  assert.equal(saved.length, 3, `${target.id}: survey discoveries still save`);
  assert.deepEqual(saved.map(entry => entry[0]), ['echo', 'ray', 'warden'].map(s => survey.prefix + s));
  assert.equal(survey.companion, false, `${target.id}: mechanical companion remains disabled`);

  field.group.traverse(node => {
    node.geometry?.dispose();
    if (Array.isArray(node.material)) node.material.forEach(material => material.dispose());
    else node.material?.dispose();
  });
  scene.clear();
}

console.log(JSON.stringify({ status: 'PASS', suite: 'surface-survey-markers', worlds: solarTargets.map(t => t.id), platesPerWorld: 2, shadowRequests: 0 }, null, 2));
