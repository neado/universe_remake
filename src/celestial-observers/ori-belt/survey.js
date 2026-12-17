// Named catalogue values are not physical units. This local 3D sample has its own scale.
export const ID = 'ori-belt';
export const SYSTEM = 'ancient-gate';
export const ROUTE = 'deep-approach:' + ID;
export function matches(scene) {
  const d = scene?.wonderDive;
  return (
    scene?.currentSystemId === SYSTEM &&
    d?.active === true &&
    d.systemId === SYSTEM &&
    d.bodyId === ID &&
    d.mode === 'body:' + ID
  );
}

export const poses = [
  ['断航道', [0, 0, 12], [0, 0, -2], 47, 0, '逆光下，残骸横切碎冰的亮带。'],
  ['崖壁', [-2.2, 0.35, 6.7], [-5.5, -0.08, 1], 55, -13, '比较暗色覆尘面和断崖露出的亮冰。'],
  ['龙骨', [2.8, -1.35, 2.1], [0.3, 0.32, -2.7], 62, 19, '穿过断裂的肋骨，沿铜色内梁寻找断面。'],
  ['冰锋', [3.65, 1.6, 5.7], [6.6, 1.5, -2.35], 49, 12, '转动视角，观察晶面反光的位置变化。'],
  ['俯瞰', [1, 11, 4.5], [0, -0.3, -3], 52, -29, '俯看分散的碎块，再与沿带投影比较。'],
  ['背弧', [-5.7, 1.6, -7.7], [-0.7, 0, -2], 56, 26, '绕到背侧，观察亮面方向和断环缺口。'],
  ['薄层', [6.84, 1.2, 3.65], [-4.35, -0.2, -2.92], 55, -7, '沿碎片层掠视，近大远小并不代表密度相同。'],
];
export const channels = [
  ['反射光', '蓝白主星照明，琥珀色为虚构舱灯。'],
  ['露冰示踪', '伪彩推演：青绿为模型露冰，赭色为覆尘；不是光谱测量。'],
  ['大块筛选', '仅留示意半径 ≥ 0.12 的碎块和残骸，比较投影遮叠。'],
];
export function rng(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
// Inverse CDF of dN/dr ∝ r^(-3.5); stratification limits extreme draw calls.
export function radius(q, lo, hi) {
  return (lo ** -2.5 + q * (hi ** -2.5 - lo ** -2.5)) ** -0.4;
}
