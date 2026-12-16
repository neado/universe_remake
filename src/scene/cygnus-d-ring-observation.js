// Only the selected fictional Cygnus d orbital stage owns this assay.
// Do not replace its ring optics or add a second astronomical light source.
const CYGNUS_D = 'cygnus-d';
const installed = new WeakMap();
const ringRayUniform = 'uCygnusDPlanetShadow';
const declaration = `uniform float ${ringRayUniform};\n`;
const diskMarker = 'vec3 toCam = cameraPosition - vWorldPos;';
const particleMarker = 'vec3 col = vTone * (0.04 + 0.96 * ndl * shadow);';

export const CYGNUS_D_SHADOW_SOURCES = Object.freeze([
  Object.freeze(['行星投环', 'https://science.nasa.gov/photojournal/shadow-and-ringshine/']),
  Object.freeze(['星环投云', 'https://science.nasa.gov/photojournal/rings-and-shadows/']),
]);

export const CYGNUS_D_SHADOW_MODES = Object.freeze([
  Object.freeze({ label: '原景', planet: true, ring: true, color: '#dceafb',
    note: '找环盘上的暗弧，以及云顶上的暗纹。' }),
  Object.freeze({ label: '行星投环', planet: true, ring: false, color: '#f1d3a2',
    note: '只留行星遮光：暗区落在环盘上。' }),
  Object.freeze({ label: '星环投云', planet: false, ring: true, color: '#9ce5eb',
    note: '只留星环遮光：暗纹落在云顶上。' }),
  Object.freeze({ label: '关闭投影', planet: false, ring: false, color: '#c9c0f6',
    note: '暂时关闭两种投影；环带间隙和行星夜面仍在。' }),
]);

export const CYGNUS_D_SHADOW_BOUNDARY = 'Cygnus d 是虚构行星。卡西尼的土星影像只作几何类比；环纹、亮度和单一光源均为游戏示意。';

function directShadowCode(material, marker, shade) {
  const source = material?.fragmentShader;
  if (!material?.uniforms || typeof source !== 'string' || marker === ''
      || source.split(marker).length !== 2
      || Object.hasOwn(material.uniforms, ringRayUniform)) return null;
  // The scene's own shader computes the physical proxy. Only bypass its
  // occlusion factor; keep ring gaps, cloud bands, terminator and glint math.
  return declaration + source.replace(marker,
    `if (${ringRayUniform} < 0.5) ${shade} = 1.0;\n        ${marker}`);
}

export function installCygnusDRingObservation(body, primary, rings) {
  if (body?.id !== CYGNUS_D || body.kind !== 'gas-giant' || !body.hasRing
      || body.isMoon || body.isStar || body.procedural
      || (body.systemId != null && body.systemId !== 'cygnus-binary')
      || primary?.name !== 'grand-orbit-primary:' + CYGNUS_D
      || rings?.name !== 'grand-orbit-saturn-rings' || rings.parent !== primary) return null;
  if (installed.has(primary)) return installed.get(primary);

  const globe = primary.material?.uniforms;
  const ringDepth = globe?.uRingDepth;
  const nominalDepth = ringDepth?.value;
  if (globe?.uType?.value !== 4 || !(globe.uRingSpan?.value?.y > 0)
      || !Number.isFinite(nominalDepth) || nominalDepth <= 0) return null;
  const disk = rings.children.find(child => child.name === 'SaturnRingDisk')?.material;
  const particles = rings.children.find(child => child.name === 'SaturnRingParticlesLOD')?.material;
  if (disk?.defines?.SATURN_MAIN_RINGS !== undefined
      || !disk?.uniforms?.uPlanetCenter || !particles?.uniforms?.uPlanetCenter
      || !disk.fragmentShader?.includes('float shadowFactor = 1.0;')
      || !particles.fragmentShader?.includes('float shadow = 1.0;')) return null;

  // Validate both receiving surfaces prior to changing either. The two
  // materials are stage-owned; Saturn and all neighboring bodies are left alone.
  const diskShader = directShadowCode(disk, diskMarker, 'shadowFactor');
  const particleShader = directShadowCode(particles, particleMarker, 'shadow');
  if (!diskShader || !particleShader) return null;
  const planetShadow = { value: 1 };
  for (const [material, fragmentShader] of [[disk, diskShader], [particles, particleShader]]) {
    material.uniforms[ringRayUniform] = planetShadow;
    material.fragmentShader = fragmentShader;
    material.needsUpdate = true;
  }
  const controller = Object.freeze({
    setMode(index) {
      if (!Number.isInteger(index) || !CYGNUS_D_SHADOW_MODES[index]) return false;
      const mode = CYGNUS_D_SHADOW_MODES[index];
      planetShadow.value = mode.planet ? 1 : 0;
      ringDepth.value = mode.ring ? nominalDepth : 0;
      return true;
    },
  });
  installed.set(primary, controller);
  return controller;
}

export function getCygnusDRingObservation(primary) {
  return installed.get(primary) ?? null;
}
