import { makeRelief } from './relief.mjs';

const EOS_ID = 't1e-i';
const EOS_SYSTEM = 'trappist-1';
const EOS_PARENT = 'trappist-1e';
const TAU = Math.PI * 2;
const NATIVE_WIDTH = 1024;

let cachedAssets = null;

function buildEosFieldAssets() {
  if (cachedAssets) return cachedAssets;
  const field = makeRelief(NATIVE_WIDTH);
  const { width: w, height: h, h: heights, east, north, dust } = field;
  const regolith = new Uint8Array(w * h * 4);
  const heightRgba = new Uint8Array(w * h * 4);
  const sl = new Float32Array(w);
  const cl = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    const lon = (i / w - 0.5) * TAU;
    sl[i] = Math.sin(lon);
    cl[i] = Math.cos(lon);
  }
  for (let j = 0; j < h; j++) {
    const lat = (0.5 - j / (h - 1)) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      const e = east[k] * 0.87;
      const n = north[k] * 0.87;
      const invLen = 127.45 / Math.sqrt(1 + e * e + n * n);
      regolith[k * 4] = Math.round(127.5 + invLen * (sl[i] * (cosLat + n * sinLat) - cl[i] * e));
      regolith[k * 4 + 1] = Math.round(127.5 + invLen * (sinLat - n * cosLat));
      regolith[k * 4 + 2] = Math.round(127.5 + invLen * (cl[i] * (cosLat + n * sinLat) + sl[i] * e));
      regolith[k * 4 + 3] = Math.round(Math.max(0, Math.min(255, 127.5 * (1 + dust[k]))));

      // Encode signed radial displacement [-0.08, +0.08] into 16-bit RG for smooth horizon self-shadowing.
      const hNorm = Math.max(0, Math.min(1, (heights[k] + 0.08) / 0.16));
      const q = Math.round(hNorm * 65535);
      heightRgba[k * 4] = (q >> 8) & 255;
      heightRgba[k * 4 + 1] = q & 255;
      heightRgba[k * 4 + 2] = 0;
      heightRgba[k * 4 + 3] = 255;
    }
  }

  // Displaced sphere mesh (256 x 128 quads) matching terrain.mjs landmark silhouette.
  const nx = w / 4;
  const ny = h / 4;
  const positions = new Float32Array((nx + 1) * (ny + 1) * 3);
  const uvs = new Float32Array((nx + 1) * (ny + 1) * 2);
  const indices = new Uint32Array(nx * ny * 6);
  for (let j = 0; j <= ny; j++) {
    const lat = (0.5 - j / ny) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const y = Math.min(j * 4, h - 1);
    for (let i = 0; i <= nx; i++) {
      const x = (i * 4) % w;
      const a = j * (nx + 1) + i;
      const r = 1 + heights[y * w + x];
      positions[a * 3] = sl[x] * cosLat * r;
      positions[a * 3 + 1] = sinLat * r;
      positions[a * 3 + 2] = cl[x] * cosLat * r;
      uvs[a * 2] = (i * 4 + 0.5) / w;
      uvs[a * 2 + 1] = (y + 0.5) / h;
      if (i < nx && j < ny) {
        const t = (j * nx + i) * 6;
        const b = a + nx + 1;
        indices[t] = a;
        indices[t + 1] = b;
        indices[t + 2] = a + 1;
        indices[t + 3] = b;
        indices[t + 4] = b + 1;
        indices[t + 5] = a + 1;
      }
    }
  }
  cachedAssets = { w, h, regolith, heightRgba, positions, uvs, indices };
  return cachedAssets;
}

const vertexShader = /* glsl */ `
uniform vec3 uLight;
varying vec2 vUv;
varying vec3 vSource;
varying vec3 vSunLocal;
varying vec3 vEyeLocal;
varying float vHeight;

void main() {
  vUv = uv;
  float lenPos = length(position);
  vSource = position / max(lenPos, 0.0001);
  // position is pre-scaled by radius in BufferGeometry; recover relative displacement.
  vHeight = lenPos;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  mat3 basis = mat3(
    normalize(modelMatrix[0].xyz),
    normalize(modelMatrix[1].xyz),
    normalize(modelMatrix[2].xyz)
  );
  vec3 toEye = cameraPosition - wp.xyz;
  vSunLocal = vec3(dot(uLight, basis[0]), dot(uLight, basis[1]), dot(uLight, basis[2]));
  vEyeLocal = vec3(dot(toEye, basis[0]), dot(toEye, basis[1]), dot(toEye, basis[2]));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D uRegolith;
uniform sampler2D uHeightMap;
uniform float uRadius;
varying vec2 vUv;
varying vec3 vSource;
varying vec3 vSunLocal;
varying vec3 vEyeLocal;
varying float vHeight;

vec2 dirToUv(vec3 d) {
  float lon = atan(d.x, d.z);
  float lat = asin(clamp(d.y, -1.0, 1.0));
  return vec2(lon / 6.28318530718 + 0.5, 0.5 - lat / 3.14159265359);
}

float sampleHeight(vec3 d) {
  vec2 rg = texture2D(uHeightMap, dirToUv(d)).rg;
  float hNorm = (rg.r * 255.0 * 256.0 + rg.g * 255.0) / 65535.0;
  return hNorm * 0.16 - 0.08;
}

float horizonShadow(vec3 dir, float h0, vec3 sunDir) {
  float ndl = dot(dir, sunDir);
  if (ndl <= -0.18) return 0.0;
  vec3 p = dir * (1.0 + h0);
  float stepLen = 0.0045;
  float occ = 0.0;
  for (int i = 0; i < 10; i++) {
    vec3 ray = p + sunDir * stepLen;
    float rRay = length(ray);
    float terrainR = 1.0 + sampleHeight(ray / rRay);
    occ = max(occ, terrainR - rRay);
    stepLen *= 1.38;
  }
  return (1.0 - smoothstep(0.00035, 0.0032, occ)) * smoothstep(-0.18, -0.02, ndl);
}

void main() {
  vec3 B = normalize(vSource);
  vec3 sun = normalize(vSunLocal);
  vec3 eye = normalize(vEyeLocal);
  vec4 data = texture2D(uRegolith, vUv);
  vec3 N = normalize(data.xyz * 2.0 - 1.0);
  float relH = vHeight / max(uRadius, 0.0001) - 1.0;

  float nl = dot(N, sun);
  float nv = max(0.0, dot(N, eye));
  float m = dot(B, sun);
  float shadow = nl > 0.0 ? horizonShadow(B, relH, sun) : 0.0;
  float direct = max(nl, 0.0) * shadow;

  // High-frequency mineral grain locked in body UV space (matches terrain.mjs).
  vec3 minerals = texture2D(uRegolith, fract(vUv * vec2(9.0, 7.0) + vec2(0.18, 0.41))).xyz;
  float fleck = dot(minerals - 0.5, vec3(0.59, 0.37, 0.29));
  float dust = data.a * 2.0 - 1.0;

  // Lommel-Seeliger / Lambert blend with grazing warm key and cool dark-basin tint.
  float lum = direct * (0.51 + 0.63 / (max(nl, 0.0) + nv + 0.18));
  float soil = max(0.055, 0.60 + dust * 0.83 + relH * 2.2 + fleck * 0.12);
  vec3 H = normalize(sun + eye);
  float glint = pow(max(0.0, dot(N, H)), 13.0) * 0.057 * shadow;

  float rake = 1.0 - smoothstep(-0.13, 0.62, m);
  vec3 key = mix(vec3(0.99, 0.78, 0.61), vec3(1.56, 0.47, 0.094), rake * 0.83);
  float rock = smoothstep(-0.51, 0.22, dust + relH * 4.0);
  key = mix(vec3(0.39, 0.65, 1.05), key, 0.16 + 0.84 * rock);

  // Subtle teal planetshine from TRAPPIST-1e on the shaded hemisphere.
  float sky = max(dot(N, normalize(vec3(0.85, 0.35, 0.11))), 0.0);
  float earthshine = 0.115 * sky * sky * pow(max(0.01, 1.0 - max(0.0, dot(B, eye))), 0.65);
  float air = max(0.08, 1.0 + relH * 9.5);

  vec3 light = (soil * lum + glint) * key + vec3(0.16, 0.59, 0.66) * earthshine * air * soil;
  light += vec3(0.004, 0.007, 0.014) * soil * air * (0.45 + 0.55 * nv);
  light += key * 0.09 * max(0.0, m) * max(0.0, 1.0 - nv) * shadow;

  gl_FragColor = vec4(light * 0.86, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isEosOrbit(target, state = null) {
  if (!target || target.procedural || target.isStar) return false;
  if (state?.procedural || state?.systemSpec?.procedural) return false;
  const id = target.id ?? target.body?.id;
  if (id !== EOS_ID) return false;
  const systemId = target.systemId ?? target.body?.systemId ?? state?.systemSpec?.id ?? null;
  if (systemId && systemId !== EOS_SYSTEM) return false;
  const parentId = target.parentId ?? target.body?.parentId ?? null;
  if (parentId && parentId !== EOS_PARENT) return false;
  return Boolean(target.isMoon || target.body?.isMoon || parentId === EOS_PARENT);
}

export function createEosOrbitGlobe(THREE, radius) {
  if (!Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Invalid Eos orbit globe radius');
  }
  const assets = buildEosFieldAssets();
  const scaledPos = new Float32Array(assets.positions.length);
  for (let i = 0; i < assets.positions.length; i++) {
    scaledPos[i] = assets.positions[i] * radius;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(scaledPos, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(assets.uvs.slice(), 2));
  geometry.setIndex(new THREE.BufferAttribute(assets.indices.slice(), 1));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  if (geometry.boundingSphere) {
    geometry.boundingSphere.radius = radius * 1.08;
  }

  const regolithTex = new THREE.DataTexture(assets.regolith, assets.w, assets.h, THREE.RGBAFormat);
  regolithTex.wrapS = THREE.RepeatWrapping;
  regolithTex.wrapT = THREE.ClampToEdgeWrapping;
  regolithTex.minFilter = THREE.LinearMipmapLinearFilter;
  regolithTex.magFilter = THREE.LinearFilter;
  regolithTex.generateMipmaps = true;
  regolithTex.flipY = false;
  regolithTex.colorSpace = THREE.NoColorSpace;
  regolithTex.needsUpdate = true;

  const heightTex = new THREE.DataTexture(assets.heightRgba, assets.w, assets.h, THREE.RGBAFormat);
  heightTex.wrapS = THREE.RepeatWrapping;
  heightTex.wrapT = THREE.ClampToEdgeWrapping;
  heightTex.minFilter = THREE.LinearFilter;
  heightTex.magFilter = THREE.LinearFilter;
  heightTex.generateMipmaps = false;
  heightTex.flipY = false;
  heightTex.colorSpace = THREE.NoColorSpace;
  heightTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.72, 0.34, 0.60).normalize() },
      uRegolith: { value: regolithTex },
      uHeightMap: { value: heightTex },
      uRadius: { value: radius },
    },
  });
  material.addEventListener('dispose', () => {
    regolithTex.dispose();
    heightTex.dispose();
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'eos-t1e-i-native-globe';
  mesh.userData.eosNativeOrbit = true;
  mesh.userData.airless = true;
  // Pitch +Z (twin overlapping basins) upward toward the 09 orbit horizon and hide the +Y pole behind the limb.
  mesh.rotation.set(-0.72, 0.22, -0.08);
  return mesh;
}
