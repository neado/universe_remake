/**
 * Carina e（carina-e · 船底座蓝巨星系深蓝极光冰巨星）原生 07+09 真身球体与青蓝极光冰环模块
 * （混合实时高频流体 · 4096 环带升舱版）
 *
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：
 *   1) 4096×1 青蓝极光冰环光深剖面 DataTexture（1.28R–2.34R，多段主环、极细共振环与暗缝，零 fwidth）；
 *   2) 768×384 宏观解算 -> 2048×1024 极光甲烷涡旋与极区椭圆极光图集，与球体片元实时
 *      4 层旋转 FBM 域翘曲细丝 + 迎风面云脊自阴影 + ACES 深邃暗面反差混合渲染。
 */

const SYSTEM_ID = 'carina';
const BODY_ID = 'carina-e';
const ROUTE_ID = 'atlas-orbit:carina-e';
const RING_INNER = 1.28;
const RING_OUTER = 2.34;
const DEPTH_LIMIT = 2.0;
const RING_TEX_WIDTH = 4096;
const NOISE_SIZE = 256;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const bell = (x) => Math.exp(-x * x);

/** 4096 级高精度青蓝极光冰环光深剖面（1.28R–2.34R） */
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const zone = (a, b, e) => ramp(r, a, a + e) * (1 - ramp(r, b - e, b));
  const envelope = 0.26 * zone(1.28, 1.48, 0.025)
    + 1.12 * zone(1.50, 1.88, 0.012)
    + 0.66 * zone(1.94, 2.18, 0.012)
    + 0.44 * bell((r - 2.275) / 0.014)
    + 0.28 * bell((r - 1.425) / 0.004)
    + 0.32 * bell((r - 2.215) / 0.005);
  const gaps = (1 - 0.92 * bell((r - 1.665) / 0.010))
    * (1 - 0.95 * bell((r - 1.910) / 0.013))
    * (1 - 0.84 * bell((r - 2.072) / 0.007))
    * (1 - 0.78 * bell((r - 1.568) / 0.004));
  const ripple = 0.86 + 0.09 * Math.sin(185 * r) + 0.06 * Math.cos(490 * r);
  return clamp(envelope * gaps * ripple, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x4b89e6) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
let cachedRingDepthBytes = null;
let cachedWeatherTex = null;
let weatherReady = false;
let weatherScheduled = false;
const pendingMaterials = new Set();

/** 生成严格满足 IQ 3D 噪声切片 (37, 17) 对齐偏移的 256×256 RGBA 查找表 */
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x4b89e6);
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

function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = RING_INNER + ((i + 0.5) / RING_TEX_WIDTH) * (RING_OUTER - RING_INNER);
    const tau = ringOpticalDepth(r);
    const v = Math.round(clamp((tau / DEPTH_LIMIT) * 255, 0, 255));
    const fine = Math.round(clamp((0.5 + 0.5 * Math.sin(240 * r)) * 255, 0, 255));
    bytes[4 * i] = v;
    bytes[4 * i + 1] = fine;
    bytes[4 * i + 2] = v;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

function createFallbackWeatherTex(THREE) {
  const tex = new THREE.DataTexture(new Uint8Array([32, 92, 198, 128]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行切片异步烘焙 768×384 -> 2048×1024 Carina e 极光甲烷宏观大气图集 */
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
    return rVal + (gVal - rVal) * fz - 0.5;
  }

  const fbm3 = (px, py, pz) => n3JS(px, py, pz) * 0.55 + n3JS(2.05 * px + 11, 2.05 * py + 7, 2.05 * pz + 13) * 0.30 + n3JS(4.15 * px - 5, 4.15 * py + 3, 4.15 * pz - 9) * 0.15;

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

  // 主涡旋中心 (lon = -1.18, lat = 0.24) + 次反气旋 (lon = 1.65, lat = -0.32)
  const vcX = Math.cos(0.24) * Math.cos(-1.18);
  const vcY = Math.sin(0.24);
  const vcZ = Math.cos(0.24) * Math.sin(-1.18);
  const upL = Math.hypot(-vcZ, 0, vcX);
  const eX = -vcZ / upL;
  const eZ = vcX / upL;
  const nX = vcY * eZ;
  const nY = vcZ * eX - vcX * eZ;
  const nZ = -vcY * eX;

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

          const dotV = px * vcX + py * vcY + pz * vcZ;
          let pfx = px;
          let pfy = py;
          let pfz = pz;
          let vStr = 0;
          let vRad = 9;
          if (dotV > 0.35) {
            const dx = px - vcX;
            const dy = py - vcY;
            const dz = pz - vcZ;
            const vx = dx * eX + dz * eZ;
            const vy = (dx * nX + dy * nY + dz * nZ) * 1.8;
            const r2 = vx * vx + vy * vy;
            vRad = Math.sqrt(r2);
            const vMask = ramp(dotV, 0.35, 0.72);
            vStr = Math.exp(-37.21 * r2) * vMask;
            const ang = 4.6 * vStr;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            const cx = ca * vx - sa * vy;
            const cy = sa * vx + ca * vy;
            const rx = px + ((cx - vx) * eX + ((cy - vy) / 1.8) * nX) * 0.46;
            const ry = py + ((cy - vy) / 1.8) * nY * 0.46;
            const rz = pz + ((cx - vx) * eZ + ((cy - vy) / 1.8) * nZ) * 0.46;
            const rL = Math.hypot(rx, ry, rz);
            pfx = rx / rL;
            pfy = ry / rL;
            pfz = rz / rL;
          }

          const a = fbm3(pfx * 2.5, Math.asin(clamp(pfy, -1, 1)) * 4.6, pfz * 2.5);
          const b = fbm3(pfx * 5.6 + a * 2.2, Math.asin(clamp(pfy, -1, 1)) * 13.5 + a * 2.2, pfz * 5.6 + a * 2.2);
          const c = fbm3(pfx * 14 + b * 2.0, pfy * 28 + b * 2.0, pfz * 14 + b * 2.0);
          const w = Math.asin(clamp(pfy, -1, 1)) + a * 0.056 + b * 0.026 + c * 0.010;
          const jets = 0.50 + 0.22 * Math.sin(w * 23 + 1.5 * Math.cos(8 * w)) + 0.14 * Math.sin(w * 46 - 1.8) + 0.09 * Math.sin(106 * w + 3.5 * b) + 0.22 * (b + c);

          const t1 = ramp(jets, 0.12, 0.72);
          let rC = 0.045 + (0.28 - 0.045) * t1;
          let gC = 0.11 + (0.52 - 0.11) * t1;
          let bC = 0.26 + (0.89 - 0.26) * t1;

          const t2 = ramp(jets, 0.66, 1.02) * 0.82;
          rC += (0.52 - rC) * t2;
          gC += (0.93 - gC) * t2;
          bC += (1.0 - bC) * t2;

          if (vStr > 0.001) {
            const eyeD = (vRad - 0.105 - 0.015 * c) / 0.026;
            const eyeRing = Math.exp(-eyeD * eyeD) * ramp(dotV, 0.45, 0.82);
            const em = 0.68 * vStr;
            rC += (0.09 + 0.14 * b - rC) * em + 0.50 * eyeRing;
            gC += (0.22 + 0.14 * b - gC) * em + 0.90 * eyeRing;
            bC += (0.52 + 0.14 * b - bC) * em + 0.98 * eyeRing;
          }

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp(rC, 0, 1) * 255);
          macroBytes[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
          macroBytes[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
          macroBytes[idx + 3] = Math.round(clamp(jets, 0, 1) * 255);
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
 * 判断当前 07/09 目标是否为船底座极光冰巨星 Carina e（carina-e）。
 */
export function isCarinaEOrbit(target, state) {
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

const SHARED_GLSL = /* glsl */ `
  const float CE_INNER = ${RING_INNER.toFixed(2)};
  const float CE_OUTER = ${RING_OUTER.toFixed(2)};
  const float CE_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};
  const float CE_TAU = 6.28318530718;
  const float CE_PI = 3.14159265359;

  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float spow(float x, float e) { return pow(max(x, 1e-5), e); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = i.xy + f.xy + vec2(37.0, 17.0) * i.z;
    vec2 rg = texture2D(uNoiseTex, (uv + 0.5) / 256.0).rg;
    return mix(rg.x, rg.y, f.z);
  }

  float field3(vec3 p) {
    float t = 0.0;
    float s = 0.52;
    for (int i = 0; i < 4; i++) {
      t += (n3(p) - 0.5) * s;
      p = p * 2.06 + vec3(11.3, 17.7, 5.9);
      s *= 0.50;
    }
    return t;
  }

  vec3 queryRingBand(float r) {
    if (r < CE_INNER || r > CE_OUTER) return vec3(0.0);
    float u = (r - CE_INNER) / (CE_OUTER - CE_INNER);
    return texture2D(uDepthTex, vec2(u, 0.5)).rgb;
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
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

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform sampler2D uWeatherTex;
uniform float uHasWeather;
uniform float uWeatherTime;

varying vec3 vObjPos;
varying vec3 vObjNormal;
varying vec3 vLocalToEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

// 4 层旋转 FBM 域翘曲湍流细丝（09 贴脸消除软糊感）
vec2 evalTurbulentFilaments(vec3 n, float eqBand) {
  float latShear = 0.12 * sin(n.y * 19.0) + 0.048 * sin(n.y * 46.0 + 0.6) + 0.019 * cos(n.y * 92.0);
  float drift = uWeatherTime * (0.0055 + 0.004 * exp(-6.0 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.56;
  vec3 q = p * vec3(11.0, 40.0, 11.0);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q), n3(q + vec3(29.3, 13.7, 41.1)));
    q.xz = rot2(w.x * 1.48 * amp) * q.xz;
    q.y += w.y * 2.4 * amp;
    q = q * 1.92 + vec3(5.2, -3.1, 7.7);
    amp *= 0.64;
  }

  float silkA = n3(q * vec3(0.42, 0.85, 0.42));
  float silkB = n3(q * vec3(0.95, 1.85, 0.95) + 19.0);
  float cirrus = n3(p * vec3(48.0, 175.0, 48.0) + vec3(silkA * 1.8, silkB * 2.6, 0.0));
  float microWisp = n3(p * vec3(115.0, 340.0, 115.0) - vec3(cirrus * 1.6, 0.0, silkA * 1.6));

  float shearRipple = sin(q.y * 0.44 + silkA * 3.8 + cirrus * 2.4);
  float filament = (silkA * 0.46 + silkB * 0.34 + cirrus * 0.42 + microWisp * 0.28) * (0.68 + 0.32 * eqBand);
  float ridge = clamp(shearRipple * 0.5 + 0.5 + cirrus * 0.55, 0.0, 1.0);
  return vec2(filament, ridge);
}

void main() {
  vec3 p = normalize(vObjPos);
  vec3 N = normalize(vObjNormal);
  vec3 sun = normalize(vLocalSun);
  vec3 toEye = normalize(vLocalToEye);

  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      float tau = queryRingBand(rho).r * CE_MAX_DEPTH;
      trans = exp(-tau / max(0.08, abs(sun.y)));
    }
  }

  float mu = dot(N, sun);
  float limb = max(0.0, dot(N, toEye));
  float eqBand = exp(-3.5 * p.y * p.y);

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.z, p.x) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 point = vec2(lon / CE_TAU + uWeatherTime * 0.0016, lat / CE_PI) + 0.5;

  vec3 macroSrgb = vec3(0.18, 0.44, 0.80);
  float macroH = 0.45;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float band = 0.5 + 0.38 * cos(20.0 * p.y) + 0.14 * n3(p * 9.0);
    macroH = sat(band);
    macroSrgb = mix(vec3(0.045, 0.11, 0.26), vec3(0.42, 0.86, 0.98), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.9, 0.44, 1.18);

  float fineH = clamp(macroH + filC.x * 0.34, 0.0, 1.0);
  vec3 midnight = vec3(0.032, 0.078, 0.195);
  vec3 cobalt = vec3(0.24, 0.50, 0.90);
  vec3 electric = vec3(0.62, 0.95, 1.00);
  vec3 streakHue = mix(midnight, cobalt, smoothstep(0.18, 0.58, fineH));
  streakHue = mix(streakHue, electric, smoothstep(0.56, 0.88, fineH + filC.y * 0.14));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.60);
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.36 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(pigmentSrgb);

  float diffuse = spow(max(mu, 0.0), 0.60) * (0.68 + 0.32 * spow(limb, 0.36));
  vec3 nightTint = srgbToLin(vec3(0.015, 0.028, 0.068));
  vec3 bStarLight = srgbToLin(vec3(0.95, 1.04, 1.18));
  vec3 col = tint * (nightTint + bStarLight * diffuse * (0.12 + 0.88 * trans));

  // 南北极极光卵带（Aurora Oval）
  float az = atan(p.z, p.x);
  float ovalLat = 1.24 + 0.065 * sin(2.0 * az + uWeatherTime * 0.12) + 0.08 * field3(p * 4.0);
  float auroraBand = exp(-sq((abs(lat) - ovalLat) / 0.075));
  float curtain = 0.55 + 0.45 * sin(az * 14.0 + filC.y * 6.0 + uWeatherTime * 0.35);
  float auroraMask = sat(auroraBand * curtain * 1.15);
  vec3 auroraCol = mix(srgbToLin(vec3(0.28, 0.94, 0.96)), srgbToLin(vec3(0.58, 0.56, 1.0)), 0.34);
  col += auroraCol * auroraMask * (0.34 + 0.66 * (1.0 - smoothstep(-0.25, 0.35, mu))) * 0.82;

  float rim = spow(1.0 - limb, 3.0);
  col += srgbToLin(vec3(0.30, 0.72, 1.0)) * rim * (0.14 + 0.86 * smoothstep(-0.32, 0.42, mu));
  col += srgbToLin(vec3(0.72, 0.94, 1.0)) * spow(1.0 - limb, 15.0) * smoothstep(-0.22, 0.36, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const RING_VERTEX_SHADER = /* glsl */ `
uniform float uPlanetRadius;
uniform vec3 uLight;
varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

void main() {
  vLocalUnitPos = position / max(uPlanetRadius, 1e-5);

  vec3 axisX = normalize(modelMatrix[0].xyz);
  vec3 axisY = normalize(modelMatrix[1].xyz);
  vec3 axisZ = normalize(modelMatrix[2].xyz);
  float scale = length(modelMatrix[0].xyz);

  vec3 centerWorld = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  vec3 eyeVec = cameraPosition - centerWorld;
  vLocalEye = vec3(dot(eyeVec, axisX), dot(eyeVec, axisY), dot(eyeVec, axisZ)) / max(scale * uPlanetRadius, 1e-5);

  float lLen = length(uLight);
  vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
  vLocalSun = normalize(vec3(dot(lightW, axisX), dot(lightW, axisY), dot(lightW, axisZ)));

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const RING_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uNoiseTex;
uniform sampler2D uDepthTex;
uniform float uWeatherTime;

varying vec3 vLocalUnitPos;
varying vec3 vLocalEye;
varying vec3 vLocalSun;

${SHARED_GLSL}

void main() {
  vec3 p = vLocalUnitPos;
  float r = length(p.xz);
  if (r < CE_INNER || r > CE_OUTER) discard;

  vec3 viewVec = p - vLocalEye;
  float eyeDist = length(viewVec);
  vec3 viewRay = viewVec / max(eyeDist, 1e-5);
  vec3 sun = normalize(vLocalSun);
  vec3 band = queryRingBand(r);

  // 解析式环面足迹估计（纯距眼公式，远离采样导数伪影）
  float footprint = eyeDist * 0.0014 / max(0.08, abs(viewRay.y));
  float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
  float wakes = n3(p * vec3(72.0, 0.0, 96.0) + r * 310.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
  float texStrength = nearField * (1.0 - smoothstep(0.006, 0.018, footprint));

  float tau = band.r * CE_MAX_DEPTH * (1.0 + texStrength * 0.85 * wakes);
  float mu = max(0.03, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.28 + 0.72 * mu)), 0.0, 0.96);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.975, 1.022, shadowDist);

  float forward = spow(sat(0.5 + 0.5 * dot(viewRay, sun)), 8.0);
  float ringletVar = 0.82 + 0.24 * band.g + 0.16 * texStrength * wakes;
  float intensity = (0.64 + 0.36 * spow(abs(sun.y), 0.35) + 0.52 * forward) * ringletVar;

  vec3 deepIce = srgbToLin(vec3(0.28, 0.52, 0.88));
  vec3 auroraCyan = srgbToLin(vec3(0.68, 0.95, 1.0));
  vec3 ringTint = mix(deepIce, auroraCyan, smoothstep(0.08, 0.96, tau));

  vec3 col = ringTint * (0.032 + intensity * visible) * (0.84 + 0.28 * smoothstep(0.0, 1.5, tau));
  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Carina e (carina-e) 原生 07/09 真身球体与青蓝极光冰环组 */
export function createCarinaEOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createCarinaEOrbitGlobe: invalid radius ${radius}`);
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

  const depthTex = new THREE.DataTexture(
    getRingDepthBytes().slice(),
    RING_TEX_WIDTH,
    1,
    THREE.RGBAFormat,
  );
  depthTex.wrapS = THREE.ClampToEdgeWrapping;
  depthTex.wrapT = THREE.ClampToEdgeWrapping;
  depthTex.minFilter = THREE.LinearFilter;
  depthTex.magFilter = THREE.LinearFilter;
  depthTex.generateMipmaps = false;
  depthTex.needsUpdate = true;

  const fallbackWeatherTex = createFallbackWeatherTex(THREE);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTex: { value: weatherReady && cachedWeatherTex ? cachedWeatherTex : fallbackWeatherTex },
      uHasWeather: { value: weatherReady && cachedWeatherTex ? 1.0 : 0.0 },
      uWeatherTime: sharedWeatherTime,
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  scheduleWeatherUpgrade(THREE, globeMat);

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'carina-e-native-globe';
  globe.userData = {
    carinaENativeOrbit: true,
    nativeTrueFormGlobe: true,
    skipBuiltinRings: true,
  };

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER, radius * RING_OUTER, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.computeBoundingSphere();

  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTime: sharedWeatherTime,
      uPlanetRadius: { value: radius },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'carina-e-native-rings';
  ringMesh.userData = {
    carinaENativeRing: true,
    nativeTrueFormGlobe: true,
  };
  globe.add(ringMesh);

  let disposed = false;
  globeMat.addEventListener('dispose', () => {
    if (disposed) return;
    disposed = true;
    pendingMaterials.delete(globeMat);
    fallbackWeatherTex.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    noiseTex.dispose();
    depthTex.dispose();
  });

  return globe;
}
