import { stream, exhaust } from './nucleus.mjs';
export const target = Object.freeze({
  systemId: 'vela-pulsar',
  targetId: 'vela-comet',
  route: 'deep-approach:vela-comet',
  title: '残骸带掠空彗星',
});
export function matches(scope) {
  return (
    scope?.systemId === target.systemId &&
    scope.targetId === target.targetId &&
    scope.route === target.route
  );
}
// Camera yaw, pitch, roll, normalised framing point, magnification and local pivot.
export const stations = [
  [
    'split',
    '分岔的尾迹',
    '青蓝色离子流沿风向展开，较重的尘粒拖出偏弯的暖色扇面。',
    [0, 0, 0.68, 0.31, 0.45, 0.176],
  ],
  [
    'angle',
    '分离角',
    '以彗核为顶点，比较等下游距离处的投影方向。转动视角，夹角会改变。',
    [-0.15, 0.6, 0.1, 0.224, 0.585, 0.078],
  ],
  [
    'neck',
    '双瓣接触带',
    '中部的低鞍连接两块不对称岩体。小瓣在长沟里投下一道阴影。',
    [-0.84, 0.46, -0.2, 0.49, 0.49, 0.39],
  ],
  [
    'wall',
    '陷坑内壁',
    '亮斑是模型里的裸露霜面。凹壁挡住主光，却遮不住浮出坑口的细尘。',
    [-0.56, -0.41, 0.35, 0.54, 0.53, 0.86, exhaust[1].point],
  ],
  [
    'source',
    '喷口上方',
    '从同一条岩缝升起的细流先呈扇形散开，再顺风弯折。',
    [-0.35, 0.08, -0.6, 0.5, 0.336, 0.88, exhaust[0].point],
  ],
  [
    'pole',
    '长轴端视',
    '沿小瓣方向看向大瓣，中央凹颈被前景岩壁遮去了一半。',
    [-1.35, 0.32, 1.12, 0.53, 0.47, 0.365],
  ],
  [
    'grazing',
    '低掠南壁',
    '光线擦过坑缘，细碎的崩积岩和成排层理在明暗分界处浮现。',
    [-0.66, -1.19, 0.28, 0.55, 0.54, 0.48, [-0.53, -0.33, 0.1]],
  ],
  [
    'nightside',
    '背光绕行',
    '绕到背光面，冰尘轮廓与冷色喷流仍能从暗处辨认。',
    [2.79, 0.78, -0.52, 0.55, 0.46, 0.31],
  ],
];
export function preset(index, portrait = false) {
  const [yaw, pitch, roll, cx, cy, zoom, aim = [0, 0, 0]] = stations[index][3];
  const v = { yaw, pitch, roll, cx, cy, zoom, aim, age: 0, flow: 1 };
  if (portrait) {
    v.cx = 0.5;
    v.cy = 0.49;
    v.zoom *= 0.42;
    if (index === 0) Object.assign(v, { cx: 0.41, cy: 0.392, roll: 1.63, zoom: 0.112 });
    if (index === 1) Object.assign(v, { cx: 0.41, cy: 0.37, roll: 1.71, zoom: 0.044 });
  }
  return v;
}
export function measure(project, w, h, range) {
  const toPixels = ([x, y]) => [x * w, (1 - y) * h];
  const origin = toPixels(project([0, 0, 0]));
  const marks = [false, true].map((dust) => toPixels(project(stream(range, dust))));
  const [[a, b], [c, d]] = marks.map(([x, y]) => [x - origin[0], y - origin[1]]);
  const angle =
    Math.min(Math.hypot(a, b), Math.hypot(c, d)) < 2
      ? null
      : (Math.atan2(Math.abs(a * d - b * c), a * c + b * d) * 180) / Math.PI;
  return { origin, marks, angle };
}
