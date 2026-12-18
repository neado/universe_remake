/**
 * 吸积尘环巨星（gargantua-halo · 卡冈图雅系统虚构环巨星）原生 07+09 真身球体与同轴星环模块
 * （混合实时高频流体 · 4096 双通道吸积尘环升舱版）
 *
 * 严格移植自 `src/celestial-observers/gargantua-halo/model.js`、`illustration.js`：
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：
 *   1) 4096×1 双通道高反差环光深图（R=1.22R–2.46R 密环+4精密隙+高精涟漪，G=2.10R–3.16R 细尘晕，零 fwidth）；
 *   2) 768×384 -> 2048×1024 暖金喷流与赤铜椭圆风暴眼图集 + 片元实时 3D 4 层域翘曲细丝与云脊自阴影；
 * - 球体与吸积尘环同轴共面，共享 `uLight` 与 `uWeatherTime`，含 Henyey-Greenstein 前向散射尘晕。
 */

const SYSTEM_ID = 'gargantua';
const BODY_ID = 'gargantua-halo';
const ROUTE_ID = 'atlas-orbit:gargantua-halo';
const RING_INNER = 1.22;
const RING_OUTER = 3.16;
const DENSE_LIMIT = 2.2;
const DUST_LIMIT = 1.2;
const RING_TEX_WIDTH = 4096;
const NOISE_SIZE = 256;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const pulse = (x, center, width) => {
  const d = (x - center) / width;
  return Math.exp(-d * d);
};

// 内侧密环光深剖面（移植自 gargantua-halo/illustration.js L29-33，4096 级高精度微涟漪）
function denseOpticalDepth(r) {
  if (!(r >= 1.23 && r <= 2.46)) return 0;
  const zones = 0.22 + 0.36 * pulse(r, 1.66, 0.16) + 0.34 * pulse(r, 2.03, 0.19);
  const gaps = (1 - 0.90 * pulse(r, 1.86, 0.025))
    * (1 - 0.72 * pulse(r, 2.108, 0.015))
    * (1 - 0.65 * pulse(r, 1.49, 0.012))
    * (1 - 0.88 * pulse(r, 2.279, 0.014));
  const envelope = ramp(r, 1.25, 1.295) * (1 - ramp(r, 2.39, 2.45));
  const ringlets = 0.82 + 0.12 * Math.sin(r * 195) + 0.06 * Math.cos(r * 610);
  return clamp(zones * gaps * envelope * ringlets * 1.48, 0, DENSE_LIMIT);
}

// 外围吸积细尘晕光深剖面（移植自 gargantua-halo/illustration.js L34-35）
function dustOpticalDepth(r) {
  if (!(r >= 2.10 && r <= 3.16)) return 0;
  const envelope = ramp(r, 2.14, 2.32) * (1 - ramp(r, 3.04, 3.16));
  const bands = 0.66 * pulse(r, 2.58, 0.026)
    + 0.42 * pulse(r, 2.76, 0.040)
    + 0.30 * pulse(r, 2.985, 0.095)
    + 0.18 * pulse(r, 2.54, 0.22);
  return clamp(bands * envelope, 0, DUST_LIMIT);
}

function createRng(seed = 0x6a9a70) {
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

function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x6a9a70);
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
    const tauDense = denseOpticalDepth(r);
    const tauDust = dustOpticalDepth(r);
    bytes[4 * i] = Math.round(clamp((tauDense / DENSE_LIMIT) * 255, 0, 255));
    bytes[4 * i + 1] = Math.round(clamp((tauDust / DUST_LIMIT) * 255, 0, 255));
    bytes[4 * i + 2] = Math.round(clamp((0.5 + 0.5 * Math.sin(r * 290)) * 255, 0, 255));
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

function createFallbackWeatherTex(THREE) {
  const tex = new THREE.DataTexture(new Uint8Array([198, 142, 92, 138]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行异步烘焙 768×384 -> 2048×1024 Gargantua Halo 琥珀尘金与赤铜风暴宏观大气图集 */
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

  const fbm3 = (px, py, pz) => n3JS(px, py, pz) * 0.54 + n3JS(2.05 * px + 7, 2.05 * py + 11, 2.05 * pz + 13) * 0.30 + n3JS(4.15 * px - 3, 4.15 * py + 5, 4.15 * pz - 7) * 0.16;

  // 北纬约 23° 的剪切椭圆风暴涡旋
  const vcX = Math.cos(0.41) * Math.cos(1.12);
  const vcY = Math.sin(0.41);
  const vcZ = Math.cos(0.41) * Math.sin(1.12);
  const upL = Math.hypot(-vcZ, 0, vcX);
  const eX = -vcZ / upL;
  const eZ = vcX / upL;
  const nX = vcY * eZ;
  const nY = vcZ * eX - vcX * eZ;
  const nZ = -vcY * eX;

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

          const dotV = px * vcX + py * vcY + pz * vcZ;
          let pfx = px;
          let pfy = py;
          let pfz = pz;
          let eddy = 0;
          let vRad = 9;
          if (dotV > 0.42) {
            const dx = px - vcX;
            const dy = py - vcY;
            const dz = pz - vcZ;
            const vx = dx * eX + dz * eZ;
            const vy = (dx * nX + dy * nY + dz * nZ) * 2.25;
            const r2 = vx * vx + vy * vy;
            vRad = Math.sqrt(r2);
            const vMask = ramp(dotV, 0.45, 0.80);
            eddy = Math.exp(-51.84 * r2) * vMask;
            const ang = 2.6 * eddy;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            const cx = ca * vx - sa * vy;
            const cy = sa * vx + ca * vy;
            const rx = px + ((cx - vx) * eX + ((cy - vy) / 2.25) * nX) * 0.44;
            const ry = py + ((cy - vy) / 2.25) * nY * 0.44;
            const rz = pz + ((cx - vx) * eZ + ((cy - vy) / 2.25) * nZ) * 0.44;
            const rL = Math.hypot(rx, ry, rz);
            pfx = rx / rL;
            pfy = ry / rL;
            pfz = rz / rL;
          }

          const latFlow = Math.asin(clamp(pfy, -1, 1));
          const storm = fbm3(pfx * 4.4, latFlow * 9.6, pfz * 4.4);
          const wisp = fbm3(pfx * 9.5 + storm * 2.3, latFlow * 22 + storm * 2.3, pfz * 9.5 + storm * 2.3);
          const fine = fbm3(pfx * 22 + wisp * 1.8, pfy * 52 + wisp * 1.8, pfz * 22 + wisp * 1.8);
          const jet = latFlow + 0.068 * storm + 0.024 * wisp + 0.009 * fine;
          const band = 0.56 + 0.19 * Math.cos(jet * 23 + storm * 1.4) + 0.10 * Math.sin(jet * 48 - 1.7) + 0.08 * Math.sin(jet * 79 + 3 * wisp) + 0.22 * wisp + 0.14 * fine;

          const t1 = ramp(band, 0.18, 0.78);
          let rC = 0.085 + (0.86 - 0.085) * t1;
          let gC = 0.062 + (0.62 - 0.062) * t1;
          let bC = 0.068 + (0.39 - 0.068) * t1;

          const t2 = ramp(band, 0.72, 1.08) * 0.78;
          rC += (0.98 - rC) * t2;
          gC += (0.88 - gC) * t2;
          bC += (0.69 - bC) * t2;

          const eqGlow = 0.28 * Math.exp(-27.04 * jet * jet);
          rC += (0.95 - rC) * eqGlow;
          gC += (0.74 - gC) * eqGlow;
          bC += (0.48 - bC) * eqGlow;

          if (eddy > 0.001) {
            const dE = (vRad - 0.095 - 0.014 * fine) / 0.024;
            const eyeRing = Math.exp(-dE * dE) * ramp(dotV, 0.5, 0.85);
            const em = 0.62 * eddy;
            const modB = 0.76 + 0.45 * band;
            rC += (0.76 * modB - rC) * em + 0.18 * eyeRing;
            gC += (0.26 * modB - gC) * em + 0.14 * eyeRing;
            bC += (0.09 * modB - bC) * em + 0.10 * eyeRing;
          }

          const polar = ramp(Math.abs(jet), 0.68, 1.36) * 0.88;
          const pMod = 0.52 + 0.65 * band + 0.2 * fine;
          rC += (0.24 * pMod - rC) * polar;
          gC += (0.33 * pMod - gC) * polar;
          bC += (0.40 * pMod - bC) * polar;

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp(rC, 0, 1) * 255);
          macroBytes[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
          macroBytes[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
          macroBytes[idx + 3] = Math.round(clamp(band, 0, 1) * 255);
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
 * 判断当前 07/09 目标是否为卡冈图雅系统吸积尘环巨星（gargantua-halo）。
 */
export function isGargantuaHaloOrbit(target, state) {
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
  const float GH_INNER = ${RING_INNER.toFixed(2)};
  const float GH_OUTER = ${RING_OUTER.toFixed(2)};
  const float GH_DENSE_MAX = ${DENSE_LIMIT.toFixed(2)};
  const float GH_DUST_MAX = ${DUST_LIMIT.toFixed(2)};
  const float GH_TAU = 6.28318530718;
  const float GH_PI = 3.14159265359;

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

  vec3 fetchRingChannels(float r) {
    if (r < GH_INNER || r > GH_OUTER) return vec3(0.0);
    float u = (r - GH_INNER) / (GH_OUTER - GH_INNER);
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

vec2 evalTurbulentFilaments(vec3 n, float eqBand) {
  float latShear = 0.11 * sin(n.y * 20.0) + 0.045 * sin(n.y * 46.0 + 0.6) + 0.018 * cos(n.y * 92.0);
  float drift = uWeatherTime * (0.0048 + 0.0035 * exp(-7.0 * n.y * n.y));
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

  float trans = 1.0;
  if (abs(sun.y) > 1e-4) {
    float plane = -p.y / sun.y;
    if (plane > 0.0) {
      float rho = length((p + plane * sun).xz);
      vec3 ch = fetchRingChannels(rho);
      float obscuration = ch.r * GH_DENSE_MAX + 0.42 * ch.g * GH_DUST_MAX;
      trans = exp(-obscuration / max(0.08, abs(sun.y)));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float eqBand = exp(-3.5 * p.y * p.y);

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.z, p.x) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 point = vec2(lon / GH_TAU + uWeatherTime * 0.0014, lat / GH_PI) + 0.5;

  vec3 macroSrgb = vec3(0.76, 0.55, 0.38);
  float macroH = 0.55;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float band = 0.56 + 0.24 * cos(p.y * 23.0) + 0.12 * n3(p * 8.0);
    macroH = sat(band);
    macroSrgb = mix(vec3(0.085, 0.062, 0.068), vec3(0.95, 0.78, 0.52), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.8, 0.45, 1.18);

  float fineH = clamp(macroH + filC.x * 0.32, 0.0, 1.0);
  vec3 deepUmber = vec3(0.075, 0.052, 0.058);
  vec3 warmOchre = vec3(0.86, 0.60, 0.38);
  vec3 creamGold = vec3(0.99, 0.89, 0.70);
  vec3 streakHue = mix(deepUmber, warmOchre, smoothstep(0.16, 0.56, fineH));
  streakHue = mix(streakHue, creamGold, smoothstep(0.56, 0.88, fineH + filC.y * 0.14));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.56);
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(pigmentSrgb);

  float day = spow(max(mu, 0.0), 0.72) * (0.64 + 0.36 * spow(limb, 0.32));
  vec3 nightTint = srgbToLin(vec3(0.016, 0.022, 0.036));
  vec3 diskSunTint = srgbToLin(vec3(1.10, 0.98, 0.84));
  vec3 col = tint * (nightTint + diskSunTint * day * (0.14 + 0.86 * trans));

  float rim = spow(1.0 - limb, 3.8);
  col += srgbToLin(vec3(0.96, 0.58, 0.28)) * rim * (0.10 + 0.90 * smoothstep(-0.22, 0.40, mu));
  col += srgbToLin(vec3(0.08, 0.18, 0.32)) * spow(1.0 - limb, 2.2) * 0.44;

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
  if (r < GH_INNER || r > GH_OUTER) discard;

  vec3 viewVec = p - vLocalEye;
  float eyeDist = length(viewVec);
  vec3 viewRay = viewVec / max(eyeDist, 1e-5);
  vec3 sun = normalize(vLocalSun);

  vec3 ch = fetchRingChannels(r);
  float footprint = eyeDist * 0.0014 / max(0.08, abs(viewRay.y));
  float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
  float wakes = n3(p * vec3(72.0, 0.0, 96.0) + r * 310.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
  float texStrength = nearField * (1.0 - smoothstep(0.006, 0.018, footprint));

  float denseTau = ch.r * GH_DENSE_MAX * (1.0 + texStrength * 0.85 * wakes);
  float dustTau = ch.g * GH_DUST_MAX * (1.0 + 0.14 * texStrength * wakes);

  float mu = max(0.03, abs(viewRay.y));
  float alphaDense = clamp(1.0 - exp(-denseTau / (0.30 + 0.70 * mu)), 0.0, 0.94);
  float alphaDust = clamp(1.0 - exp(-dustTau / (0.45 + 0.55 * mu)), 0.0, 0.72);
  float alpha = max(alphaDense, alphaDust * 0.85);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.975, 1.022, shadowDist);

  float gBias = 0.72;
  float cosScat = dot(viewRay, sun);
  float hg = (1.0 - gBias * gBias) / pow(max(0.05, 1.0 + gBias * gBias - 2.0 * gBias * cosScat), 1.5);
  float dustBoost = log(1.0 + hg * 0.58) * 1.15;

  float ringletVar = 0.85 + 0.24 * ch.b + 0.15 * texStrength * wakes;
  float denseLight = (0.20 + 0.80 * (0.5 + 0.5 * abs(sun.y))) * ringletVar * visible;
  vec3 warmGold = srgbToLin(vec3(0.84, 0.65, 0.46));
  vec3 coolCyanDust = srgbToLin(vec3(0.76, 0.87, 0.87));

  vec3 denseCol = warmGold * denseLight * 1.05;
  vec3 dustCol = coolCyanDust * dustTau * dustBoost * visible * 0.72;

  vec3 col = mix(dustCol, denseCol, sat(alphaDense / max(alpha, 1e-4))) + dustCol * 0.45;
  col += srgbToLin(vec3(0.012, 0.020, 0.034)) * (1.0 - visible);

  gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建吸积尘环巨星（gargantua-halo）原生 07/09 真身球体与同轴吸积尘环 */
export function createGargantuaHaloOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createGargantuaHaloOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'gargantua-halo-native-globe';
  globe.userData = {
    gargantuaHaloNativeOrbit: true,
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
  ringMesh.name = 'gargantua-halo-native-rings';
  ringMesh.userData = {
    gargantuaHaloNativeRing: true,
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
