// Fictional Atlas moon. Galileo's Europa data motivate form, not scale or chemistry.
import { createNasaSurfaceMaterial } from '../../scene/planetary-surfaces-nasa.js';

export const M2_ID = 'ctitan-ii', M2_SYSTEM = 'crab-nebula', M2_MOTHER = 'crab-titan';
export const M2_MODES = Object.freeze(['west', 'east', 'albedo']);
export const M2_LIGHTS = Object.freeze({
  west: Object.freeze([-0.89, 0.33, 0.30]),
  east: Object.freeze([0.89, -0.11, 0.31]),
  albedo: Object.freeze([0, 0, 1]),
});
export function resolveNebulaM2Mother(system, target) {
  const body = target?.body ?? target;
  if (system?.id !== M2_SYSTEM || system.procedural || body?.id !== M2_ID
    || (target?.id != null && target.id !== M2_ID) || target?.isMoon !== true
    || target?.isStar || body?.isStar || target.procedural || body.procedural
    || ![target.systemId, body.systemId].every((x) => x == null || x === M2_SYSTEM)
    || (target.parentId ?? body.parentId) !== M2_MOTHER
    || ![target.parentId, body.parentId].every((x) => x == null || x === M2_MOTHER)) return null;
  const host = system.planets?.find((p) => p.id === M2_MOTHER);
  return host?.moons?.some((m) => m.id === M2_ID) ? host : null;
}
export function createNebulaM2Globe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Nebula M2 radius');
  const light = new THREE.Vector3(...M2_LIGHTS.west).normalize();
  // 接入 NASA 冰卫耦合演化规范：短长错落摆线裂带 + 元素前后半球差 + 混沌地表修复抹除旧纹 + 浅多环冰坑 + 阳光升华梯度
  const material = createNasaSurfaceMaterial(THREE, {
    standard: 'nasa-icy-cryotectonics',
    seed: 0x4d32c7ab,
    physics: {
      radiusKm: 1560,
      gravityG: 0.14,
      ageGyr: 0.18,
      atmospherePressure: 0.0,
      tectonicActivity: 0.24,
      tidalHeating: 0.86,
      resurfacingRate: 0.78,
      starSpectralClass: 'SNR',
      chemistry: { waterIce: 0.88, hydratedSalts: 0.45, sulfur: 0.26 },
      reliefMultiplier: 0.55,
    },
    palette: {
      iceClean: '#dceeff',
      iceSalt: '#be8a64',
      mineralTint: '#8e4a2c',
      mareDark: '#3f2116',
    },
    lightVec: light,
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 88), material);
  globe.name = 'ctitan-ii-nebula-m2';
  globe.userData.nebulaM2 = true;
  globe.userData.nativeTrueFormGlobe = true;
  globe.userData.setNebulaM2 = (mode) => {
    if (!M2_MODES.includes(mode)) return false;
    light.fromArray(M2_LIGHTS[mode]).normalize();
    material.uniforms.uAlbedo.value = mode === 'albedo' ? 1 : 0;
    return true;
  };
  globe.userData.galleryModes = {
    label: '冰原光照对照',
    options: [
      { id: 'west', label: '西斜光（自然）' },
      { id: 'east', label: '东侧反照' },
      { id: 'albedo', label: '纯净反照率' },
    ],
    current: 'west',
    set(id) {
      globe.userData.setNebulaM2(id);
      this.current = id;
    },
  };
  return globe;
}
export function frameNebulaM2(THREE,stage,{originX,originZ,aspect}) {
 if(!stage?.primary?.userData.nebulaM2)return false;
 const R=stage.scale.radius,p=stage.primary;
 const home=stage.group.getObjectByName('grand-orbit-parent:'+M2_MOTHER);
 if(!home)return false;
 p.position.set(originX+.26*R,-.16*R,originZ-2.31*R);
 p.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-.11,.15,.977).normalize());
 const range=R*22.8;
 stage.frameParent=ratio=>{
  const wide=THREE.MathUtils.smoothstep(ratio,.46,1.6), bearing=.16+wide*.43,el=.24+wide*.03,dist=range*Math.cos(el);
  home.position.set(originX-Math.sin(bearing)*dist,Math.sin(el)*range,originZ-Math.cos(bearing)*dist);
 };
 stage.frameParent(aspect);
 stage.nebulaM2Lens={near:false};
 return true;
}
export function nebulaM2Fov(stage,first,aspect) {
 if(!stage?.nebulaM2Lens)return null;
 if(stage.nebulaM2Lens.near)return aspect<.70?60:(first?44:47);
 return aspect<.70?83:null;
}
