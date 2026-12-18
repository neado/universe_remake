/**
 * Cen 外轨气巨星（alpha-cen-ab · 半人马座 α A/B 外轨虚构气态巨行星）原生 07+09 真身球体模块
 * （混合实时高频流体升舱版）
 *
 * 严格移植自 `src/celestial-observers/alpha-cen-ab/index.js` 的 3D 云带物理场：
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：768×384 -> 2048×1024 宏观气象图集，精确雕刻
 *   4 座大型椭圆形风暴涡旋（(29°,-24°) 主风暴眼、(-81°,28°)、(123°,-37°)、(-147°,-14°)）、
 *   6 处低光深层云隙热窗与 (45°,18°) 亮白高云堤；
 * - 片元端融合实时 3D 4 层旋转 FBM 域翘曲细丝 + 迎风面云脊自阴影 + 4.7μm 深层热辐射 + ACES 暗面反差补偿。
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'alpha-cen-ab';
const ROUTE_ID = 'atlas-orbit:alpha-cen-ab';
const NOISE_SIZE = 256;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

function createRng(seed = 0xa1face) {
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

/** 生成满足 (37, 17) Z 切片偏移对齐的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0xa1face);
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
  const tex = new THREE.DataTexture(new Uint8Array([220, 175, 130, 148]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行分片异步烘焙 768×384 -> 2048×1024 Cen 外轨气巨星 4 风眼 + 6 热窗宏观大气图集 */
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
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rampJS = (a, b, x) => {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const rad = (deg) => (deg * Math.PI) / 180;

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

  function makeBasis(lonDeg, latDeg) {
    const lon = rad(lonDeg);
    const lat = rad(latDeg);
    const cx = Math.cos(lat) * Math.cos(lon);
    const cy = Math.sin(lat);
    const cz = Math.cos(lat) * Math.sin(lon);
    const upX = 0;
    const upY = Math.abs(cy) < 0.92 ? 1 : 0;
    const upZ = Math.abs(cy) < 0.92 ? 0 : 1;
    let ex = upY * cz - upZ * cy;
    let ey = upZ * cx - upX * cz;
    let ez = upX * cy - upY * cx;
    const el = Math.hypot(ex, ey, ez);
    ex /= el;
    ey /= el;
    ez /= el;
    const nx = cy * ez - cz * ey;
    const ny = cz * ex - cx * ez;
    const nz = cx * ey - cy * ex;
    return { cx, cy, cz, ex, ey, ez, nx, ny, nz };
  }

  const swirls = [
    { ...makeBasis(29, -24), wRad: rad(22), hRad: rad(9), str: 3.5, amp: 1.0 },
    { ...makeBasis(-81, 28), wRad: rad(18), hRad: rad(9), str: -3.1, amp: 0.76 },
    { ...makeBasis(123, -37), wRad: rad(16), hRad: rad(8), str: 2.9, amp: 0.66 },
    { ...makeBasis(-147, -14), wRad: rad(18), hRad: rad(8), str: -2.9, amp: 0.74 },
  ];

  const bankB = { ...makeBasis(45, 18), wRad: rad(14), hRad: rad(7), amp: 1.0 };
  const gaps = [
    { ...makeBasis(-24, 11), wRad: rad(8), hRad: rad(3.3), amp: 0.98 },
    { ...makeBasis(-40, 10), wRad: rad(11), hRad: rad(2.4), amp: 0.33 },
    { ...makeBasis(63, -8), wRad: rad(12), hRad: rad(3.7), amp: 0.79 },
    { ...makeBasis(102, 12), wRad: rad(8), hRad: rad(4.0), amp: 0.81 },
    { ...makeBasis(-74, -16), wRad: rad(8), hRad: rad(3.2), amp: 0.68 },
    { ...makeBasis(-131, 1), wRad: rad(10), hRad: rad(3.6), amp: 0.69 },
  ];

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

  function evalBlobJS(px, py, pz, b) {
    const dot = px * b.cx + py * b.cy + pz * b.cz;
    if (dot < 0.35) return 0;
    const rx = px - b.cx;
    const ry = py - b.cy;
    const rz = pz - b.cz;
    const u = (rx * b.ex + ry * b.ey + rz * b.ez) / b.wRad;
    const v = (rx * b.nx + ry * b.ny + rz * b.nz) / b.hRad;
    const r2 = u * u + v * v;
    return r2 > 9 ? 0 : Math.exp(-0.5 * r2) * b.amp;
  }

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

          let fx = px;
          let fy = py;
          let fz = pz;
          let eye = 0;
          let curl = 0;

          for (let sIdx = 0; sIdx < 4; sIdx++) {
            const s = swirls[sIdx];
            const cosA = px * s.cx + py * s.cy + pz * s.cz;
            if (cosA < 0.3) continue;
            const rx = px - s.cx;
            const ry = py - s.cy;
            const rz = pz - s.cz;
            const a = (rx * s.ex + ry * s.ey + rz * s.ez) / s.wRad;
            const b = (rx * s.nx + ry * s.ny + rz * s.nz) / s.hRad;
            const r2 = a * a + b * b;
            if (r2 > 10) continue;
            const t = s.str * Math.exp(-r2 * 0.56);
            const ct = Math.cos(t);
            const st = Math.sin(t);
            const dx = (a * (ct - 1) - b * st) * s.wRad;
            const dy = (a * st + b * (ct - 1)) * s.hRad;
            fx += dx * s.ex + dy * s.nx;
            fy += dx * s.ey + dy * s.ny;
            fz += dx * s.ez + dy * s.nz;
            const fil = 0.5 + 0.5 * Math.sin(13 * Math.sqrt(Math.max(r2, 1e-6)) + 2 * Math.atan2(b, a) - 2.2 * t);
            eye = Math.max(eye, s.amp * Math.exp(-r2 * 1.65));
            curl += s.amp * (fil - 0.52) * Math.exp(-r2 * 0.72);
          }

          const fl = Math.hypot(fx, fy, fz);
          fx /= fl;
          fy /= fl;
          fz /= fl;

          const bN = n3JS(fx * 5 + 1.1, fy * 8 + 3.7, fz * 5 + 2.3);
          const nN = n3JS(fx * 14 + 4.1, fy * 24 + 0.7, fz * 14 + 5.9);
          const fine = n3JS(fx * 32 + 7.3, fy * 48 + 2.1, fz * 32 + 9.1);
          const latFlow = Math.asin(clamp01((fy + 1) * 0.5) * 2 - 1);
          const warped = latFlow + 0.043 * (bN - 0.5) + 0.021 * (nN - 0.5) + 0.004 * Math.sin(fx * 9 + fz * 9);
          const phaseMix = fx * 4 + fz * 4;
          const ribbon = 0.51 * Math.cos(warped * 19.4 + 0.31 * Math.sin(phaseMix))
            + 0.31 * Math.cos(warped * 30.3 + 0.47 * Math.cos(phaseMix * 0.7))
            + 0.18 * Math.cos(warped * 66 + 1.14 * Math.sin(phaseMix * 1.7));

          const bank = evalBlobJS(px, py, pz, bankB);
          let gapSum = 0;
          for (let gIdx = 0; gIdx < gaps.length; gIdx++) gapSum += evalBlobJS(px, py, pz, gaps[gIdx]);
          const gapFilaments = clamp01(gapSum * (0.94 + 0.16 * nN + 0.13 * curl));

          const tau = Math.max(
            0.04,
            Math.min(
              3.6,
              (1.5 + 0.69 * ribbon + 0.63 * (bN - 0.5) + 0.56 * (nN - 0.5) + 0.23 * (fine - 0.5) + 0.86 * bank + 0.78 * eye + 0.66 * curl) * (1 - 0.96 * gapFilaments) + 0.045,
            ),
          );
          const pigment = clamp01(0.54 - 0.25 * ribbon - 0.31 * (nN - 0.5) - 0.16 * (fine - 0.5) + 0.38 * eye + 0.19 * curl);
          const rC = lerp(1.0, 0.635, pigment) * (1 - 0.78 * gapFilaments);
          const gC = lerp(0.933, 0.357, pigment) * (1 - 0.84 * gapFilaments);
          const bC = lerp(0.792, 0.263, pigment) * (1 - 0.88 * gapFilaments);
          const cloudH = clamp01((tau / 3.2) * (1 - 0.85 * gapFilaments));

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp01(rC) * 255);
          macroBytes[idx + 1] = Math.round(clamp01(gC) * 255);
          macroBytes[idx + 2] = Math.round(clamp01(bC) * 255);
          macroBytes[idx + 3] = Math.round(cloudH * 255);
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
 * 判断当前 07/09 目标是否为半人马座预设巨行星 Cen 外轨气巨星（alpha-cen-ab）。
 */
export function isAlphaCenABOrbit(target, state) {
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

const float AC_TAU = 6.28318530718;
const float AC_PI = 3.14159265359;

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

// 实时 3D 4 层渐进旋转 FBM 域翘曲细丝，赋予木星级风暴边缘拉丝锐度
vec2 evalTurbulentFilaments(vec3 n, float eqBand) {
  float latShear = 0.11 * sin(n.y * 19.0) + 0.045 * sin(n.y * 44.0 + 0.6) + 0.018 * cos(n.y * 89.0);
  float drift = uWeatherTime * (0.0045 + 0.0035 * exp(-7.0 * n.y * n.y));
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

  float mu = dot(N, sun);
  float viewCos = sat(dot(N, toEye));
  float eqBand = exp(-3.5 * p.y * p.y);

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.z, p.x) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 point = vec2(lon / AC_TAU + uWeatherTime * 0.0014, lat / AC_PI) + 0.5;

  vec3 macroSrgb = vec3(0.84, 0.65, 0.48);
  float macroH = 0.55;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float belt = 0.5 + 0.36 * cos(19.4 * p.y) + 0.14 * n3(p * 8.0);
    macroH = sat(belt);
    macroSrgb = mix(vec3(0.635, 0.357, 0.263), vec3(1.0, 0.933, 0.792), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.8, 0.45, 1.18);

  float fineH = clamp(macroH + filC.x * 0.32, 0.0, 1.0);
  vec3 ochreBelt = vec3(0.48, 0.22, 0.14);
  vec3 warmAmber = vec3(0.84, 0.56, 0.36);
  vec3 creamCloud = vec3(1.00, 0.935, 0.80);

  vec3 streakHue = mix(ochreBelt, warmAmber, smoothstep(0.14, 0.54, fineH));
  streakHue = mix(streakHue, creamCloud, smoothstep(0.56, 0.88, fineH + filC.y * 0.14));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.58);
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);

  float lit = spow(sat((mu + 0.065) / 1.065), 0.74);
  float emitMu = clamp(viewCos, 0.18, 1.0);
  vec3 cloudLin = srgbToLin(pigmentSrgb) * (0.76 + 0.24 * sqrt(viewCos));

  float limb = 0.085 * spow(1.0 - viewCos, 3.0);
  vec3 limbWarm = srgbToLin(vec3(0.847, 0.671, 0.459));
  cloudLin = mix(cloudLin, limbWarm, limb);

  // 4.7μm 深层云隙热红辐射（尤在暗面与深云洞处穿透透出）
  float gapHeat = exp(-macroH * 10.5) * smoothstep(-0.3, 0.2, 0.35 - macroH);
  vec3 deepThermal = srgbToLin(vec3(0.52, 0.11, 0.025)) * spow(gapHeat / emitMu, 0.55) * 0.34;

  vec3 nightAmbient = srgbToLin(vec3(0.018, 0.015, 0.026));
  vec3 alphaCenLight = srgbToLin(vec3(1.08, 0.98, 0.86));
  vec3 col = cloudLin * (nightAmbient + alphaCenLight * (0.02 + 1.08 * lit)) + deepThermal;

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Cen 外轨气巨星 (alpha-cen-ab) 原生 07/09 真身球体 */
export function createAlphaCenABOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createAlphaCenABOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'alpha-cen-ab-native-globe';
  mesh.userData = {
    alphaCenABNativeOrbit: true,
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
