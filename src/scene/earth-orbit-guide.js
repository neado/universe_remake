// Natural Earth layers, extracted from the existing procedural near-orbit
// shader. The Q station is a separate game object and is never touched.
import { SOLAR_BODIES } from '../world-data.js';

const earth = SOLAR_BODIES.find(body => body.id === 'earth');
const catalogFields = ['name', 'material', 'radius', 'realRadiusKm', 'color'];
export function isEarthObservationTarget(raw, state = {}) {
  const body = raw?.body ?? raw;
  const sources = [raw?.systemId, body?.systemId, state.systemSpec?.id];
  if (body?.id !== 'earth' || (raw?.id != null && raw.id !== body.id)
      || [raw?.isMoon, body.isMoon, raw?.isStar, body.isStar, raw?.procedural,
          body.procedural, raw?.parentId, body.parentId, state.procedural,
          state.systemSpec?.procedural].some(Boolean)
      || state.scaleId === 7 || sources.some(id => id != null && id !== 'sol')) return false;
  return body === earth || sources.includes('sol') && catalogFields.every(key => body[key] === earth[key]);
}

const earthGuideGLSL = /* glsl */ `
  uniform int uEarthObservation;
  vec3 atlasEarthGround;
  float atlasEarthCloud;
  vec3 atlasEarthLayer(float gaze) {
    float limb = .35 + .65 * smoothstep(.025,.46,gaze);
    if (uEarthObservation == 1) return atlasEarthGround * limb;
    if (uEarthObservation == 2) {
      float cloud = smoothstep(.018,.57,atlasEarthCloud);
      return mix(vec3(.012,.020,.032),vec3(.67,.76,.88),cloud) * limb;
    }
    // The existing external Rayleigh shell remains for this view. Dim
    // only the surface, not its silhouette or the day/night geometry.
    return vec3(.008,.013,.022) * limb;
  }
`;

export function enableEarthObservation(primary, raw, state = {}) {
  if (!isEarthObservationTarget(raw,state) || !primary?.isMesh || primary.userData.earthObservation) return primary;
  const clouds = primary.getObjectByName('grand-orbit-clouds');
  const atmosphere = primary.getObjectByName('grand-orbit-atmosphere');
  const { material } = primary;
  const baseline = material?.fragmentShader;
  const appearance = 'const int uAppearance = 4;';
  if (!clouds || !atmosphere || !material?.isShaderMaterial || !baseline?.includes(appearance)) return primary;

  // Extension points are matched to the original shader's actual local
  // inputs; don't sample a second cloud simulation or fetch an image.
  const blocks = [
    [appearance, appearance + '\n' + earthGuideGLSL],
    ['float cloudShadowOcc = 0.0;', /* glsl */ `
          if (uEarthObservation != 0) {
            atlasEarthGround = mix(mix(ocean, ground, land),vec3(.75,.81,.88),snow);
            atlasEarthCloud = cloudCover;
          }
          float cloudShadowOcc = 0.0;`],
    ['gl_FragColor = vec4(lit, 1.0);', /* glsl */ `
        if (uEarthObservation != 0) lit = atlasEarthLayer(max(0.,dot(baseN,normalize(vEye))));
        gl_FragColor = vec4(lit, 1.0);`],
  ];
  let shader = baseline;
  for (const [loc,replacement] of blocks) {
    const first = shader.indexOf(loc);
    // A future shader refactor may remove or duplicate a hook. Keep the
    // original globe if that happens; the direct-stage test will flag it.
    if (first < 0 || first !== shader.lastIndexOf(loc)) return primary;
    shader = shader.replace(loc,replacement);
  }
  const mode = { value: 0 };
  let initial;
  function select(next) {
    if (!Number.isInteger(next) || next < 0 || next > 3 || mode.value === next) return false;
    if (next) {
      initial ??= { clouds: clouds.visible, atmosphere: atmosphere.visible };
      clouds.visible = false;  // the in-shader cloud field is the comparison input
      atmosphere.visible = next === 3 && initial.atmosphere;
    } else if (initial) {
      clouds.visible = initial.clouds;
      atmosphere.visible = initial.atmosphere;
      initial = undefined;
    }
    mode.value = next;
    return true;
  }
  material.fragmentShader = shader;
  material.uniforms.uEarthObservation = mode;
  primary.userData.earthObservation = Object.freeze({ mode, select });
  return primary;
}
