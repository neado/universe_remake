import * as THREE from 'three';
import { createNasaSurfaceMaterial } from '../../scene/planetary-surfaces-nasa.js';

export const target = Object.freeze({
  id: 'vegad-ii', alias: 'Vega-D2', route: 'atlas-orbit:vegad-ii',
  system: 'vega', parent: 'vega-d', status: 'fictional',
  realRadiusKm: null, gravityG: null, temperatureK: null,
});

// Directions are body-fixed. All distances below are dimensionless fractions
// of the unit sphere. No real radius, gravity, atmosphere or age is inferred.
export function direction(lon, lat) {
  const x = (lon * Math.PI) / 180;
  const y = (lat * Math.PI) / 180;
  return new THREE.Vector3(Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y));
}

/** Plug into satelliteMesh only for this body. The host supplies uLight
 * in world coordinates and owns normal mesh disposal. No global listeners. */
export function makeVegaD2Globe(radius) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('radius must be positive');
  // 升级至 V3.1 NASA 冰卫耦合演化规范：冷冰湖蓝瓷壳 × 深钢青摆线双脊与破碎混沌原（保留光学/高程假色切换）
  const material = createNasaSurfaceMaterial(THREE, {
    standard: 'nasa-icy-cryotectonics',
    seed: 0x56454732,
    physics: {
      radiusKm: 1620,
      gravityG: 0.15,
      ageGyr: 0.28,
      atmospherePressure: 0.0,
      tectonicActivity: 0.32,
      tidalHeating: 0.84,
      resurfacingRate: 0.76,
      starSpectralClass: 'A',
      reliefMultiplier: 0.58,
    },
    palette: {
      iceClean: '#d4ecff',
      iceSalt: '#86acc4',
      mineralTint: '#446884',
      mareDark: '#1c3248',
    },
    extraUniforms: {
      uTint: { value: new THREE.Color(0x8ea4b8) },
      uEyelet: { value: direction(-27, 22) },
      uOld: { value: direction(122, -20) },
    },
  });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 88), material);
  globe.name = 'vegad-ii:double-sulcus';
  globe.userData.target = target.id;
  globe.userData.nativeTrueFormGlobe = true;
  globe.userData.airless = true;
  globe.userData.galleryModes = {
    label: '地貌视图',
    options: [
      { id: '0', label: '光学冰壳' },
      { id: '1', label: '高程假色' },
    ],
    current: '0',
    set(id) {
      material.uniforms.uRelief.value = Number(id);
      this.current = id;
    },
  };
  return globe;
}
