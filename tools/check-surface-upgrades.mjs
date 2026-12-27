/**
 * P1 行星地表综合升级自动化门禁（纯 Node，零 GPU 依赖）
 * 覆盖：
 *  1. 完整建筑与地标圆柱障碍物碰撞推离、切线滑行、跳跃飞越与陡坡防穿插；
 *  2. 四大行星生态差异化基地功能模组（cryo / thermal / vacuum / biosphere）几何完整性；
 *  3. 四大地表物种（ray / warden / glider / strider）与真空自主勘测微艇行为仿真。
 */
import assert from 'node:assert/strict';
import {
  advanceMotion,
  createMotion,
  createSurfaceObstacles,
  resolveHorizontalObstacles,
} from '../src/aurora-motion.js';
import { createSurvey, isSolarSystemWorld, surveyText } from '../src/aurora-survey.js';
import { createAuroraFauna } from '../src/scene/aurora-fauna.js';
import { createExpeditionStation, resolveStationArchetype } from '../src/scene/expedition-station.js';
import { getExpeditionBiome } from '../src/scene/surface-expedition.js';
import { createSurfaceWildlife, resolveWildlifeRoster } from '../src/scene/surface-wildlife.js';
import { terrainHeight } from '../src/world-data.js';

const passed = [];
function run(name, fn) {
  fn();
  passed.push(name);
}

run('horizontal obstacle push-out, tangent slide, and overhead jump clearance', () => {
  const obstacles = [
    { x: 0, z: -5, r: 1.5, yMin: -0.5, yMax: 2.2, kind: 'test-pillar' },
  ];
  const m = createMotion();
  const p = { x: 0.35, z: -2.0, yaw: 0, pitch: 0, jetpackHeight: 0, jetpackVel: 0 };
  const held = new Set(['KeyW', 'ShiftLeft']);

  // 朝柱子冲刺 1.2 秒：玩家不得穿入柱心（最小安全距离 r + 0.44 = 1.94），且能沿切线绕开
  for (let i = 0; i < 72; i += 1) {
    advanceMotion(p, m, held, 1 / 60, 0.38, false, () => 0, [], false, null, obstacles);
    const d = Math.hypot(p.x - 0, p.z - (-5));
    assert(d >= 1.5 + 0.44 - 0.02, `penetrated obstacle: d=${d}`);
  }
  assert.equal(m.blocked || Math.abs(p.x) > 0.6, true);

  // 高度高于障碍物顶部 yMax=2.2 时，允许自由飞越头顶不被空气墙阻挡
  const pHigh = { x: 0, z: -5, yaw: 0, pitch: 0, jetpackHeight: 3.0, jetpackVel: 0 };
  const hitHigh = resolveHorizontalObstacles(pHigh, createMotion(), 3.0, obstacles);
  assert.equal(hitHigh, false);
});

run('steep cliff damping prevents hard clipping on >40 deg slopes', () => {
  // 构造一堵 60° 陡坡（z < -2 后每米抬升 1.73m）
  const cliffGround = (_x, z) => (z < -2 ? (-2 - z) * 1.73 : 0);
  const m = createMotion();
  const p = { x: 0, z: -1.8, yaw: 0, pitch: 0, jetpackHeight: 0, jetpackVel: 0 };
  const held = new Set(['KeyW', 'ShiftLeft']);
  for (let i = 0; i < 30; i += 1) {
    advanceMotion(p, m, held, 1 / 60, 1.0, false, cliffGround, []);
  }
  assert.equal(m.blocked, true);
  assert(p.z > -3.5, `climbed steep cliff too fast: z=${p.z}`);
});

run('four planetary worlds generate four distinct station archetypes with valid colliders', () => {
  const cases = [
    ['mars', 'biosphere'],
    ['europa', 'cryo'],
    ['mercury', 'thermal'],
    ['moon', 'vacuum'],
  ];
  const seenKinds = new Set();
  for (const [world, expected] of cases) {
    const seed = `ATLAS-7:${world}`;
    const biome = getExpeditionBiome(seed, world === 'mars');
    assert.equal(resolveStationArchetype(biome), expected);
    const station = createExpeditionStation(seed, terrainHeight, biome);
    assert.equal(station.userData.archetype, expected);
    assert.ok(Array.isArray(station.userData.obstacles) && station.userData.obstacles.length >= 5);
    station.userData.update(0, 0);
    station.userData.update(0.5, 0.8);
    let meshes = 0;
    station.traverse((o) => {
      if (!o.isMesh) return;
      meshes += 1;
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
    });
    assert(meshes > 0);
    const wingObs = station.userData.obstacles.find((o) => o.kind === `station-wing-${expected}`);
    assert.ok(wingObs, `missing wing collider for ${expected}`);
    seenKinds.add(wingObs.kind);

    const obstacles = createSurfaceObstacles((x, z) => terrainHeight(x, z, seed), {
      stationAnchor: station.userData.stationAnchor,
      stationObstacles: station.userData.obstacles,
      sites: [
        { type: 'ship', x: 0, z: 7 },
        { type: 'relay', x: 3, z: -23 },
      ],
      shipDocked: true,
    });
    assert(obstacles.length >= 7);
  }
  assert.equal(seenKinds.size, 4);
});

run('solar worlds use fixed survey markers without patrol units; exoplanets retain native wildlife', () => {
  for (const kind of ['ray', 'warden', 'glider', 'strider', 'solar-drone', 'solar-rover']) {
    const unit = createAuroraFauna(kind, { accentColor: '#68f2ff' });
    unit.userData.animate({ time: 1.2, dt: 0.016, near: true, alert: true, scanning: 0.7 });
    let meshCount = 0;
    unit.traverse((o) => {
      if (!o.isMesh) return;
      meshCount += 1;
      assert(o.geometry.attributes.position.array.every(Number.isFinite));
    });
    assert(meshCount >= 4, `unit ${kind} meshCount=${meshCount}`);
  }

  // 1) 太阳系代表天体：严格 0 外星生物与巡航机械，任务保留两处地面观测盘。
  for (const world of ['mars', 'earth', 'moon', 'europa', 'titan', 'mercury', 'venus']) {
    const seed = `ATLAS-7:${world}`;
    assert.equal(isSolarSystemWorld(seed), true, `${world} must be Solar System`);
    const biome = getExpeditionBiome(seed, world === 'mars');
    const roster = resolveWildlifeRoster(biome, seed);
    assert.deepEqual(roster, [], `Solar world ${world} must not spawn patrol craft`);

    const survey = createSurvey({ id: world, seed }, new Set());
    assert.equal(survey.solarOnly, true);
    assert.equal(survey.sites[1].visualKind, 'ground-observation-site');
    assert.equal(survey.sites[2].visualKind, 'ground-observation-site');
    assert.equal(survey.sites[1].x, survey.sites[1].homeX);
    assert.equal(survey.sites[1].z, survey.sites[1].homeZ);
    assert.equal(survey.sites[2].x, survey.sites[2].homeX);
    assert.equal(survey.sites[2].z, survey.sites[2].homeZ);
    assert.doesNotMatch(surveyText(survey, { x: 0, z: 0 }).hint, /生命信号/);
  }

  // 2) 系外星系天体（比邻星 / TRAPPIST-1 / 程序系外行星）：正常生成原生外星生物与趋近/回避行为
  for (const exoSeed of ['ATLAS-7:trappist-1e', 'ATLAS-7:proxima-b', 'ATLAS-7:kepler-22b']) {
    assert.equal(isSolarSystemWorld(exoSeed), false, `${exoSeed} must be exoplanet`);
    const exoSurvey = createSurvey({ seed: exoSeed }, new Set());
    assert.equal(exoSurvey.solarOnly, false);
    assert.equal(exoSurvey.sites[1].visualKind, 'ray');
    assert.equal(exoSurvey.sites[2].visualKind, 'warden');
  }

  // 用系外大气生态测试外星生物的趋近与警觉回避行为
  const exoBiome = { name: 'emerald-xeno', airless: false, floraStyle: 'lush', crystalColor: '#68ffd8' };
  const exoWildlife = createSurfaceWildlife('ATLAS-7:trappist-1e', exoBiome, terrainHeight);
  assert.equal(exoWildlife.entities.length, 3);
  const strider = exoWildlife.entities.find((e) => e.kind === 'strider');
  const glider = exoWildlife.entities.find((e) => e.kind === 'glider');
  assert.ok(strider && glider);

  exoWildlife.update(1.0, 0.05, { x: strider.x + 4, z: strider.z, altitude: 0 }, { playerSpeed: 10.6 });
  assert.equal(strider.alert, true);

  exoWildlife.update(1.1, 0.05, { x: glider.x + 8, z: glider.z, altitude: 0 }, { playerSpeed: 2.0 });
  assert(glider.curiousBias > 0);
});

console.log(JSON.stringify({
  status: 'PASS',
  suite: 'surface-upgrades',
  passedCount: passed.length,
  checks: passed,
}, null, 2));
