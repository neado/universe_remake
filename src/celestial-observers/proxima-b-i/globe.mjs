import { CEN_MOON_GLSL, CEN_MOON_ID, isCenMoon } from './model.mjs';

export { isCenMoon };

const vertexShader = /* glsl */ `
varying vec3 cmLocal;
varying vec3 cmWorld;
varying vec3 cmNormal;
void main() {
  cmLocal = normalize(position);
  vec4 wp = modelMatrix * vec4(position, 1.);
  cmWorld = wp.xyz;
  cmNormal = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uLight;
uniform vec3 uParentLightDir;
uniform float uParentLight;
varying vec3 cmLocal;
varying vec3 cmWorld;
varying vec3 cmNormal;
${CEN_MOON_GLSL}
void main() {
  vec3 c=cmShade(normalize(cmLocal),normalize(cmNormal),normalize(uLight),
    normalize(cameraPosition-cmWorld),normalize(uParentLightDir),uParentLight);
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function usableDirection(direction) {
  const lengthSq = direction?.isVector3 ? direction.lengthSq() : 0;
  return Number.isFinite(lengthSq) && lengthSq > 1e-10;
}

// Use only for the already-identified physical target. Owns one mesh and no
// global resources; caller disposes geometry/material with the existing stage.
export function createCenMoonGlobe(THREE, radius, { lightingDirection } = {}) {
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Cen-Moon radius must be positive');
  const light = usableDirection(lightingDirection)
    ? lightingDirection.clone().normalize() : new THREE.Vector3(-.68,.48,.55).normalize();
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 112, 72),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: {
      uLight:{value:light},
      uParentLightDir:{value:new THREE.Vector3(0,0,1)},
      uParentLight:{value:0}
    } })
  );
  mesh.name = 'cen-moon-i-globe';
  mesh.userData.celestialObserverId = CEN_MOON_ID;
  mesh.userData.airless = true;
  return mesh;
}

// Optional illustration, not a measured flux. Direction must be moon → planet
// in world space; no planet direction means no secondary light.
export function updateCenMoonParentLight(globe, direction, strength = 0) {
  if (globe?.userData?.celestialObserverId !== CEN_MOON_ID) return false;
  const {uParentLightDir,uParentLight} = globe.material.uniforms;
  if (!usableDirection(direction) || !Number.isFinite(strength)) {
    uParentLight.value = 0;
  } else {
    uParentLightDir.value.copy(direction).normalize();
    uParentLight.value = Math.max(0, Math.min(.15,strength));
  }
  return true;
}
