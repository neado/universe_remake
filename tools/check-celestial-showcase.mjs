import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import * as THREE from 'three';
import {
  createSolarProminenceSystem,
  createJupiterAtmosphereMaterial,
  createSaturnRingSystem,
  createRelativisticBlackHole,
} from '../src/scene/celestial-showcase.js';

const LOG_DIR = process.env.CELESTIAL_LOG_DIR || 'D:/SolarAtlasLogs/celestial-showcase-proto';
const RESULT_JSON_PATH = `${LOG_DIR}/check-result.json`;
const RESULT_LOG_PATH = `${LOG_DIR}/check-result.log`;

await mkdir(LOG_DIR, { recursive: true });

const startedAt = Date.now();
const logLines = [];
const checks = [];

function log(line) {
  const entry = `[${new Date().toISOString()}] ${line}`;
  logLines.push(entry);
  console.log(entry);
}

async function runCheck(name, fn) {
  const t0 = Date.now();
  await fn();
  const ms = Date.now() - t0;
  checks.push({ name, status: 'PASS', durationMs: ms });
  log(`PASS: ${name} (${ms}ms)`);
}

/** 从 Object3D 子树收集所有 Mesh / ShaderMaterial / BufferGeometry */
function collectResources(root, extraMaterial = null) {
  const geometries = new Set();
  const materials = new Set();
  const meshes = [];
  if (extraMaterial) {
    materials.add(extraMaterial);
  }
  if (root) {
    root.traverse((node) => {
      if (node.isMesh || node.isPoints || node.isLine) {
        meshes.push(node);
      }
      if (node.geometry) geometries.add(node.geometry);
      if (node.material) {
        if (Array.isArray(node.material)) {
          for (const m of node.material) materials.add(m);
        } else {
          materials.add(node.material);
        }
      }
    });
  }
  return {
    geometries: Array.from(geometries),
    materials: Array.from(materials),
    meshes,
  };
}

/** 验证几何体顶点位置、法线与索引均有限且合法 */
function assertGeometryFinite(geo, label) {
  const pos = geo.getAttribute('position');
  assert.ok(pos && pos.count > 0, `${label}: 缺少有效 position 顶点属性`);
  for (let i = 0; i < pos.array.length; i += 1) {
    assert.ok(Number.isFinite(pos.array[i]), `${label}: position[${i}] 出现非有限值 ${pos.array[i]}`);
  }
  const norm = geo.getAttribute('normal');
  if (norm) {
    assert.equal(norm.count, pos.count, `${label}: normal 顶点数与 position 不一致`);
    for (let i = 0; i < norm.array.length; i += 1) {
      assert.ok(Number.isFinite(norm.array[i]), `${label}: normal[${i}] 出现非有限值 ${norm.array[i]}`);
    }
  }
  for (const attrName of Object.keys(geo.attributes)) {
    const attr = geo.getAttribute(attrName);
    for (let i = 0; i < attr.array.length; i += 1) {
      assert.ok(Number.isFinite(attr.array[i]), `${label}: ${attrName}[${i}] 出现非有限值`);
    }
  }
  if (geo.index) {
    const idxArr = geo.index.array;
    for (let i = 0; i < idxArr.length; i += 1) {
      assert.ok(idxArr[i] >= 0 && idxArr[i] < pos.count, `${label}: index[${i}]=${idxArr[i]} 越界`);
    }
  }
}

/** 移除 GLSL 注释并提取 uniform 声明 */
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

/** 静态审计 ShaderMaterial 的 uniform 一致性、gl_FragColor 与 D3D11 X4000 风险模式 */
function assertShaderStaticValid(mat, label) {
  assert.ok(mat.isShaderMaterial, `${label}: 预期为 ShaderMaterial`);
  const vs = mat.vertexShader || '';
  const fs = mat.fragmentShader || '';
  assert.ok(vs.includes('void main('), `${label}: vertexShader 缺少 main()`);
  assert.ok(fs.includes('void main('), `${label}: fragmentShader 缺少 main()`);
  assert.ok(fs.includes('gl_FragColor'), `${label}: fragmentShader 缺少 gl_FragColor 赋值`);

  const vsUniforms = extractDeclaredUniforms(vs);
  const fsUniforms = extractDeclaredUniforms(fs);
  const allDeclared = new Set([...vsUniforms, ...fsUniforms]);
  const providedKeys = Object.keys(mat.uniforms || {});

  for (const name of allDeclared) {
    assert.ok(
      Object.prototype.hasOwnProperty.call(mat.uniforms, name),
      `${label}: GLSL 声明了 uniform '${name}' 但 material.uniforms 未提供`
    );
  }
  for (const key of providedKeys) {
    assert.ok(
      allDeclared.has(key),
      `${label}: material.uniforms 存在未在 GLSL 中声明的冗余键 '${key}'`
    );
  }

  // 检查 D3D11 X4000 与精度风险：禁止大角度 sin 哈希与未初始化局部变量声明
  for (const [stage, code] of [['VS', vs], ['FS', fs]]) {
    const clean = stripGlslComments(code);
    assert.ok(
      !/fract\s*\(\s*sin\s*\(/.test(clean) && !/43758\.5453/.test(clean),
      `${label} (${stage}): 检测到大角度 sin 哈希伪随机，存在 D3D11 精度失真风险`
    );
    const uninitMatch = clean.match(/^\s*(?:float|int|vec2|vec3|vec4|mat3|mat4)\s+[A-Za-z_]\w*\s*;/m);
    assert.equal(
      uninitMatch,
      null,
      `${label} (${stage}): 检测到未初始化局部变量声明: ${uninitMatch ? uninitMatch[0].trim() : ''}`
    );
  }
}

const summaryMetrics = {};

try {
  // 1. 源码级别约束检查（零 DOM 依赖、0 每帧堆分配模式审查）
  await runCheck('source module has no DOM dependency and zero per-frame allocations', async () => {
    const srcPath = resolve('src/scene/celestial-showcase.js');
    const sourceText = await readFile(srcPath, 'utf8');
    const lineCount = sourceText.split(/\r?\n/).length;
    summaryMetrics.sourceLines = lineCount;
    assert.ok(!/\bdocument\.createElement\b/.test(sourceText), '不应依赖 DOM Canvas');
    assert.ok(!/\bwindow\./.test(sourceText), '不应依赖 window 全局对象');

    // 检查所有 update(dt, ctx) 函数体内不出现 new THREE.* 分配
    const updateBlocks = sourceText.match(/function update\s*\([^)]*\)\s*\{[\s\S]*?\n  \}/g) || [];
    assert.equal(updateBlocks.length, 4, `预期 4 个 update 函数，实际匹配 ${updateBlocks.length}`);
    for (let i = 0; i < updateBlocks.length; i += 1) {
      assert.ok(
        !/\bnew\s+THREE\./.test(updateBlocks[i]),
        `第 ${i + 1} 个构造器的 update() 内禁止 new THREE.* 堆分配`
      );
    }
    summaryMetrics.updateFunctionsAudited = updateBlocks.length;
  });

  // 2. 太阳日珥与太阳风系统检查
  await runCheck('createSolarProminenceSystem lifecycle, geometry, shaders and uTime progression', () => {
    const solar = createSolarProminenceSystem({
      radius: 2.5,
      prominenceCount: 8,
      windParticleCount: 360,
      quality: 'high',
    });
    assert.ok(solar.group && solar.group.isGroup, 'solar.group 应为 THREE.Group');
    assert.equal(typeof solar.update, 'function');
    assert.equal(typeof solar.dispose, 'function');

    const res = collectResources(solar.group);
    assert.ok(res.geometries.length >= 3, '应包含日珥弧环、色球边缘与太阳风几何体');
    assert.ok(res.materials.length >= 3, '应包含对应材质');

    for (let i = 0; i < res.geometries.length; i += 1) {
      assertGeometryFinite(res.geometries[i], `SolarGeometry#${i}`);
    }
    for (let i = 0; i < res.materials.length; i += 1) {
      assertShaderStaticValid(res.materials[i], `SolarShader#${i}`);
    }

    const loopsMesh = solar.group.getObjectByName('ProminenceLoops');
    const windMesh = solar.group.getObjectByName('SolarWindFilaments');
    assert.ok(loopsMesh && windMesh, '应包含 ProminenceLoops 与 SolarWindFilaments');
    const t0 = loopsMesh.material.uniforms.uTime.value;
    const w0 = windMesh.material.uniforms.uTime.value;

    const camPos = new THREE.Vector3(0, 2, 10);
    const sunDir = new THREE.Vector3(1, 0, 0);
    for (let frame = 0; frame < 120; frame += 1) {
      solar.update(0.016, { cameraPos: camPos, sunDir, quality: frame % 2 === 0 ? 'high' : 'medium' });
    }
    const t1 = loopsMesh.material.uniforms.uTime.value;
    const w1 = windMesh.material.uniforms.uTime.value;
    assert.ok(t1 > t0 + 1.8 && Number.isFinite(t1), `日珥 uTime 未正常推进: ${t0} -> ${t1}`);
    assert.ok(w1 > w0 + 1.8 && Number.isFinite(w1), `太阳风 uTime 未正常推进: ${w0} -> ${w1}`);

    solar.update(0.016, { targetRadius: 7.6 });
    assert.ok(Math.abs(solar.group.scale.x - 7.6 / 2.5) < 1e-5, 'targetRadius 缩放未正确生效');

    summaryMetrics.solar = {
      geometries: res.geometries.length,
      materials: res.materials.length,
      uTimeEnd: Number(t1.toFixed(4)),
    };
    solar.dispose();
  });

  // 3. 木星动态差速云带与大红斑 Shader 检查
  await runCheck('createJupiterAtmosphereMaterial lifecycle, shaders, sunDir sync and uTime', () => {
    const jupiter = createJupiterAtmosphereMaterial({
      sunDir: new THREE.Vector3(1, 0.2, 0.4),
      redSpotLat: -0.38,
      redSpotLon: 1.2,
    });
    assert.ok(jupiter.material && jupiter.material.isShaderMaterial, 'jupiter.material 应为 ShaderMaterial');
    assert.ok(jupiter.group && jupiter.group.isGroup, 'jupiter.group 应为 THREE.Group');
    assert.equal(typeof jupiter.update, 'function');
    assert.equal(typeof jupiter.dispose, 'function');

    const res = collectResources(jupiter.group, jupiter.material);
    for (let i = 0; i < res.geometries.length; i += 1) {
      assertGeometryFinite(res.geometries[i], `JupiterGeometry#${i}`);
    }
    for (let i = 0; i < res.materials.length; i += 1) {
      assertShaderStaticValid(res.materials[i], `JupiterShader#${i}`);
    }

    const t0 = jupiter.material.uniforms.uTime.value;
    const newSun = new THREE.Vector3(-0.6, 0.3, 0.8);
    for (let frame = 0; frame < 120; frame += 1) {
      jupiter.update(0.016, { sunDir: newSun, quality: 'high' });
    }
    const t1 = jupiter.material.uniforms.uTime.value;
    assert.ok(t1 > t0 + 1.8 && Number.isFinite(t1), `木星 uTime 未正常推进: ${t0} -> ${t1}`);

    const expectedSun = newSun.clone().normalize();
    assert.ok(
      jupiter.material.uniforms.uSunDir.value.distanceTo(expectedSun) < 1e-5,
      '木星 uSunDir 未随 ctx.sunDir 同步归一化更新'
    );

    summaryMetrics.jupiter = {
      uTimeEnd: Number(t1.toFixed(4)),
      sunDirSynced: true,
    };
    jupiter.dispose();
  });

  // 4. 土星多层环隙 + 近距冰岩粒子环 LOD 检查
  await runCheck('createSaturnRingSystem lifecycle, geometry, shaders and distance LOD visibility', () => {
    const saturn = createSaturnRingSystem({
      innerRadius: 1.28,
      outerRadius: 2.38,
      planetRadius: 1.0,
      particleCount: 600,
      quality: 'high',
    });
    assert.ok(saturn.group && saturn.group.isGroup, 'saturn.group 应为 THREE.Group');
    assert.equal(typeof saturn.update, 'function');
    assert.equal(typeof saturn.dispose, 'function');

    const res = collectResources(saturn.group);
    for (let i = 0; i < res.geometries.length; i += 1) {
      assertGeometryFinite(res.geometries[i], `SaturnGeometry#${i}`);
    }
    for (let i = 0; i < res.materials.length; i += 1) {
      assertShaderStaticValid(res.materials[i], `SaturnShader#${i}`);
    }

    const diskMesh = saturn.group.getObjectByName('SaturnRingDisk');
    const particlesMesh = saturn.group.getObjectByName('SaturnRingParticlesLOD');
    assert.ok(diskMesh && particlesMesh, '应包含 SaturnRingDisk 与 SaturnRingParticlesLOD');
    assert.ok(particlesMesh.isInstancedMesh && particlesMesh.count === 600, '粒子环应为 600 实例的 InstancedMesh');

    // 远距测试：应在远距自动隐藏（visible === false, uLodAlpha === 0）
    const farCam = new THREE.Vector3(0, 8, 40);
    saturn.update(0.016, { cameraPos: farCam, sunDir: new THREE.Vector3(1, 0, 0) });
    assert.equal(particlesMesh.visible, false, '远距时粒子环应自动隐藏');
    assert.equal(particlesMesh.material.uniforms.uLodAlpha.value, 0, '远距时 uLodAlpha 应为 0');

    // 近距测试：进入外环附近应自动显现且连续步进 120 帧无异常
    const nearCam = new THREE.Vector3(1.8, 0.35, 2.1);
    const t0 = diskMesh.material.uniforms.uTime.value;
    for (let frame = 0; frame < 120; frame += 1) {
      saturn.update(0.016, { cameraPos: nearCam, sunDir: new THREE.Vector3(1, 0.1, 0.2) });
    }
    const t1 = diskMesh.material.uniforms.uTime.value;
    assert.equal(particlesMesh.visible, true, '近距时粒子环应自动显现');
    assert.ok(particlesMesh.material.uniforms.uLodAlpha.value > 0.9, '近距时 uLodAlpha 应平滑淡入接近 1');
    assert.ok(t1 > t0 + 1.8, `土星环 uTime 未正常推进: ${t0} -> ${t1}`);

    // 退回远距后应再次自动隐藏
    saturn.update(0.016, { cameraPos: farCam });
    assert.equal(particlesMesh.visible, false, '从近距退回远距后粒子环应再次自动隐藏');

    summaryMetrics.saturn = {
      particleCount: particlesMesh.count,
      farVisible: false,
      nearVisible: true,
      uTimeEnd: Number(t1.toFixed(4)),
    };
    saturn.dispose();
  });

  // 5. 相对论黑洞引力透镜 + 多普勒红蓝移吸积盘检查
  await runCheck('createRelativisticBlackHole lifecycle, geometry, shaders and uTime/normal sync', () => {
    const bh = createRelativisticBlackHole({
      radius: 1.0,
      diskInner: 1.65,
      diskOuter: 5.4,
      inclination: 0.24,
    });
    assert.ok(bh.group && bh.group.isGroup, 'bh.group 应为 THREE.Group');
    assert.equal(typeof bh.update, 'function');
    assert.equal(typeof bh.dispose, 'function');

    const res = collectResources(bh.group);
    for (let i = 0; i < res.geometries.length; i += 1) {
      assertGeometryFinite(res.geometries[i], `BlackHoleGeometry#${i}`);
    }
    for (let i = 0; i < res.materials.length; i += 1) {
      assertShaderStaticValid(res.materials[i], `BlackHoleShader#${i}`);
    }

    const horizonMesh = bh.group.getObjectByName('EventHorizon');
    const diskMesh = bh.group.getObjectByName('RelativisticAccretionDisk');
    const lensingMesh = bh.group.getObjectByName('GravitationalLensingHalo');
    assert.ok(horizonMesh && diskMesh && lensingMesh, '黑洞应包含 EventHorizon、AccretionDisk 与 GravitationalLensingHalo');

    const t0 = diskMesh.material.uniforms.uTime.value;
    const lt0 = lensingMesh.material.uniforms.uTime.value;
    const camPos = new THREE.Vector3(0, 1.5, 11);
    for (let frame = 0; frame < 120; frame += 1) {
      bh.update(0.016, { cameraPos: camPos, quality: 'high' });
    }
    const t1 = diskMesh.material.uniforms.uTime.value;
    const lt1 = lensingMesh.material.uniforms.uTime.value;
    assert.ok(t1 > t0 + 1.8 && Number.isFinite(t1), `吸积盘 uTime 未正常推进: ${t0} -> ${t1}`);
    assert.ok(lt1 > lt0 + 1.8 && Number.isFinite(lt1), `引力透镜 uTime 未正常推进: ${lt0} -> ${lt1}`);

    const diskNorm = lensingMesh.material.uniforms.uDiskNormalW.value;
    assert.ok(
      Number.isFinite(diskNorm.x) && Number.isFinite(diskNorm.y) && Number.isFinite(diskNorm.z) && Math.abs(diskNorm.length() - 1) < 1e-4,
      '黑洞 uDiskNormalW 应为单位法向量'
    );

    summaryMetrics.blackHole = {
      geometries: res.geometries.length,
      materials: res.materials.length,
      diskNormal: [
        Number(diskNorm.x.toFixed(4)),
        Number(diskNorm.y.toFixed(4)),
        Number(diskNorm.z.toFixed(4)),
      ],
      uTimeEnd: Number(t1.toFixed(4)),
    };
    bh.dispose();
  });

  const elapsedMs = Date.now() - startedAt;
  const report = {
    status: 'PASS',
    modulePath: 'src/scene/celestial-showcase.js',
    exportsVerified: [
      'createSolarProminenceSystem',
      'createJupiterAtmosphereMaterial',
      'createSaturnRingSystem',
      'createRelativisticBlackHole',
    ],
    checks,
    metrics: summaryMetrics,
    elapsedMs,
    resultPath: RESULT_JSON_PATH,
    logPath: RESULT_LOG_PATH,
  };
  log(`ALL CHECKS PASS (${checks.length}/${checks.length}, ${elapsedMs}ms)`);
  await writeFile(RESULT_JSON_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.log(JSON.stringify(report));
} catch (error) {
  const elapsedMs = Date.now() - startedAt;
  log(`FAIL: ${error?.message || String(error)}`);
  const report = {
    status: 'FAIL',
    checks,
    metrics: summaryMetrics,
    error: {
      name: error?.name || 'Error',
      message: error?.message || String(error),
      stack: error?.stack || '',
    },
    elapsedMs,
    resultPath: RESULT_JSON_PATH,
    logPath: RESULT_LOG_PATH,
  };
  await writeFile(RESULT_JSON_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  await writeFile(RESULT_LOG_PATH, `${logLines.join('\n')}\n`, 'utf8');
  console.error(JSON.stringify(report));
  process.exitCode = 1;
}
