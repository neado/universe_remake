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

export const SOURCES=Object.freeze({
  cliffs:'https://science.nasa.gov/photojournal/highest-resolution-view-of-dione/',
  rings:'https://science.nasa.gov/resource/slicing-through-dione/',
  crossing:'https://science.nasa.gov/missions/hubble/hubble-views-saturn-ring-plane-crossing/',
  basin:'https://science.nasa.gov/resource/pwyll-crater-on-europa/',
});
export const VIEWS = Object.freeze([
  makeView('approach', '01 · 接近', '先认出断崖带', '亮台地与冷暗槽沿同一方向延伸，区分冰壳地形和母星环。母星及卫星大小未按实际比例。', [0.28,-0.04,.70,.06,.10,-.66,.55,.59], '01 / WIDE · 全貌'),
  makeView('plane', '02 · 环面', '环从扁椭圆收成细线', '相对环面为 0° 时，环几乎只剩一条细线。改变夹角看近侧翻转；只演示投影，不是环厚测量。', [.70,-.42,.31,-.13,.04,-.70,.54,.44], '02 / RING PLANE · 侧视'),
  makeView('scarp', '03 · 断崖', '斜光照亮层层冰崖', '亮壁、暗槽和中间台阶属于同一组折脊。卡西尼在土卫四看见的是亮冰崖，并非发光裂纹。', [.29,-.40,1.16,-.10,.04,-.58,.78,.19], '03 / SCARPS · 低角斜光'),
  makeView('basin', '04 · 撞击盆地', '撞击盆地与破碎环壁', '沿破碎的亮环向内，可辨认台阶和盆底；铜棕是美术色，仅类比木卫二 Pwyll 的射纹，不表示探测到铜。', [-.13,-.02,.88,.57,.31,-.79,.33,.55], '04 / BASIN · 撞击地貌'),
  makeView('eclipse', '05 · 掩光', '穿过环缝的光', '拖动路径，观察金圈内的模拟透光率。在低谷处切换无环对照，分辨冰槽和星环。', [.20,.02,.65,.07,.05,-.66,.51,.58], '05 / OCCULTATION · 前景掩星'),
]);
export const NOTUS_RING_LIMIT=18;
export const NOTUS_RING_DEFAULT=1.2;
export const NOTUS_TRANSIT_DEFAULT=0.58;
export function viewById(id) {
  return VIEWS.find((view) => view.id === id) ?? null;
}

export function isNotusRoute(route) {
  return route === ROUTE;
}

export function createObserverState(initialView = 'approach') {
  if (!viewById(initialView)) throw new RangeError('unknown Notus view');
  return Object.freeze({ id: initialView, longitude: 0, latitude: 0, exposure: 1, guides: true, reference: false, ringDeg: NOTUS_RING_DEFAULT, transit: NOTUS_TRANSIT_DEFAULT });
}

const clamp = (number, lo, hi) => Math.max(lo, Math.min(hi, number));
const finite = (number) => typeof number === 'number' && Number.isFinite(number);

export function stepState(state, action) {
  switch (action?.type) {
    case 'view': return viewById(action.id)
      ? Object.freeze({ ...state, id: action.id, reference: false, longitude: 0, latitude: 0 }) : state;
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
    case 'plane': return state.id==='plane'&&finite(action.value)
      ? Object.freeze({ ...state, ringDeg: clamp(action.value,-NOTUS_RING_LIMIT,NOTUS_RING_LIMIT) }) : state;
    case 'transit': return state.id==='eclipse'&&finite(action.value)
      ? Object.freeze({ ...state, transit: clamp(action.value,0,1) }) : state;
    case 'reference': return state.id === 'eclipse'
      ? Object.freeze({ ...state, reference: !state.reference }) : state;
    case 'guides': return Object.freeze({ ...state, guides: !state.guides });
    case 'reset': return createObserverState(state.id);
    default: return state;
  }
}
