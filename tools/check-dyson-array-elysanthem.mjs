import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createElysanthemDysonArray } from '../src/explore/dyson-array-elysanthem.js';

const dyson = createElysanthemDysonArray(THREE, { baseRadius: 230, beamHeight: 680 });
assert.equal(dyson.group.name, 'Elysanthem_Dyson_TwinArc_Array');

let meshCount = 0;
let arcCount = 0;
let vertCount = 0;
dyson.group.traverse((obj) => {
  if (!obj.isMesh) return;
  meshCount += 1;
  if (/Dyson_(Upper|Lower)Arc_/.test(obj.name)) arcCount += 1;
  const pos = obj.geometry.attributes.position;
  assert.ok(pos && pos.count > 0, `网格 ${obj.name} 必须包含顶点`);
  vertCount += pos.count;
  for (let i = 0; i < pos.array.length; i += 1) {
    assert.ok(Number.isFinite(pos.array[i]), `网格 ${obj.name} 不得含 NaN/Infinity`);
  }
  if (obj.material?.isShaderMaterial) {
    const src = `${obj.material.vertexShader}\n${obj.material.fragmentShader}`;
    assert.equal(/43758\.5453/.test(src), false, '不得包含大角度 sin 哈希');
    assert.equal(/gl_FragColor/.test(obj.material.fragmentShader), true, '必须写入 gl_FragColor');
  }
});

assert.equal(arcCount, 8, '4 组错层双弧采集阵必须包含 8 道独立收尖长弧');
assert.ok(meshCount >= 17, '应包含 8 道主弧 + 8 道内侧暖金采能光带 + 1 道极向能量羽流');

for (let i = 0; i < 60; i += 1) {
  dyson.update(0.016);
}
assert.ok(dyson.uniforms.uTime.value > 0.9, 'uTime 必须随 update 推进');
assert.ok(dyson.group.rotation.y > 0.01, '戴森采集阵应随 update 平缓公转');

dyson.dispose();
console.log(JSON.stringify({ status: 'PASS', arcCount, meshCount, vertCount }));
