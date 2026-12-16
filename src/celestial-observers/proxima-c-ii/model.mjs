// The observations shown by this instrument belong to the Atlas Drift fiction.
export const ID = 'proxima-c-ii';
export const ROUTE = 'atlas-orbit:proxima-c-ii';
export const PROFILE = Object.freeze({
  id: ID, route: ROUTE, name: 'Notus', parent: 'Proxima c', classification: 'fictional',
  truth: '诺托斯是游戏虚构卫星；比邻星 c 的真实存在尚未确认。',
  approach: '轨道构图未按实际尺度绘制。地貌、母星环系和光照路径为游戏推演。',
});

const makeView = (id, label, heading, description, parameters, marker) => Object.freeze({
  id, label, heading, description, parameters: Object.freeze(parameters), marker,
});

export const VIEWS = Object.freeze([
  makeView('approach', '01 · 接近', '远侧捕获', '先辨认小卫星的完整轮廓。左下方蓝色目标是游戏设定中的母星；弧线不是实测轨道。', [0.05, 0.02, 0.58, -0.25, 0.08, -0.8, 0.45, 0.38], 'LIMB / OBS-01'),
  makeView('plane', '02 · 环面', '越过环面', '环系在远处斜掠画面，近处卫星不与星环相连。方向和距离为示意。', [0.45, 0.01, 0.44, 0.34, -0.33, -0.83, 0.32, 0.25], 'PLANE / OBS-02'),
  makeView('scarp', '03 · 断崖', '折脊断崖', '低角度照明放大冰岩动势。平行亮脊与暗沟是同一组虚构地层，不是裂隙活动证据。', [-0.06, -0.19, 0.93, -0.70, 0.31, -0.76, 0.53, 0.16], 'SCARP / OBS-03'),
  makeView('basin', '04 · 撞击盆地', '铜色射纹盆地', '盆地与辐射状色差为程序生成；铜色只表示美术设定的反照率差异，不代表检测到铜。', [0.20, -0.13, 0.82, 0.49, 0.08, -0.55, 0.42, 0.68], 'BASIN / OBS-04'),
  makeView('eclipse', '05 · 掩光', '进入母星阴影', '操作曝光可检查暗侧轮廓。提高显示增益不等于卫星发光，也不是大气散射。', [0.12, 0.10, 0.63, -0.26, -0.42, -0.78, 0.44, -0.46], 'UMBRA / OBS-05'),
]);

export function viewById(id) {
  return VIEWS.find((view) => view.id === id) ?? null;
}

export function isNotusRoute(route) {
  return route === ROUTE;
}

export function createObserverState(initialView = 'approach') {
  if (!viewById(initialView)) throw new RangeError('unknown Notus view');
  return Object.freeze({ id: initialView, longitude: 0, latitude: 0, exposure: 1, guides: true });
}

const clamp = (number, lo, hi) => Math.max(lo, Math.min(hi, number));
const finite = (number) => typeof number === 'number' && Number.isFinite(number);

export function stepState(state, action) {
  switch (action?.type) {
    case 'view': return viewById(action.id)
      ? Object.freeze({ ...state, id: action.id, longitude: 0, latitude: 0 }) : state;
    case 'pan': {
      if (!finite(action.x) || !finite(action.y)) return state;
      const longitude = clamp(state.longitude + action.x, -1.3, 1.3);
      const latitude = clamp(state.latitude + action.y, -0.75, 0.75);
      // Input at the travel limit does not change the camera or need a frame.
      if (longitude === state.longitude && latitude === state.latitude) return state;
      return Object.freeze({ ...state, longitude, latitude });
    }
    case 'gain': return finite(action.value)
      ? Object.freeze({ ...state, exposure: clamp(action.value, 0.6, 2.4) }) : state;
    case 'guides': return Object.freeze({ ...state, guides: !state.guides });
    case 'reset': return createObserverState(state.id);
    default: return state;
  }
}
