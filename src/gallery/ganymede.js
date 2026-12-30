import { createSolarGanymedeGlobe, ganymedeAtlasSize } from '../celestial-observers/sol-moons/ganymede-globe.mjs';
import { enableGalileanGuide } from '../scene/galilean-observation.js';
import { galileanView } from './galilean-view.js';

// Model longitudes and latitudes point to features of the seeded atlas only.
const sites = [
  ['全球', -135, 4, 1],
  ['亮纹沟槽', -125, 40, 2.6],
  ['古老暗地', -120, -15, 2.6],
  ['射纹撞击坑', -166, -38, 3.6],
  ['明暗交界', -120, 10, 2.8],
];

// Same north-first convention as dirToEquirect(). Average a small neighbourhood
// so the label follows the terrain under the camera, not a single noisy pixel.
function terrainAt(p, { width, height, data }) {
  const lon = Math.abs(p.x) + Math.abs(p.z) > 1e-5 ? Math.atan2(p.x, p.z) : 0;
  const x = Math.floor((.5 + lon / (2 * Math.PI)) * width);
  const y = Math.floor((.5 - Math.asin(Math.max(-1, Math.min(1, p.y))) / Math.PI) * height);
  let brightness = 0, rays = 0;
  for (let j = -8; j <= 8; j++) {
    const row = Math.max(0, Math.min(height - 1, y + j)) * width;
    for (let i = -8; i <= 8; i++) {
      const offset = 4 * (row + (x + i + width) % width);
      brightness += data[offset];
      rays += data[offset + 1];
    }
  }
  const scale = 255 * 17 * 17;
  if (rays > .22 * scale) return '射纹撞击坑';
  if (brightness > .67 * scale) return '亮纹沟槽';
  if (brightness < .27 * scale) return '古老暗地';
  return '明暗交界';
}

export async function createGalleryGanymede(THREE, radius) {
  const mesh = enableGalileanGuide('ganymede', createSolarGanymedeGlobe(THREE, radius));
  const { uHasAtlas, uReliefTex, uFeatureTex } = mesh.material.uniforms;
  return galileanView(THREE, mesh, radius, {
    sites, exposure: 1.18, museum: [-.48, .34, .81],
    atlasReady() {
      const relief = uReliefTex.value?.image;
      const features = uFeatureTex.value?.image;
      return uHasAtlas.value === 1
        && relief?.width === ganymedeAtlasSize.width && relief.height === ganymedeAtlasSize.height
        && features?.width === relief.width && features.height === relief.height
        && features.data?.length === 4 * relief.width * relief.height
        && relief.data?.length === features.data.length && relief !== features;
    },
    describe: p => terrainAt(p, uFeatureTex.value.image),
  });
}
