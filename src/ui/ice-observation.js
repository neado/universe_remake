// No route-name inference: only direct orbital meshes with the dedicated
// comparison shader qualify, never a generated namesake or a companion.
import { galileanGuideNotes, galileanGuideChannel } from '../scene/galilean-observation.js';

import { innerGalileanNotes, ioThermalChannel } from '../scene/inner-galilean-observation.js';

import { lunarObservationNotes } from '../scene/lunar-orbit-guide.js';

import { tethysObservationNotes, tethysEvidenceNote } from '../scene/tethys-observation.js';

import { mimasObservationNotes, mimasObservationBoundary } from '../scene/mimas-orbit-guide.js';

import { iapetusObservationNotes, iapetusEvidenceNote } from '../scene/iapetus-observation.js';

const fieldNotes = {
  iapetus: iapetusObservationNotes,
  mimas: mimasObservationNotes,
  tethys: tethysObservationNotes,
  moon: lunarObservationNotes,
  ...innerGalileanNotes,
  ...galileanGuideNotes,
  phobos:  ['火卫一', '寻找斯蒂克尼坑与沟槽', '对照坑壁和沟槽的坡向', '比较坑壁和周边的反射差异'],
  deimos:  ['火卫二', '找出一大一小两座撞击坑', '对照坑缘和缓坡', '比较坑内外的明暗'],
  nereid:  ['海卫二', '光谱显示有水冰，坑位为推演', '反转光照，分辨推演的坑缘', '冰斑分布为推演，并非测绘'],
  dione:   ['土卫四', '寻找穿过旧坑的丝状冰崖', '对照断谷两侧的坡向', '找出窄壁上的亮冰'],
  rhea:    ['土卫五', '从亮射纹向内追到撞击坑', '辨认坑缘和中央峰', '追踪向外散开的溅射纹'],
  miranda: ['天卫五', '跟随折纹，向下寻找断崖', '对照沟脊和断崖的坡向', '比较折纹内外的明暗带'],
  ariel:   ['天卫一', '沿断谷寻找交汇处', '谷壁在交汇处中断', '对照谷底和两侧平原'],
  umbriel: ['天卫二', '亮环在坑缘还是坑底？', '找出亮环外侧的坑缘', '亮斑在坑底围成一圈'],
  titania: ['天卫三', '寻找被断谷切开的旧坑', '沿坑缘辨认断开的两处', '对比谷壁和坑底的亮度'],
  oberon:  ['天卫四', '辨认暗色坑底和中央亮峰', '找出坑底隆起的中央峰', '辨认峰旁的暗斑'],
};
const channels = [
  ['日照', '自然光照示意', '#f5d38c'],
  ['左照', '模拟左侧低角度照明，仅显示地形', '#8be6e3'],
  ['右照', '模拟右侧低角度照明，仅显示地形', '#8be6e3'],
  ['反照率', '去除光照，只显示模型反照率', '#cad2ff'],
];
const moonSceneBoundary = Object.freeze({
  ganymede: '明暗地形参考探测器影像，沟槽和坑位由程序模拟',
  callisto: '瓦尔哈拉参考探测器影像，环脊和坑位由程序模拟',
  iapetus: iapetusEvidenceNote,
  mimas: mimasObservationBoundary,
  tethys: tethysEvidenceNote,
  dione: '地貌参考卡西尼影像，细节为推演',
  rhea: '地貌参考卡西尼影像，细节为推演',
  miranda: '地貌参考旅行者 2 号影像，细节为推演',
  ariel: '地貌参考旅行者 2 号影像，细节为推演',
  umbriel: '地貌参考旅行者 2 号影像，细节为推演',
  titania: '地貌参考旅行者 2 号影像，细节为推演',
  oberon: '地貌参考旅行者 2 号影像，细节为推演',
  phobos: '坑与沟槽参考 MRO 影像，地形与颜色为推演',
  deimos: '撞击坑形态参考 MRO 影像，地形与颜色为推演',
});
const panels = new WeakMap();

export function syncIceObservation(app, primary, redraw) {
  const uniform = primary?.material?.uniforms?.uIceMode;
  const previous = panels.get(app);
  if (previous?.uniform === uniform) return;
  if (previous) {
    previous.uniform.value = 0;
    previous.resetMode?.(0);
    previous.panel.remove();
    panels.delete(app);
  }
  if (!uniform) return;
  const data = primary.userData;
  const id = data.iapetusOrbitGuide ? 'iapetus' : data.mimasOrbitGuide ? 'mimas' : data.lunarOrbitGuide ? 'moon' : data.naturalTethysTerrain ? 'tethys' : data.naturalDioneTerrain ? 'dione' : data.naturalRheaTerrain ? 'rhea'
    : data.naturalMirandaTerrain ? 'miranda' : data.naturalNereidTerrain ? 'nereid'
    : data.uranianTerrain ?? data.outerUranianTerrain ?? data.martianRelief ?? data.galileanGuide ?? data.innerGalileanGuide;
  const notes = fieldNotes[id];
  if (!notes) return;

  const doc = app.ownerDocument;
  const panel = doc.createElement('aside');
  panel.className = 'orbit-nebula-controls';
  panel.dataset.iceObservation = id;
  panel.setAttribute('aria-label', notes[0] + '近轨地貌对照');
  const row = doc.createElement('div');
  row.className = 'orbit-nebula-bands';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', '地貌分层示意');
  const variants = data.innerGalileanGuide === 'io' ? [...channels, ioThermalChannel] : data.galileanGuide ? [...channels, galileanGuideChannel] : channels;
  const note = doc.createElement('span');
  note.setAttribute('role', 'status');
  function select(mode) {
    uniform.value = mode;
    data.setInnerGalileanMode?.(mode);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === mode)));
    const layer = mode === 0 ? '日照' : mode === 4 ? variants[4][0] : mode === 3 ? '反照率' : '纯地形';
    note.textContent = notes[0] + ' · ' + layer + '示意｜' + notes[mode === 0 ? 1 : mode === 4 ? 4 : mode === 3 ? 3 : 2]
      + (moonSceneBoundary[id] ? '｜' + moonSceneBoundary[id] : '');
  }
  const buttons = variants.map(([label, hint, color], i) => {
    const button = doc.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.title = hint;
    button.setAttribute('aria-label', label + '：' + hint);
    button.style.setProperty('--signal', color);
    button.addEventListener('click', () => {
      if (panels.get(app)?.panel !== panel || uniform.value === i) return;
      select(i);
      redraw?.();
    });
    row.append(button);
    return button;
  });
  select(0);
  panel.append(row, note);
  app.append(panel);
  panels.set(app, { uniform, panel, resetMode: data.setInnerGalileanMode });
}
