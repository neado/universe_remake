import assert from 'node:assert/strict';
import { createSurvey, surveyText, surveyAction, advanceSurvey, siteDistance } from '../src/aurora-survey.js';
import * as THREE from 'three';
import { advanceApproach, approachPose, approachLabel, ORBIT_LEVEL, APPROACH_SECONDS, createPlanetApproach, surfaceCoverage, surfaceFeatureOpacity } from '../src/scene/planet-approach.js';

import { terrainHeight } from '../src/world-data.js';
import { createExpeditionWeather } from '../src/scene/expedition-weather.js';
import { getExpeditionBiome, createExpeditionGeology } from '../src/scene/surface-expedition.js';

for (const world of ['mars', 'earth', 'moon', 'europa', 'titan', 'venus', 'mercury']) {
  const seed = 'ATLAS-7:' + world;
  const h = (x, z) => terrainHeight(x,z,seed);
  for (let z = -26; z <= 8; z++) {
    for (let x = -9; x <= 14; x++) {
      assert(Math.abs(h(x,z) - h(0,0)) < 4, world + ' blocked terrain at ' + [x,z]);
    }
  }
  const biome = getExpeditionBiome(seed);
  const geology = createExpeditionGeology(seed, biome, terrainHeight);
  for (const mesh of geology.children) {
    const entries = mesh.instanceMatrix.array;
    for (let i = 0; i < mesh.count; i++) {
      assert(Math.hypot(entries[16 * i + 12], entries[16 * i + 14]) > 42,
        world + ' has geology in the station perimeter');
    }
  }
  const weather = createExpeditionWeather(seed,biome);
  const tick = (mode, time, dt) => weather.userData.update({mode, time, dt});
  const clear = tick('clear', 0, 2.3);
  const storm = tick('storm', 2.3, 2.3);
  if (biome.airless) assert.equal(storm.clouds + storm.fog + storm.wind, 0);
  else {
    assert(clear.clouds < .12 && storm.clouds > .8);
    assert.deepEqual(storm, tick('auto',2.3,0));
    const a = tick('auto',55,3), b = tick('auto',27.5,3);
    assert(a.clouds < b.clouds && b.dim > a.dim);
  }
}
const records = new Set();
let runs = 0;
for (const planet of ['mars', 'earth', 'moon', 'procedural-a']) {
  for (const reduced of [false, true]) {
    const target = { seed: planet + '-' + reduced };
    const player = { x: 0, z: 0, yaw: 0, pitch: 0 };
    const field = createSurvey(target, records);
    const go = action => surveyAction(field, player, action, id => records.add(id));
    const advance = manual => advanceSurvey(field, player, 1 / 30, manual, reduced);
    const travel = () => {
      let frame = 0;
      while (field.navigate && ++frame < 480) advance(false);
      assert(frame < 480 && surveyText(field, player).near);
      assert([player.x,player.z,player.yaw,player.pitch].every(Number.isFinite));
    };
    assert.equal(field.step, 0);
    go('companion');
    assert(!field.companion);
    go('scan');
    go('use');
    advance(true);
    assert(!field.navigate);
    for (let i = 1; i <= 3; i++) {
      assert.equal(field.step, i);
      go('use');
      assert(field.navigate);
      travel();
      go('use');
    }
    assert(field.syncing);
    assert.equal(new Set(field.order).size, 3);
    go((field.order[0] + 1) % 3);
    assert.equal(field.match, 0);
    assert.equal(field.step, 3);
    go(field.order[0]);
    go('use');
    assert.equal(field.match, 1);
    go('close');
    assert(!field.syncing);
    go('use');
    field.order.forEach(go);
    assert.equal(field.step, 4);
    assert.equal(createSurvey(target, records).step, 4);
    go('companion');
    const solar = planet !== 'procedural-a';
    assert.equal(field.solarOnly, solar);
    assert.equal(field.companion, !solar);
    player.jetpackHeight = 4;
    for (let i = 0; i < 150; i++) advance(false);
    if (solar) {
      assert.equal(field.companion, false);
      for (const site of field.sites.slice(1, 3)) {
        assert.equal(site.visualKind, 'ground-observation-site');
        assert.deepEqual([site.x, site.z, site.lift ?? 0], [site.homeX, site.homeZ, 0]);
      }
    } else {
      assert(field.sites[1].lift > 3.9 && siteDistance(player, field.sites[1]) < 10);
    }
    go('companion');
    assert(!field.companion);
    go('home');
    travel();
    assert(siteDistance(player, field.sites[0]) <= field.sites[0].range);
    assert.equal(go('use'), 'board');
    runs++;
  }
}
assert.equal(records.size, runs * 4);

assert(APPROACH_SECONDS >= 18 && APPROACH_SECONDS <= 22);
for (const direction of [-1, 1]) {
  const flight = { direction, hold: true, level: direction > 0 ? 0 : ORBIT_LEVEL };
  const starting = flight.level;
  advanceApproach(flight, .2);
  assert.equal(flight.level, starting);
  flight.hold = false;
  for (let i = 0; i < APPROACH_SECONDS * 60; i++) {
    const previous = flight.level;
    advanceApproach(flight, 1 / 60);
    assert((flight.level - previous) * direction > 0);
    assert((approachPose(flight.level).y - approachPose(previous).y) * direction > 0);
    if (direction === -1 && i === 179) assert(approachPose(flight.level).y > approachPose(starting).y * .4);
    assert(Object.values(approachPose(flight.level)).every(Number.isFinite));
  }
  assert.equal(flight.level, ORBIT_LEVEL - starting);
  flight.direction *= -1;
  advanceApproach(flight, .1);
  assert(flight.level > 0 && flight.level < ORBIT_LEVEL);
}
assert.equal(approachPose(0).z, 7);
assert.equal(approachPose(0).y, 0);
assert(!/云|大气/.test(approachLabel(50, true) + approachLabel(85, true)));
const fast = { level: 0, direction: 1 };
advanceApproach(fast, .2, 1.6);
assert(fast.level > ORBIT_LEVEL * .3 / APPROACH_SECONDS);
for (const airless of [true,false]) {
  assert.equal(new Set([110,85,50,15].map(h=>approachLabel(h,airless))).size,4);
  const planet = new THREE.Mesh(new THREE.SphereGeometry(), new THREE.ShaderMaterial({
    uniforms:{uLight:{value:new THREE.Vector3()}},
  }));
  const featureMat = new THREE.MeshStandardMaterial({ color: 0xaa5533 });
  const featureMesh = new THREE.Mesh(new THREE.BoxGeometry(), featureMat);
  featureMesh.castShadow = true;
  const featureGroup = new THREE.Group();
  featureGroup.add(featureMesh);
  const path = createPlanetApproach({planet,terrain:new THREE.Mesh(),biome:{fog:0},airless,features:[featureGroup]});
  assert(planet.scale.x >= 2600 && planet.scale.x <= 4200);
  // 验证地表覆盖率与地物显现严格同步：98/92 零悬浮，82 柔和低于地表覆盖率，73/0 完全实色并恢复阴影
  for (let h = 0; h <= ORBIT_LEVEL; h += 1) {
    const cov = surfaceCoverage(h);
    const feat = surfaceFeatureOpacity(cov);
    assert(feat >= 0 && feat <= cov + 1e-9 && feat <= 1, `feature opacity must stay within coverage at h=${h}`);
  }
  path.update(98, new THREE.Color(), 1);
  assert.equal(featureGroup.visible, false);
  path.update(92, new THREE.Color(), 1);
  assert.equal(featureGroup.visible, false);
  path.update(82, new THREE.Color(), 1);
  assert.equal(featureGroup.visible, true);
  assert.equal(featureMesh.renderOrder, -1);
  assert(featureMat.opacity > 0.45 && featureMat.opacity < surfaceCoverage(82));
  assert.equal(featureMesh.castShadow, false);
  path.update(73, new THREE.Color(), 1);
  assert.equal(featureGroup.visible, true);
  assert.equal(featureMat.opacity, 1);
  assert.equal(featureMesh.castShadow, true);
  const camera = new THREE.PerspectiveCamera(52,1,.1,9000);
  const scene = new THREE.Scene();
  scene.add(path.group);
  const wake = path.group.getObjectByName(airless ? 'Retro jets' : 'Entry sheath');
  path.update(85,new THREE.Color(),1);
  for (const [direction,first,reduced] of [[-1,false,false],[1,false,false],[-1,true,false],[-1,false,true]]) {
    path.frame(camera,planet,{level:85,direction},first,reduced);
    assert.equal(wake.visible,direction<0 && !first && !reduced);
    assert(first ? camera.near === .1 : camera.near > .1);
    assert(camera.far > 9000);
  }
  scene.clear();
  assert.deepEqual([camera.near,camera.far],[.1,9000]);
}
console.log(JSON.stringify({ status: 'PASS', runs, records: records.size, flights: 2 }));
