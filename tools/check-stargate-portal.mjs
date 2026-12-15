import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElysanthemGatePortalMaterial } from '../src/explore/stargate-portal-shader.js';

const { material, uniforms, dispose } = createElysanthemGatePortalMaterial(THREE);

assert.equal(material.isShaderMaterial, true, 'material 必须是 THREE.ShaderMaterial');
assert.equal(material.transparent, true, '必须启用透明以保持母港清透光学质感');
assert.equal(material.depthWrite, false, 'depthWrite 必须为 false');
assert.equal(material.blending, THREE.AdditiveBlending, '应使用 AdditiveBlending 对标母港护盾');

// 校验所有声明的 uniform 均存在于 uniforms 字典
const shaderSrc = `${material.vertexShader}\n${material.fragmentShader}`;
const declared = [...shaderSrc.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)].map((m) => m[1]);
assert.ok(declared.length >= 6, '至少声明 6 个 uniform');
for (const name of declared) {
  assert.ok(Object.prototype.hasOwnProperty.call(uniforms, name), `缺少 uniform: ${name}`);
}

// 校验不包含大角度 sin() 噪点哈希，防 D3D11 X4000 警告
assert.equal(/43758\.5453/.test(shaderSrc), false, '不得残留大角度 sin 噪点哈希');
assert.equal(/gl_FragColor/.test(material.fragmentShader), true, '片元着色器必须写入 gl_FragColor');

uniforms.uTime.value = 1.5;
uniforms.uShipProximity.value = 0.6;
assert.equal(uniforms.uTime.value, 1.5);
dispose();

console.log(JSON.stringify({ status: 'PASS', uniforms: declared }));
