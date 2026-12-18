/**
 * Vela d（vela-d · 船帆脉冲星遗迹尘云巨星）原生 07+09 刀锋精雕 · 混合尘云流体与宽环模块
 *
 * 结合 `vela-d/index.js`（CCM 尘幕双波段消光 V `#a4efeb` / Ks `#ffc38f`）与「重元素超新星尘云条带 / 淡蓝紫尘云宽环」：
 * - 两级 LOD：第 0 帧零阻塞回退纹理（Node < 15ms）；浏览器端 128 行粗分片（首片 80ms，
 *   < 1.0s 秒出 2048×1024 灰钴深紫超新星尘云涡旋与条带骨架）；
 * - 片元混合实时流体：叠加 3D 对象空间 4 层旋转 FBM 域翘曲重元素尘云细丝 + 风暴涡旋脊影 + ACES 高反差压深暗带；
 * - 4096×1 非周期淡蓝紫/Ks 琥珀双色前向散射尘云宽环（1.20R–2.45R），与球面双向自阴影。
 *
 * 对外契约（100% 保持）：
 *   - isVelaDOrbit(target, state)
 *   - createVelaDOrbitGlobe(THREE, radius)
 *   - globe.name = 'vela-d-native-globe', userData = { velaDNativeOrbit: true, nativeTrueFormGlobe: true, skipBuiltinRings: true }
 *   - ringMesh.name = 'vela-d-native-rings', userData = { velaDNativeRing: true, nativeTrueFormGlobe: true }
 */

const SYSTEM_ID = 'vela-pulsar';
const BODY_ID = 'vela-d';
const ROUTE_ID = 'atlas-orbit:vela-d';
const RING_INNER = 1.20;
const RING_OUTER = 2.45;
const DEPTH_LIMIT = 1.9;
const RING_TEX_WIDTH = 4096;
const WEATHER_W = 2048;
const WEATHER_H = 1024;
const BAKE_ROWS_PER_SLICE = 128;
const NOISE_SIZE = 256;

const clamp = (x, a, b) => (x < a ? a : (x > b ? b : x));
const between = (lo, hi, r, d = 0.025) => {
  const t1 = clamp((r - (lo - d)) / (2 * d), 0, 1);
  const t2 = clamp((r - (hi - d)) / (2 * d), 0, 1);
  return (t1 * t1 * (3 - 2 * t1)) * (1 - t2 * t2 * (3 - 2 * t2));
};

function createRng(seed = 0x7e1ad4) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x7e1ad4);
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
    const wisp = 0.80 + 0.20 * Math.sin(74 * r + 1.4 * Math.sin(19 * r)) + 0.11 * Math.cos(193 * r);
    const gapA = Math.abs(r - 1.74);
    const gA = gapA < 0.065 ? (1 - 0.82 * Math.exp(-((gapA / 0.015) ** 2))) : 1;
    const gapB = Math.abs(r - 2.18);
    const gB = gapB < 0.088 ? (1 - 0.72 * Math.exp(-((gapB / 0.020) ** 2))) : 1;
    const veil = between(1.22, 1.54, r, 0.038) * 0.36
      + between(1.52, 1.96, r, 0.022) * 1.18 * gA
      + between(1.98, 2.38, r, 0.044) * 0.48 * gB;
    const tau = clamp(veil * wisp, 0, DEPTH_LIMIT);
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
  const tex = new THREE.DataTexture(new Uint8Array([92, 114, 152, 128]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function bakeWeatherAtlasAsync(onReady) {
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

  const eddies = [
    [-0.78, 0.30, 0.30, 0.14, 4.8],
    [1.62, -0.26, 0.24, 0.11, -4.5],
    [2.54, 0.50, 0.17, 0.08, 4.1],
    [-2.18, -0.58, 0.22, 0.10, -3.9],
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
          let llx = lonArr[i] + 0.03 * n3JS(sx * 8 + 7, sy * 8, sz * 8);
          let lly = lat + 0.022 * n3JS(sx * 6, sy * 6 + 19, sz * 6);

          let vortex = 0;
          for (let e = 0; e < 4; e++) {
            const [cx, cy, sxE, syE, spin] = eddies[e];
            let dx = llx - cx;
            dx -= TAU * Math.round(dx * INV_TAU);
            dx /= sxE;
            const dy = (lly - cy) / syE;
            const r2 = dx * dx + dy * dy;
            if (r2 < 5.2) {
              const r = Math.sqrt(r2);
              const twist = spin * Math.exp(-1.25 * r2);
              const cT = Math.cos(twist);
              const sT = Math.sin(twist);
              const vx = cT * dx - sT * dy;
              const vy = sT * dx + cT * dy;
              llx += (vx - dx) * sxE;
              lly += (vy - dy) * syE;
              vortex += 0.38 * Math.exp(-68 * (r - 0.75) ** 2) - 0.34 * Math.exp(-18 * r2);
            }
          }

          const latWarp = lly + 0.085 * Math.sin(lly * 12) + 0.035 * n3JS(Math.cos(llx) * 5, Math.sin(llx) * 5, lly * 11);
          const belts = 0.5 + 0.34 * Math.cos(latWarp * 15.0) + 0.14 * Math.sin(latWarp * 33.0) + 0.07 * Math.cos(latWarp * 64.0);
          const dustLane = n3JS(Math.cos(llx) * 11 + 5, Math.sin(llx) * 11, latWarp * 24);
          const hVal = clamp(belts + 0.25 * dustLane + vortex, 0, 1);
          const warmMix = clamp(0.45 + 0.45 * Math.sin(latWarp * 11.0 + dustLane * 3.0), 0, 1);

          const o = (rOff + i) << 2;
          macroBytes[o] = (hVal * 255 + 0.5) | 0;
          macroBytes[o + 1] = (warmMix * 255 + 0.5) | 0;
          macroBytes[o + 2] = (clamp(dustLane + 0.5, 0, 1) * 255 + 0.5) | 0;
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
  #define VD_PI 3.14159265359
  #define VD_TAU 6.28318530718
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

  vec2 evalDustFilaments(vec3 n) {
    float shear = 0.13 * sin(n.y * 14.0) + 0.055 * cos(n.y * 36.0);
    float drift = uWeatherTime * (0.004 + 0.003 * exp(-4.0 * n.y * n.y));
    vec3 p = n;
    p.xz = rot2(shear + drift) * p.xz;

    vec3 q = p * vec3(9.5, 32.0, 9.5);
    float amp = 0.54;
    for (int k = 0; k < 4; k++) {
      vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(31.2, 17.4, 43.8)) - 0.5);
      q.xz = rot2(w.x * 1.50 * amp) * q.xz;
      q.y += w.y * 2.2 * amp;
      q = q * 1.92 + vec3(4.7, -3.3, 8.1);
      amp *= 0.65;
    }

    float f1 = n3(q * vec3(0.42, 0.85, 0.42));
    float f2 = n3(p * vec3(40.0, 145.0, 40.0) + vec3(f1 * 2.0, 0.0, 0.0));
    float f3 = n3(p * vec3(96.0, 290.0, 96.0) - vec3(f2 * 1.7, f1 * 1.4, 0.0));
    float ridge = sin(q.y * 0.48 + f1 * 3.6 + f2 * 2.2) * 0.5 + 0.5;
    return vec2((f1 - 0.5) * 0.52 + (f2 - 0.5) * 0.44 + (f3 - 0.5) * 0.28, clamp(ridge + (f2 - 0.5) * 0.55, 0.0, 1.0));
  }

  void main() {
    vec3 N = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float lon = (abs(N.x) + abs(N.z)) > 1e-5 ? atan(N.x, N.z) : 0.0;
    float lat = asin(clamp(N.y, -1.0, 1.0));
    vec2 eqUv = vec2(0.5 + lon / VD_TAU + uWeatherTime * 0.0014, 0.5 + lat / VD_PI);

    float band = 0.5;
    float warmMix = 0.4;
    if (uHasWeather > 0.5) {
      vec3 atlas = texture2D(uWeatherTex, eqUv).rgb;
      band = atlas.r;
      warmMix = atlas.g;
    } else {
      band = 0.5 + 0.34 * cos(N.y * 15.0) + 0.14 * (n3(N * 8.0) - 0.5);
    }

    vec2 filC = evalDustFilaments(N);
    vec3 tanSun = normalize(sun - N * clamp(dot(N, sun), -0.95, 0.95) + vec3(1e-5));
    vec2 filS = evalDustFilaments(normalize(N + tanSun * 0.0034));
    float cloudShadow = clamp(1.0 - (filS.x - filC.x) * 3.1, 0.44, 1.18);

    float hTotal = clamp(band + filC.x * 0.34, 0.0, 1.0);

    // 超新星重元素尘云色板 + vela-d/index.js 双波段微光 (#a4efeb V / #ffc38f Ks 烟金夹杂)
    vec3 sootDeep = srgbToLin(vec3(0.058, 0.065, 0.125));
    vec3 slateDust = srgbToLin(vec3(0.240, 0.295, 0.460));
    vec3 steelBlue = srgbToLin(vec3(0.510, 0.620, 0.840));
    vec3 cyanVeil = srgbToLin(vec3(0.643, 0.937, 0.922));   // #a4efeb
    vec3 ironGold = srgbToLin(vec3(0.840, 0.580, 0.440));   // 近红外 Ks 重元素暗金暖丝

    vec3 surf = mix(sootDeep, slateDust, smoothstep(0.14, 0.50, hTotal));
    surf = mix(surf, steelBlue, smoothstep(0.45, 0.80, hTotal));
    surf = mix(surf, cyanVeil, smoothstep(0.72, 0.98, hTotal + filC.y * 0.15) * 0.62);
    surf = mix(surf, ironGold, warmMix * smoothstep(0.42, 0.88, filC.y) * 0.26);
    surf *= (0.80 + 0.36 * filC.y) * cloudShadow;

    float mu = dot(N, sun);
    float shadow = ringShadow(N, sun);
    float lit = spow(sat((mu + 0.075) / 1.075), 0.78);
    float viewN = sat(dot(N, toEye));
    float limb = spow(1.0 - viewN, 2.3);

    vec3 col = surf * (srgbToLin(vec3(0.018, 0.022, 0.048)) + srgbToLin(vec3(0.82, 0.92, 1.05)) * lit * (0.06 + 0.94 * shadow));
    col += srgbToLin(vec3(0.48, 0.62, 0.88)) * limb * (0.10 + 0.68 * smoothstep(-0.22, 0.46, mu)) * (0.20 + 0.80 * shadow);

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
    float penumbra = 0.0035 + 0.022 * span;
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
    float nearStr = (1.0 - smoothstep(0.08, 0.30, abs(vLocalEye.y))) * (1.0 - smoothstep(0.007, 0.022, footprint));
    float dustWisp = n3(p * vec3(52.0, 0.0, 66.0) + r * 180.0 + vec3(0.0, 0.0, uWeatherTime * 0.035));
    float tau = baseTau * (1.0 + nearStr * 0.65 * (dustWisp - 0.5));

    float mu = max(0.015, abs(ray.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    float mu0 = max(0.04, abs(star.y));
    bool litFace = (ray.y * star.y) < 0.0;
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.30 + 1.18 * scatter) : (0.10 + 1.04 * exp(-1.6 * tau));

    float forwardGlow = spow(sat(0.5 + 0.5 * dot(ray, star)), 7.5) * (1.35 + 2.8 * exp(-1.7 * tau));
    vec3 ringV = srgbToLin(vec3(0.643, 0.937, 0.922));
    vec3 ringK = srgbToLin(vec3(0.760, 0.620, 0.880));
    vec3 ringGold = srgbToLin(vec3(1.0, 0.765, 0.561));
    vec3 hue = mix(ringK, ringV, sat(tau / 1.25));
    vec3 flux = hue * reflectance + mix(hue, ringGold, 0.45) * forwardGlow * 0.34;
    vec3 col = flux * (0.016 + 0.984 * spot) + srgbToLin(vec3(0.24, 0.30, 0.52)) * 0.08 * sat(tau);

    gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function isVelaDOrbit(target, state) {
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

export function createVelaDOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVelaDOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'vela-d-native-globe';
  globe.userData = {
    velaDNativeOrbit: true,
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
  ringMesh.name = 'vela-d-native-rings';
  ringMesh.userData = {
    velaDNativeRing: true,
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
