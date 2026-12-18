/**
 * Vela c（vela-c · 船帆脉冲星磁极蓝冰环星）原生 07+09 刀锋精雕 · 混合流体与细冰环模块
 *
 * 严格移植并联动 `vela-c/dipole.js`（`DIPOLE_PRESET`, `dipoleFrame`）与 `vela-c/index.js`：
 * - 两级 LOD：第 0 帧零阻塞回退纹理（Node < 15ms）；浏览器端 128 行粗分片（首片 80ms，
 *   < 1.0s 秒出 2048×1024 天王星式甲烷青蓝流体涡旋宏观云带图集）；
 * - 片元混合实时流体：在 2K 宏观底图之上，实时叠加 3D 对象空间 4 层旋转 FBM 域翘曲湍流细丝 +
 *   高层冷白卷云脊斜坡自阴影 + 天王星式 `59°` 倾斜/`+0.30R` 偏心磁偶极双极光足点脉冲光环；
 * - 4096×1 非周期细冰环剖面（1.26R–1.94R，含卡西尼级窄缝与细环波纹，共享 `uLight`/`uWeatherTime`）。
 *
 * 对外契约（100% 保持）：
 *   - isVelaCOrbit(target, state)
 *   - createVelaCOrbitGlobe(THREE, radius)
 *   - globe.name = 'vela-c-native-globe', userData = { velaCNativeOrbit: true, nativeTrueFormGlobe: true, skipBuiltinRings: true }
 *   - ringMesh.name = 'vela-c-native-rings', userData = { velaCNativeRing: true, nativeTrueFormGlobe: true }
 */

import { DIPOLE_PRESET, dipoleFrame } from './dipole.js';

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-c';
const ROUTE_ID = 'atlas-orbit:vela-c';
const RING_INNER = 1.26;
const RING_OUTER = 1.94;
const DEPTH_LIMIT = 1.6;
const RING_TEX_WIDTH = 4096;
const WEATHER_W = 2048;
const WEATHER_H = 1024;
const BAKE_ROWS_PER_SLICE = 128;
const NOISE_SIZE = 256;

const DIPOLE_GEO = dipoleFrame(DIPOLE_PRESET.tilt, DIPOLE_PRESET.phase, DIPOLE_PRESET.offset);

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const between = (lo, hi, r, d = 0.015) => {
  const t1 = clamp((r - (lo - d)) / (2 * d), 0, 1);
  const t2 = clamp((r - (hi - d)) / (2 * d), 0, 1);
  return (t1 * t1 * (3 - 2 * t1)) * (1 - t2 * t2 * (3 - 2 * t2));
};

function createRng(seed = 0x7e1ac3) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x7e1ac3);
  const bytes = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let i = 0; i < bytes.length; i += 4) {
    bytes[i] = (rand() * 256) | 0;
    bytes[i + 2] = (rand() * 256) | 0;
    bytes[i + 3] = 255;
  }
  for (let y = 0; y < NOISE_SIZE; y += 1) {
    const sy = (y + 17) & 255;
    const row = y * NOISE_SIZE;
    const sRow = sy * NOISE_SIZE;
    for (let x = 0; x < NOISE_SIZE; x += 1) {
      bytes[((row + x) << 2) + 1] = bytes[(sRow + ((x + 37) & 255)) << 2];
    }
  }
  cachedNoiseBytes = bytes;
  return cachedNoiseBytes;
}

let cachedRingDepthBytes = null;
function getRingDepthBytes() {
  if (cachedRingDepthBytes) return cachedRingDepthBytes;
  const bytes = new Uint8Array(RING_TEX_WIDTH * 4);
  for (let i = 0; i < RING_TEX_WIDTH; i += 1) {
    const r = RING_INNER + ((i + 0.5) / RING_TEX_WIDTH) * (RING_OUTER - RING_INNER);
    const fine = 0.85 + 0.15 * Math.sin(145 * r + 0.6 * Math.cos(48 * r)) + 0.08 * Math.cos(310 * r);
    const gapD = Math.abs(r - 1.615);
    const gapFactor = gapD < 0.038 ? (1 - 0.90 * Math.exp(-((gapD / 0.0085) ** 2))) : 1;
    const narrowD = Math.abs(r - 1.795);
    const narrowRing = narrowD < 0.04 ? 0.42 * Math.exp(-((narrowD / 0.010) ** 2)) : 0;
    const core = between(1.31, 1.46, r, 0.016) * 0.44
      + between(1.50, 1.72, r, 0.011) * 1.02 * gapFactor
      + narrowRing
      + between(1.835, 1.915, r, 0.009) * 0.30;
    const tau = clamp(core * fine, 0, DEPTH_LIMIT);
    const v = ((tau / DEPTH_LIMIT) * 255 + 0.5) | 0;
    const o = i << 2;
    bytes[o] = v;
    bytes[o + 1] = v;
    bytes[o + 2] = v;
    bytes[o + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

let cachedWeatherTex = null;
let weatherReady = false;
let weatherScheduled = false;
const pendingMaterials = new Set();

function createFallbackWeatherTex(THREE) {
  const tex = new THREE.DataTexture(new Uint8Array([36, 128, 198, 130]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function bakeWeatherAtlasAsync(onReady) {
  const grain = getNoiseBytes();
  const rampJS = (a, b, x) => {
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
    ux -= Math.floor(ux * (1 / 256)) * 256;
    vy -= Math.floor(vy * (1 / 256)) * 256;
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
    const rVal = ((grain[o00] + (grain[o10] - grain[o00]) * tx) * (1 - ty)
      + (grain[o01] + (grain[o11] - grain[o01]) * tx) * ty) * (1 / 255);
    const gVal = ((grain[o00 + 1] + (grain[o10 + 1] - grain[o00 + 1]) * tx) * (1 - ty)
      + (grain[o01 + 1] + (grain[o11 + 1] - grain[o01 + 1]) * tx) * ty) * (1 / 255);
    return rVal + (gVal - rVal) * fz - 0.5;
  }

  const MAC_W = 768;
  const MAC_H = 384;
  const TAU = Math.PI * 2;
  const INV_TAU = 1 / TAU;
  const PI = Math.PI;
  const macroBytes = new Uint8Array(MAC_W * MAC_H * 4);
  const pixels = new Uint8Array(WEATHER_W * WEATHER_H * 4);

  const cosLon = new Float32Array(MAC_W);
  const sinLon = new Float32Array(MAC_W);
  const lonArr = new Float32Array(MAC_W);
  for (let i = 0; i < MAC_W; i++) {
    const lon = (i / MAC_W - 0.5) * TAU;
    lonArr[i] = lon;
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

  const storms = [
    [1.45, 0.24, 0.24, 0.11, 4.4],
    [-1.85, -0.34, 0.20, 0.095, -4.1],
    [0.12, -0.52, 0.15, 0.075, 3.6],
  ];

  let mRow = 0;
  let outRow = 0;

  function stepBake() {
    if (mRow < MAC_H) {
      const endM = Math.min(MAC_H, mRow + 128);
      for (let j = mRow; j < endM; j++) {
        const lat = (j / (MAC_H - 1) - 0.5) * PI;
        const cl = Math.cos(lat);
        const sy = Math.sin(lat);
        const rOff = j * MAC_W;

        for (let i = 0; i < MAC_W; i++) {
          const sx = cosLon[i] * cl;
          const sz = sinLon[i] * cl;
          let llx = lonArr[i] + 0.025 * n3JS(sx * 9 + 14, sy * 9, sz * 9);
          let lly = lat + 0.018 * n3JS(sx * 7, sy * 7 + 21, sz * 7);

          let vortex = 0;
          for (let s = 0; s < 3; s++) {
            const [cx, cy, sxE, syE, spin] = storms[s];
            let dx = llx - cx;
            dx -= TAU * Math.round(dx * INV_TAU);
            dx /= sxE;
            const dy = (lly - cy) / syE;
            const r2 = dx * dx + dy * dy;
            if (r2 < 5.0) {
              const r = Math.sqrt(r2);
              const twist = spin * Math.exp(-1.4 * r2);
              const cT = Math.cos(twist);
              const sT = Math.sin(twist);
              const vx = cT * dx - sT * dy;
              const vy = sT * dx + cT * dy;
              llx += (vx - dx) * sxE;
              lly += (vy - dy) * syE;
              vortex += 0.34 * Math.exp(-62 * (r - 0.72) ** 2) - 0.28 * Math.exp(-18 * r2);
            }
          }

          const latShift = lly + 0.065 * Math.sin(lly * 14) + 0.03 * n3JS(Math.cos(llx) * 6, Math.sin(llx) * 6, lly * 14);
          const jets = 0.5 + 0.32 * Math.sin(latShift * 14.0) + 0.16 * Math.cos(latShift * 31.0) + 0.08 * Math.sin(latShift * 59.0);
          const wisps = n3JS(Math.cos(llx) * 14, Math.sin(llx) * 14, latShift * 26);
          const band = clamp(jets + 0.24 * wisps + vortex, 0, 1);

          // 极区冰青亮冠底色
          const polarCap = rampJS(0.88, 1.38, Math.abs(lat));
          const hVal = clamp(band * (1 - 0.25 * polarCap) + 0.25 * polarCap, 0, 1);

          const o = (rOff + i) << 2;
          macroBytes[o] = (hVal * 255 + 0.5) | 0;
          macroBytes[o + 1] = (clamp(wisps + 0.5, 0, 1) * 255 + 0.5) | 0;
          macroBytes[o + 2] = (polarCap * 255 + 0.5) | 0;
          macroBytes[o + 3] = 255;
        }
      }
      mRow = endM;
      setTimeout(stepBake, 0);
      return;
    }

    const endOut = Math.min(WEATHER_H, outRow + BAKE_ROWS_PER_SLICE * 2);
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
        const p00 = (r0 + x0) << 2;
        const p10 = (r0 + x1) << 2;
        const p01 = (r1 + x0) << 2;
        const p11 = (r1 + x1) << 2;
        const outIdx = (outBase + i) << 2;
        pixels[outIdx] = (macroBytes[p00] * w00 + macroBytes[p10] * w10 + macroBytes[p01] * w01 + macroBytes[p11] * w11 + 0.5) | 0;
        pixels[outIdx + 1] = (macroBytes[p00 + 1] * w00 + macroBytes[p10 + 1] * w10 + macroBytes[p01 + 1] * w01 + macroBytes[p11 + 1] * w11 + 0.5) | 0;
        pixels[outIdx + 2] = (macroBytes[p00 + 2] * w00 + macroBytes[p10 + 2] * w10 + macroBytes[p01 + 2] * w01 + macroBytes[p11 + 2] * w11 + 0.5) | 0;
        pixels[outIdx + 3] = 255;
      }
    }
    outRow = endOut;
    if (outRow < WEATHER_H) {
      setTimeout(stepBake, 0);
    } else {
      onReady(pixels);
    }
  }

  setTimeout(stepBake, 80);
}

function scheduleWeatherUpgrade(THREE, material) {
  if (weatherReady && cachedWeatherTex) {
    material.uniforms.uWeatherTex.value = cachedWeatherTex;
    material.uniforms.uHasWeather.value = 1.0;
    return;
  }
  pendingMaterials.add(material);
  if (weatherScheduled) return;
  weatherScheduled = true;

  if (typeof window !== 'undefined') {
    bakeWeatherAtlasAsync((pixels) => {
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
    });
  }
}

const COMMON_GLSL = /* glsl */ `
  #define VC_PI 3.14159265359
  #define VC_TAU 6.28318530718
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float spow(float x, float e) { return pow(max(x, 1e-5), e); }

  vec3 srgbToLin(vec3 c) {
    return vec3(spow(c.x, 2.2), spow(c.y, 2.2), spow(c.z, 2.2));
  }

  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 uv = (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0;
    vec2 slices = texture2D(uNoiseTex, uv).rg;
    return mix(slices.x, slices.y, f.z);
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
  uniform vec3 uLight;
  varying vec3 vLocalDir;
  varying vec3 vLocalSun;
  varying vec3 vLocalToEye;
  void main() {
    vLocalDir = normalize(position);
    mat3 invModel = transpose(mat3(modelMatrix));
    float lLen = length(uLight);
    vec3 lightW = lLen > 1e-6 ? uLight / lLen : normalize(vec3(-0.68, 0.48, 0.55));
    vLocalSun = normalize(invModel * lightW);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vLocalToEye = normalize(invModel * (cameraPosition - worldPos.xyz));
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLOBE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uNoiseTex;
  uniform sampler2D uDepthTex;
  uniform sampler2D uWeatherTex;
  uniform float uHasWeather;
  uniform float uWeatherTime;
  uniform vec3 uDipoleCenter;
  uniform vec3 uDipoleAxis;

  varying vec3 vLocalDir;
  varying vec3 vLocalSun;
  varying vec3 vLocalToEye;

  ${COMMON_GLSL}

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float ringShadow(vec3 p, vec3 star) {
    if (abs(star.y) < 1e-4) return 1.0;
    float t = -p.y / star.y;
    if (t <= 0.0) return 1.0;
    float r = length(p.xz + star.xz * t);
    if (r < ${RING_INNER.toFixed(2)} || r > ${RING_OUTER.toFixed(2)}) return 1.0;
    float u = (r - ${RING_INNER.toFixed(2)}) / ${(RING_OUTER - RING_INNER).toFixed(2)};
    float tau = texture2D(uDepthTex, vec2(sat(u), 0.5)).r * ${DEPTH_LIMIT.toFixed(2)};
    return exp(-tau / max(0.08, abs(star.y)));
  }

  // 4 层旋转 FBM 域翘曲蓝冰卷云细丝
  vec2 evalIceFilaments(vec3 n) {
    float shear = 0.12 * sin(n.y * 16.0) + 0.05 * cos(n.y * 42.0);
    float drift = uWeatherTime * (0.005 + 0.004 * exp(-5.0 * n.y * n.y));
    vec3 p = n;
    p.xz = rot2(shear + drift) * p.xz;

    vec3 q = p * vec3(10.0, 36.0, 10.0);
    float amp = 0.52;
    for (int k = 0; k < 4; k++) {
      vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(23.1, 14.7, 39.5)) - 0.5);
      q.xz = rot2(w.x * 1.55 * amp) * q.xz;
      q.y += w.y * 2.4 * amp;
      q = q * 1.94 + vec3(4.1, -2.9, 6.8);
      amp *= 0.65;
    }

    float f1 = n3(q * vec3(0.45, 0.90, 0.45));
    float f2 = n3(p * vec3(44.0, 160.0, 44.0) + vec3(f1 * 2.2, 0.0, 0.0));
    float f3 = n3(p * vec3(105.0, 310.0, 105.0) - vec3(f2 * 1.8, f1 * 1.5, 0.0));
    float ridge = sin(q.y * 0.45 + f1 * 4.0 + f2 * 2.5) * 0.5 + 0.5;
    return vec2((f1 - 0.5) * 0.55 + (f2 - 0.5) * 0.45 + (f3 - 0.5) * 0.30, clamp(ridge + (f2 - 0.5) * 0.6, 0.0, 1.0));
  }

  void main() {
    vec3 N = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float lon = (abs(N.x) + abs(N.z)) > 1e-5 ? atan(N.x, N.z) : 0.0;
    float lat = asin(clamp(N.y, -1.0, 1.0));
    vec2 eqUv = vec2(0.5 + lon / VC_TAU + uWeatherTime * 0.0018, 0.5 + lat / VC_PI);

    float band = 0.5;
    float polarCap = smoothstep(0.62, 0.96, abs(N.y));
    if (uHasWeather > 0.5) {
      vec3 atlas = texture2D(uWeatherTex, eqUv).rgb;
      band = atlas.r;
      polarCap = max(polarCap, atlas.b);
    } else {
      band = 0.5 + 0.32 * sin(N.y * 14.0) + 0.14 * (n3(N * 9.0) - 0.5);
    }

    vec2 filC = evalIceFilaments(N);
    vec3 tanSun = normalize(sun - N * clamp(dot(N, sun), -0.95, 0.95) + vec3(1e-5));
    vec2 filS = evalIceFilaments(normalize(N + tanSun * 0.0034));
    float cloudRidgeShadow = clamp(1.0 - (filS.x - filC.x) * 3.0, 0.45, 1.18);

    float hTotal = clamp(band + filC.x * 0.32, 0.0, 1.0);

    // 源自 vela-c/index.js 蓝冰冰巨星经典色板：#08182e -> #2b548f -> #629ed7 -> #c1edf5
    vec3 indigoDeep = srgbToLin(vec3(0.031, 0.094, 0.180));
    vec3 cobaltBelt = srgbToLin(vec3(0.169, 0.329, 0.561));
    vec3 azureMid = srgbToLin(vec3(0.384, 0.620, 0.843));
    vec3 iceCrown = srgbToLin(vec3(0.757, 0.929, 0.961));

    vec3 surf = mix(indigoDeep, cobaltBelt, smoothstep(0.12, 0.48, hTotal));
    surf = mix(surf, azureMid, smoothstep(0.42, 0.78, hTotal));
    surf = mix(surf, iceCrown, smoothstep(0.70, 0.98, hTotal + filC.y * 0.14) + polarCap * 0.25);
    surf *= (0.82 + 0.34 * filC.y) * cloudRidgeShadow;

    float mu = dot(N, sun);
    float shadow = ringShadow(N, sun);
    float lit = spow(sat((mu + 0.08) / 1.08), 0.78);
    float viewN = sat(dot(N, toEye));
    float limb = spow(1.0 - viewN, 2.2);

    vec3 col = surf * (srgbToLin(vec3(0.022, 0.038, 0.085)) + srgbToLin(vec3(0.78, 0.93, 1.06)) * lit * (0.06 + 0.94 * shadow));

    // 天王星式 59° 大倾角、+0.30R 偏心磁偶极（L=2.62）双极光足点脉冲光环
    vec3 rel = N - uDipoleCenter;
    float relLen = length(rel);
    float cosTheta = clamp(dot(rel, uDipoleAxis) / max(relLen, 1e-4), -1.0, 1.0);
    float sin2Theta = max(0.0, 1.0 - cosTheta * cosTheta);
    float lShell = relLen / max(sin2Theta, 0.04);
    float ringShell = exp(-((lShell - 2.62) / 0.36) * ((lShell - 2.62) / 0.36));
    float arcNoise = 0.55 + 0.45 * sin(atan(rel.y, rel.x) * 6.0 + uWeatherTime * 1.15 + n3(N * 14.0) * 4.5);
    float pulse = 0.75 + 0.25 * sin(uWeatherTime * 2.1 + cosTheta * 5.0);

    vec3 footCyan = srgbToLin(vec3(0.451, 0.953, 0.859));   // #73f3db
    vec3 aurViolet = srgbToLin(vec3(0.784, 0.667, 1.0));    // #c8aaff
    vec3 auroraCol = mix(footCyan, aurViolet, smoothstep(0.2, 0.8, abs(cosTheta)));
    col += auroraCol * ringShell * arcNoise * pulse * (0.28 + 0.52 * (1.0 - smoothstep(-0.15, 0.45, mu)));

    // 同步辐射与甲烷 Rayleigh 蓝青边界耀斑
    col += srgbToLin(vec3(0.427, 0.863, 1.0)) * limb * (0.12 + 0.75 * smoothstep(-0.22, 0.45, mu)) * (0.22 + 0.78 * shadow);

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

  ${COMMON_GLSL}

  float planetRingShadow(vec3 p, vec3 star) {
    float span = max(0.0, -dot(star, p));
    float penumbra = 0.003 + 0.018 * span;
    return smoothstep(1.0 - penumbra, 1.0 + penumbra, length(p + star * span));
  }

  void main() {
    vec3 p = vLocalUnitPos;
    float r = length(p.xz);
    if (r < ${RING_INNER.toFixed(2)} || r > ${RING_OUTER.toFixed(2)}) discard;

    float u = (r - ${RING_INNER.toFixed(2)}) / ${(RING_OUTER - RING_INNER).toFixed(2)};
    float baseTau = texture2D(uDepthTex, vec2(sat(u), 0.5)).r * ${DEPTH_LIMIT.toFixed(2)};

    vec3 viewVec = p - vLocalEye;
    float eyeDist = length(viewVec);
    vec3 ray = viewVec / max(eyeDist, 1e-5);
    vec3 star = normalize(vLocalSun);

    float footprint = eyeDist * 0.0014 / max(0.08, abs(ray.y));
    float nearStr = (1.0 - smoothstep(0.08, 0.30, abs(vLocalEye.y))) * (1.0 - smoothstep(0.007, 0.020, footprint));
    float wake = n3(p * vec3(62.0, 0.0, 74.0) + r * 210.0 + vec3(0.0, 0.0, uWeatherTime * 0.04));
    float tau = baseTau * (1.0 + nearStr * 0.55 * (wake - 0.5));

    float mu = max(0.015, abs(ray.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    float mu0 = max(0.04, abs(star.y));
    bool litFace = (ray.y * star.y) < 0.0;
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.34 + 1.24 * scatter) : (0.12 + 1.08 * exp(-1.7 * tau));

    float glint = spow(sat(0.5 + 0.5 * dot(ray, star)), 8.0);
    vec3 iceRing = srgbToLin(mix(vec3(0.42, 0.74, 0.96), vec3(0.84, 0.96, 1.0), sat(tau / 1.1)));
    vec3 flux = iceRing * (reflectance + glint * (1.2 + 2.4 * exp(-1.8 * tau)) * 0.38);
    vec3 col = flux * (0.018 + 0.982 * spot) + srgbToLin(vec3(0.18, 0.44, 0.82)) * 0.09 * sat(tau);

    gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function isVelaCOrbit(target, state) {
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

export function createVelaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaCOrbitGlobe: invalid radius ${radius}`);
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

  const mDipole = DIPOLE_GEO.m;
  const cDipole = DIPOLE_GEO.center;

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uNoiseTex: { value: noiseTex },
      uDepthTex: { value: depthTex },
      uWeatherTex: { value: weatherReady && cachedWeatherTex ? cachedWeatherTex : fallbackWeatherTex },
      uHasWeather: { value: weatherReady && cachedWeatherTex ? 1.0 : 0.0 },
      uWeatherTime: sharedWeatherTime,
      uDipoleCenter: { value: new THREE.Vector3(cDipole[0], cDipole[2], cDipole[1]) },
      uDipoleAxis: { value: new THREE.Vector3(mDipole[0], mDipole[2], mDipole[1]).normalize() },
    },
    vertexShader: GLOBE_VERTEX_SHADER,
    fragmentShader: GLOBE_FRAGMENT_SHADER,
  });

  scheduleWeatherUpgrade(THREE, globeMat);

  const globeGeo = new THREE.SphereGeometry(radius, 96, 64);
  globeGeo.computeBoundingSphere();

  const globe = new THREE.Mesh(globeGeo, globeMat);
  globe.name = 'vela-c-native-globe';
  globe.userData = {
    velaCNativeOrbit: true,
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
  ringMesh.name = 'vela-c-native-rings';
  ringMesh.userData = {
    velaCNativeRing: true,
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
