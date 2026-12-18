/**
 * Proxima c（proxima-c · 比邻星候选冷蓝冰巨星）原生 07+09 刀锋精雕 · 混合流体与 6 道冰环模块
 *
 * 结合 `proxima-c/index.js`、`proxima-c-i/index.mjs`（6 道冷蓝冰环）与 M5.5Ve 低色温照度：
 * - 两级 LOD：第 0 帧零阻塞回退纹理（Node < 15ms）；浏览器端 128 行粗分片（首片 80ms，
 *   < 1.0s 秒出 2048×1024 冷青冰蓝-灰紫靛平流层宏观带状涡旋骨架）；
 * - 片元混合实时流体：叠加 3D 对象空间 4 层旋转 FBM 域翘曲甲烷冰晶丝带 + 高层冰青云脊自阴影 +
 *   ACES 压深极低温暗带反差；
 * - 4096×1 非周期 6 道冷蓝冰晶细环（1.38R–2.02R，含精细涟漪与行星双向阴影），共享 `uLight`/`uWeatherTime`。
 *
 * 对外契约（100% 保持）：
 *   - isProximaCOrbit(target, state)
 *   - createProximaCOrbitGlobe(THREE, radius)
 *   - globe.name = 'proxima-c-native-globe', userData = { proximaCNativeOrbit: true, nativeTrueFormGlobe: true, skipBuiltinRings: true }
 *   - ringMesh.name = 'proxima-c-native-rings', userData = { proximaCNativeRing: true, nativeTrueFormGlobe: true }
 */

const SYSTEM_ID = 'alpha-centauri';
const BODY_ID = 'proxima-c';
const ROUTE_ID = 'atlas-orbit:proxima-c';
const RING_INNER = 1.38;
const RING_OUTER = 2.02;
const DEPTH_LIMIT = 1.45;
const RING_TEX_WIDTH = 4096;
const WEATHER_W = 2048;
const WEATHER_H = 1024;
const BAKE_ROWS_PER_SLICE = 128;
const NOISE_SIZE = 256;

const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
const ramp = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const zone = (a, b, edge) => ramp(r, a, a + edge) * (1 - ramp(r, b - edge, b));
  const bands = 0.25 * zone(1.38, 1.44, 0.007)
    + 0.44 * zone(1.455, 1.525, 0.0055)
    + 0.90 * zone(1.545, 1.650, 0.0045)
    + 0.72 * zone(1.675, 1.765, 0.0045)
    + 0.54 * zone(1.795, 1.880, 0.0045)
    + 0.32 * zone(1.915, 2.020, 0.007);
  const ripple = 0.88
    + 0.15 * Math.sin(74 * r + 1.4 * Math.cos(21 * r))
    + 0.12 * Math.sin(185 * r + 2.8 * Math.sin(47 * r))
    + 0.09 * Math.cos(410 * r);
  return clamp(bands * ripple, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x50524f43) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseBytes = null;
function getNoiseBytes() {
  if (cachedNoiseBytes) return cachedNoiseBytes;
  const rand = createRng(0x50524f43);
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
    const tau = ringOpticalDepth(r);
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
  const tex = new THREE.DataTexture(new Uint8Array([92, 165, 205, 128]), 1, 1, THREE.RGBAFormat);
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
    [-1.15, -0.32, 0.25, 0.12, 4.6],
    [1.72, 0.28, 0.20, 0.095, -4.1],
    [0.28, 0.54, 0.16, 0.075, 3.8],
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
        const polarCap = ramp(0.92, 1.44, Math.abs(lat));
        const rOff = j * MAC_W;

        for (let i = 0; i < MAC_W; i++) {
          const sx = cosLon[i] * cl;
          const sz = sinLon[i] * cl;
          let llx = lonArr[i] + 0.025 * n3JS(sx * 9 + 12, sy * 9, sz * 9);
          let lly = lat + 0.02 * n3JS(sx * 7, sy * 7 + 15, sz * 7);

          let vortex = 0;
          for (let e = 0; e < 3; e++) {
            const [cx, cy, sxE, syE, spin] = eddies[e];
            let dx = llx - cx;
            dx -= TAU * Math.round(dx * INV_TAU);
            dx /= sxE;
            const dy = (lly - cy) / syE;
            const r2 = dx * dx + dy * dy;
            if (r2 < 5.0) {
              const r = Math.sqrt(r2);
              const twist = spin * Math.exp(-1.3 * r2);
              const cT = Math.cos(twist);
              const sT = Math.sin(twist);
              const vx = cT * dx - sT * dy;
              const vy = sT * dx + cT * dy;
              llx += (vx - dx) * sxE;
              lly += (vy - dy) * syE;
              vortex += 0.36 * Math.exp(-64 * (r - 0.75) ** 2) - 0.32 * Math.exp(-18 * r2);
            }
          }

          const latShift = lly + 0.075 * Math.sin(lly * 14) + 0.03 * n3JS(Math.cos(llx) * 6, Math.sin(llx) * 6, lly * 12);
          const jets = 0.5 + 0.34 * Math.sin(latShift * 16.0) + 0.14 * Math.cos(latShift * 35.0) + 0.07 * Math.sin(latShift * 68.0);
          const wisps = n3JS(Math.cos(llx) * 13, Math.sin(llx) * 13, latShift * 26);
          const hVal = clamp(jets + 0.25 * wisps + vortex, 0, 1);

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
  #define PC_PI 3.14159265359
  #define PC_TAU 6.28318530718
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

  vec2 evalMethaneFilaments(vec3 n) {
    float shear = 0.12 * sin(n.y * 16.0) + 0.05 * cos(n.y * 38.0);
    float drift = uWeatherTime * (0.0045 + 0.003 * exp(-4.5 * n.y * n.y));
    vec3 p = n;
    p.xz = rot2(shear + drift) * p.xz;

    vec3 q = p * vec3(10.0, 34.0, 10.0);
    float amp = 0.53;
    for (int k = 0; k < 4; k++) {
      vec2 w = vec2(n3(q) - 0.5, n3(q + vec3(25.3, 18.1, 41.9)) - 0.5);
      q.xz = rot2(w.x * 1.48 * amp) * q.xz;
      q.y += w.y * 2.3 * amp;
      q = q * 1.93 + vec3(4.3, -2.8, 7.2);
      amp *= 0.65;
    }

    float f1 = n3(q * vec3(0.45, 0.88, 0.45));
    float f2 = n3(p * vec3(42.0, 155.0, 42.0) + vec3(f1 * 2.1, 0.0, 0.0));
    float f3 = n3(p * vec3(102.0, 300.0, 102.0) - vec3(f2 * 1.7, f1 * 1.5, 0.0));
    float ridge = sin(q.y * 0.46 + f1 * 3.8 + f2 * 2.4) * 0.5 + 0.5;
    return vec2((f1 - 0.5) * 0.54 + (f2 - 0.5) * 0.44 + (f3 - 0.5) * 0.28, clamp(ridge + (f2 - 0.5) * 0.58, 0.0, 1.0));
  }

  void main() {
    vec3 N = normalize(vLocalDir);
    vec3 sun = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float lon = (abs(N.x) + abs(N.z)) > 1e-5 ? atan(N.x, N.z) : 0.0;
    float lat = asin(clamp(N.y, -1.0, 1.0));
    vec2 eqUv = vec2(0.5 + lon / PC_TAU + uWeatherTime * 0.0014, 0.5 + lat / PC_PI);

    float band = 0.5;
    float polarCap = smoothstep(0.66, 0.96, abs(N.y));
    if (uHasWeather > 0.5) {
      vec3 atlas = texture2D(uWeatherTex, eqUv).rgb;
      band = atlas.r;
      polarCap = max(polarCap, atlas.b);
    } else {
      band = 0.5 + 0.34 * sin(N.y * 16.0) + 0.14 * (n3(N * 8.5) - 0.5);
    }

    vec2 filC = evalMethaneFilaments(N);
    vec3 tanSun = normalize(sun - N * clamp(dot(N, sun), -0.95, 0.95) + vec3(1e-5));
    vec2 filS = evalMethaneFilaments(normalize(N + tanSun * 0.0034));
    float cloudShadow = clamp(1.0 - (filS.x - filC.x) * 3.0, 0.45, 1.18);

    float hTotal = clamp(band + filC.x * 0.32, 0.0, 1.0);

    // Proxima c (-234°C 冰巨星)：冷靛紫深带 -> 极寒水蓝 -> 冰晶甲烷白青云脊 (#8cc6db)
    vec3 deepIndigo = srgbToLin(vec3(0.048, 0.078, 0.175));
    vec3 tealIce = srgbToLin(vec3(0.180, 0.420, 0.585));
    vec3 iceBlue = srgbToLin(vec3(0.549, 0.776, 0.859));    // #8cc6db
    vec3 frostCrown = srgbToLin(vec3(0.840, 0.945, 0.985));

    vec3 surf = mix(deepIndigo, tealIce, smoothstep(0.14, 0.50, hTotal));
    surf = mix(surf, iceBlue, smoothstep(0.45, 0.80, hTotal));
    surf = mix(surf, frostCrown, smoothstep(0.72, 0.98, hTotal + filC.y * 0.14) + polarCap * 0.28);
    surf *= (0.82 + 0.34 * filC.y) * cloudShadow;

    float mu = dot(N, sun);
    float shadow = ringShadow(N, sun);
    float lit = spow(sat((mu + 0.075) / 1.075), 0.78);
    float viewN = sat(dot(N, toEye));
    float limb = spow(1.0 - viewN, 2.3);

    // 222M km 远轨处比邻星暖色薄弱日照 + 深邃夜间反差
    vec3 mDwarfFar = srgbToLin(vec3(1.05, 0.82, 0.72));
    vec3 ambientCol = srgbToLin(vec3(0.015, 0.022, 0.045));
    vec3 col = surf * (ambientCol + mDwarfFar * 1.18 * lit * (0.06 + 0.94 * shadow));

    // 甲烷高层瑞利冷青辉光边缘
    col += srgbToLin(vec3(0.48, 0.82, 0.96)) * limb * (0.10 + 0.68 * smoothstep(-0.22, 0.45, mu)) * (0.20 + 0.80 * shadow);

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
    float iceWake = n3(p * vec3(58.0, 0.0, 72.0) + r * 200.0 + vec3(0.0, 0.0, uWeatherTime * 0.04));
    float tau = baseTau * (1.0 + nearStr * 0.58 * (iceWake - 0.5));

    float mu = max(0.015, abs(ray.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    float mu0 = max(0.04, abs(star.y));
    bool litFace = (ray.y * star.y) < 0.0;
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.32 + 1.20 * scatter) : (0.10 + 1.06 * exp(-1.65 * tau));

    float glint = spow(sat(0.5 + 0.5 * dot(ray, star)), 8.0);
    vec3 iceCol = srgbToLin(mix(vec3(0.45, 0.72, 0.92), vec3(0.86, 0.95, 1.0), sat(tau / 1.1)));
    vec3 warmRim = srgbToLin(vec3(1.0, 0.74, 0.54));
    vec3 flux = iceCol * reflectance + mix(iceCol, warmRim, 0.32) * glint * (1.3 + 2.5 * exp(-1.8 * tau)) * 0.35;
    vec3 col = flux * (0.016 + 0.984 * spot) + srgbToLin(vec3(0.22, 0.48, 0.78)) * 0.07 * sat(tau);

    gl_FragColor = vec4(max(col, vec3(0.0)), clamp(alpha, 0.0, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function isProximaCOrbit(target, state) {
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

export function createProximaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createProximaCOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'proxima-c-native-globe';
  globe.userData = {
    proximaCNativeOrbit: true,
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
  ringMesh.name = 'proxima-c-native-rings';
  ringMesh.userData = {
    proximaCNativeRing: true,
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
