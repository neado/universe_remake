// Frostbite is an invented satellite, not an observation of a Sirius planet.
// Angles below specify a synthetic camera and lighting rig, not an ephemeris.
export const target = Object.freeze({
  id: 'sir4-i', systemId: 'sirius', bodyId: 'sirius-4',
  name: 'Frostbite', route: 'atlas-orbit:sir4-i',
});

export const views = Object.freeze([
  { name: '母星同框', label: 'CONJUNCTION', lon: -15, lat: 18, phase: 42, az: 141,
    radius: .32, x: .57, y: .50, host: [-.08, .17, .53],
    note: '左上方的深蓝弧面是母星 Sirius IV。拖动冰月，跟踪冰原上穿过晨昏线的裂谷。' },
  { name: '低角度日照', label: 'RAKING LIGHT', lon: 94, lat: -8, phase: 82, az: 27,
    radius: .56, x: .38, y: .53,
    note: '光从右上方掠过。调整相位，观察同一块起伏的冰面怎样从亮缘变成阴影。' },
  { name: '北极霜原', label: 'POLAR CAP', lon: -116, lat: 74, phase: 34, az: 208,
    radius: .45, x: .5, y: .52,
    note: '视线转向北极。模型让高纬区更明亮；这里的浅色是预设反照率，不是成分证据。' },
  { name: '环形洼地', label: 'IMPACT BASIN', lon: 35, lat: 12, phase: 65, az: 164,
    radius: 1.86, x: .51, y: .53,
    note: '放大看环壁与中央低地。改变入射方向后，阴影会翻转，地貌本身保持不动。' },
  { name: '裂隙分布', label: 'FRACTURE MAP', lon: -68, lat: -18, phase: 28, az: 60,
    radius: .43, x: .50, y: .5, mode: 'fractures',
    note: '琥珀色标出程序生成的裂隙带。开关增强层对比原貌，这不是热像或矿物光谱。' },
  { name: '冰弧逆光', label: 'BACKLIGHT', lon: 115, lat: 12, phase: 137, az: 74,
    radius: .39, x: .49, y: .54,
    note: '主光移到月背，仅留窄弧。暗面仍有少量人为补光，方便辨认轮廓。' },
  { name: '南缘飞掠', label: 'LOW PASS', lon: -152, lat: -39, phase: 49, az: 113,
    radius: 1.15, x: .73, y: 1.41,
    note: '把视线压向地平线，月面弯曲，远处的纹理被压缩。拖动查看相邻经线的冰脊。' },
  { name: '凌越母星', label: 'TRANSIT', lon: 176, lat: -12, phase: 118, az: 182,
    radius: .205, x: .47, y: .47, host: [.12, .72, .99],
    note: '暗色冰月掠过蓝色云带。两颗天体的画面比例与相对位置只用于构图，不预报凌星。' },
].map(v => Object.freeze({ ...v, host: v.host && Object.freeze(v.host) })));

const rad = Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
export const wrap = deg => ((deg + 180) % 360 + 360) % 360 - 180;
export const litFraction = phase => (1 + Math.cos(clamp(phase, 0, 180) * rad)) / 2;

export function camera(index) {
  if (!Number.isInteger(index) || !views[index]) throw new RangeError('Unknown Frostbite view');
  return { ...views[index], index, fractures: views[index].mode === 'fractures' };
}

export function turn(view, dx, dy) {
  return { ...view, lon: wrap(view.lon - dx), lat: clamp(view.lat + dy, -90, 90) };
}

export function light(view) {
  const angle = view.phase * rad, azimuth = view.az * rad;
  return [Math.cos(azimuth) * Math.sin(angle), Math.sin(azimuth) * Math.sin(angle), Math.cos(angle)];
}

// Orthographic visible hemisphere; y points up, longitude positive eastwards.
export function surfacePoint(x, y, view) {
  if (x * x + y * y > 1) return null;
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
  const t = view.lat * rad, u = view.lon * rad;
  const q = z * Math.cos(t) - y * Math.sin(t);
  return [x * Math.cos(u) + q * Math.sin(u), y * Math.cos(t) + z * Math.sin(t),
    q * Math.cos(u) - x * Math.sin(u)];
}
