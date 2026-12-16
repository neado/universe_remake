import { iceObservationGLSL } from './ice-observation.js';

export const lunarObservationNotes = Object.freeze([
  '月球',
  '月海是较暗的玄武岩平原，不是水；坑位与颜色为程序示意。',
  '反转斜光，坑缘的明暗会互换；这是模型地形，不是月面实测。',
  '暗纹在去除阴影后仍可见，表示模型反照率差异，并非矿物测绘。',
]);

export const lunarObservationSource =
  'https://science.nasa.gov/moon/viewing-tips/';

// Only called for the canonical direct lunar near-orbit route. Reuse the
// existing filtered craters and procedural maria/roughness. Mode zero
// takes the original output branch; no changes to illumination geometry,
// drive cameras, the Moon's Earth companion, or the lower approach mesh.
export function enableLunarOrbitGuide(globe) {
  const material = globe?.material;
  if (!material?.uniforms?.uLunar?.value) return globe;
  if (globe.userData.lunarOrbitGuide) return globe;
  const start = '// @atlas-galilean-shader', finish = '// @atlas-galilean-finish';
  const source = material.fragmentShader;
  if (!source?.includes(start) || !source.includes(finish) || material.uniforms.uIceMode) {
    throw new Error('Missing or already claimed lunar orbital shading extension point');
  }
  material.fragmentShader = source.replace(start, iceObservationGLSL).replace(finish,
    'if (uIceMode != 0) color = iceObservation(color, albedo, baseN, n, dot(baseN, normalize(vEye)));');
  material.uniforms.uIceMode = { value: 0 };
  globe.userData.lunarOrbitGuide = true;
  return globe;
}
