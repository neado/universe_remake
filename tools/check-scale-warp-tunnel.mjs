import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import {
  createScaleWarpTunnel,
  formatCosmicScaleReadout,
} from '../src/scene/scale-warp-tunnel.js';

const LOG_DIR = process.env.ATLAS_FLIGHT_LOG_DIR || 'D:/SolarAtlasLogs/atlas-flight-warp-proto';
const RESULT_JSON_PATH = `${LOG_DIR}/check-result.json`;
const RESULT_LOG_PATH = `${LOG_DIR}/check-scale-warp-tunnel.log`;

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

function stripGlslComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

function extractDeclaredUniforms(shaderSource) {
  const clean = stripGlslComments(shaderSource);
  const declared = new Set();
  const re = /\buniform\s+[A-Za-z_]\w*\s+([A-Za-z_]\w*)(?:\s*\[\s*\d+\s*\])?\s*;/g;
  let match = re.exec(clean);
  while (match !== null) {
    declared.add(match[1]);
    match = re.exec(clean);
  }
  return declared;
}

function assertGeometryFinite(geo, label) {
  const pos = geo.getAttribute('position');
  assert.ok(pos && pos.count > 0, `${label}: 缺少有效 position`);
  for (let i = 0; i < pos.array.length; i += 1) {
    assert.ok(Number.isFinite(pos.array[i]), `${label}: position[${i}] 非有限值`);
  }
  const norm = geo.getAttribute('normal');
  if (norm) {
    for (let i = 0; i < norm.array.length; i += 1) {
      assert.ok(Number.isFinite(norm.array[i]), `${label}: normal[${i}] 非有限值`);
    }
  }
  if (geo.index) {
    for (let i = 0; i < geo.index.array.length; i += 1) {
      assert.ok(geo.index.array[i] < pos.count, `${label}: index 越界`);
    }
  }
}

function assertShaderStaticValid(mat, label) {
  assert.ok(mat.isShaderMaterial, `${label}: 预期 ShaderMaterial`);
  const vs = mat.vertexShader || '';
  const fs = mat.fragmentShader || '';
  assert.ok(fs.includes('gl_FragColor'), `${label}: 缺少 gl_FragColor`);

  const allDeclared = new Set([...extractDeclaredUniforms(vs), ...extractDeclaredUniforms(fs)]);
  for (const name of allDeclared) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(mat.uniforms, name),
      `${label}: GLSL 声明了 uniform '${name}' 但 material.uniforms 未提供`
    );
  }
  for (const key of Object.keys(mat.uniforms || {})) {
    assert.ok(allDeclared.has(key), `${label}: 存在多余未声明 uniform '${key}'`);
  }

  for (const [stage, code] of [['VS', vs], ['FS', fs]]) {
    const clean = stripGlslComments(code);
    assert.ok(!/fract\s*\(\s*sin\s*\(/.test(clean) && !/43758\.5453/.test(clean), `${label} (${stage}): 禁用大角度 sin 哈希`);
    const uninitMatch = clean.match(/^\s*(?:float|int|vec2|vec3|vec4|mat3|mat4)\s+[A-Za-z_]\w*\s*;/m);
    assert.equal(uninitMatch, null, `${label} (${stage}): 存在未初始化变量声明`);
  }
}

async function saveCombinedReport(warpReport) {
  let existing = {};
  try {
    const raw = await readFile(RESULT_JSON_PATH, 'utf8');
    existing = JSON.parse(raw);
  } catch {
    existing = {};
  }
  const merged = {
    ...existing,
    warpTunnel: warpReport,
    updatedAt: new Date().toISOString(),
  };
  const allStatuses = [merged.flight?.status, merged.warpTunnel?.status].filter(Boolean);
  merged.status = allStatuses.every((s) => s === 'PASS') ? 'PASS' : 'FAIL';
  await writeFile(RESULT_JSON_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
}

const metrics = {};

try {
  // 1. 源码 0 每帧 GC 与无 DOM 静态审计
  await runCheck('source module has zero DOM dependency and zero per-frame allocations', async () => {
    const srcText = await readFile(resolve('src/scene/scale-warp-tunnel.js'), 'utf8');
    metrics.sourceLines = srcText.split(/\r?\n/).length;
    assert.ok(!/\bdocument\.createElement\b/.test(srcText), '禁止使用 DOM Canvas');

    const updateMatch = srcText.match(/function update\s*\([^)]*\)\s*\{[\s\S]*?\n  \}/);
    assert.ok(updateMatch, '未找到 update 函数体');
    assert.ok(!/\bnew\s+THREE\./.test(updateMatch[0]), 'update() 内禁止 new THREE.* 堆分配');
  });

  // 2. 隧道构建、几何有限性、Shader uniform 一致性与隐现切换
  await runCheck('createScaleWarpTunnel geometry, shaders, visibility toggle, trigger pulse and camera sync', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 1000);
    camera.position.set(12, -5, 34);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);

    const tunnel = createScaleWarpTunnel(scene, { colorHex: '#8fd8ff', streakCount: 200 });
    assert.ok(tunnel.group && tunnel.group.isGroup);
    assert.equal(tunnel.group.parent, scene);
    assert.equal(tunnel.group.visible, false, '初始 intensity=0 应隐藏');

    const shellMesh = tunnel.group.getObjectByName('ScaleWarpShell');
    const streaksMesh = tunnel.group.getObjectByName('ScaleWarpStreaks');
    assert.ok(shellMesh && streaksMesh, '应包含 ScaleWarpShell 与 ScaleWarpStreaks');

    assertGeometryFinite(shellMesh.geometry, 'ScaleWarpShell');
    assertGeometryFinite(streaksMesh.geometry, 'ScaleWarpStreaks');
    assertShaderStaticValid(shellMesh.material, 'ScaleWarpShellShader');
    assertShaderStaticValid(streaksMesh.material, 'ScaleWarpStreaksShader');

    // 手动 setIntensity(>0) 显现并同步相机位置朝向
    tunnel.setIntensity(0.8);
    tunnel.update(0.016, camera);
    assert.equal(tunnel.group.visible, true, 'intensity > 0 时隧道应显现');
    assert.ok(tunnel.group.position.distanceTo(camera.position) < 1e-5, '隧道位置应与相机同步');
    assert.ok(tunnel.group.quaternion.angleTo(camera.quaternion) < 1e-4, '隧道朝向应与相机同步');
    assert.ok(Math.abs(shellMesh.material.uniforms.uIntensity.value - 0.8) < 1e-4);

    // 手动 setIntensity(0) 立即隐藏
    tunnel.setIntensity(0);
    tunnel.update(0.016, camera);
    assert.equal(tunnel.group.visible, false, 'intensity = 0 时隧道应自动隐藏');

    // trigger 脉冲动画与自动归零隐藏
    tunnel.trigger(-1, '#ffcf88');
    assert.equal(tunnel.group.visible, true, 'trigger 后应立即激活可见');
    assert.equal(streaksMesh.material.uniforms.uDirection.value, -1);

    let peakIntensity = 0;
    for (let i = 0; i < 90; i += 1) {
      camera.position.x += 0.1;
      tunnel.update(0.016, camera);
      const val = streaksMesh.material.uniforms.uIntensity.value;
      assert.ok(Number.isFinite(val));
      if (val > peakIntensity) peakIntensity = val;
    }
    assert.ok(peakIntensity > 0.9, `trigger 脉冲峰值应接近 1.0, 实际 ${peakIntensity}`);
    assert.equal(tunnel.group.visible, false, 'trigger 脉冲结束后应自动回落并隐藏');

    tunnel.dispose();
    assert.equal(tunnel.group.parent, null, 'dispose 应从父节点移除隧道');
    metrics.tunnel = {
      peakIntensity: Number(peakIntensity.toFixed(3)),
      streakCount: 200,
    };
  });

  // 3. 覆盖全部 11 个宇宙尺度的连续对数标尺插值器检查
  await runCheck('formatCosmicScaleReadout covers all 11 scales with continuous logarithmic values', () => {
    const scaleIds = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const samples = {};
    for (const id of scaleIds) {
      const r0 = formatCosmicScaleReadout(id, 0);
      const rMid = formatCosmicScaleReadout(id, 0.5);
      const r1 = formatCosmicScaleReadout(id, 1);

      assert.equal(r0.scaleId, id);
      assert.ok(typeof r0.title === 'string' && r0.title.length > 0, `scale ${id} 缺少中文标题`);
      assert.ok(typeof r0.valueText === 'string' && r0.valueText.length > 0, `scale ${id} 缺少读数文本`);
      assert.ok(Number.isFinite(r0.meters) && Number.isFinite(rMid.meters) && Number.isFinite(r1.meters));
      assert.ok(r0.meters > rMid.meters && rMid.meters > r1.meters, `scale ${id} 对数尺度应沿 progress01 单调递减`);

      // 验证几何平均对数中点性质：rMid.meters ≈ sqrt(r0.meters * r1.meters)
      const expectedMid = Math.sqrt(r0.meters * r1.meters);
      assert.ok(Math.abs(rMid.meters - expectedMid) / expectedMid < 1e-6, `scale ${id} 非精确对数插值`);
      samples[id] = `${r0.title}: ${r0.valueText} -> ${r1.valueText}`;
    }

    // 验证 '5B' 猎户臂别名支持
    const r5B = formatCosmicScaleReadout('5B', 0.5);
    assert.equal(r5B.scaleId, 10);
    assert.equal(r5B.title, '猎户臂');
    metrics.scaleSamples = samples;
  });

  const elapsedMs = Date.now() - startedAt;
  const warpReport = {
    status: 'PASS',
    modulePath: 'src/scene/scale-warp-tunnel.js',
    checks,
    metrics,
    elapsedMs,
    logPath: RESULT_LOG_PATH,
  };
  await saveCombinedReport(warpReport);
  log(`ALL WARP TUNNEL CHECKS PASS (${checks.length}/${checks.length}, ${elapsedMs}ms)`);
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.log(JSON.stringify(warpReport));
} catch (error) {
  const elapsedMs = Date.now() - startedAt;
  log(`FAIL: ${error?.message || String(error)}`);
  const warpReport = {
    status: 'FAIL',
    modulePath: 'src/scene/scale-warp-tunnel.js',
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
  await saveCombinedReport(warpReport);
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.error(JSON.stringify(warpReport));
  process.exitCode = 1;
}
