import { iceObservationGLSL } from './ice-observation.js';

export const tethysObservationUniforms = () => ({ uIceMode: { value: 0 } });
export const TETHYS_OBSERVATION_GLSL = iceObservationGLSL;
export const tethysObservationSource = 'https://www.jpl.nasa.gov/images/pia10582-icy-crown-on-tethys/';
export const tethysEvidenceNote = '外盆与冰山环参考卡西尼，细节为推演';
export const tethysObservationNotes = Object.freeze([
  '土卫三',
  '在浅盆地里寻找冰山环',
  '反转光照，区分外壁阶地和内圈冰山',
  '比较亮度，别把亮处认作地势更高',
]);
