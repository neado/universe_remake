export const ID = 'ghalo-ii';
export const ROUTE = 'atlas-orbit:ghalo-ii';
export const PROFILE = Object.freeze({
  id: ID, route: ROUTE, name: 'Horizon II', parentId: 'gargantua-halo',
  parentName: '吸积尘环巨星', systemId: 'gargantua', className: 'fictional',
  boundary: 'Horizon II、母星和卡冈图雅系统是虚构设定；不是望远镜实拍。',
  approximation: '背景引力透镜为定性示意。距离、尺度、光谱及辐照不可据此测量。',
});

// Geometry is in half-viewport-height units: Moon x/y/r, giant x/y/r,
// black-hole shadow x/y/r, illustrative disk opening, moon yaw and pitch.
const v = (id, tab, title, copy, mark, coords) => Object.freeze({
  id, tab, title, copy, mark, coords: Object.freeze(coords),
});
export const VIEWS = Object.freeze([
  v('alignment', '01 三体', '三体同框', '蓝灰色前景是 Horizon II。金色椭圆是母星的环；左上环绕黑影的亮带则是背景吸积盘，两者并不相连。', 'H-II / 01', [.52,-.19,.52, -.87,-.42,.22, -.56,.39,.16, .11, -.15,.10]),
  v('fracture', '02 冰痕', '折脊与暗坑', '近拍露出沿纬向错落的冰岩折脊和旧撞击坑。移动视线可复验它们固定在卫星表面，而不是屏幕贴花。', 'H-II / 02', [.33,-.16,.75, -.92,-.55,.20, -.62,.43,.16, .15, .45,-.17]),
  v('rings', '03 母星环', '尘环过境', '母星临近视线，后半环被盘面遮挡，前半环从前方掠过。环纹表现是美术模型，未用于推算成分。', 'H-II / 03', [.66,.22,.33, -.66,-.21,.41, -.39,.52,.13, .17, -.89,.22]),
  v('shadow', '04 掩光', '暗面扫描', '用显示增益辨认被遮暗的轮廓。这个效果是一种几何掩光演示，不代表已知的照明来源或辐照剂量。', 'H-II / 04', [.30,-.07,.61, -.72,-.48,.27, -.70,.37,.18, .08, .12,.29]),
  v('lensing', '05 透镜', '定性弯光对照', '右下保留卫星作为参照。操作「弯光示意」对比亮带变形；关闭时只显示平盘基准，并非另一个观测结果。', 'H-II / 05', [.76,-.49,.22, -.80,-.60,.14, -.32,.24,.31, .09, .71,.22]),
]);
export const PIXEL_BUDGET = 760000;
export const isHorizonIiRoute = (route) => route === ROUTE;
export const lookupView = (id) => VIEWS.find(v => v.id === id) ?? null;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const finite = (value) => typeof value === 'number' && Number.isFinite(value);

export function createState(id = 'alignment') {
  if (!lookupView(id)) throw new RangeError('Unknown Horizon II view');
  return Object.freeze({ id, yaw: 0, pitch: 0, gain: 1, guides: true, lensing: true });
}

export function reduce(state, action) {
  let next;
  switch(action?.type) {
    case 'view':
      if (!lookupView(action.id)) return state;
      next = { ...state, id: action.id, yaw: 0, pitch: 0 };
      break;
    case 'pan':
      if (!finite(action.dx) || !finite(action.dy)) return state;
      next = { ...state, yaw: clamp(state.yaw + action.dx, -1.25, 1.25), pitch: clamp(state.pitch + action.dy, -.72, .72) };
      break;
    case 'gain':
      if (!finite(action.value)) return state;
      next = { ...state, gain: clamp(action.value, .6, 2.4) };
      break;
    case 'guide':
      next = { ...state, guides: !state.guides };
      break;
    case 'lens':
      next = { ...state, lensing: !state.lensing };
      break;
    case 'reset':
      next = createState(state.id);
      break;
    default:
      return state;
  }
  return Object.keys(state).every(k => state[k] === next[k]) ? state : Object.freeze(next);
}

export function viewport(width, height, dpr) {
  if (![width, height, dpr].every(finite) || width < 1 || height < 1 || dpr <= 0) return null;
  const scale = Math.min(1.6, dpr, Math.sqrt(PIXEL_BUDGET / (width * height)), 1440 / width, 1050 / height);
  return [Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale))];
}
