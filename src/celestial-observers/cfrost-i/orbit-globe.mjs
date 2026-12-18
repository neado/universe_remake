/**
 * Taurus I（cfrost-i · 蟹状星云冰晶环星的卫星）原生 07+09 真身球体模块（2K 双冰脊精雕升舱版）
 *
 * 严格移植自 `src/celestial-observers/cfrost-i/model.js`（`surfaceHeight` 双冰脊/中央槽形貌）与
 * `src/celestial-observers/cfrost-i/render.js`（`drawSurface` 冰盖底色、暗沟与淡玫瑰脊峰）：
 * - 第 0 帧零延迟 256×256 `(37, 17)` 切片表兜底即时出图（Node 冒烟 < 15ms）；
 * - 浏览器端空闲时间片异步烘焙 `2048×1024` 全球无缝双冰脊精雕 Atlas（主大圆与斜交大圆
 *   按原装 `surfaceHeight` 精确曲线投影成全球交错双冰脊+中央槽网络、斜交暗缝 `stripe` 与 `ripple` 碎霜）；
 * - 片元端切平面法线重构（极区防拉丝步长平滑）+ 8 步光线步进自阴影 + 蟹状星云氧 III 微光。
 */

import { surfaceHeight } from './model.js';

const SYSTEM_ID = 'crab-nebula';
const PARENT_ID = 'crab-frost';
const BODY_ID = 'cfrost-i';
const ROUTE_ID = 'atlas-orbit:cfrost-i';

const ATLAS_WIDTH = 2048;
const ATLAS_HEIGHT = 1024;
const CHUNK_ROWS = 128;
const NOISE_SIZE = 256;

let cachedNoiseBytes = null;
let cachedReliefTex = null;
let reliefReady = false;
let reliefScheduled = false;
const pendingMaterials = new Set();

function createRng(seed = 0xc2f0ec) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xc2f0ec);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = Math.floor(rand() * 256);
    bytes[i + 2] = Math.floor(rand() * 256);
    bytes[i + 3] = 255;
  }
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    bytes[4 * i + 1] = bytes[4 * (x + 256 * y)];
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

const clamp = (x, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
const bell = (x) => Math.exp(-x * x);
const ripple = (i, j) => ((Math.imul(i + 817, 23935121) ^ Math.imul(j + 71, 939727127)) >>> 0) / 4294967295 - 0.5;

function makeBasis(nx, ny, nz) {
  const len = Math.hypot(nx, ny, nz);
  const ux = nx / len;
  const uy = ny / len;
  const uz = nz / len;
  const refX = Math.abs(uy) > 0.85 ? 1 : 0;
  const refY = Math.abs(uy) > 0.85 ? 0 : 1;
  let tx = refY * uz;
  let ty = -refX * uz;
  let tz = refX * uy - refY * ux;
  const tLen = Math.hypot(tx, ty, tz);
  tx /= tLen;
  ty /= tLen;
  tz /= tLen;
  const bx = uy * tz - uz * ty;
  const by = uz * tx - ux * tz;
  const bz = ux * ty - uy * tx;
  return [ux, uy, uz, tx, ty, tz, bx, by, bz];
}

const MAIN_BAND = makeBasis(0.24, 0.88, -0.41);
const CROSS_BAND = makeBasis(-0.62, 0.45, 0.64);
const TERT_BAND = makeBasis(0.68, -0.32, 0.66);

/**
 * 分片烘焙 2048×1024 全球无缝双冰脊精雕图（严格基于 model.js surfaceHeight & render.js 双脊色阶）：
 * R = 相对高程 z ∈ [-0.08, +0.34] -> [0, 1]
 * G = 中央槽及交叉斜缝暗纹 groove ∈ [0, 1]
 * B = 脊顶淡玫瑰矿物霜 crestPeak ∈ [0, 1]
 * A = 冰盖基岩反照因子 iceTone ∈ [0, 1]
 */
function bakeTaurusIRows(pixels, width, height, yStart, yEnd) {
  const TAU = Math.PI * 2;
  for (let py = yStart; py < yEnd; py++) {
    const v = (py + 0.5) / height;
    const phi = (v - 0.5) * Math.PI;
    const cosPhi = Math.cos(phi);
    const y = Math.sin(phi);

    for (let px = 0; px < width; px++) {
      const u = (px + 0.5) / width;
      const theta = u * TAU;
      const x = cosPhi * Math.cos(theta);
      const z = cosPhi * Math.sin(theta);

      // 主大圆双冰脊带（严格传入原装 model.js surfaceHeight）
      const mLat = x * MAIN_BAND[0] + y * MAIN_BAND[1] + z * MAIN_BAND[2];
      const mPhi = Math.atan2(
        x * MAIN_BAND[6] + y * MAIN_BAND[7] + z * MAIN_BAND[8],
        x * MAIN_BAND[3] + y * MAIN_BAND[4] + z * MAIN_BAND[5],
      );
      const mX = (mLat - 0.08) * 3.1;
      const mY = mPhi * 1.4;
      const hMain = surfaceHeight(mX, mY);
      const axisM = 0.17 * Math.sin(4.6 * mY) + 0.07 * Math.sin(17 * mY);
      const troughM = bell((mX - axisM + 0.01) / 0.24);
      const stripeM =
        bell((mX - 0.63 * Math.sin(9 * mY + 1) - 0.68) / 0.055) * 0.24 +
        bell((mX + 0.62 * Math.sin(8.5 * mY) - 0.94) / 0.045) * 0.2;

      // 次级斜交双冰脊带
      const cLat = x * CROSS_BAND[0] + y * CROSS_BAND[1] + z * CROSS_BAND[2];
      const cPhi = Math.atan2(
        x * CROSS_BAND[6] + y * CROSS_BAND[7] + z * CROSS_BAND[8],
        x * CROSS_BAND[3] + y * CROSS_BAND[4] + z * CROSS_BAND[5],
      );
      const cX = (cLat + 0.12) * 3.4;
      const cY = cPhi * 1.4 + 0.7;
      const hCross = surfaceHeight(cX, cY) * 0.74;
      const axisC = 0.17 * Math.sin(4.6 * cY) + 0.07 * Math.sin(17 * cY);
      const troughC = bell((cX - axisC + 0.01) / 0.24) * 0.8;

      // 三级分支细双脊
      const tLat = x * TERT_BAND[0] + y * TERT_BAND[1] + z * TERT_BAND[2];
      const tPhi = Math.atan2(
        x * TERT_BAND[6] + y * TERT_BAND[7] + z * TERT_BAND[8],
        x * TERT_BAND[3] + y * TERT_BAND[4] + z * TERT_BAND[5],
      );
      const hTert = surfaceHeight((tLat - 0.05) * 4.2, tPhi * 1.8) * 0.45;

      const totalH = hMain + hCross + hTert - stripeM * 0.08;
      const ridgeH = Math.max(hMain, hCross, hTert);
      const crestPeak = clamp((ridgeH - 0.07) / 0.18);
      const groove = clamp(Math.max(troughM, troughC) * 0.85 + stripeM * 1.5);

      const frost = 0.48 + 0.25 * Math.sin(16 * mX + 13 * mY) + 0.18 * Math.cos(37 * cX - 24 * cY);
      const bedChaos =
        0.5 +
        0.24 * Math.sin(5.7 * x + 2 * y + 3.1 * z) +
        0.18 * Math.cos(17.6 * y - 11 * z + 4.3 * x) +
        0.11 * ripple(px, py);
      const iceTone = clamp(0.42 + 0.34 * bedChaos + 0.18 * (frost - 0.48) + 0.26 * crestPeak - 0.44 * groove);

      const off = (py * width + px) * 4;
      pixels[off] = Math.round(clamp((totalH + 0.08) / 0.42) * 255);
      pixels[off + 1] = Math.round(groove * 255);
      pixels[off + 2] = Math.round(crestPeak * 255);
      pixels[off + 3] = Math.round(iceTone * 255);
    }
  }
}

/** 测试或外部按需小尺寸同步验证 Taurus I 双冰脊精雕图 */
export function bakeTaurusIAtlasSync(width = 256, height = 128) {
  const pixels = new Uint8Array(width * height * 4);
  bakeTaurusIRows(pixels, width, height, 0, height);
  return pixels;
}

function scheduleReliefUpgrade(THREE) {
  if (reliefReady || reliefScheduled) return;
  if (typeof window === 'undefined') return;
  reliefScheduled = true;

  let pixels = null;
  let nextRow = 0;

  const stepBake = () => {
    if (!pixels) {
      pixels = new Uint8Array(ATLAS_WIDTH * ATLAS_HEIGHT * 4);
    }
    const yEnd = Math.min(ATLAS_HEIGHT, nextRow + CHUNK_ROWS);
    bakeTaurusIRows(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, nextRow, yEnd);
    nextRow = yEnd;

    if (nextRow < ATLAS_HEIGHT) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, ATLAS_WIDTH, ATLAS_HEIGHT, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;

    cachedReliefTex = tex;
    reliefReady = true;
    for (const mat of pendingMaterials) {
      if (!mat || !mat.uniforms) continue;
      mat.uniforms.uReliefTex.value = tex;
      mat.uniforms.uHasRelief.value = 1.0;
      mat.needsUpdate = true;
    }
    pendingMaterials.clear();
  };

  setTimeout(stepBake, 16);
}

/**
 * 判断当前 07/09 目标是否为蟹状星云冰晶环星的卫星 Taurus I（cfrost-i）。
 */
export function isTaurusIOrbit(target, state) {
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
uniform sampler2D uNoiseTex;
uniform sampler2D uReliefTex;
uniform float uHasRelief;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float bell(float x) { return exp(-x * x); }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

// 严格按 (37, 17) Z 切片对齐查 256×256 表（仅供第 0 帧兜底与反照微霜）
float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 dirToEquirect(vec3 p) {
  float u = mod(atan(p.z, p.x), 6.28318530718) / 6.28318530718;
  float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
  return vec2(u, v);
}

vec4 fetchRelief(vec3 p) {
  return texture2D(uReliefTex, dirToEquirect(normalize(p)));
}

float decodeHeight(vec4 texel) {
  return texel.r * 0.042 - 0.008;
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);
  float mu = dot(N, sun);
  float viewZ = sat(dot(N, toEye));

  vec3 deepBase = srgbToLin(vec3(0.071, 0.122, 0.239));
  vec3 cyanIce = srgbToLin(vec3(0.761, 0.941, 0.925));
  vec3 crestPink = srgbToLin(vec3(0.95, 0.85, 0.88));
  vec3 pulsarLight = srgbToLin(vec3(0.92, 1.06, 1.08));

  if (uHasRelief < 0.5) {
    float wobble = 0.16 * (n3(p * 6.5) - 0.5);
    float band1 = p.y * 0.88 + p.x * 0.24 - p.z * 0.41 + wobble;
    float ridge1 = 0.19 * bell((band1 + 0.18) / 0.06) + 0.22 * bell((band1 - 0.17) / 0.065);
    float groove1 = bell(band1 / 0.08);
    float crestPeak = clamp(ridge1 / 0.22, 0.0, 1.0);
    float tone = sat(0.42 + 0.30 * n3(p * 9.0) + 0.24 * crestPeak - 0.42 * groove1);
    vec3 albedo = mix(deepBase, cyanIce, smoothstep(0.14, 0.88, tone));
    albedo = mix(albedo, crestPink, crestPeak * 0.48);
    float incidence = max(0.0, mu) * smoothstep(-0.08, 0.08, mu);
    vec3 nebulaFill = srgbToLin(vec3(0.14, 0.46, 0.50)) * (0.095 * sat(mu + 0.45) + 0.036);
    vec3 col = albedo * (pulsarLight * 0.92 * spow(incidence, 0.68) + nebulaFill);
    col += srgbToLin(vec3(0.32, 0.76, 0.78)) * spow(1.0 - viewZ, 3.2) * (0.09 + 0.40 * sat(mu + 0.45));
    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  vec4 texel = fetchRelief(p);
  float hC = decodeHeight(texel);
  float grooveMask = texel.g;
  float crestPeak = texel.b;
  float iceTone = texel.a;

  // 球面切平面微分法线重建（极区步长平滑与梯度限幅）
  vec3 upRef = abs(p.y) > 0.89 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec3 t1 = normalize(cross(upRef, p));
  vec3 t2 = cross(p, t1);
  float polarMix = smoothstep(0.87, 0.99, abs(p.y));
  float eps = mix(0.0024, 0.0068, polarMix);

  float hT1 = decodeHeight(fetchRelief(p + t1 * eps)) - decodeHeight(fetchRelief(p - t1 * eps));
  float hT2 = decodeHeight(fetchRelief(p + t2 * eps)) - decodeHeight(fetchRelief(p - t2 * eps));
  vec3 slope = clamp((t1 * hT1 + t2 * hT2) / (2.0 * eps), vec3(-1.35), vec3(1.35));
  vec3 nDetail = normalize(N - slope * mix(0.88, 0.28, polarMix));

  // 8 步光线步进自阴影：突显平行双冰脊墙遮蔽中央凹槽的真实阴影
  float castShade = 1.0;
  if (mu > -0.15 && mu < 0.56) {
    float march = 0.0045;
    for (int i = 0; i < 8; i++) {
      float hRay = decodeHeight(fetchRelief(p + sun * march));
      float gap = hC + march * mu - hRay + 0.00045;
      castShade = min(castShade, smoothstep(-0.0030, 0.0012, gap));
      march *= 1.48;
    }
    castShade = mix(0.24, 1.0, castShade);
  }

  float frostMicro = (n3(p * 72.0) - 0.5) * 0.08;
  float tone = sat(iceTone + frostMicro);
  vec3 albedo = mix(deepBase, cyanIce, smoothstep(0.14, 0.88, tone));
  albedo = mix(albedo, crestPink, crestPeak * 0.48);

  float rawNdl = max(0.0, dot(nDetail, sun));
  float incidence = mix(max(0.0, mu), rawNdl, 0.78) * castShade * smoothstep(-0.08, 0.08, mu);
  float fresnel = spow(1.0 - viewZ, 3.2);

  vec3 nebulaFill = srgbToLin(vec3(0.14, 0.46, 0.50)) * (0.095 * sat(mu + 0.45) + 0.036);
  vec3 col = albedo * (pulsarLight * 0.94 * spow(incidence, 0.68) + nebulaFill);
  col += srgbToLin(vec3(0.03, 0.16, 0.22)) * (1.0 - grooveMask * 0.6) * sat(mu + 0.5) * 0.18;
  float iceGlare = spow(sat(dot(nDetail, normalize(sun + toEye))), 28.0);
  col += iceGlare * pulsarLight * (0.12 + 0.20 * crestPeak) * castShade * smoothstep(-0.06, 0.10, mu);
  col += fresnel * srgbToLin(vec3(0.32, 0.76, 0.78)) * (0.09 + 0.40 * sat(mu + 0.45));

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Taurus I (cfrost-i) 原生 07/09 真身球体 */
export function createTaurusIOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createTaurusIOrbitGlobe: invalid radius ${radius}`);
  }

  const noiseTex = new THREE.DataTexture(
    getNoiseBytes().slice(),
    NOISE_SIZE,
    NOISE_SIZE,
    THREE.RGBAFormat,
  );
  noiseTex.wrapS = THREE.RepeatWrapping;
  noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.minFilter = THREE.LinearFilter;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.generateMipmaps = false;
  noiseTex.needsUpdate = true;

  const fallbackTex = new THREE.DataTexture(new Uint8Array([128, 128, 0, 128]), 1, 1, THREE.RGBAFormat);
  fallbackTex.needsUpdate = true;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uReliefTex: { value: reliefReady ? cachedReliefTex : fallbackTex },
      uHasRelief: { value: reliefReady ? 1.0 : 0.0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  if (!reliefReady) {
    pendingMaterials.add(material);
    scheduleReliefUpgrade(THREE);
  }

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'cfrost-i-native-globe';
  mesh.userData = {
    taurusINativeOrbit: true,
    nativeTrueFormGlobe: true,
    airless: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    noiseTex.dispose();
    fallbackTex.dispose();
  });

  return mesh;
}
