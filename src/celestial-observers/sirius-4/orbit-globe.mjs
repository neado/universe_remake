/**
 * Sirius IV（sirius-4 · 天狼星 A/B 双星系虚构冰巨星）原生 07+09 真身球体模块（混合实时高频流体升舱版）
 *
 * 严格移植自 `src/celestial-observers/sirius-4/index.js`：
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：768×384 -> 2048×1024 深钴皇家蓝甲烷云海、
 *   南纬 (-0.55, -0.34) 大暗斑反气旋、5 处伴生高空离散亮白甲烷冰晶卷云（patch/plume/polar/streak/tail）；
 * - 片元端实时 3D 4 层旋转 FBM 域翘曲细丝 + 迎风面云脊自阴影 + 甲烷斜光程吸收 + ACES 深邃暗面反差。
 */

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-4';
const ROUTE_ID = 'atlas-orbit:sirius-4';
const NOISE_SIZE = 256;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

function createRng(seed = 0x4f78c8) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
let cachedWeatherTex = null;
let weatherReady = false;
let weatherScheduled = false;
const pendingMaterials = new Set();

function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x4f78c8);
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

function createFallbackWeatherTex(THREE) {
  const tex = new THREE.DataTexture(new Uint8Array([38, 92, 198, 128]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行异步烘焙 768×384 -> 2048×1024 Sirius IV 大暗斑与亮白甲烷卷云图集 */
function scheduleWeatherUpgrade(THREE, material) {
  if (weatherReady && cachedWeatherTex) {
    material.uniforms.uWeatherTex.value = cachedWeatherTex;
    material.uniforms.uHasWeather.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (weatherScheduled) return;
  weatherScheduled = true;
  if (typeof window === 'undefined') return;

  const grain = getNoiseBytes();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ramp = (x, a, b) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function n3JS(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    let fx = x - ix;
    let fy = y - iy;
    let fz = z - iz;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    let ux = ix + fx + 37 * iz;
    let vy = iy + fy + 17 * iz;
    ux -= Math.floor(ux / 256) * 256;
    vy -= Math.floor(vy / 256) * 256;
    const x0 = Math.floor(ux) & 255;
    const y0 = Math.floor(vy) & 255;
    const x1 = (x0 + 1) & 255;
    const y1 = (y0 + 1) & 255;
    const tx = ux - Math.floor(ux);
    const ty = vy - Math.floor(vy);
    const o00 = (x0 + (y0 << 8)) << 2;
    const o10 = (x1 + (y0 << 8)) << 2;
    const o01 = (x0 + (y1 << 8)) << 2;
    const o11 = (x1 + (y1 << 8)) << 2;
    const rVal = (grain[o00] + (grain[o10] - grain[o00]) * tx + ((grain[o01] + (grain[o11] - grain[o01]) * tx) - (grain[o00] + (grain[o10] - grain[o00]) * tx)) * ty) / 255;
    const gVal = (grain[o00 + 1] + (grain[o10 + 1] - grain[o00 + 1]) * tx + ((grain[o01 + 1] + (grain[o11 + 1] - grain[o01 + 1]) * tx) - (grain[o00 + 1] + (grain[o10 + 1] - grain[o00 + 1]) * tx)) * ty) / 255;
    return rVal + (gVal - rVal) * fz;
  }

  function field3JS(x, y, z) {
    let t = 0;
    let s = 0.51;
    let px = x;
    let py = y;
    let pz = z;
    for (let i = 0; i < 4; i++) {
      t += (n3JS(px, py, pz) - 0.5) * s;
      px = px * 2.06 + 14.3;
      py = py * 2.06 + 6.9;
      pz = pz * 2.06 + 11.1;
      s *= 0.50;
    }
    return t;
  }

  function makePatch(lon, lat, sx, sy, tilt, w) {
    const cx = Math.cos(lat) * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = Math.cos(lat) * Math.sin(lon);
    const eL = Math.hypot(-cz, 0, cx);
    const ex = -cz / eL;
    const ez = cx / eL;
    const nx = cy * ez;
    const ny = cz * ex - cx * ez;
    const nz = -cy * ex;
    return { cx, cy, cz, ex, ez, nx, ny, nz, invSx: 1 / sx, invSy: 1 / sy, tilt, w };
  }

  const darkSpotP = makePatch(-0.55, -0.34, 0.26, 0.11, -0.32, 1.0);
  const cirrusPatches = [
    makePatch(-0.48, -0.22, 0.36, 0.068, -0.18, 0.94),
    makePatch(0.72, 0.26, 0.30, 0.079, 0.23, 0.72),
    makePatch(1.85, -0.64, 0.56, 0.085, -0.04, 0.70),
    makePatch(-2.05, 0.48, 0.48, 0.042, 0.06, 0.48),
    makePatch(2.55, -0.18, 0.32, 0.044, 0.42, 0.44),
  ];

  function evalPatchJS(px, py, pz, p) {
    const dotP = px * p.cx + py * p.cy + pz * p.cz;
    if (dotP < 0.25) return 0;
    const dx = px - p.cx;
    const dy = py - p.cy;
    const dz = pz - p.cz;
    const m = dx * p.ex + dz * p.ez;
    const n = dx * p.nx + dy * p.ny + dz * p.nz + p.tilt * m + 0.36 * m * m;
    const u = m * p.invSx;
    const v = n * p.invSy;
    return Math.exp(-(u * u + v * v)) * ramp(dotP, 0.25, 0.65) * p.w;
  }

  const MAC_W = 768;
  const MAC_H = 384;
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const macroBytes = new Uint8Array(MAC_W * MAC_H * 4);
  const pixels = new Uint8Array(WEATHER_W * WEATHER_H * 4);

  const cosLon = new Float32Array(MAC_W);
  const sinLon = new Float32Array(MAC_W);
  for (let i = 0; i < MAC_W; i++) {
    const lon = (i / MAC_W - 0.5) * TAU;
    cosLon[i] = Math.cos(lon);
    sinLon[i] = Math.sin(lon);
  }
  const outX0 = new Int32Array(WEATHER_W);
  const outX1 = new Int32Array(WEATHER_W);
  const outTx = new Float32Array(WEATHER_W);
  for (let i = 0; i < WEATHER_W; i++) {
    const fx = (i / WEATHER_W) * MAC_W;
    const x0 = Math.floor(fx) % MAC_W;
    outX0[i] = x0;
    outX1[i] = (x0 + 1) % MAC_W;
    outTx[i] = fx - Math.floor(fx);
  }

  let mRow = 0;
  let outRow = 0;

  function stepBake() {
    if (mRow < MAC_H) {
      const endM = Math.min(MAC_H, mRow + 128);
      for (let j = mRow; j < endM; j++) {
        const lat = (j / (MAC_H - 1) - 0.5) * PI;
        const cl = Math.cos(lat);
        const sy = Math.sin(lat);
        const rowOff = j * MAC_W;

        for (let i = 0; i < MAC_W; i++) {
          const px = cosLon[i] * cl;
          const py = sy;
          const pz = sinLon[i] * cl;

          const mild = field3JS(px * 4.5, py * 9.5, pz * 4.5);
          const warp = mild * 0.22 + field3JS(px * 9, py * 18, pz * 9) * 0.08;
          const wLat = lat + warp * 0.45 + 0.04 * Math.sin(6 * px + 5 * py);
          const fibre = 0.43 * (n3JS(px * 7.5, py * 22, pz * 7.5) - 0.5)
            + 0.36 * (n3JS(px * 15, py * 48, pz * 15) - 0.5)
            + 0.21 * (n3JS(px * 32, py * 86, pz * 32) - 0.5);
          const curl = 0.50 + 0.50 * Math.sin(26 * wLat + 6.5 * mild);

          const darkSpot = evalPatchJS(px, py, pz, darkSpotP);
          const deck = clamp(0.42 + curl * 0.22 + mild * 0.28 + fibre * 0.30 - 0.34 * darkSpot, 0, 1);

          const threads = clamp((fibre + 0.32) * 1.75, 0, 1);
          let patchSum = 0;
          for (let c = 0; c < cirrusPatches.length; c++) patchSum += evalPatchJS(px, py, pz, cirrusPatches[c]);
          const polarRibbon = ramp(Math.abs(py), 0.66, 0.94) * (0.45 + 0.55 * curl);
          const highCloud = clamp((patchSum + polarRibbon * 0.42) * (0.52 + 0.85 * threads) * (0.76 + 0.24 * mild), 0, 1);

          const tDeck = ramp(deck, 0.14, 0.82);
          let rC = lerp(0.045, 0.26, tDeck);
          let gC = lerp(0.115, 0.47, tDeck);
          let bC = lerp(0.32, 0.82, tDeck);

          const hc = highCloud * 0.90;
          rC = lerp(rC, 0.84, hc);
          gC = lerp(gC, 0.96, hc);
          bC = lerp(bC, 1.00, hc);

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp(rC, 0, 1) * 255);
          macroBytes[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
          macroBytes[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
          macroBytes[idx + 3] = Math.round(clamp(0.55 * deck + 0.65 * highCloud, 0, 1) * 255);
        }
      }
      mRow = endM;
      setTimeout(stepBake, 0);
      return;
    }

    const endOut = Math.min(WEATHER_H, outRow + 256);
    for (let j = outRow; j < endOut; j++) {
      const fy = (j / (WEATHER_H - 1)) * (MAC_H - 1);
      const y0 = Math.floor(fy);
      const y1 = Math.min(MAC_H - 1, y0 + 1);
      const ty = fy - y0;
      const wTop = 1 - ty;
      const r0 = y0 * MAC_W;
      const r1 = y1 * MAC_W;
      const outBase = j * WEATHER_W;
      for (let i = 0; i < WEATHER_W; i++) {
        const x0 = outX0[i];
        const x1 = outX1[i];
        const tx = outTx[i];
        const w00 = (1 - tx) * wTop;
        const w10 = tx * wTop;
        const w01 = (1 - tx) * ty;
        const w11 = tx * ty;
        const o00 = (r0 + x0) << 2;
        const o10 = (r0 + x1) << 2;
        const o01 = (r1 + x0) << 2;
        const o11 = (r1 + x1) << 2;
        const dst = (outBase + i) << 2;
        pixels[dst] = (macroBytes[o00] * w00 + macroBytes[o10] * w10 + macroBytes[o01] * w01 + macroBytes[o11] * w11) | 0;
        pixels[dst + 1] = (macroBytes[o00 + 1] * w00 + macroBytes[o10 + 1] * w10 + macroBytes[o01 + 1] * w01 + macroBytes[o11 + 1] * w11) | 0;
        pixels[dst + 2] = (macroBytes[o00 + 2] * w00 + macroBytes[o10 + 2] * w10 + macroBytes[o01 + 2] * w01 + macroBytes[o11 + 2] * w11) | 0;
        pixels[dst + 3] = (macroBytes[o00 + 3] * w00 + macroBytes[o10 + 3] * w10 + macroBytes[o01 + 3] * w01 + macroBytes[o11 + 3] * w11) | 0;
      }
    }
    outRow = endOut;
    if (outRow < WEATHER_H) {
      setTimeout(stepBake, 0);
      return;
    }

    const tex = new THREE.DataTexture(pixels, WEATHER_W, WEATHER_H, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    cachedWeatherTex = tex;
    weatherReady = true;
    for (const mat of pendingMaterials) {
      if (mat?.uniforms?.uWeatherTex) {
        mat.uniforms.uWeatherTex.value = tex;
        mat.uniforms.uHasWeather.value = 1.0;
      }
    }
    pendingMaterials.clear();
  }

  setTimeout(stepBake, 16);
}

/**
 * 判断当前 07/09 目标是否为天狼星系深蓝冰巨星 Sirius IV（sirius-4）。
 */
export function isSirius4Orbit(target, state) {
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
uniform sampler2D uWeatherTex;
uniform float uHasWeather;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

const float S4_TAU = 6.28318530718;
const float S4_PI = 3.14159265359;

float sat(float x) { return clamp(x, 0.0, 1.0); }
float sq(float x) { return x * x; }
float spow(float x, float e) { return pow(max(x, 1e-5), e); }

vec3 srgbToLin(vec3 c) {
  return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float n3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
  vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
  return mix(rg.x, rg.y, f.z);
}

vec2 evalTurbulentFilaments(vec3 n, float eqBand) {
  float latShear = 0.11 * sin(n.y * 19.0) + 0.044 * sin(n.y * 44.0 + 0.6) + 0.018 * cos(n.y * 88.0);
  float drift = uWeatherTime * (0.0046 + 0.0035 * exp(-7.0 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.55;
  vec3 q = p * vec3(11.0, 42.0, 11.0);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q), n3(q + vec3(29.3, 13.7, 41.1)));
    q.xz = rot2(w.x * 1.45 * amp) * q.xz;
    q.y += w.y * 2.3 * amp;
    q = q * 1.92 + vec3(5.2, -3.1, 7.7);
    amp *= 0.64;
  }

  float silkA = n3(q * vec3(0.42, 0.85, 0.42));
  float silkB = n3(q * vec3(0.95, 1.85, 0.95) + 19.0);
  float cirrus = n3(p * vec3(48.0, 175.0, 48.0) + vec3(silkA * 1.8, silkB * 2.6, 0.0));
  float microWisp = n3(p * vec3(115.0, 340.0, 115.0) - vec3(cirrus * 1.6, 0.0, silkA * 1.6));

  float shearRipple = sin(q.y * 0.42 + silkA * 3.8 + cirrus * 2.4);
  float filament = (silkA * 0.46 + silkB * 0.34 + cirrus * 0.42 + microWisp * 0.28) * (0.68 + 0.32 * eqBand);
  float ridge = clamp(shearRipple * 0.5 + 0.5 + cirrus * 0.55, 0.0, 1.0);
  return vec2(filament, ridge);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float eqBand = exp(-3.5 * p.y * p.y);

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.z, p.x) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 point = vec2(lon / S4_TAU + uWeatherTime * 0.0014, lat / S4_PI) + 0.5;

  vec3 macroSrgb = vec3(0.20, 0.42, 0.78);
  float macroH = 0.46;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float band = 0.48 + 0.36 * cos(24.0 * p.y) + 0.14 * n3(p * 8.0);
    macroH = sat(band);
    macroSrgb = mix(vec3(0.055, 0.135, 0.34), vec3(0.32, 0.60, 0.90), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.9, 0.44, 1.18);

  float fineH = clamp(macroH + filC.x * 0.34, 0.0, 1.0);
  vec3 deepMethane = vec3(0.036, 0.102, 0.28);
  vec3 royalBlue = vec3(0.25, 0.48, 0.84);
  vec3 iceCirrus = vec3(0.86, 0.96, 1.00);
  vec3 streakHue = mix(deepMethane, royalBlue, smoothstep(0.16, 0.56, fineH));
  streakHue = mix(streakHue, iceCirrus, smoothstep(0.62, 0.90, fineH + filC.y * 0.14));

  // 甲烷倾斜光程吸收
  float slant = 0.5 * (1.0 + 1.0 / max(0.28, limb));
  float methaneAtten = exp(-0.38 * slant * (1.0 - smoothstep(0.55, 0.92, macroH) * 0.72));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.58) * methaneAtten;
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(pigmentSrgb);

  float diffuse = spow(max(mu, 0.0), 0.62) * (0.66 + 0.34 * spow(limb, 0.40));
  vec3 siriusLight = srgbToLin(vec3(0.96, 1.04, 1.15));
  vec3 nightTint = srgbToLin(vec3(0.015, 0.028, 0.068));

  vec3 col = tint * (nightTint + siriusLight * diffuse);
  float rim = spow(1.0 - limb, 3.0);
  col += srgbToLin(vec3(0.28, 0.62, 0.96)) * rim * (0.14 + 0.86 * smoothstep(-0.36, 0.42, mu));
  col += srgbToLin(vec3(0.70, 0.90, 1.0)) * spow(1.0 - limb, 14.0) * smoothstep(-0.22, 0.36, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Sirius IV (sirius-4) 原生 07/09 真身球体 */
export function createSirius4OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createSirius4OrbitGlobe: invalid radius ${radius}`);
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

  const fallbackWeatherTex = createFallbackWeatherTex(THREE);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uLight: { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() },
      uNoiseTex: { value: noiseTex },
      uWeatherTex: { value: weatherReady && cachedWeatherTex ? cachedWeatherTex : fallbackWeatherTex },
      uHasWeather: { value: weatherReady && cachedWeatherTex ? 1.0 : 0.0 },
      uWeatherTime: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });

  scheduleWeatherUpgrade(THREE, material);

  const geometry = new THREE.SphereGeometry(radius, 96, 64);
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'sirius-4-native-globe';
  mesh.userData = {
    sirius4NativeOrbit: true,
    nativeTrueFormGlobe: true,
  };

  let disposed = false;
  material.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(material);
    fallbackWeatherTex.dispose();
    noiseTex.dispose();
  });

  return mesh;
}
