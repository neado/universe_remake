/**
 * Vega b（vega-b · 织女星碎屑盘系虚构热巨行星）原生 07+09 真身球体模块（混合实时高频流体升舱版）
 *
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：768×384 -> 2048×1024 灼热硅酸盐/铁雾急流与热风眼图集；
 * - 片元端实时 3D 4 层旋转 FBM 域翘曲细丝 + 迎风面云脊自阴影 + 夜侧深层 1180°C 热隙炽红辉光 + ACES 反差补偿。
 */

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-b';
const ROUTE_ID = 'atlas-orbit:vega-b';
const NOISE_SIZE = 256;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

function createRng(seed = 0xe6a66c) {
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
  const rand = createRng(0xe6a66c);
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
  const tex = new THREE.DataTexture(new Uint8Array([215, 130, 72, 132]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行异步烘焙 768×384 -> 2048×1024 Vega b 热巨行星超旋转云带图集 */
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
    return rVal + (gVal - rVal) * fz - 0.5;
  }
  const fbm3 = (px, py, pz) => n3JS(px, py, pz) * 0.54 + n3JS(2.04 * px + 13.7, 2.04 * py + 7.1, 2.04 * pz + 19.3) * 0.30 + n3JS(4.1 * px - 5.2, 4.1 * py + 3.8, 4.1 * pz - 9.4) * 0.16;

  // 赤道风眼 (lon = 0.88, lat = -0.19)
  const vcX = Math.cos(-0.19) * Math.cos(0.88);
  const vcY = Math.sin(-0.19);
  const vcZ = Math.cos(-0.19) * Math.sin(0.88);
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
          if (dotV > 0.32) {
            const dx = px - vcX;
            const dy = py - vcY;
            const dz = pz - vcZ;
            const vx = dx * eX + dz * eZ;
            const vy = (dx * nX + dy * nY + dz * nZ) * 1.72;
            const r2 = vx * vx + vy * vy;
            vRad = Math.sqrt(r2);
            const vMask = ramp(dotV, 0.32, 0.72);
            eddy = Math.exp(-33.64 * r2) * vMask;
            const ang = 4.4 * eddy;
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            const cx = ca * vx - sa * vy;
            const cy = sa * vx + ca * vy;
            const rx = px + ((cx - vx) * eX + ((cy - vy) / 1.72) * nX) * 0.48;
            const ry = py + ((cy - vy) / 1.72) * nY * 0.48;
            const rz = pz + ((cx - vx) * eZ + ((cy - vy) / 1.72) * nZ) * 0.48;
            const rL = Math.hypot(rx, ry, rz);
            pfx = rx / rL;
            pfy = ry / rL;
            pfz = rz / rL;
          }

          const a = fbm3(pfx * 2.2, Math.asin(clamp(pfy, -1, 1)) * 4.0, pfz * 2.2);
          const b = fbm3(pfx * 5.0 + a * 2.3, Math.asin(clamp(pfy, -1, 1)) * 11.5 + a * 2.3, pfz * 5.0 + a * 2.3);
          const c = fbm3(pfx * 14 + b * 2.1, pfy * 30 + b * 2.1, pfz * 14 + b * 2.1);
          const w = Math.asin(clamp(pfy, -1, 1)) + a * 0.055 + b * 0.026 + c * 0.010;
          const jets = 0.52 + 0.21 * Math.sin(w * 20 + 1.5 * Math.cos(7 * w)) + 0.13 * Math.sin(w * 42 - 1.8) + 0.08 * Math.sin(104 * w + 3.6 * b) + 0.22 * (b + c);

          const t1 = ramp(jets, 0.14, 0.68);
          let rC = 0.15 + (0.86 - 0.15) * t1;
          let gC = 0.09 + (0.50 - 0.09) * t1;
          let bC = 0.12 + (0.27 - 0.12) * t1;

          const t2 = ramp(jets, 0.62, 1.05) * 0.85;
          rC += (0.99 - rC) * t2;
          gC += (0.87 - gC) * t2;
          bC += (0.69 - bC) * t2;

          if (eddy > 0.001) {
            const dE = (vRad - 0.12 - 0.016 * c) / 0.032;
            const eyeRing = Math.exp(-dE * dE) * ramp(dotV, 0.45, 0.82);
            const em = 0.66 * eddy;
            rC += (0.45 + 0.20 * b - rC) * em + 0.24 * eyeRing;
            gC += (0.14 + 0.12 * b - gC) * em + 0.16 * eyeRing;
            bC += (0.09 + 0.08 * b - bC) * em + 0.10 * eyeRing;
          }

          const polar = ramp(Math.abs(w), 0.68, 1.35) * 0.82;
          const pMod = 0.55 + 0.65 * jets;
          rC += (0.15 * pMod - rC) * polar;
          gC += (0.22 * pMod - gC) * polar;
          bC += (0.31 * pMod - bC) * polar;

          const eqHeat = 0.55 + 0.45 * Math.exp(-4.84 * w * w);
          const gapMask = clamp(((0.52 - jets) * 2.1 + eddy * 0.72) * eqHeat, 0, 1);

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp(rC, 0, 1) * 255);
          macroBytes[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
          macroBytes[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
          // A 通道存混合特征：高部编码热透射缝，低部保留喷流高低，片元配合高频实时丝带耦合
          macroBytes[idx + 3] = Math.round(clamp(jets * (1 - 0.5 * gapMask), 0, 1) * 255);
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
 * 判断当前 07/09 目标是否为织女星系热巨行星 Vega b（vega-b）。
 */
export function isVegaBOrbit(target, state) {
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

const float VB_TAU = 6.28318530718;
const float VB_PI = 3.14159265359;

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
  float latShear = 0.12 * sin(n.y * 18.0) + 0.048 * sin(n.y * 42.0 + 0.5) + 0.020 * cos(n.y * 86.0);
  float drift = uWeatherTime * (0.0065 + 0.0045 * exp(-5.0 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.56;
  vec3 q = p * vec3(11.0, 42.0, 11.0);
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
  vec2 point = vec2(lon / VB_TAU + uWeatherTime * 0.0022, lat / VB_PI) + 0.5;

  vec3 macroSrgb = vec3(0.86, 0.52, 0.28);
  float macroH = 0.52;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float belt = 0.52 + 0.34 * cos(p.y * 20.0) + 0.14 * n3(p * 8.0);
    macroH = sat(belt);
    macroSrgb = mix(vec3(0.16, 0.10, 0.13), vec3(0.99, 0.87, 0.69), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.8, 0.45, 1.18);

  float fineH = clamp(macroH + filC.x * 0.32, 0.0, 1.0);
  vec3 ironCloud = vec3(0.13, 0.08, 0.10);
  vec3 amberRust = vec3(0.86, 0.49, 0.26);
  vec3 quartzCream = vec3(0.99, 0.87, 0.69);

  vec3 streakHue = mix(ironCloud, amberRust, smoothstep(0.14, 0.56, fineH));
  streakHue = mix(streakHue, quartzCream, smoothstep(0.58, 0.88, fineH + filC.y * 0.14));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.56);
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(pigmentSrgb);

  float scattered = spow(1.0 - limb, 3.2);
  float diffuse = spow(max(mu, 0.0), 0.56) * (0.70 + 0.30 * spow(limb, 0.36));
  vec3 starTint = srgbToLin(vec3(1.06, 1.11, 1.18));
  vec3 nightAmbient = srgbToLin(vec3(0.016, 0.013, 0.022));
  vec3 col = tint * (nightAmbient + starTint * diffuse);

  // 1180°C 深层硅酸盐炽热热辐射（云隙极低之处夜侧显露焦红余晖）
  float thermalGap = sat((0.46 - fineH) * 2.4) * (0.55 + 0.45 * exp(-4.84 * sq(p.y)));
  float nightWeight = 1.0 - smoothstep(-0.28, 0.35, mu);
  vec3 deepThermal = mix(srgbToLin(vec3(0.68, 0.14, 0.04)), srgbToLin(vec3(1.0, 0.46, 0.14)), thermalGap);
  col += deepThermal * thermalGap * (0.16 + 0.84 * nightWeight) * 0.64;

  vec3 rimDay = mix(srgbToLin(vec3(0.42, 0.68, 0.78)), srgbToLin(vec3(1.0, 0.72, 0.45)), 0.58);
  col += rimDay * scattered * (0.16 + 0.84 * smoothstep(-0.35, 0.40, mu));
  col += srgbToLin(vec3(1.0, 0.78, 0.52)) * spow(1.0 - limb, 16.0) * smoothstep(-0.22, 0.35, mu);

  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega b (vega-b) 原生 07/09 真身球体 */
export function createVegaBOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaBOrbitGlobe: invalid radius ${radius}`);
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
  mesh.name = 'vega-b-native-globe';
  mesh.userData = {
    vegaBNativeOrbit: true,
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
