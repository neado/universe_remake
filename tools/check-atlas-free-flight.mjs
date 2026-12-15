import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { createAtlasFreeFlight } from '../src/scene/atlas-free-flight.js';

const LOG_DIR = process.env.ATLAS_FLIGHT_LOG_DIR || 'D:/SolarAtlasLogs/atlas-flight-warp-proto';
const RESULT_JSON_PATH = `${LOG_DIR}/check-result.json`;
const RESULT_LOG_PATH = `${LOG_DIR}/check-atlas-free-flight.log`;

await mkdir(LOG_DIR, { recursive: true });

const startedAt = Date.now();
const checks = [];
const logLines = [];

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  logLines.push(line);
  console.log(line);
}

async function runCheck(name, fn) {
  const t0 = Date.now();
  await fn();
  const durationMs = Date.now() - t0;
  checks.push({ name, status: 'PASS', durationMs });
  log(`PASS: ${name} (${durationMs}ms)`);
}

function assertVecFinite(v, label) {
  assert.ok(
    v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z),
    `${label} 含非有限分量: ${JSON.stringify(v)}`
  );
}

async function saveCombinedReport(flightReport) {
  let existing = {};
  try {
    const raw = await readFile(RESULT_JSON_PATH, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    existing = {};
  }
  const merged = {
    ...existing,
    flight: flightReport,
    updatedAt: new Date().toISOString(),
  };
  const allStatuses = [merged.flight?.status, merged.warpTunnel?.status].filter(Boolean);
  merged.status = allStatuses.every((s) => s === 'PASS') ? 'PASS' : 'FAIL';
  await writeFile(RESULT_JSON_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
}

const metrics = {};

try {
  // 1. 源码 0 每帧 GC 静态审计
  await runCheck('source module audits zero per-frame THREE allocations', async () => {
    const srcText = await readFile(resolve('src/scene/atlas-free-flight.js'), 'utf8');
    metrics.sourceLines = srcText.split(/\r?\n/).length;

    const updateMatch = srcText.match(/function update\s*\([^)]*\)\s*\{[\s\S]*?\n  \}/);
    const camMatch = srcText.match(/function computeCameraPose\s*\([^)]*\)\s*\{[\s\S]*?\n  \}/);
    assert.ok(updateMatch && camMatch, '未找到 update 或 computeCameraPose 函数体');
    assert.ok(!/\bnew\s+THREE\./.test(updateMatch[0]), 'update() 内禁止 new THREE.* 堆分配');
    assert.ok(!/\bnew\s+THREE\./.test(camMatch[0]), 'computeCameraPose() 内禁止 new THREE.* 堆分配');
  });

  // 2. 激活、尺度速度量级与 6-DoF 按键阻尼推进检查
  await runCheck('activate scale speed profiles, 6-DoF thrust and space damping', () => {
    const flight = createAtlasFreeFlight();
    assert.equal(flight.state.active, false);

    // 验证 state 只读保护（在 ESM 严格模式下修改 getter-only 属性应抛出 TypeError）
    assert.throws(() => {
      flight.state.active = true;
    }, TypeError);

    // 太阳系 (scaleId=8): 巡航 ~24 u/s, 加力 ~75 u/s
    flight.activate({
      position: new THREE.Vector3(0, 0, 100),
      targetPos: new THREE.Vector3(0, 0, 0),
      scaleId: 8,
    });
    assert.equal(flight.state.active, true);

    flight.setKey('KeyW', true);
    for (let i = 0; i < 120; i += 1) {
      flight.update(0.016, { bodies: [], starRadius: 0, scaleId: 8 });
    }
    const solarCruise = flight.state.speed;
    assert.ok(solarCruise > 20 && solarCruise <= 24.5, `太阳系巡航速度异常: ${solarCruise}`);

    // 开启加力 ShiftLeft
    flight.setKey('ShiftLeft', true);
    for (let i = 0; i < 120; i += 1) {
      flight.update(0.016, { bodies: [], starRadius: 0, scaleId: 8 });
    }
    const solarBoost = flight.state.speed;
    assert.ok(solarBoost > 68 && solarBoost <= 75.5, `太阳系加力速度异常: ${solarBoost}`);
    const boostCamPos = new THREE.Vector3();
    const boostCamLook = new THREE.Vector3();
    const boostFov = flight.computeCameraPose(boostCamPos, boostCamLook);
    assert.ok(boostFov > 66 && boostFov <= 68.01, `满速加力追尾 FOV 未接近 68°: ${boostFov}`);

    // 垂直上升与左右偏航按键 + 松键阻尼归零
    flight.setKey('KeyW', false);
    flight.setKey('ShiftLeft', false);
    flight.setKey('Space', true);
    flight.setKey('KeyA', true);
    for (let i = 0; i < 30; i += 1) {
      flight.update(0.016, { bodies: [], starRadius: 0, scaleId: 8 });
    }
    assert.ok(flight.state.position.y > 1.0, 'Space 上升推力未产生正向 Y 位移');
    flight.clearInputs();
    for (let i = 0; i < 180; i += 1) {
      flight.update(0.016, { bodies: [], starRadius: 0, scaleId: 8 });
    }
    assert.ok(flight.state.speed < 0.05, `松键空间阻尼未正常减速: ${flight.state.speed}`);

    // 银河系 (scaleId=5) 速度量级应显著高于太阳系
    flight.activate({ position: new THREE.Vector3(0, 0, 200), scaleId: 5 });
    flight.setKey('KeyW', true);
    for (let i = 0; i < 120; i += 1) {
      flight.update(0.016, { bodies: [], scaleId: 5 });
    }
    const galaxyCruise = flight.state.speed;
    assert.ok(galaxyCruise > solarCruise * 1.5, `银河系巡航速度未按尺度自适应提升: ${galaxyCruise}`);

    metrics.speeds = {
      solarCruise: Number(solarCruise.toFixed(2)),
      solarBoost: Number(solarBoost.toFixed(2)),
      galaxyCruise: Number(galaxyCruise.toFixed(2)),
    };
  });

  // 3. 鼠标转向与防穿模热盾测试（冲撞恒星核心与气态巨星）
  await runCheck('mouse look delta and anti-clipping thermal shield around star and gas giant', () => {
    const flight = createAtlasFreeFlight();
    flight.activate({
      position: new THREE.Vector3(0, 0, 18),
      targetPos: new THREE.Vector3(0, 0, 0),
      scaleId: 8,
    });

    flight.addLookDelta(24, -12);
    flight.update(0.016, { bodies: [], starRadius: 7.6, scaleId: 8 });
    assertVecFinite(flight.state.quaternion, 'quaternion after lookDelta');

    // 重新正对原点恒星并全速加力直冲恒星中心
    flight.activate({
      position: new THREE.Vector3(0, 0, 16),
      targetPos: new THREE.Vector3(0, 0, 0),
      scaleId: 8,
    });
    flight.setKey('KeyW', true);
    flight.setKey('ShiftLeft', true);
    const starRadius = 7.6;
    for (let i = 0; i < 120; i += 1) {
      flight.update(0.016, { bodies: [], starRadius, scaleId: 8 });
      const dist = flight.state.position.length();
      assert.ok(dist >= starRadius * 1.179, `热盾穿模：距恒星中心 ${dist} < 安全壳 ${starRadius * 1.18}`);
    }

    // 冲向不可着陆的气态巨星（木星）
    const jupiterPos = new THREE.Vector3(50, 0, 0);
    const jupiterRadius = 4.8;
    flight.activate({
      position: new THREE.Vector3(50, 0, 12),
      targetPos: jupiterPos,
      scaleId: 8,
    });
    flight.setKey('KeyW', true);
    flight.setKey('ShiftLeft', true);
    const bodies = [{ id: 'jupiter', name: '木星', position: jupiterPos, radius: jupiterRadius, landable: false }];
    for (let i = 0; i < 90; i += 1) {
      const evt = flight.update(0.016, { bodies, starRadius: 0, scaleId: 8 });
      assert.equal(evt, null, '不可着陆气态巨星不应触发着陆事件');
      const d = flight.state.position.distanceTo(jupiterPos);
      assert.ok(d >= jupiterRadius * 1.219, `气态巨星热盾穿模: ${d} < ${jupiterRadius * 1.22}`);
    }
  });

  // 4. 地球大气捕获 (approachCandidate) 与连续降落判定 (triggerLanding) + 追尾相机 FOV
  await runCheck('Earth atmospheric capture, triggerLanding event and chase camera FOV (52 -> 68)', () => {
    const flight = createAtlasFreeFlight();
    const earthPos = new THREE.Vector3(100, 0, 0);
    const earthRadius = 2.5;
    const bodies = [
      { id: 'earth', name: '地球', position: earthPos, radius: earthRadius, landable: true },
    ];

    flight.activate({
      position: new THREE.Vector3(100, 0, 12), // 距表面 9.5 > 2.6 * 2.5 = 6.5
      targetPos: earthPos,
      scaleId: 8,
    });

    const camPos = new THREE.Vector3();
    const camLook = new THREE.Vector3();
    const fovBox = { value: 0 };
    const initFov = flight.computeCameraPose(camPos, camLook, fovBox);
    assert.ok(Math.abs(initFov - 52) < 0.1 && Math.abs(fovBox.value - 52) < 0.1, `初始 FOV 应为 52°: ${initFov}`);
    assertVecFinite(camPos, 'initial camPos');
    assertVecFinite(camLook, 'initial camLook');

    assert.equal(flight.state.approachCandidate, null, '远距时不应存在 approachCandidate');

    // 向地球推进，检查捕获候选 -> 连续降落触发 + FOV 拉升
    flight.setKey('KeyW', true);
    flight.setKey('ShiftLeft', true);
    let sawCandidate = false;
    let landingEvent = null;
    let peakFov = initFov;

    for (let i = 0; i < 180; i += 1) {
      const evt = flight.update(0.016, { bodies, starRadius: 0, scaleId: 8 });
      const fovNow = flight.computeCameraPose(camPos, camLook, fovBox);
      assertVecFinite(camPos, 'camPos');
      assertVecFinite(camLook, 'camLook');
      assert.ok(fovNow >= 51.99 && fovNow <= 68.01, `FOV 越界: ${fovNow}`);
      if (fovNow > peakFov) peakFov = fovNow;

      if (flight.state.approachCandidate) {
        sawCandidate = true;
        assert.equal(flight.state.approachCandidate.id, 'earth');
        assert.ok(flight.state.entryProgress > 0 && flight.state.entryProgress <= 1);
      }
      if (evt) {
        landingEvent = evt;
        break;
      }
    }

    assert.equal(sawCandidate, true, '靠近地球 < 2.6*radius 时应触发 approachCandidate');
    assert.ok(landingEvent && landingEvent.triggerLanding, '继续俯冲 < 0.48*radius 时应返回 triggerLanding 事件');
    assert.equal(landingEvent.triggerLanding.id, 'earth');
    assert.equal(landingEvent.triggerLanding.name, '地球');
    const diveEntrySpeed = landingEvent.triggerLanding.entrySpeed;
    assert.ok(
      diveEntrySpeed > 15 && Number.isFinite(diveEntrySpeed),
      `再入触发速度应保留有效进近速度 (>15): ${diveEntrySpeed}`
    );
    assert.ok(peakFov > 56, `加力追尾 FOV 应随速度显著升高 (>56°), 实际 ${peakFov}`);

    // 验证显式 requestEntry() 在捕获区即可立即触发降落
    flight.activate({
      position: new THREE.Vector3(100, 0, earthRadius * 2.2), // 距表面 1.2 * radius (在捕获区但未到 0.48)
      targetPos: earthPos,
      scaleId: 8,
    });
    flight.update(0.016, { bodies, starRadius: 0, scaleId: 8 });
    assert.ok(flight.state.approachCandidate, '捕获区内应存在 approachCandidate');
    flight.requestEntry();
    const manualEvt = flight.update(0.016, { bodies, starRadius: 0, scaleId: 8 });
    assert.ok(manualEvt && manualEvt.triggerLanding && manualEvt.triggerLanding.id === 'earth', 'requestEntry() 应触发 triggerLanding');

    flight.deactivate();
    assert.equal(flight.state.active, false);
    assert.equal(flight.state.speed, 0);

    metrics.landing = {
      sawCandidate,
      triggerId: 'earth',
      entrySpeed: Number(diveEntrySpeed.toFixed(2)),
      peakFov: Number(peakFov.toFixed(2)),
    };
  });

  const elapsedMs = Date.now() - startedAt;
  const flightReport = {
    status: 'PASS',
    modulePath: 'src/scene/atlas-free-flight.js',
    checks,
    metrics,
    elapsedMs,
    logPath: RESULT_LOG_PATH,
  };
  await saveCombinedReport(flightReport);
  log(`ALL FLIGHT CHECKS PASS (${checks.length}/${checks.length}, ${elapsedMs}ms)`);
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.log(JSON.stringify(flightReport));
} catch (error) {
  const elapsedMs = Date.now() - startedAt;
  log(`FAIL: ${error?.message || String(error)}`);
  const flightReport = {
    status: 'FAIL',
    modulePath: 'src/scene/atlas-free-flight.js',
    checks,
    metrics,
    error: {
      name: error?.name || 'Error',
      message: error?.message || String(error),
      stack: error?.stack || '',
    },
    elapsedMs,
    logPath: RESULT_LOG_PATH,
  };
  await saveCombinedReport(flightReport);
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.error(JSON.stringify(flightReport));
  process.exitCode = 1;
}
