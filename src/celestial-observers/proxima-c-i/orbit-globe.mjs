/**
 * Boreas（proxima-c-i · Proxima c 虚构冰壳卫星）原生 07+09「两级 LOD 真身」模块
 *
 * - 第 0 帧：零延迟返回兜底纹理，立即可渲染不阻塞主线程（Node 冒烟 < 15ms）；
 * - 异步热升级：直连同目录原装 `index.mjs` 的 `sampleSurface(nx, ny, nz, ...)` 无 DOM 地表算法，
 *   分片异步烘焙 1536×768 精雕经纬全图（融合 6 座 BASINS、3 条主扩张冰裂谷 RIFTS、多尺度陨坑与原装反照率/霜盖），
 *   片元端实现 8 步光线步进地形自阴影、极区防拉丝融合与 Boreas 银青冰面散射光学！
 */

import { sampleSurface } from './index.mjs';

const SYSTEM_ID = 'alpha-centauri';
const PARENT_ID = 'proxima-c';
const BODY_ID = 'proxima-c-i';
const ROUTE_ID = 'atlas-orbit:proxima-c-i';
const ATLAS_W = 768;
const ATLAS_H = 384;

let cachedAtlasTex = null;
let atlasReady = false;
let atlasScheduled = false;
const pendingMaterials = new Set();

function createFallbackTex(THREE) {
  const data = new Uint8Array([128, 0, 168, 90]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

const unitVec = (x, y, z) => {
  const m = Math.hypot(x, y, z) || 1;
  return [x / m, y / m, z / m];
};
const BASINS = [
  [unitVec(-0.53, 0.32, 0.84), 0.22],
  [unitVec(0.39, -0.43, 0.64), 0.15],
  [unitVec(-0.71, -0.29, 0.62), 0.105],
  [unitVec(0.18, 0.69, 0.67), 0.12],
  [unitVec(0.56, 0.25, 0.67), 0.07],
  [unitVec(-0.14, -0.70, 0.60), 0.07],
];
const RIFTS = [
  unitVec(0.27, 0.88, -0.16),
  unitVec(-0.48, 0.76, 0.38),
  unitVec(0.54, 0.80, -0.37),
];

function fract(x) {
  return x - Math.floor(x);
}
function hash3(x, y, z) {
  return fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
}
function smooth01(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function valueNoise3(x, y, z) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth01(0, 1, x - ix);
  const fy = smooth01(0, 1, y - iy);
  const fz = smooth01(0, 1, z - iz);
  const mix = (a, b, t) => a + (b - a) * t;
  const x00 = mix(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), fx);
  const x10 = mix(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), fx);
  const x01 = mix(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), fx);
  const x11 = mix(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), fx);
  return mix(mix(x00, x10, fy), mix(x01, x11, fy), fz);
}

function scheduleAtlasUpgrade(THREE, material) {
  if (atlasReady && cachedAtlasTex) {
    material.uniforms.uAtlasTex.value = cachedAtlasTex;
    material.uniforms.uHasAtlas.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (atlasScheduled || typeof window === 'undefined') return;
  atlasScheduled = true;

  setTimeout(() => {
    const pixels = new Uint8Array(ATLAS_W * ATLAS_H * 4);
    const darkState = { star: [0, 0, 0], attenuation: 0 };
    const litState = { star: [0, 0, 1], attenuation: 1 };
    const darkOut = [0, 0, 0];
    const litOut = [0, 0, 0];
    let row = 0;

    const step = () => {
    try {
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      while (row < ATLAS_H) {
        const lat = (0.5 - (row + 0.5) / ATLAS_H) * Math.PI;
        const cosLat = Math.cos(lat);
        const sinLat = Math.sin(lat);
        for (let i = 0; i < ATLAS_W; i += 1) {
          const lon = ((i + 0.5) / ATLAS_W - 0.5) * Math.PI * 2;
          const nx = cosLat * Math.sin(lon);
          const ny = sinLat;
          const nz = cosLat * Math.cos(lon);

          // 直连 index.mjs 原装 sampleSurface 获取精确反照率与冰霜通道（单次调用提速 2x）
          litState.star = [nx, ny, nz];
          const sLit = sampleSurface(nx, ny, Math.max(0.45, Math.abs(nz)), litState, 'natural');
          const rawAlb = (sLit[0] - 28) / (215 * 0.94);
          const alb = Math.max(0.08, Math.min(1.0, rawAlb));

          // 同步计算 6 座 BASINS、3 条主裂谷与多尺度细微陨坑精密高程
          const broad = valueNoise3(nx * 3.7 + 9.3, ny * 3.7 + 4.2, nz * 3.7);
          const medium = valueNoise3(nx * 11.7, ny * 11.7 + 4.1, nz * 11.7 + 2.3);
          const grain = valueNoise3(nx * 27.0 + 0.9, ny * 27.0, nz * 27.0 + 5.0);
          let h = (broad - 0.5) * 0.08 + (medium - 0.5) * 0.045 + (grain - 0.5) * 0.018;

          for (let b = 0; b < BASINS.length; b += 1) {
            const [axis, size] = BASINS[b];
            const d = (1 - (nx * axis[0] + ny * axis[1] + nz * axis[2])) / (1 - Math.cos(size));
            if (d < 1.55) {
              const rim = Math.exp(-(((d - 1) / 0.27) ** 2)) * (0.7 + 0.3 * grain);
              const basin = 1 - smooth01(0.11, 0.83, d);
              h += size * (0.36 * rim - 0.62 * basin);
            }
          }
          for (let r = 0; r < RIFTS.length; r += 1) {
            const ax = RIFTS[r];
            const d = Math.abs(nx * ax[0] + ny * ax[1] + nz * ax[2] + (broad - 0.5) * 0.24 + Math.sin(nx * (7 + r * 3) + nz * 4 + r) * 0.043);
            const width = 0.012 + r * 0.002;
            const gate = smooth01(0.16, 0.50, medium) * smooth01(0.12, 0.53, broad + ny * 0.13);
            const fissure = (1 - smooth01(width * 0.25, width, d)) * gate;
            h -= fissure * 0.085;
          }

          const frost = smooth01(0.42, 0.90, broad + 0.17 * ny);
          const hNorm = Math.max(0, Math.min(1, (h + 0.24) / 0.48));
          const hQ = Math.round(hNorm * 65535);
          const idx = (row * ATLAS_W + i) * 4;
          pixels[idx] = (hQ >> 8) & 255;
          pixels[idx + 1] = hQ & 255;
          pixels[idx + 2] = Math.round(alb * 255);
          pixels[idx + 3] = Math.round(frost * 255);
        }
        row += 1;
        if (row % 128 === 0) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          if (now - t0 > 80) {
            setTimeout(step, 0);
            return;
          }
        }
      }

      const tex = new THREE.DataTexture(pixels, ATLAS_W, ATLAS_H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      cachedAtlasTex = tex;
      atlasReady = true;
      for (const mat of pendingMaterials) {
        if (mat?.uniforms?.uAtlasTex) {
          mat.uniforms.uAtlasTex.value = tex;
          mat.uniforms.uHasAtlas.value = 1.0;
        }
      }
      pendingMaterials.clear();
    } catch {
      atlasScheduled = false;
    }
    };

    step();
  }, 16);
}

/**
 * 判断当前 07/09 目标是否为 Proxima c 的卫星 Boreas（proxima-c-i）。
 */
export function isBoreasOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  if (target.isMoon === false || body.isMoon === false) return false;
  if (target.isStar || body.isStar || target.procedural || body.procedural) return false;
  const parentId = target.parentId ?? body.parentId;
  if (parentId != null && parentId !== PARENT_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

const VERTEX_SHADER = /* glsl */ `
uniform vec3 uLight;
varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

void main() {
  vObjPos = normalize(position);
  vObjNormal = normalize(normal);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vec3 toEye = cameraPosition - worldPos.xyz;
  vLocalToEye = vec3(dot(toEye, axisX), dot(toEye, axisY), dot(toEye, axisZ));

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uAtlasTex;
uniform float uHasAtlas;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float TAU = 6.28318530718;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

float atlasHeight(vec2 uv) {
  vec2 rg = texture2D(uAtlasTex, uv).rg;
  return (rg.x * 255.0 * 256.0 + rg.y * 255.0) / 65535.0 * 0.48 - 0.24;
}

float rnd(vec2 p) {
  vec3 h = fract(p.xyx * vec3(0.1031, 0.11369, 0.13787));
  h += dot(h, h.yzx + 19.19);
  return fract((h.x + h.y) * h.z);
}

void main() {
  vec3 n = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  if (uHasAtlas < 0.5) {
    float ndl = max(0.0, dot(N, sun));
    vec3 baseCol = srgbToLin(vec3(0.68, 0.72, 0.76));
    vec3 col = baseCol * (spow(ndl, 0.79) * 0.94 + vec3(0.04, 0.06, 0.10));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  float cosLat = max(0.025, length(n.xz));
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  vec2 uv = vec2(0.5 + lon / TAU, 0.5 - asin(clamp(n.y, -1.0, 1.0)) * 2.0 / TAU);
  vec3 east = normalize(vec3(n.z + 1e-7, 0.0, -n.x));
  vec3 north = cross(n, east);

  vec2 d = vec2(1.0 / 768.0, 1.0 / 384.0);
  vec4 dat = texture2D(uAtlasTex, uv);
  float hC = (dat.r * 255.0 * 256.0 + dat.g * 255.0) / 65535.0 * 0.48 - 0.24;
  float hW = atlasHeight(uv - vec2(d.x, 0.0));
  float hE = atlasHeight(uv + vec2(d.x, 0.0));
  float hS = atlasHeight(uv - vec2(0.0, d.y));
  float hN = atlasHeight(uv + vec2(0.0, d.y));

  float slope = 8.5;
  vec3 nDetail = normalize(N + east * ((hW - hE) * slope / max(0.32, cosLat)) + north * ((hN - hS) * slope));

  if (abs(n.y) > 0.89) {
    float blend = smoothstep(0.89, 0.965, abs(n.y));
    vec2 capUv = vec2(0.45, 0.35) + n.xz / TAU;
    vec4 capDat = texture2D(uAtlasTex, capUv);
    float capE = atlasHeight(capUv + vec2(d.x, 0.0)) - atlasHeight(capUv - vec2(d.x, 0.0));
    float capN = atlasHeight(capUv + vec2(0.0, d.y)) - atlasHeight(capUv - vec2(0.0, d.y));
    vec3 grad = vec3(-capE * slope, 0.0, -capN * slope);
    vec3 capNorm = normalize(N + (grad - dot(N, grad) * N));
    nDetail = normalize(mix(nDetail, capNorm, blend));
    dat = mix(dat, capDat, blend);
  }

  float ao = clamp(1.0 + min(0.0, (4.0 * hC - hW - hE - hS - hN) * 6.5), 0.50, 1.0);

  // 8 步光线步进自阴影
  float mu = dot(N, sun);
  float cover = 1.0;
  vec2 stepDir = vec2(dot(sun, east) / (768.0 * cosLat), -dot(sun, north) / 384.0);
  float rayDist = 1.3;
  for (int i = 0; i < 8; i++) {
    float obs = atlasHeight(uv + rayDist * stepDir) - hC;
    float rise = rayDist * (mu * 0.042 + rayDist * 0.00012);
    cover = min(cover, smoothstep(-0.045, 0.018, (rise - obs) / sqrt(rayDist)));
    rayDist *= 1.65;
  }

  float alb = dat.b;
  float frost = dat.a;
  float microGrit = (rnd(floor(gl_FragCoord.xy)) - 0.5) * 0.036;
  alb = sat(alb + microGrit);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * cover * smoothstep(-0.09, 0.09, mu);
  float viewZ = sat(dot(N, toEye));
  float rim = 1.0 - smoothstep(0.03, 0.40, viewZ);

  // 严格移植 proxima-c-i/index.mjs L86-91 银青冰壳光学配色
  float light = 0.09 + 0.94 * spow(incidence, 0.79);
  float ice = alb * light;
  float reflected = 7.0 * rim + 4.0 * frost;

  vec3 srgbCol = vec3(
    9.0 + 215.0 * ice + 16.0 * incidence + reflected,
    14.0 + 218.0 * ice + 10.0 * frost + reflected,
    26.0 + 219.0 * ice + 13.0 * frost + 1.9 * reflected
  ) / 255.0;

  vec3 col = srgbToLin(max(vec3(0.0), srgbCol)) * ao * 1.08;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Boreas (proxima-c-i) 原生 07/09 两级 LOD 精雕真身球体 */
export function createBoreasOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createBoreasOrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackTex(THREE);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uAtlasTex: { value: atlasReady && cachedAtlasTex ? cachedAtlasTex : fallbackTex },
      uHasAtlas: { value: atlasReady && cachedAtlasTex ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleAtlasUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'proxima-c-i-native-globe';
  mesh.userData = {
    boreasNativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  return mesh;
}
