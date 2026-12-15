import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSkiffFinishes } from '../src/scene/elysanthem-skiff.js';
import { createAuroraTraveller } from '../src/scene/aurora-traveller.js';
import {
  ELYSANTHEM_PALETTE,
  createElysanthemCeramic,
  createElysanthemColdPearl,
  createElysanthemAzureGlass,
  createElysanthemGoldTrim,
  createElysanthemSubframe,
  createElysanthemWarmWindow,
  createElysanthemGuideLight,
  createTwinArcObservatory,
} from '../src/scene/elysanthem-palette.js';

// 1. 校验与双弧星港一致的材质色板规范
const ceramic = createElysanthemCeramic();
const cold = createElysanthemColdPearl();
const glass = createElysanthemAzureGlass();
const gold = createElysanthemGoldTrim();
const subframe = createElysanthemSubframe();
const warm = createElysanthemWarmWindow();
const guide = createElysanthemGuideLight();

assert.equal(ceramic.color.getHex(), ELYSANTHEM_PALETTE.pearlColor);
assert.ok(ceramic.metalness <= 0.2 && ceramic.roughness <= 0.3, '珠白陶瓷应低金属度、柔和光泽');
assert.ok(glass.metalness <= 0.35, '深蓝玻璃禁止高金属度黑糊（须 <= 0.35）');
assert.ok(glass.emissiveIntensity >= 0.4, '深蓝玻璃应具温和透蓝自发光');
assert.ok(gold.metalness >= 0.7, '香槟细金镶边应具金属质感');
assert.equal(warm.toneMapped, false);
assert.equal(guide.toneMapped, false);

// Three.js warns and defaults to white when a palette key is missing.
// Compare the constructed materials, including the suit's thrust indicator.
const finishes = createSkiffFinishes();
for (const [key, reference] of Object.entries({
  pearl: ceramic, coldPearl: cold, gold, dark: subframe, glass, cyan: guide, warm,
})) {
  assert.equal(finishes[key].color.getHex(), reference.color.getHex(), 'skiff ' + key);
}
assert.equal(finishes.glass.emissive.getHex(), ELYSANTHEM_PALETTE.azureGlassEmissive);
assert.equal(finishes.gold.metalness, 0.82);
const pack = createAuroraTraveller().getObjectByName('Twin flight cells');
const lights = pack.children.filter(o => o.material?.color?.equals(warm.color));
assert.equal(lights.length, 1, '背甲只留一条暖琥珀推进灯');
assert.equal(lights[0].name, 'Thrust indicator');
const vertices = lights[0].geometry.getAttribute('position');
const widths = new Map();
for (let i = 0; i < vertices.count; i++) {
  const y = vertices.getY(i);
  widths.set(y, Math.max(widths.get(y) || 0, Math.abs(vertices.getX(i))));
}
const profile = [...widths.entries()].sort(([a],[b]) => a-b).map(([,w]) => w);
assert.ok(profile.length >= 5 && widths.get(0) > .004, '灯条应有完整梭形截面');
assert.ok(profile[0] < widths.get(0)*.1 && profile.at(-1) < widths.get(0)*.1, '灯条应向两端收尖');

// 2. 校验深空双弧天文观测阵几何完整性（无 NaN、双弧名称完整）
const obs = createTwinArcObservatory(0.35);
assert.equal(obs.name, 'elysanthem-twin-arc-observatory');
assert.ok(obs.getObjectByName('Observatory_UpperArc'), '必须包含上弧陶瓷主体');
assert.ok(obs.getObjectByName('Observatory_LowerArc'), '必须包含下弧陶瓷主体');
assert.ok(obs.getObjectByName('Observatory_UpperGallery'), '必须包含上弧深蓝玻璃内壁');
assert.ok(obs.getObjectByName('Observatory_LowerGallery'), '必须包含下弧深蓝玻璃内壁');

let meshCount = 0;
let totalVerts = 0;
obs.traverse((node) => {
  if (!node.isMesh) return;
  meshCount += 1;
  const pos = node.geometry.attributes.position;
  assert.ok(pos && pos.count > 0, `网格 ${node.name} 顶点数必须 > 0`);
  totalVerts += pos.count;
  for (let i = 0; i < pos.array.length; i += 1) {
    assert.ok(Number.isFinite(pos.array[i]), `网格 ${node.name} 顶点不得含 NaN/Infinity`);
  }
});
assert.ok(meshCount >= 20, '深空双弧观测阵应包含双弧、内壁、金边与微窗部件');

for (const m of [ceramic, cold, glass, gold, subframe, warm, guide]) m.dispose();
obs.traverse((n) => {
  if (n.isMesh) {
    n.geometry?.dispose?.();
    n.material?.dispose?.();
  }
});

console.log(JSON.stringify({ status: 'PASS', meshCount, totalVerts }));
