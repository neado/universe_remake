/**
 * Vega c（vega-c · 织女星碎屑盘系虚构冰巨星）原生 07+09 真身球体与青银细环模块
 * （混合实时高频流体 · 4096 天王星式离散窄环升舱版）
 *
 * - 第 0 帧：零延迟返回兜底，Node 冒烟 < 15ms；
 * - 异步热升级（128 行切片，浏览器 < 1s 秒出）：
 *   1) 4096×1 天王星式高反差离散窄冰环光深剖面（1.40R–2.18R，10 条锐利细环 + 微尘纱，零 fwidth）；
 *   2) 768×384 -> 2048×1024 青碧绿松石色至苍青冰晶对流云带、高云氨冰斑与极区冰帽图集；
 * - 片元端实时 3D 4 层旋转 FBM 域翘曲细丝 + 迎风面云脊自阴影 + ACES 深邃暗面反差补偿。
 */

const SYSTEM_ID = 'vega';
const BODY_ID = 'vega-c';
const ROUTE_ID = 'atlas-orbit:vega-c';
const RING_INNER = 1.40;
const RING_OUTER = 2.18;
const DEPTH_LIMIT = 1.8;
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

/** 4096 级天王星式离散窄细环系统 */
function ringOpticalDepth(r) {
  if (!(r >= RING_INNER && r <= RING_OUTER)) return 0;
  const ringlets = 0.26 * bell((r - 1.445) / 0.009)
    + 0.40 * bell((r - 1.522) / 0.007)
    + 0.62 * bell((r - 1.615) / 0.012)
    + 0.46 * bell((r - 1.690) / 0.008)
    + 0.88 * bell((r - 1.795) / 0.016)
    + 0.56 * bell((r - 1.918) / 0.010)
    + 1.35 * bell((r - 2.045) / 0.019)
    + 0.36 * bell((r - 2.125) / 0.008)
    + 0.28 * bell((r - 1.742) / 0.004)
    + 0.32 * bell((r - 1.984) / 0.004);
  const veil = 0.085 * ramp(r, 1.41, 1.48) * (1 - ramp(r, 2.12, 2.17));
  const fine = 0.88 + 0.12 * Math.sin(360 * r);
  return clamp((ringlets + veil) * fine, 0, DEPTH_LIMIT);
}

function createRng(seed = 0x7fd2dc) {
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
  const rand = createRng(0x7fd2dc);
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
    const fine = Math.round(clamp((0.5 + 0.5 * Math.sin(390 * r)) * 255, 0, 255));
    bytes[4 * i] = v;
    bytes[4 * i + 1] = fine;
    bytes[4 * i + 2] = v;
    bytes[4 * i + 3] = 255;
  }
  cachedRingDepthBytes = bytes;
  return cachedRingDepthBytes;
}

function createFallbackWeatherTex(THREE) {
  const tex = new THREE.DataTexture(new Uint8Array([42, 165, 205, 130]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

/** 128 行异步烘焙 768×384 -> 2048×1024 Vega c 青碧冰巨星对流带与极冠图集 */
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
  const lerp = (a, b, t) => a + (b - a) * t;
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

  const MAC_W = 768;
  const MAC_H = 384;
  const TAU = Math.PI * 2;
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

  let mRow = 0;
  let outRow = 0;

  function stepBake() {
    if (mRow < MAC_H) {
      const endM = Math.min(MAC_H, mRow + 128);
      for (let j = mRow; j < endM; j++) {
        const lat0 = (j / (MAC_H - 1) - 0.5) * PI;
        const cl = Math.cos(lat0);
        const sy = Math.sin(lat0);
        const rowOff = j * MAC_W;

        for (let i = 0; i < MAC_W; i++) {
          const px = cosLon[i] * cl;
          const py = sy;
          const pz = sinLon[i] * cl;

          const swirl = fbm3(px * 2.8, py * 5.2, pz * 2.8);
          const fine = fbm3(px * 9 + swirl * 1.8, py * 22 + swirl * 1.8, pz * 9 + swirl * 1.8);
          const lat = lat0 + swirl * 0.045 + fine * 0.016;

          const clouds = 0.50
            + 0.16 * Math.sin(64 * lat + 2.4 * Math.sin(9 * px + 4 * pz))
            + 0.12 * Math.cos(24 * lat + 4 * px)
            + 0.08 * Math.sin(119 * lat + 15 * px)
            + 0.24 * fine;

          const cT = clamp(clouds, 0, 1);
          let rC = lerp(0.065, 0.32, cT);
          let gC = lerp(0.32, 0.69, cT);
          let bC = lerp(0.49, 0.86, cT);

          const spot = bell((lat - 0.34) / 0.08) * bell((lonArr[i] - 0.95) / 0.22);
          if (spot > 0.001) {
            rC = lerp(rC, 0.80, spot * 0.55);
            gC = lerp(gC, 0.96, spot * 0.55);
            bC = lerp(bC, 0.98, spot * 0.55);
          }

          const polarCap = ramp(py + swirl * 0.05, 0.68, 1.24);
          const southMist = ramp(-py, 0.84, 1.38) * 0.45;
          const pBlend = clamp(polarCap * 0.72 + southMist, 0, 1);
          rC = lerp(rC, 0.76, pBlend);
          gC = lerp(gC, 0.94, pBlend);
          bC = lerp(bC, 0.96, pBlend);

          const idx = (rowOff + i) << 2;
          macroBytes[idx] = Math.round(clamp(rC, 0, 1) * 255);
          macroBytes[idx + 1] = Math.round(clamp(gC, 0, 1) * 255);
          macroBytes[idx + 2] = Math.round(clamp(bC, 0, 1) * 255);
          macroBytes[idx + 3] = Math.round(clamp(clouds + spot * 0.4 + pBlend * 0.25, 0, 1) * 255);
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
 * 判断当前 07/09 目标是否为织女星系青蓝冰巨星 Vega c（vega-c）。
 */
export function isVegaCOrbit(target, state) {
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
  const float VC_INNER = ${RING_INNER.toFixed(2)};
  const float VC_OUTER = ${RING_OUTER.toFixed(2)};
  const float VC_MAX_DEPTH = ${DEPTH_LIMIT.toFixed(2)};
  const float VC_TAU = 6.28318530718;
  const float VC_PI = 3.14159265359;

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

  vec3 fetchRingBand(float r) {
    if (r < VC_INNER || r > VC_OUTER) return vec3(0.0);
    float u = (r - VC_INNER) / (VC_OUTER - VC_INNER);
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
  float latShear = 0.10 * sin(n.y * 22.0) + 0.042 * sin(n.y * 50.0 + 0.6) + 0.016 * cos(n.y * 96.0);
  float drift = uWeatherTime * (0.0042 + 0.0032 * exp(-7.0 * n.y * n.y));
  vec3 p = n;
  p.xz = rot2(latShear + drift) * p.xz;

  float amp = 0.55;
  vec3 q = p * vec3(11.0, 42.0, 11.0);
  for (int k = 0; k < 4; k++) {
    vec2 w = vec2(n3(q), n3(q + vec3(29.3, 13.7, 41.1)));
    q.xz = rot2(w.x * 1.42 * amp) * q.xz;
    q.y += w.y * 2.2 * amp;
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
      float obscuration = fetchRingBand(rho).r * VC_MAX_DEPTH;
      trans = exp(-obscuration / max(0.08, abs(sun.y)));
    }
  }

  float limb = max(0.0, dot(N, toEye));
  float mu = dot(N, sun);
  float eqBand = exp(-3.5 * p.y * p.y);

  float lon = (abs(p.x) + abs(p.z)) > 1e-5 ? atan(p.z, p.x) : 0.0;
  float lat = asin(clamp(p.y, -1.0, 1.0));
  vec2 point = vec2(lon / VC_TAU + uWeatherTime * 0.0014, lat / VC_PI) + 0.5;

  vec3 macroSrgb = vec3(0.24, 0.62, 0.78);
  float macroH = 0.50;
  if (uHasWeather > 0.5) {
    vec4 gas = texture2D(uWeatherTex, point);
    macroSrgb = gas.rgb;
    macroH = gas.a;
  } else {
    float band = 0.50 + 0.36 * cos(24.0 * p.y) + 0.14 * n3(p * 8.0);
    macroH = sat(band);
    macroSrgb = mix(vec3(0.08, 0.36, 0.53), vec3(0.32, 0.69, 0.86), macroH);
  }

  vec2 filC = evalTurbulentFilaments(p, eqBand);
  vec3 tanLight = normalize(sun - p * clamp(mu, -0.95, 0.95) + vec3(1e-5));
  vec2 filSun = evalTurbulentFilaments(normalize(p + tanLight * 0.0032), eqBand);
  float cloudSlopeShadow = clamp(1.0 - (filSun.x - filC.x) * 2.8, 0.45, 1.18);

  float fineH = clamp(macroH + filC.x * 0.32, 0.0, 1.0);
  vec3 deepTeal = vec3(0.055, 0.29, 0.46);
  vec3 aquaIce = vec3(0.32, 0.69, 0.86);
  vec3 polarFrost = vec3(0.80, 0.96, 0.98);
  vec3 streakHue = mix(deepTeal, aquaIce, smoothstep(0.16, 0.56, fineH));
  streakHue = mix(streakHue, polarFrost, smoothstep(0.58, 0.90, fineH + filC.y * 0.14));

  vec3 pigmentSrgb = mix(macroSrgb, streakHue, 0.56);
  pigmentSrgb = clamp(pigmentSrgb * (0.82 + 0.34 * filC.y) * cloudSlopeShadow, 0.008, 1.0);
  vec3 tint = srgbToLin(pigmentSrgb);

  float scattered = spow(1.0 - limb, 3.0);
  float diffuse = spow(max(mu, 0.0), 0.56) * (0.65 + 0.35 * spow(limb, 0.36));

  vec3 nightTint = srgbToLin(vec3(0.015, 0.032, 0.056));
  vec3 vegaLight = srgbToLin(vec3(1.04, 1.09, 1.15));
  vec3 col = tint * (nightTint + vegaLight * diffuse * (0.14 + 0.86 * trans));

  col += srgbToLin(vec3(0.32, 0.84, 0.92)) * scattered * (0.14 + 0.86 * smoothstep(-0.34, 0.40, mu));
  col += srgbToLin(vec3(0.76, 0.96, 1.0)) * spow(1.0 - limb, 15.0) * smoothstep(-0.22, 0.36, mu);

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
  if (r < VC_INNER || r > VC_OUTER) discard;

  vec3 viewVec = p - vLocalEye;
  float eyeDist = length(viewVec);
  vec3 viewRay = viewVec / max(eyeDist, 1e-5);
  vec3 sun = normalize(vLocalSun);
  vec3 band = fetchRingBand(r);

  // 解析式足迹估计（纯距眼公式）
  float footprint = eyeDist * 0.0014 / max(0.08, abs(viewRay.y));
  float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
  float wakes = n3(p * vec3(72.0, 0.0, 96.0) + r * 310.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
  float texStrength = nearField * (1.0 - smoothstep(0.006, 0.018, footprint));

  float tau = band.r * VC_MAX_DEPTH * (1.0 + texStrength * 0.85 * wakes);
  float mu = max(0.03, abs(viewRay.y));
  float alpha = clamp(1.0 - exp(-tau / (0.28 + 0.72 * mu)), 0.0, 0.94);
  if (alpha < 0.008) discard;

  float tHit = -dot(p, sun);
  float shadowDist = tHit > 0.0 ? length(p + tHit * sun) : 2.0;
  float visible = smoothstep(0.975, 1.022, shadowDist);

  float forward = spow(sat(0.5 + 0.5 * dot(viewRay, sun)), 6.0);
  float ringletVar = 0.84 + 0.22 * band.g + 0.14 * texStrength * wakes;
  float intensity = (0.64 + 0.36 * spow(abs(sun.y), 0.35) + 0.44 * forward) * ringletVar;

  vec3 paleAqua = srgbToLin(vec3(0.48, 0.82, 0.90));
  vec3 silverFrost = srgbToLin(vec3(0.84, 0.95, 0.98));
  vec3 ringTint = mix(paleAqua, silverFrost, smoothstep(0.15, 0.95, tau));

  vec3 col = ringTint * (0.030 + intensity * visible) * (0.86 + 0.24 * smoothstep(0.0, 1.4, tau));
  gl_FragColor = vec4(max(col, vec3(0.0)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** 创建 Vega c (vega-c) 原生 07/09 真身球体与青银细环 */
export function createVegaCOrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError(`createVegaCOrbitGlobe: invalid radius ${radius}`);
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
  globe.name = 'vega-c-native-globe';
  globe.userData = {
    vegaCNativeOrbit: true,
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
  ringMesh.name = 'vega-c-native-rings';
  ringMesh.userData = {
    vegaCNativeRing: true,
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
