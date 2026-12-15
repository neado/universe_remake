import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  createUranusAtmosphereMaterial,
  createNeptuneAtmosphereMaterial,
  upgradeSatellitePhenomena,
} from '../src/scene/ice-giants-and-moons.js';

function verifyShaderMaterial(mat, uniforms, label) {
  assert.equal(mat.isShaderMaterial, true, `${label}: 必须是 ShaderMaterial`);
  const src = `${mat.vertexShader}\n${mat.fragmentShader}`;
  const declared = [...src.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)].map((m) => m[1]);
  assert.ok(declared.length > 0, `${label}: 必须声明 uniform`);
  for (const name of declared) {
    assert.ok(Object.prototype.hasOwnProperty.call(uniforms, name), `${label}: 缺少 uniform ${name}`);
  }
  assert.equal(/43758\.5453/.test(src), false, `${label}: 禁止使用大角度 sin 噪点哈希`);
  assert.equal(/gl_FragColor/.test(mat.fragmentShader), true, `${label}: 必须写入 gl_FragColor`);
}

// 1. 验证天王星大气材质
const uranus = createUranusAtmosphereMaterial({ sunDir: new THREE.Vector3(1, 0.1, 0.2) });
verifyShaderMaterial(uranus.material, uranus.uniforms, 'Uranus');
const dirA = new THREE.Vector3(-0.6, 0.2, 0.8);
for (let i = 0; i < 60; i += 1) {
  uranus.update(0.016, { sunDir: dirA, quality: 'high' });
}
assert.ok(uranus.uniforms.uTime.value > 0.9, 'Uranus uTime 应持续推进');
assert.ok(Math.abs(uranus.uniforms.uSunDir.value.length() - 1) < 1e-4, 'Uranus uSunDir 应已归一化');
uranus.dispose();

// 2. 验证海王星大气材质
const neptune = createNeptuneAtmosphereMaterial({ sunDir: new THREE.Vector3(0.4, 0, -1) });
verifyShaderMaterial(neptune.material, neptune.uniforms, 'Neptune');
assert.notEqual(uranus.material.fragmentShader, neptune.material.fragmentShader, '天王星与海王星必须具备差异化大气着色器');
for (let i = 0; i < 60; i += 1) {
  neptune.update(0.016, { sunDir: dirA, quality: 'high' });
}
assert.ok(neptune.uniforms.uTime.value > 0.9, 'Neptune uTime 应持续推进');
neptune.dispose();

// 3. 验证 5 颗标志性卫星扩展活动现象挂载与更新
const sunDir = new THREE.Vector3(1, 0, 0);
const testedMoons = ['io', 'enceladus', 'titan', 'triton', 'miranda'];
const attachedNames = [];
for (const id of testedMoons) {
  const host = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshBasicMaterial());
  const updater = upgradeSatellitePhenomena({ id }, host, 0.4);
  assert.ok(host.children.length >= 1, `${id}: 必须挂载扩展活动节点`);
  attachedNames.push(host.children[0].name);
  if (updater) {
    for (let f = 0; f < 30; f += 1) updater(f * 0.05, sunDir);
  }
  host.traverse((node) => {
    if (node.material?.isShaderMaterial) {
      verifyShaderMaterial(node.material, node.material.uniforms, `Moon:${id}`);
    }
  });
}

console.log(JSON.stringify({
  status: 'PASS',
  iceGiants: ['uranus', 'neptune'],
  moonsUpgraded: testedMoons,
  attachedNames,
}));
