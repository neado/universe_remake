/**
 * 船底座 c（Carina c）轨行主星原装精雕球体（Wave 2 2K 旗舰管线）。
 *
 * 原生底座：
 *   - 复用 `carina-c/model.js` 导出的 `sampleCarinaC(x, y)`，生成赤道大峡谷、
 *     阶梯崖壁、沙尘冲积层与铁锈赤岩纹理；
 *   - 两级 LOD：首帧零阻塞 1×1 回退 DataTexture；浏览器端异步分片烘焙 2048×1024
 *     球面三平面混合（Triplanar）图集，彻底消除正交盘面的极区与接缝拉伸；
 *   - 片元端执行切线空间中心差分法线计算 + 10 步高度场自阴影射线步进 +
 *     B2IV 蓝白主星照度与低空扬尘微光。
 *
 * 对外契约：
 *   - isCarinaCOrbit(target, state)
 *   - createCarinaCOrbitGlobe(THREE, radius)
 *   - mesh.name = 'carina-c-native-globe'
 *   - mesh.userData = { carinaCNativeOrbit: true, nativeTrueFormGlobe: true }
 */

import { sampleCarinaC } from './model.js';

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-c';
const ROUTE_ID = 'atlas-orbit:carina-c';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const BAKE_ROWS_PER_SLICE = 64;
const NOISE_SIZE = 256;

const PI = Math.PI;
const TAU = PI * 2;

let cachedAtlas = null;
let atlasBakeStarted = false;
let cachedNoiseTex = null;
const pendingMaterials = new Set();

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function mirrorFold01(t) {
  const f = t - Math.floor(t);
  return 1 - Math.abs(2 * f - 1);
}

function createHash(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getAlignedNoiseTexture(THREE) {
  if (cachedNoiseTex) return cachedNoiseTex;
  const rng = createHash(0x43617263); // 'Carc'
  const base = new Uint8Array(NOISE_SIZE * NOISE_SIZE);
  for (let i = 0; i < base.length; i++) {
    base[i] = Math.floor(rng() * 256);
  }
  const rgba = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const idx = y * NOISE_SIZE + x;
      const sx = (x - 37 + NOISE_SIZE) & 255;
      const sy = (y - 17 + NOISE_SIZE) & 255;
      const idxG = sy * NOISE_SIZE + sx;
      const o = idx * 4;
      rgba[o] = base[idx];
      rgba[o + 1] = base[idxG];
      rgba[o + 2] = base[(idx + 97) & 65535];
      rgba[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(rgba, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cachedNoiseTex = tex;
  return tex;
}

/**
 * 在单位球面法向量 (nx, ny, nz) 上以三平面无接缝方式采样 `sampleCarinaC`。
 * 主体赤道通道沿 (lon -> u, lat -> v) 保持大峡谷与阶梯露头的全局叙事，
 * 在高纬与极区平滑过渡到 X/Z 顶盖三平面投影，避免正交极区拉伸与 0/2PI 接缝。
 */
function sampleSphericalCarinaC(nx, ny, nz) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);

  // 赤道带沿经线展开，使用镜像周期消除经线 0/2PI 接缝
  const lon = Math.atan2(nx, nz);
  const uLon = mirrorFold01(lon / TAU + 0.5);
  const vLat = clamp01(0.5 + Math.asin(Math.max(-1, Math.min(1, ny))) / PI);
  const eq = sampleCarinaC(uLon, vLat);

  // Y 极盖投影（解决南北极点退化拉伸）
  const px = clamp01(0.5 + nx * 0.42 + (nz >= 0 ? 0.04 : -0.04));
  const pz = clamp01(0.5 + nz * 0.42);
  const pole = sampleCarinaC(px, pz);

  // 侧向 X/Z 三平面辅助采样以强化陡崖层理
  const sideU = mirrorFold01(nx * 0.5 + nz * 0.5 + 0.5);
  const sideV = clamp01(0.5 + ny * 0.48);
  const side = sampleCarinaC(sideU, sideV);

  const poleBlend = Math.pow(clamp01((ay - 0.62) / 0.32), 2.0);
  const sideWeight = 0.28 * (1.0 - poleBlend) * Math.pow(clamp01(Math.max(ax, az)), 1.5);
  const eqWeight = (1.0 - poleBlend) * (1.0 - sideWeight);

  return {
    z: eq.z * eqWeight + side.z * sideWeight + pole.z * poleBlend,
    reflectance: eq.reflectance * eqWeight + side.reflectance * sideWeight + pole.reflectance * poleBlend,
    sand: eq.sand * eqWeight + side.sand * sideWeight + pole.sand * poleBlend,
    gorge: eq.gorge * eqWeight + side.gorge * sideWeight + pole.gorge * poleBlend,
    centre: eq.centre * eqWeight + side.centre * sideWeight + pole.centre * poleBlend,
  };
}

function scheduleCarinaCAtlasBake(THREE) {
  if (cachedAtlas || atlasBakeStarted) return;
  if (typeof window === 'undefined') return;
  atlasBakeStarted = true;

  const data = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
  let row = 0;

  const finishBake = () => {
    const tex = new THREE.DataTexture(data, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    cachedAtlas = tex;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms) {
        mat.uniforms.uAtlas.value = tex;
        mat.uniforms.uHasAtlas.value = 1.0;
        mat.needsUpdate = true;
      }
    }
    pendingMaterials.clear();
  };

  const stepBake = () => {
    const endRow = Math.min(row + BAKE_ROWS_PER_SLICE, ATLAS_HEIGHT);
    for (let j = row; j < endRow; j++) {
      const lat = (j / (ATLAS_HEIGHT - 1) - 0.5) * PI;
      const cosLat = Math.cos(lat);
      const sinLat = Math.sin(lat);
      for (let i = 0; i < ATLAS_WIDTH; i++) {
        const lon = (i / ATLAS_WIDTH - 0.5) * TAU;
        const nx = cosLat * Math.sin(lon);
        const ny = sinLat;
        const nz = cosLat * Math.cos(lon);
        const s = sampleSphericalCarinaC(nx, ny, nz);

        const o = (j * ATLAS_WIDTH + i) * 4;
        // R: 归一化高程 z（[0..1] 映射到 [0..255]，用于切线差分法线与 10 步阴影射线）
        data[o] = Math.round(clamp01((s.z + 0.35) / 1.45) * 255);
        // G: 岩石反照率系数 reflectance（原版 22+264*v 色盘输入）
        data[o + 1] = Math.round(clamp01(s.reflectance / 1.05) * 255);
        // B: 沙尘沉积 sand
        data[o + 2] = Math.round(clamp01(s.sand) * 255);
        // A: 峡谷深度 gorge 与谷底中心标记混合
        data[o + 3] = Math.round(clamp01(s.gorge * 0.78 + s.centre * 0.22) * 255);
      }
    }
    row = endRow;
    if (row < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
    } else {
      finishBake();
    }
  };

  setTimeout(stepBake, 16);
}

function createFallbackAtlas(THREE) {
  // 默认铁锈赤岩低频色，首帧立即可渲染
  const px = new Uint8Array([140, 118, 92, 52]);
  const tex = new THREE.DataTexture(px, 1, 1, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const VERTEX_SHADER = /* glsl */ `
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vLocalSun;
varying vec3 vViewDir;

uniform vec3 uLight;

void main() {
  vLocalPos = position;
  vLocalNormal = normalize(normal);
  mat3 invModel = transpose(mat3(modelMatrix));
  vLocalSun = normalize(invModel * normalize(uLight));
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vViewDir = normalize(invModel * (cameraPosition - worldPos.xyz));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
#define PI 3.14159265359
#define TAU 6.28318530718

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying vec3 vLocalSun;
varying vec3 vViewDir;

uniform sampler2D uAtlas;
uniform sampler2D uNoiseTex;
uniform float uHasAtlas;
uniform float uWeatherTime;

float sq(float x) {
  return x * x;
}

float spow(float x, float e) {
  return pow(max(x, 1e-5), e);
}

vec3 srgbToLin(vec3 c) {
  return vec3(spow(c.x, 2.2), spow(c.y, 2.2), spow(c.z, 2.2));
}

vec2 dirToEquirect(vec3 n) {
  float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.x, n.z) : 0.0;
  float lat = asin(clamp(n.y, -1.0, 1.0));
  return vec2(0.5 + lon / TAU, 0.5 + lat / PI);
}

float noise3D(vec3 p) {
  vec3 i = floor(p);
  vec3 f = p - i;
  vec3 u = f * f * (3.0 - 2.0 * f);
  vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + u.xy + 0.5) / 256.0;
  vec2 rg = texture2D(uNoiseTex, uv).rg;
  return mix(rg.y, rg.x, u.z);
}

vec4 fetchSurface(vec3 dir) {
  if (uHasAtlas > 0.5) {
    return texture2D(uAtlas, dirToEquirect(dir));
  }
  float warp = noise3D(dir * 3.4) * 0.42;
  float band = clamp(1.0 - abs(dir.y + warp * 0.35) * 3.2, 0.0, 1.0);
  float rock = 0.42 + 0.25 * noise3D(dir * 8.0) + 0.14 * noise3D(dir * 20.0);
  float zVal = clamp(rock - band * 0.38, 0.05, 0.96);
  float sandVal = clamp(0.28 + 0.45 * band, 0.0, 1.0);
  return vec4(zVal, clamp(rock, 0.15, 0.95), sandVal, band * 0.85);
}

void main() {
  vec3 N = normalize(vLocalNormal);
  vec3 L = normalize(vLocalSun);
  vec3 V = normalize(vViewDir);

  // 球面切线基（极区回退到稳定备用轴）
  vec3 upAxis = abs(N.y) < 0.96 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 T = normalize(cross(upAxis, N));
  vec3 B = normalize(cross(N, T));

  vec4 dataC = fetchSurface(N);
  float hC = dataC.r;

  // 中心差分法线，严格夹紧防止锯齿
  float eps = 0.0022;
  float hE = fetchSurface(normalize(N + T * eps)).r;
  float hW = fetchSurface(normalize(N - T * eps)).r;
  float hN = fetchSurface(normalize(N + B * eps)).r;
  float hS = fetchSurface(normalize(N - B * eps)).r;

  float micro = (noise3D(N * 28.0) - 0.5) * 0.08;
  float dE = clamp((hE - hW) * 16.0 + micro, -0.85, 0.85);
  float dN = clamp((hN - hS) * 16.0 - micro * 0.7, -0.85, 0.85);
  vec3 bumpN = normalize(N - T * dE - B * dN);

  // 10 步高度场自阴影射线步进（沿着局部太阳向量切线投影推进）
  float cosSun = dot(N, L);
  float shadowFactor = 1.0;
  if (cosSun > -0.05) {
    vec3 rayStepDir = normalize(L - N * min(cosSun, 0.98) + N * 0.0001);
    float tanSlope = max(cosSun, 0.04) / max(length(L - N * cosSun), 0.18);
    float marchStep = 0.0032;
    float occ = 0.0;
    for (int k = 1; k <= 10; k++) {
      float fk = float(k);
      vec3 probeDir = normalize(N + rayStepDir * (fk * marchStep));
      float hProbe = fetchSurface(probeDir).r;
      float rayHeight = hC + fk * marchStep * tanSlope * 1.15;
      float delta = (hProbe - rayHeight) * 5.2;
      occ = max(occ, clamp(delta, 0.0, 1.0));
    }
    shadowFactor = 1.0 - occ * 0.76;
  }

  // 复刻 carina-c/model.js 原生铁锈赤岩与硅酸盐沙尘色盘
  float v = clamp(dataC.g * 1.05, 0.04, 1.0);
  float sand = dataC.b;
  float gorge = dataC.a;

  float sR = clamp((22.0 + 264.0 * v) / 255.0, 0.0, 1.0);
  float sG = clamp((18.0 + 163.0 * v + 13.0 * sand) / 255.0, 0.0, 1.0);
  float sB = clamp((18.0 + 90.0 * v + 13.0 * sand) / 255.0, 0.0, 1.0);
  vec3 albedo = srgbToLin(vec3(sR, sG, sB));

  // 峡谷深槽偏冷暗铁矿色调，山脊受砂砾增亮
  vec3 mineralTint = srgbToLin(vec3(0.18, 0.10, 0.09));
  albedo = mix(albedo, mineralTint, gorge * 0.42);
  albedo *= 0.92 + 0.16 * noise3D(N * 24.0);

  // B2IV 蓝白主星照度与半阴影散射
  float ndlMacro = clamp(dot(N, L), 0.0, 1.0);
  float ndlBump = clamp(dot(bumpN, L), 0.0, 1.0);
  float diffuse = mix(ndlMacro, ndlBump, 0.78) * shadowFactor;

  vec3 starColor = srgbToLin(vec3(0.76, 0.88, 1.0));
  vec3 rockShade = albedo * (starColor * diffuse * 1.38 + srgbToLin(vec3(0.035, 0.025, 0.028)));

  // 低空风蚀赤尘缕（随 uWeatherTime 缓慢顺纬向漂移）
  vec3 windPos = vec3(
    N.x * cos(uWeatherTime * 0.04) - N.z * sin(uWeatherTime * 0.04),
    N.y,
    N.x * sin(uWeatherTime * 0.04) + N.z * cos(uWeatherTime * 0.04)
  );
  float dustWisp = noise3D(windPos * vec3(4.5, 9.0, 4.5) + vec3(uWeatherTime * 0.02, 0.0, 0.0));
  float canyonTrap = clamp(gorge * 0.75 + sand * 0.45, 0.0, 1.0);
  float dustAlpha = clamp((dustWisp - 0.42) * 0.95 * canyonTrap, 0.0, 0.42);
  vec3 dustCol = srgbToLin(vec3(0.84, 0.48, 0.30)) * (0.14 + 1.05 * ndlMacro);
  vec3 col = mix(rockShade, dustCol, dustAlpha);

  // B2IV 微弱稀薄电离层边界散射
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = spow(1.0 - ndv, 3.6);
  float rimLit = clamp(dot(N, L) * 0.68 + 0.36, 0.0, 1.0);
  vec3 rimCol = srgbToLin(vec3(0.55, 0.74, 0.98)) * fresnel * rimLit * 0.42;
  col += rimCol;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function isCarinaCOrbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset === false || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route, target.observerRoute, body.observerRoute].every(
      (r) => r == null || r === ROUTE_ID,
    ),
  );
}

export function createCarinaCOrbitGlobe(THREE, radius) {
  if (!THREE || !(Number.isFinite(radius) && radius > 0)) {
    throw new RangeError(`createCarinaCOrbitGlobe: invalid radius ${radius}`);
  }

  const fallbackTex = createFallbackAtlas(THREE);
  const atlasTex = cachedAtlas || fallbackTex;
  const noiseTex = getAlignedNoiseTexture(THREE);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(0.6, 0.25, 0.76).normalize() },
      uAtlas: { value: atlasTex },
      uNoiseTex: { value: noiseTex },
      uHasAtlas: { value: cachedAtlas ? 1.0 : 0.0 },
      uWeatherTime: { value: 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    lights: false,
    toneMapped: true,
  });

  if (!cachedAtlas) {
    pendingMaterials.add(material);
    scheduleCarinaCAtlasBake(THREE);
  }

  material.addEventListener?.('dispose', () => {
    pendingMaterials.delete(material);
    fallbackTex.dispose();
  });

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'carina-c-native-globe';
  mesh.userData = {
    carinaCNativeOrbit: true,
    nativeTrueFormGlobe: true,
  };
  return mesh;
}
