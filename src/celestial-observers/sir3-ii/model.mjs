export const ID = 'sir3-ii';
export const ROUTE = 'atlas-orbit:sir3-ii';

// Fictional viewing geometry, expressed in normalized display units.
export const VIEWS = Object.freeze(Object.fromEntries([
  ['arrival', { title: '进近 · 环外侧', lon: -34, lat: 17, sun: -40, range: 1, mode: 0, note: '先辨识月面、母星和环面。画面比例经过压缩。' }],
  ['disk', { title: '全貌 · 断阶弧', lon: -6, lat: 13, sun: -30, range: 1.33, mode: 0, note: '一条不规则断阶弧切过深色古坑，坑缘在弧的两侧不连续。' }],
  ['grazing', { title: '晨昏线 · 低太阳', lon: 5, lat: 12, sun: -77, range: 1.55, mode: 0, note: '低角度照明：比较受光崖面与背光凹槽，不把高反照率当作发光。' }],
  ['crosslight', { title: '晨昏线 · 反向照明', lon: 17, lat: 11, sun: 67, range: 1.47, mode: 0, note: '改变模拟光向。明暗交换而线型位置不动，是比较地形与反照率的线索。' }],
  ['relief', { title: '高程示意 · 坑与崖', lon: -10, lat: 1, sun: -23, range: 1.72, mode: 1, note: '伪色仅映射程序高程（归一化、无量纲），不是光谱或真实地形数据。' }],
  ['pole', { title: '高纬 · 弧带尾端', lon: -27, lat: 47, sun: -48, range: 1.38, mode: 0, note: '从高纬看断阶尾端和两组坑缘的交切，构图和全貌不同。' }],
  ['far', { title: '背面 · 古坑群', lon: 158, lat: -11, sun: -38, range: 1.50, mode: 0, note: '背面无主断阶弧；古坑与浅灰平原构成对照。' }],
  ['south', { title: '南纬 · 低地', lon: 104, lat: -48, sun: 49, range: 1.58, mode: 1, note: '较低的旧坑底偏蓝，凸起坑缘偏暖；不可换算成米。' }],
].map(([id, preset]) => [id, Object.freeze(preset)])));

export const SCIENCE = Object.freeze({
  observed: '哈勃分辨出天狼星 A 和白矮星 B。该观测没有表明 Sirius III 或 Canis II 存在。',
  inference: 'NASA/JPL 的卡西尼影像把土卫四的亮线解释为裂谷冰崖。此处借用受光崖面与暗槽的对照，并不推定系外卫星的组成或成因。',
  fiction: 'Sirius III、Canis II、断阶弧、坑位、色域、相位、缩放和所有模拟高程都是游戏设定。',
});

export function projectView(key, adjustments = {}) {
  const view = Object.hasOwn(VIEWS, key) ? VIEWS[key] : VIEWS.arrival;
  const clamp = (x, min, max, fallback) => Number.isFinite(x) ? Math.max(min, Math.min(x, max)) : fallback;
  return {
    ...view,
    lon: clamp(adjustments.lon, -180, 180, view.lon),
    lat: clamp(adjustments.lat, -78, 78, view.lat),
    sun: clamp(adjustments.sun, -84, 84, view.sun),
    range: clamp(adjustments.range, .8, 2.05, view.range),
    mode: adjustments.mode === 0 || adjustments.mode === 1 ? adjustments.mode : view.mode,
  };
}
