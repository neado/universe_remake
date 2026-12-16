import { iceObservationGLSL } from './ice-observation.js';
import { milonRelief } from './iapetus-milon.js';

export const iapetusObservationNotes = Object.freeze([
  '土卫八',
  '暗色的卡西尼区不等于夜面',
  '反转掠光，辨认米隆坑缘',
  '水冰热迁移可能加大反差；这里不模拟迁移',
]);
export const iapetusEvidenceNote = '明暗分区参考卡西尼，边界和坑壁为推演';
export const iapetusObservationSource = 'https://science.nasa.gov/photojournal/global-view-of-iapetus-dichotomy/';
export const IAPETUS_OBSERVATION_GLSL = iceObservationGLSL;
export const IAPETUS_OBSERVATION_BRANCH = '\n        if (uIceMode != 0) color = iceObservation(color, albedo, baseN, n, dot(baseN, normalize(vEye)));';

// The canonical direct stage is the only caller. The Milon term is a
// second, material-level guard, so the generic moon, an identically named
// object or the approach globe cannot gain this analysis shader.
export function enableIapetusObservation(globe) {
  const material = globe?.material;
  const source = material?.fragmentShader;
  if (material?.uniforms?.uKind?.value !== 7 || !source?.includes(milonRelief) || globe.userData.iapetusOrbitGuide) return globe;
  const start = '// @atlas-galilean-shader';
  const finish = '// @atlas-galilean-finish';
  if (source.split(start).length !== 2 || source.split(finish).length !== 2 || material.uniforms.uIceMode) {
    throw new Error('Missing or already claimed Iapetus orbital shading extension point');
  }
  material.fragmentShader = source
    .replace(start, start + IAPETUS_OBSERVATION_GLSL)
    .replace(finish, finish + IAPETUS_OBSERVATION_BRANCH);
  material.uniforms.uIceMode = { value: 0 };
  globe.userData.iapetusOrbitGuide = true;
  return globe;
}
