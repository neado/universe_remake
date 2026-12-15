/**
 * 共享星门与自由驾驶星门圣殿航区纯 Node 探针
 * 验证：
 * 1. WORLDS 包含第 5 航区 stargate，绑定主图谱奇观 sanctum-white-gate，且 3 处航点自动领航全程可抵达；
 * 2. 星门环形防撞严格保护外环实体环壁，同时 100% 放行门心正中穿越（不阻挡玩家穿门）；
 * 3. createSharedStargateAsset 与 createElysanthemApproachBeaconPair 零 NaN 实例化、更新与释放；
 * 4. 量子膜材质正确绑定为 THREE.ShaderMaterial（修复原 extreme-wonders 误传包装对象 Bug）。
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WORLDS, newFlight, advanceFlight, pilot, finished } from '../src/wild-flight.js';
import {
  createSharedStargateAsset,
  createElysanthemApproachBeaconPair,
} from '../src/scene/elysanthem-stargate.js';
import { createExtremeStarPhenomenon } from '../src/scene/extreme-wonders.js';

const stargateWorld = WORLDS.find((w) => w.id === 'stargate');
assert.ok(stargateWorld, 'WORLDS 应包含 stargate 星门圣殿航区');
assert.equal(stargateWorld.wonder, 'sanctum-white-gate', 'stargate 航区应绑定主图谱白玉星门奇观 ID');
assert.equal(stargateWorld.zones.length, 3, '星门圣殿应配置 3 个探索航点');
assert.equal(stargateWorld.gates?.length, 1, '星门圣殿应配置环形门框防撞');

// 1) 自动领航跑完 3 航点（含穿门）
const flight = newFlight(stargateWorld);
const visited = [];
pilot(flight, false);
for (let step = 0; step < 900 && !finished(flight); step += 1) {
  advanceFlight(flight, 1 / 30, new Set(), [], (idx) => visited.push(idx));
}
assert.equal(finished(flight), true, `星门圣殿自动领航应完成全部 3 处航点，当前已访问: ${visited.join(',')}`);
assert.deepEqual(visited, [0, 1, 2], '应按 引航双弧 -> 外环准晶 -> 量子门心 顺畅完成穿越');

// 2) 验证门心放行穿越 vs 外环环壁防撞
const throughTest = newFlight(stargateWorld);
throughTest.pos.set(0, -1.8, -94);
throughTest.velocity.set(0, 0, -18);
advanceFlight(throughTest, 0.1, new Set(), [], () => {});
assert.ok(throughTest.pos.z < -94.5, '飞船从门心正中穿过时不应被防撞弹回');

const wallTest = newFlight(stargateWorld);
wallTest.pos.set(34, -1.8, -93.5); // 贴近星门实体白玉环壁
wallTest.velocity.set(0, 0, -10);
advanceFlight(wallTest, 0.05, new Set(), [], () => {});
const distFromRing = Math.hypot(wallTest.pos.x - 34, wallTest.pos.z + 94);
assert.ok(distFromRing >= 5.5, `星门外环实体环壁应实施环形保护，当前距离=${distFromRing.toFixed(2)}`);

// 3) 验证共享星门与引航双弧组件零 NaN 且门心绑定真实 ShaderMaterial
const gate = createSharedStargateAsset({ radius: 34, includeLight: true });
const portalMesh = gate.group.getObjectByName('Stargate_QuantumPortalMembrane');
assert.ok(portalMesh && portalMesh.material?.isShaderMaterial, '星门门心必须绑定真实的 THREE.ShaderMaterial');
gate.setInteraction({ proximity: 0.75, crossFlash: 0.9 });
gate.update(2.4, 0.016, 0.6);
assert.equal(gate.portalUniforms.uTime.value, 2.4);
assert.ok(gate.portalUniforms.uCrossFlash.value > 0.8);
gate.dispose();

const beacons = createElysanthemApproachBeaconPair({ halfSpread: 16.5, arcHeight: 14.5 });
let beaconMeshes = 0;
beacons.group.traverse((o) => {
  if (!o.isMesh) return;
  beaconMeshes += 1;
  const pos = o.geometry?.attributes?.position;
  for (let i = 0; i < Math.min(pos.count, 100); i += 1) {
    assert.ok(Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)));
  }
});
assert.ok(beaconMeshes >= 8, '引航双弧对至少应包含主弧、深蓝槽、副弧、金线与琥珀微灯');
beacons.update(1.2, 0.5);
beacons.dispose();

// 4) 验证主图谱 extreme-wonders 的 ancient-stargate 同样已切到共享星门且门心材质有效
const extremeGate = createExtremeStarPhenomenon('ancient-stargate', 120);
const extremePortal = extremeGate.group.getObjectByName('Stargate_QuantumPortalMembrane');
assert.ok(extremePortal?.material?.isShaderMaterial, '主图谱奇观星门必须正确绑定 ShaderMaterial');
extremeGate.update(1.5, 0.016);
extremeGate.dispose();

console.log(JSON.stringify({
  status: 'PASS',
  worldsCount: WORLDS.length,
  stargateRoute: visited,
  beaconMeshes,
  portalMaterialType: portalMesh.material.type,
}));
