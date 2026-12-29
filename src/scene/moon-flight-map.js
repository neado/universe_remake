import { moonAtlasBase64, moonAtlasHeight, moonAtlasWidth } from './moon-flight-atlas.generated.js';
import { MOON_MEAN_RADIUS_KM } from './lunar-observer.js';

const texelMetres = Math.PI * 1000 * MOON_MEAN_RADIUS_KM / moonAtlasHeight;
let map;
let users = 0;

// Keep a single GPU texture while the chart, preview and descent overlap.
// The last material releases it, including an aborted orbit preview.
export function attachMoonFlightMap(THREE, material) {
  if (!map) {
    const bytes = Uint8Array.from(atob(moonAtlasBase64), c => c.charCodeAt(0));
    if (bytes.length !== moonAtlasWidth * moonAtlasHeight * 2) throw new Error('Invalid lunar flight atlas');
    map = new THREE.DataTexture(bytes, moonAtlasWidth, moonAtlasHeight, THREE.RGFormat);
    map.name = 'Moon Kit / flight luminance and relief';
    map.userData.shared = true;
    map.colorSpace = THREE.NoColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.ClampToEdgeWrapping;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
  }
  material.uniforms.uMoonMap = { value: map };
  users++;
  function release() {
    material.removeEventListener('dispose', release);
    if (--users === 0) {
      map.dispose();
      map = null;
    }
  }
  material.addEventListener('dispose', release);
}

// Moon-fixed +Z = 0° longitude, +X = 90° E, +Y = north. The north-first
// data texture is not flipped. R is sRGB grey, G encodes (metres/80 + 128).
// Evaluate derivatives in metres along the sphere, independent of illumination.
export const moonMapGLSL = /* glsl */ `
uniform sampler2D uMoonMap;
float moonBase(vec3 p, float angularFootprint, out vec3 gradient) {
  float parallel = length(p.xz);
  float lon = parallel > .000001 ? atan(p.x,p.z) : 0.;
  vec2 uv = vec2(.5 + lon * .159154943092, .5 - atan(p.y,parallel) * .318309886184);
  float lod = clamp(log2(max(1.,angularFootprint * ${(moonAtlasHeight / Math.PI).toFixed(7)})),0.,7.);
  float stride = exp2(lod);
  vec2 stepUV = stride / vec2(${moonAtlasWidth.toFixed(1)}, ${moonAtlasHeight.toFixed(1)});
  vec2 dx = vec2(stepUV.x,0.);
  vec2 dy = vec2(0.,stepUV.y);
  float east = textureLod(uMoonMap,uv+dx,lod).g - textureLod(uMoonMap,uv-dx,lod).g;
  float north = textureLod(uMoonMap,uv-dy,lod).g - textureLod(uMoonMap,uv+dy,lod).g;
  vec3 e = vec3(cos(lon),0.,-sin(lon));
  float cap = smoothstep(0.,stepUV.y * 3.14159265,parallel);
  gradient = (east * e / max(parallel,.04) + north * cross(p,e))
    * (cap * 255. * 80. / (2. * ${texelMetres.toFixed(4)} * stride));
  float grey = textureLod(uMoonMap,uv,lod).r;
  if (cap < 1.) grey = mix(textureLod(uMoonMap,vec2(.5,uv.y),lod).r,grey,cap);
  return grey;
}
`;
