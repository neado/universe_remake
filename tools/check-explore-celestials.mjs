/**
 * 深空探索版天体视觉与物理修复自动化探针（纯 Node，零 DOM / 零 GPU）
 * 验证：
 *  1. createAtmosphereLimbShell 响应 baseColor（热木星暖红辉、琥珀巨星暖金辉、冰巨星冰蓝辉）且暗面无硬蓝塑料边
 *  2. 冰巨星移除重复悬空平圆片 RingGeometry，由 createPolarAuroraShell 单份倾斜磁轴球壳承担
 *  3. 带环气态巨星的 Io Plasma Torus 与 E-Ring 严格与赤道平面同轴（rotation.x === PI/2），E-Ring 支持 uSunDir 动态本影更新
 *  4. 探索版 11 个星系全部天体均能正常挂接天文现象且零异常、完整释放资源
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STAR_SYSTEMS } from '../src/explore/explore-systems-catalog.js';
import {
  attachExploreCelestialPhenomena,
  applyMathematicalMoonRelief,
} from '../src/explore/celestial-phenomena.js';
import {
  createAtmosphereLimbShell,
  createPolarAuroraShell,
} from '../src/explore/planetary-atmosphere.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  [PASS] ${name}`);
}

console.log('Running explore celestials probe...');

test('大气边缘壳按星球 baseColor 正确调色，热木星呈暖橘红而非冷蓝', () => {
  const hotJup = createAtmosphereLimbShell(THREE, {
    radius: 34,
    sunDir: [1, 0, 0],
    planetType: 'gas',
    baseColor: 0xc2410c,
  });
  const colHot = hotJup.material.uniforms.uAtmoColor.value;
  assert.ok(colHot.r > colHot.b, `热木星大气应偏暖红，实际 R=${colHot.r.toFixed(2)} B=${colHot.b.toFixed(2)}`);

  const iceG = createAtmosphereLimbShell(THREE, {
    radius: 30,
    sunDir: [1, 0, 0],
    planetType: 'iceGiant',
    baseColor: 0x2563eb,
  });
  const colIce = iceG.material.uniforms.uAtmoColor.value;
  assert.ok(colIce.b > colIce.r, `冰巨星大气应偏冰蓝，实际 R=${colIce.r.toFixed(2)} B=${colIce.b.toFixed(2)}`);
  const twIce = iceG.material.uniforms.uTwilightColor.value;
  assert.ok(twIce.b > twIce.r, `冰巨星晨昏带应偏冷青蓝而非橙红，实际 R=${twIce.r.toFixed(2)} B=${twIce.b.toFixed(2)}`);

  // 验证着色器收敛暗面底值无 0.10 亮蓝塑料环
  assert.ok(hotJup.material.fragmentShader.includes('0.012 +'), '暗面底值应已收敛');
  hotJup.mesh.geometry.dispose();
  hotJup.material.dispose();
  iceG.mesh.geometry.dispose();
  iceG.material.dispose();
});

test('冰巨星无悬空平圆片 RingGeometry 极光，由倾斜磁轴球面极光壳唯一承担', () => {
  const host = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(28, 16, 12), new THREE.MeshBasicMaterial());
  host.add(body);
  const res = attachExploreCelestialPhenomena(
    THREE,
    host,
    body,
    { id: 'car-icegiant', planetType: 'iceGiant', radius: 28, ring: true, color: 0x2563eb },
    new THREE.Vector3(1, 0, 0),
  );
  let flatRings = 0;
  body.traverse((o) => {
    if (o.isMesh && o.geometry?.type === 'RingGeometry') flatRings += 1;
  });
  assert.equal(flatRings, 0, '冰巨星本体上不得存在悬空平圆片极光 RingGeometry');
  for (const d of res.disposables) d?.dispose?.();
  body.geometry.dispose();
  body.material.dispose();

  const aurora = createPolarAuroraShell(THREE, { radius: 28, sunDir: [1, 0, 0], planetType: 'iceGiant' });
  const axis = aurora.material.uniforms.uMagAxis.value;
  assert.ok(Math.abs(axis.x) > 0.2 && axis.y > 0.8, '冰巨星球面极光壳应具备倾斜磁轴');
  aurora.mesh.geometry.dispose();
  aurora.material.dispose();
});

test('带环气态巨星 Io 等离子环与 E 环严格同轴赤道平面并实时同步恒星方向本影', () => {
  const equator = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(32, 16, 12), new THREE.MeshBasicMaterial());
  equator.add(body);
  const sunDir = new THREE.Vector3(1, 0, 0);
  const res = attachExploreCelestialPhenomena(
    THREE,
    equator,
    body,
    {
      id: 'car-gas',
      planetType: 'gas',
      radius: 32,
      ring: true,
      color: 0x3b4d7a,
      ringTilt: [-Math.PI * 0.435, 0.04, 0.42, 'ZXY'],
    },
    sunDir,
  );
  const torus = equator.children.find((o) => o.geometry?.type === 'TorusGeometry');
  const eRing = equator.children.find((o) => o.geometry?.type === 'RingGeometry');
  assert.ok(torus && eRing, '带环气态巨星应同时挂载等离子环与 E 环');
  assert.ok(Math.abs(torus.rotation.x - Math.PI * 0.5) < 1e-5, '等离子环必须与局部赤道 XZ 共面');
  assert.ok(Math.abs(eRing.rotation.x - Math.PI * 0.5) < 1e-5, 'E 环必须与局部赤道 XZ 共面，不得二次叠加 ringTilt');
  assert.ok(torus.material.uniforms?.uSunDir, '等离子环应支持动态太阳本影 uniform');
  assert.ok(eRing.material.uniforms?.uSunDir, 'E 环应支持动态太阳本影 uniform');

  const nextSun = new THREE.Vector3(0, 0, -1);
  for (const fn of res.updaters) fn(2.5, nextSun);
  assert.ok(torus.material.uniforms.uSunDir.value.distanceTo(nextSun) < 1e-6, '等离子环太阳方向应随公转实时同步');
  assert.ok(eRing.material.uniforms.uSunDir.value.distanceTo(nextSun) < 1e-6, 'E 环太阳方向应随公转实时同步');

  for (const d of res.disposables) d?.dispose?.();
  body.geometry.dispose();
  body.material.dispose();
});

test('热木星等离子环随行星主色呈炽暖金橙而非违和冷蓝', () => {
  const host = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(34, 16, 12), new THREE.MeshBasicMaterial());
  host.add(body);
  const res = attachExploreCelestialPhenomena(
    THREE,
    host,
    body,
    { id: 'bet-hotjup', planetType: 'gas', radius: 34, color: 0xc2410c },
    new THREE.Vector3(1, 0, 0),
  );
  const torus = host.children.find((o) => o.geometry?.type === 'TorusGeometry');
  assert.ok(torus, '热木星应存在蒸发等离子环');
  const col = torus.material.uniforms.uColor.value;
  assert.ok(col.r > col.b, `热木星等离子环应偏暖金橙，实际 R=${col.r.toFixed(2)} B=${col.b.toFixed(2)}`);
  for (const d of res.disposables) d?.dispose?.();
  body.geometry.dispose();
  body.material.dispose();
});

test('荒漠星与毒雾星专属大气/光化学霾使用 BackSide 外缘羽化（零硬胶套）', () => {
  for (const [id, planetType, color] of [
    ['arr-desert', 'desert', 0xd96b38],
    ['bin-toxic', 'toxic', 0xa3b838],
  ]) {
    const host = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(15, 16, 12), new THREE.MeshBasicMaterial());
    host.add(body);
    const res = attachExploreCelestialPhenomena(
      THREE,
      host,
      body,
      { id, planetType, radius: 15, color },
      new THREE.Vector3(1, 0, 0),
    );
    const shell = host.children.find((o) => o !== body && o.isMesh && o.geometry?.type === 'SphereGeometry');
    assert.ok(shell, `${id} 应挂载专属大气/光化学霾球壳`);
    assert.equal(shell.material.side, THREE.BackSide, `${id} 必须使用 BackSide 防止硬边玻璃套`);
    assert.equal(shell.material.blending, THREE.AdditiveBlending, `${id} 必须使用 AdditiveBlending 柔和散射`);
    assert.ok(shell.material.fragmentShader.includes('outerSoft'), `${id} 必须包含外缘平滑归零 outerSoft`);
    for (const d of res.disposables) d?.dispose?.();
    body.geometry.dispose();
    body.material.dispose();
  }
});

test('环形山卫星 applyMathematicalMoonRelief 重复调用严格幂等，防止双倍畸变', () => {
  const geo = new THREE.SphereGeometry(3.2, 24, 16);
  applyMathematicalMoonRelief(THREE, geo, 3.2, 1.7);
  const snap = Float32Array.from(geo.attributes.position.array);
  applyMathematicalMoonRelief(THREE, geo, 3.2, 1.7);
  const after = geo.attributes.position.array;
  for (let i = 0; i < snap.length; i += 1) {
    assert.equal(after[i], snap[i], `第 ${i} 分量发生二次位移`);
  }
  geo.dispose();
});

test('海洋星与眼球星大气暮光色温柔和偏冷，无极区暗红硬边', () => {
  for (const pt of ['ocean', 'eyeball']) {
    const limb = createAtmosphereLimbShell(THREE, {
      radius: 18,
      sunDir: [1, 0, 0],
      planetType: pt,
      baseColor: 0x0284c7,
    });
    const tw = limb.material.uniforms.uTwilightColor.value;
    assert.ok(tw.b >= 0.45, `${pt} 暮光色温应保留冷蓝平衡，实际 B=${tw.b.toFixed(2)}`);
    limb.mesh.geometry.dispose();
    limb.material.dispose();
  }
});

test('11 个探索星系全部行星与卫星挂接天文现象零异常', () => {
  let count = 0;
  for (const sys of STAR_SYSTEMS) {
    for (const w of sys.wonders) {
      if (!w.planetType) continue;
      count += 1;
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(w.radius || 12, 12, 10), new THREE.MeshBasicMaterial());
      g.add(b);
      const res = attachExploreCelestialPhenomena(THREE, g, b, w, new THREE.Vector3(1, 0.2, 0).normalize());
      for (const fn of res.updaters) fn(1.0, new THREE.Vector3(0, 1, 0));
      for (const d of res.disposables) d?.dispose?.();
      b.geometry.dispose();
      b.material.dispose();
    }
  }
  assert.ok(count >= 60, `探索星系行星与卫星总数偏低: ${count}`);
});

console.log(`Explore celestials probe PASSED (${passed}/8).`);
