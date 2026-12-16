// Direct near orbit, source-anchored observation of the existing surfaces.
import { Quaternion, Vector3 } from 'three';
import { iceObservationGLSL } from './ice-observation.js';
import { IO_PELE, IO_PILLAN, ioDirection } from './io-natural-surface.js';

export const innerGalileanNotes = Object.freeze({
  io: ['木卫一', '寻找硫质沉积和火山流场', '比较火山口与流场边缘的坡向', '较红的沉积环并不代表正在发热',
    '橙圈 Pele，金圈 Pillan；是位置与热源示意，不是实测温度或实时喷发'],
  europa: ['木卫二', '比较长线状构造和较斑驳的混沌地形', '反转光照，比较沟脊的坡向', '找出不随阴影消失的色带；不凭颜色判定物质'],
});

export const ioThermalChannel = ['热源', '对准 Pele 与 Pillan 的程序热源，不是热像或实时温度', '#ffc28c'];

const pele = new Vector3(...ioDirection(IO_PELE));
const pillan = new Vector3(...ioDirection(IO_PILLAN));
const sites = pele.clone().add(pillan).normalize();
const nearOrbitFocus = new Vector3(.03, 1, .37).normalize();
const glVec = p => 'vec3(' + p.toArray().map(n=>n.toFixed(8)).join(',') + ')';

const thermalGLSL = /* glsl */ `
  // Display markers are wider than the actual modeled emitting regions and
  // remain legible when a source is subpixel. They are not isotherms.
  float ioThermalMark(vec3 p, vec3 site) {
    float d = length(p - site);
    float px = max(.0027, 1.10 * length(fwidth(p)));
    return 1. - smoothstep(0., px, abs(d - .022));
  }
  vec3 ioThermalGuide(vec3 p, vec3 albedo, float gaze, float heat) {
    float limb = smoothstep(.015,.24,gaze);
    float grey = .022 + .14 * dot(max(albedo,0.),vec3(.2126,.7152,.0722));
    float peleRing = ioThermalMark(p,${glVec(pele)});
    float pillanRing = ioThermalMark(p,${glVec(pillan)});
    return vec3(grey) * (.33 + .67*limb)
      + limb * (vec3(1.46,.20,.029)*peleRing + vec3(.91,.63,.095)*pillanRing
                + vec3(1.50,.56,.14)*sqrt(clamp(heat,0.,1.)));
  }
`;

function focusThermalGlobe(globe) {
  let oldPose, oldPlume;
  const shift = new Quaternion(), from = new Vector3();
  const plume = globe.getObjectByName('io-pele-ballistic-canopy');
  return mode => {
    if (mode === 4 && !oldPose) {
      // Rotate the original globe, not the camera, solar vector or orbit.
      // Stored pose is restored on every departure from this guide.
      oldPose = globe.quaternion.clone();
      from.copy(sites).applyQuaternion(oldPose);
      globe.quaternion.premultiply(shift.setFromUnitVectors(from,nearOrbitFocus));
      if (plume) {
        oldPlume = plume.visible;
        plume.visible = false;
      }
    } else if (mode !== 4 && oldPose) {
      globe.quaternion.copy(oldPose);
      oldPose = undefined;
      if (plume) plume.visible = oldPlume;
    }
  };
}

export function enableInnerGalileanGuide(id, globe) {
  if (id !== 'io' && id !== 'europa') return globe;
  const { material } = globe;
  const source = material.fragmentShader;
  const isIo = id === 'io';
  if (isIo && !source.includes('#define IO_NATURAL_SURFACE')) return globe;
  const frame = 'iceObservation(color, albedo, baseN, n, dot(baseN, normalize(vEye)))';
  const finish = isIo
    ? 'if (uIceMode == 4) color = ioThermalGuide(p, albedo, dot(baseN, normalize(vEye)), ioHeat);\n'
      + 'else if (uIceMode != 0) color = ' + frame + ';'
    : 'if (uIceMode != 0) color = ' + frame + ';';
  const startMarker = '// @atlas-galilean-shader', endMarker = '// @atlas-galilean-finish';
  if (!source.includes(startMarker) || !source.includes(endMarker)) {
    throw new Error('Missing inner Galilean orbital shading extension point');
  }
  material.fragmentShader = source
    .replace(startMarker, iceObservationGLSL + (isIo ? thermalGLSL : ''))
    .replace(endMarker, finish);
  material.uniforms.uIceMode = { value: 0 };
  globe.userData.innerGalileanGuide = id;
  if (isIo) globe.userData.setInnerGalileanMode = focusThermalGlobe(globe);
  return globe;
}
