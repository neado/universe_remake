// Sirius III (sirius-3 · 天狼星 III 宽环气巨星) 原生 07 沙盘与 09 超级近轨「两级 LOD 真身」模块
// - 第 0 帧：零延迟返回兜底纹理，Node 环境 < 15ms 完成实例化；
// - 异步热升级：
//   1) 4096×1 非周期环带与 13 条窄环缝、10 条细亮环、对数涟漪精雕剖面贴图；
//   2) 浏览器端分片异步烘焙 2048×1024 原装 `scene.mjs` `weather` 流体级联湍流云带贴图
//      （5 重非对称椭圆涡旋 `eddy` + 5 级剪切平流级联 + 纤维丝缕 + 极区喷流），
//      与 1.08R–2.70R 宽环共享 `uLight`、`uWeatherTime`，实现精准双向环影与螺旋冰尾迹！

const SYSTEM_ID = 'sirius';
const BODY_ID = 'sirius-3';
const ROUTE_ID = 'atlas-orbit:sirius-3';
const RING_INNER_RATIO = 1.08;
const RING_OUTER_RATIO = 2.70;
const RING_PROFILE_WIDTH = 4096;
const WEATHER_W = 2048;
const WEATHER_H = 1024;

function createRng(seed = 94727) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let cachedNoiseData = null;
function getNoiseLatticeBytes() {
  if (cachedNoiseData) return cachedNoiseData;
  const image = new Uint8Array(256 * 256 * 4);
  const rand = createRng(94727);
  for (let i = 0; i < image.length; i += 4) {
    image[i] = Math.floor(rand() * 256);
    image[i + 2] = Math.floor(rand() * 256);
    image[i + 3] = 255;
  }
  for (let i = 0; i < 65536; i += 1) {
    const x = (i + 37) & 255;
    const y = ((i >> 8) + 17) & 255;
    image[4 * i + 1] = image[4 * (x + 256 * y)];
  }
  cachedNoiseData = image;
  return cachedNoiseData;
}

let cachedRingProfile = null;
function getRingProfileBytes() {
  if (cachedRingProfile) return cachedRingProfile;
  const width = RING_PROFILE_WIDTH;
  const map = new Uint8Array(width * 4);
  const rand = createRng(94727);
  const radii = [
    [1.12, 1.36, 0.048, 0.18, 0.09],
    [1.27, 1.465, 0.21, 0.33, 0.035],
    [1.486, 1.585, 0.52, 0.62, 0.004],
    [1.59, 1.738, 1.15, 0.91, 0.017],
    [1.74, 1.88, 1.8, 0.58, 0.017],
    [1.79, 1.908, 0.61, 0.84, 0.001],
    [1.929, 1.999, 0.059, 0.27, 0.016],
    [2.016, 2.327, 0.44, 0.81, 0.004],
    [2.332, 2.357, 0.36, 0.43, 0.003],
    [2.37, 2.432, 0.22, 0.55, 0.029],
    [2.461, 2.477, 0.106, 0.2, 0.007],
    [2.48, 2.67, 0.017, 0.1, 0.115],
  ];
  const gaps = [
    [1.33, 0.008, 0.83], [1.419, 0.013, 0.95], [1.522, 0.009, 0.95], [1.636, 0.01, 0.61],
    [1.683, 0.002, 0.98], [1.76, 0.004, 0.92], [1.87, 0.005, 0.98], [1.895, 0.001, 0.93],
    [2.123, 0.005, 0.77], [2.223, 0.017, 0.97], [2.26, 0.003, 0.96], [2.296, 0.002, 0.79],
    [2.397, 0.006, 0.9],
  ];
  const thin = [
    [1.19, 0.0012, 0.09], [1.43, 0.001, 0.51], [1.48, 0.002, 0.22], [1.938, 0.001, 0.48],
    [1.994, 0.002, 0.39], [2.226, 0.001, 0.27], [2.365, 0.0017, 0.36], [2.47, 0.001, 0.44],
    [2.526, 0.002, 0.085], [2.546, 0.001, 0.07],
  ];
  const rnd = Array.from({ length: width }, () => rand() - 0.5);
  const spectrum = (i, f) => {
    const idx = Math.floor(i / f);
    return rnd[idx] * 0.7 + rnd[(idx + 37) % width] * 0.3;
  };
  for (let i = 0; i < width; i += 1) {
    const r = ((i + 0.5) / width) * 3.0;
    const gauss = (u, w) => Math.exp(-(((r - u) / w) ** 2));
    let tau = 0;
    let warm = 0;
    for (const [lo, hi, t, h, w] of radii) {
      const v = Math.max(0, Math.min(1, (r - lo) / w, (hi - r) / w));
      if (v > 0) {
        tau += t * v;
        warm = h;
      }
    }
    const striae = spectrum(i, 1) * 0.37 + spectrum(i, 3) * 0.45
      + spectrum(i, 10) * 0.43 + spectrum(i, 26) * 0.37;
    const ripple = Math.sin(60 * Math.log(Math.abs(r - 1.91) + 0.016)) * 0.083
      + 0.072 * Math.cos(570 * r);
    tau *= Math.max(0.03, 1 + striae + ripple);
    for (const [u, w, d] of gaps) tau *= 1 - d * gauss(u, w);
    for (const [u, w, d] of thin) tau += d * gauss(u, w);
    const brightness = 0.75 + striae * 0.56 + 0.1 * Math.cos(73 * r) + ripple * 0.43;
    map[i * 4] = Math.round(Math.min(255, Math.sqrt(Math.max(0, tau) / 4) * 255));
    map[i * 4 + 1] = Math.round(255 * Math.min(1, Math.max(0, warm + striae * 0.37)));
    map[i * 4 + 2] = Math.round(255 * Math.max(0, Math.min(1, brightness)));
    map[i * 4 + 3] = 255;
  }
  cachedRingProfile = map;
  return cachedRingProfile;
}

let cachedWeatherTex = null;
let weatherReady = false;
let weatherScheduled = false;
const pendingMaterials = new Set();

function createFallbackWeatherTex(THREE) {
  const data = new Uint8Array([32, 125, 190, 140]);
  const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

// 100% 移植 sirius-3/scene.mjs L33-84 的五重椭圆涡旋 + 5 级级联平流流体云带异步烘焙
function bakeWeatherAtlasAsync(onReady) {
  const grain = getNoiseLatticeBytes();
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const ease = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstepJS = (a, b, x) => ease(clamp01((x - a) / (b - a)));

  function n3JS(x, y, z) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    const fx = ease(x - ix);
    const fy = ease(y - iy);
    const fz = ease(z - iz);
    const u = ((ix + fx + 37 * iz) % 256 + 256) % 256;
    const v = ((iy + fy + 17 * iz) % 256 + 256) % 256;
    const x0 = Math.floor(u) & 255;
    const y0 = Math.floor(v) & 255;
    const x1 = (x0 + 1) & 255;
    const y1 = (y0 + 1) & 255;
    const tx = u - Math.floor(u);
    const ty = v - Math.floor(v);
    const s00 = grain[4 * (x0 + 256 * y0)] / 255;
    const s10 = grain[4 * (x1 + 256 * y0)] / 255;
    const s01 = grain[4 * (x0 + 256 * y1)] / 255;
    const s11 = grain[4 * (x1 + 256 * y1)] / 255;
    const rVal = lerp(lerp(s00, s10, tx), lerp(s01, s11, tx), ty);
    const g00 = grain[4 * (x0 + 256 * y0) + 1] / 255;
    const g10 = grain[4 * (x1 + 256 * y0) + 1] / 255;
    const g01 = grain[4 * (x0 + 256 * y1) + 1] / 255;
    const g11 = grain[4 * (x1 + 256 * y1) + 1] / 255;
    const gVal = lerp(lerp(g00, g10, tx), lerp(g01, g11, tx), ty);
    return lerp(rVal, gVal, fz) - 0.5;
  }

  function cloudsJS(px, py, pz) {
    return n3JS(px, py, pz)
      + 0.55 * n3JS(2.08 * px + 17, 2.08 * py + 17, 2.08 * pz + 17)
      + 0.32 * n3JS(4.13 * px - 11, 4.13 * py - 11, 4.13 * pz - 11)
      + 0.19 * n3JS(8.45 * px, 8.45 * py, 8.45 * pz)
      + 0.089 * n3JS(16.7 * px - 2, 16.7 * py - 2, 16.7 * pz - 2);
  }

  const eddies = [
    [1.86, 0.20, 0.278, 0.128, 5.0],
    [1.40, 0.46, 0.109, 0.060, -3.8],
    [2.47, -0.54, 0.175, 0.080, 4.4],
    [-0.40, -0.19, 0.235, 0.145, -4.7],
    [-2.23, 0.61, 0.206, 0.086, 4.7],
  ];

  const pixels = new Uint8Array(WEATHER_W * WEATHER_H * 4);
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  let row = 0;

  function stepRows() {
    const endRow = Math.min(WEATHER_H, row + 32);
    for (let j = row; j < endRow; j += 1) {
      const lat = (j / (WEATHER_H - 1) - 0.5) * PI;
      const cl = Math.cos(lat);
      const sy = Math.sin(lat);
      for (let i = 0; i < WEATHER_W; i += 1) {
        const lon = (i / WEATHER_W - 0.5) * TAU;
        const sx = Math.cos(lon) * cl;
        const sz = Math.sin(lon) * cl;

        let llx = lon + 0.018 * cloudsJS(sx * 11 + 99, sy * 11 + 99, sz * 11 + 99);
        let lly = lat + 0.018 * cloudsJS(sx * 7, sy * 7, sz * 7);

        let vortex = 0;
        for (let eIdx = 0; eIdx < eddies.length; eIdx += 1) {
          const [cx, cy, sxE, syE, spin] = eddies[eIdx];
          let dx = llx - cx;
          dx = Math.atan2(Math.sin(dx), Math.cos(dx)) / sxE;
          const dy = (lly - cy) / syE;
          const r = Math.hypot(dx, dy);
          if (r <= 2.35) {
            const twist = spin * Math.exp(-1.3 * r * r);
            const cT = Math.cos(twist);
            const sT = Math.sin(twist);
            const vx = cT * dx - sT * dy;
            const vy = sT * dx + cT * dy;
            llx += (vx - dx) * sxE;
            lly += (vy - dy) * syE;
            vortex += 0.32 * Math.exp(-70 * (r - 0.77) * (r - 0.77))
              - 0.36 * Math.exp(-20 * r * r)
              + 0.12 * Math.exp(-3 * r * r) * Math.sin(38 * r + vx * 4);
          }
        }

        const cLat = Math.cos(lly);
        let px = Math.cos(llx) * cLat;
        let py = Math.sin(llx) * cLat;
        let pz = lly;
        const shear = 0.105 * Math.sin(lly * 16) + 0.048 * Math.sin(lly * 38 + 0.5) + 0.009 * Math.cos(lly * 71 + 0.9);
        const cSh = Math.cos(shear);
        const sSh = Math.sin(shear);
        const rx = cSh * px - sSh * py;
        const ry = sSh * px + cSh * py;
        px = rx;
        py = ry;

        for (let oct = 0; oct < 5; oct += 1) {
          const f = 7 * (1 << oct);
          const wx = n3JS(px * f, py * f, pz * f * 1.85);
          const wy = n3JS(px * f + 44, py * f + 44, pz * f * 1.85 + 44);
          const rotA = 1.58 * wx / f;
          const cR = Math.cos(rotA);
          const sR = Math.sin(rotA);
          const nx = cR * px - sR * py;
          const ny = sR * px + cR * py;
          px = nx;
          py = ny;
          pz += 0.66 * wy / f;
        }

        const v = pz + 0.012 * n3JS(sx * 6, sy * 6, sz * 6);
        const fibers = cloudsJS(px * 21, py * 21, pz * 105);
        const streaks = cloudsJS(px * 53 + 200, py * 53 + 200, pz * 220 + 200);
        const bands = 0.16 * Math.cos(14 * v - 0.5) + 0.10 * Math.sin(22 * v + 1.4)
          + 0.085 * Math.cos(42 * v + 0.6) + 0.044 * Math.sin(107 * v) + 0.061 * Math.cos(66 * v - 1.7);
        let heights = 0.42 + bands + 0.26 * fibers + 0.10 * streaks + vortex;

        const polar = smoothstepJS(1.08, 1.56, Math.abs(lat));
        let jet = 0;
        if (polar > 0.001) {
          jet = 0.085 * cloudsJS(sx * 43, sy * 43, sz * 43) + 0.035 * cloudsJS(sx * 177, sy * 177, sz * 177);
          heights = lerp(heights, 0.23 + 0.14 * Math.sin(48 * v) + jet, polar);
        }

        const dark = smoothstepJS(0.38, 0.82, heights);
        const midT = smoothstepJS(0.10, 0.56, heights);
        let rC = lerp(0.032, 0.115, midT);
        let gC = lerp(0.125, 0.490, midT);
        let bC = lerp(0.275, 0.700, midT);
        rC = lerp(rC, 0.91, dark);
        gC = lerp(gC, 0.97, dark);
        bC = lerp(bC, 0.99, dark);
        const goldMix = smoothstepJS(0.36, 0.58, fibers + 0.3 * streaks);
        rC += 0.13 * goldMix + 0.10 * (streaks + jet);
        gC += 0.075 * goldMix + 0.17 * (streaks + jet);
        bC += -0.015 * goldMix + 0.21 * (streaks + jet);

        const idx = 4 * (j * WEATHER_W + i);
        pixels[idx] = Math.round(clamp01(rC) * 255);
        pixels[idx + 1] = Math.round(clamp01(gC) * 255);
        pixels[idx + 2] = Math.round(clamp01(bC) * 255);
        pixels[idx + 3] = Math.round(clamp01(heights) * 255);
      }
    }
    row = endRow;
    if (row < WEATHER_H) {
      setTimeout(stepRows, 0);
    } else {
      onReady(pixels);
    }
  }
  setTimeout(stepRows, 16);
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

const SHARED_NOISE_GLSL = /* glsl */ `
  const float S3_PI = 3.141592654;
  const float S3_TAU = 6.283185307;
  float sat(float x) { return clamp(x, 0.0, 1.0); }
  float sq(float x) { return x * x; }
  float spow(float x, float e) { return pow(max(x, 1e-5), e); }

  vec3 srgbToLin(vec3 c) {
    return c * (c * (c * 0.305306011 + 0.682171111) + 0.012522878);
  }

  vec3 grainField(vec2 p) {
    return texture2D(uGrain, (p + 0.5) / 256.0).rgb;
  }
  float n3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec2 slices = grainField(i.xy + f.xy + vec2(37.0, 17.0) * i.z).rg;
    return mix(slices.x, slices.y, f.z) - 0.5;
  }
  float clouds(vec3 p) {
    return n3(p)
      + 0.55 * n3(2.08 * p + 17.0)
      + 0.32 * n3(4.13 * p - 11.0)
      + 0.19 * n3(8.45 * p)
      + 0.089 * n3(16.7 * p - 2.0);
  }
  float depthAt(vec3 band) {
    return 4.0 * band.x * band.x;
  }
  vec3 queryRingProfile(float r) {
    return texture2D(uRingProfile, vec2(clamp(r / 3.0, 0.0, 1.0), 0.5)).rgb;
  }
`;

const GLOBE_VERTEX_SHADER = /* glsl */ `
  uniform vec3 uLight;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;
  void main() {
    vLocalDir = normalize(position);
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
  uniform sampler2D uGrain;
  uniform sampler2D uRingProfile;
  uniform sampler2D uWeatherTex;
  uniform float uHasWeather;
  uniform float uWeatherTime;
  varying vec3 vLocalDir;
  varying vec3 vLocalToEye;
  varying vec3 vLocalSun;

  ${SHARED_NOISE_GLSL}

  float ringTransmittance(vec3 p, vec3 star) {
    if (abs(star.y) < 1e-4) return 1.0;
    float t = -p.y / star.y;
    if (t <= 0.0) return 1.0;
    float radius = length(p.xz + star.xz * t);
    if (radius > 2.72 || radius < 1.09) return 1.0;
    float opacity = depthAt(queryRingProfile(radius));
    return exp(-opacity / max(0.08, abs(star.y)));
  }

  void main() {
    vec3 n = normalize(vLocalDir);
    vec3 star = normalize(vLocalSun);
    vec3 toEye = normalize(vLocalToEye);

    float nl = dot(n, star);
    float nv = sat(dot(n, toEye));
    float shadow = ringTransmittance(n, star);
    float lit = spow(sat((nl + 0.075) / 1.075), 0.72);
    float limb = spow(1.0 - nv, 1.83);

    vec3 pigmentSrgb = vec3(0.18, 0.48, 0.74);
    if (uHasWeather > 0.5) {
      float lon = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.z, n.x) : 0.0;
      float lat = asin(clamp(n.y, -1.0, 1.0));
      vec2 point = vec2(lon / S3_TAU + uWeatherTime * 0.0014, lat / S3_PI) + 0.5;
      vec4 gas = texture2D(uWeatherTex, point);
      float fineSheen = n3(n * 24.0 + vec3(uWeatherTime * 0.012, 0.0, 0.0)) * 0.07;
      pigmentSrgb = max(vec3(0.02), gas.rgb + fineSheen);
    } else {
      float band = 0.5 + 0.38 * cos(16.0 * n.y) + 0.12 * n3(n * 8.0);
      pigmentSrgb = mix(vec3(0.032, 0.125, 0.275), vec3(0.75, 0.90, 0.96), sat(band));
    }

    vec3 reflected = srgbToLin(pigmentSrgb) * vec3(0.67, 0.97, 1.12) * (1.25 - 0.17 * limb);

    float eqGlow = exp(-6.0 * abs(n.y)) * 0.57 + 0.12;
    vec3 c = reflected * (0.025 + 0.072 * eqGlow + 0.03 * sat(nl));
    c += reflected * lit * (0.10 + 0.90 * shadow);

    float terminator = exp(-abs(nl) * 15.0);
    c += srgbToLin(vec3(0.12, 0.255, 0.34)) * terminator * 0.19 * shadow;

    float rim = smoothstep(-0.23, 0.42, nl);
    vec3 iceAtmo = srgbToLin(vec3(0.21, 0.48, 0.92));
    c += iceAtmo * limb * (0.11 + 0.59 * rim) * (0.24 + 0.76 * shadow);
    c += srgbToLin(vec3(0.46, 0.83, 1.0)) * spow(1.0 - nv, 7.0) * (0.025 + 0.80 * rim) * (0.20 + 0.80 * shadow);

    // 极区青绿极光
    float absLat = asin(abs(n.y));
    if (absLat > 0.76 && nl < 0.4) {
      float lonA = (abs(n.x) + abs(n.z)) > 1e-5 ? atan(n.z, n.x) : 0.0;
      float thin = 1.10 + 0.091 * sin(3.0 * lonA + 0.72) + 0.064 * clouds(n * 11.0) + 0.026 * n3(n * 44.0);
      float ripple = sat(0.46 + 0.82 * clouds(n * 8.0) + 0.19 * n3(n * 45.0));
      float veil = (1.0 - smoothstep(-0.39, 0.04, nl)) * (0.26 + 0.87 * ripple);
      c += srgbToLin(vec3(0.042, 0.49, 0.39)) * exp(-44.0 * abs(absLat - thin)) * veil;
      c += srgbToLin(vec3(0.018, 0.15, 0.32)) * exp(-16.0 * abs(absLat - thin - 0.055)) * veil;
    }

    gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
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
  uniform sampler2D uGrain;
  uniform sampler2D uRingProfile;
  uniform float uWeatherTime;
  varying vec3 vLocalUnitPos;
  varying vec3 vLocalEye;
  varying vec3 vLocalSun;

  ${SHARED_NOISE_GLSL}

  float planetRingShadow(vec3 p, vec3 star) {
    float span = max(0.0, -dot(star, p));
    float penumbra = 0.003 + 0.019 * span;
    return smoothstep(1.0 - penumbra, 1.0 + penumbra, length(p + star * span));
  }

  void main() {
    vec3 p = vLocalUnitPos;
    float r = length(p.xz);
    float footprint = fwidth(r);
    if (r < ${RING_INNER_RATIO.toFixed(2)} || r > ${RING_OUTER_RATIO.toFixed(2)}) discard;

    vec3 ray = normalize(p - vLocalEye);
    vec3 star = normalize(vLocalSun);
    vec3 band = queryRingProfile(r);

    // 近距螺旋冰尾迹细节，随像素尺度平滑消隐防摩尔纹
    float eyeDist = length(p - vLocalEye);
    float nearField = (1.0 - smoothstep(0.06, 0.28, abs(vLocalEye.y))) * (1.0 - smoothstep(2.9, 5.2, eyeDist));
    float wakes = n3(p * vec3(81.0, 0.0, 109.0) + r * 340.0 + vec3(0.0, 0.0, uWeatherTime * 0.05));
    float texStrength = nearField * (1.0 - smoothstep(0.006, 0.016, footprint));

    float tau = depthAt(band) * (1.0 + texStrength * 0.9 * wakes);
    float warmth = band.g * (1.0 - 0.49 * texStrength);
    float bright = band.b + texStrength * (0.29 * wakes + 0.11 * n3(p * 381.0));

    float mu = max(0.015, abs(ray.y));
    float mu0 = max(0.04, abs(star.y));
    float alpha = 1.0 - exp(-tau / mu);
    if (alpha < 0.008) discard;

    float spot = planetRingShadow(p, star);
    bool litFace = (ray.y * star.y) < 0.0;
    float glint = spow(sat(0.5 + 0.5 * dot(ray, star)), 9.0);
    float forwardGlow = glint * (1.5 + 3.6 * exp(-2.0 * tau));
    float scatter = mu0 / (mu0 + mu);
    float reflectance = litFace ? (0.32 + 1.24 * scatter) : (0.10 + 1.12 * exp(-1.75 * tau));

    vec3 hue = srgbToLin(mix(vec3(0.27, 0.55, 0.98), vec3(1.13, 0.76, 0.49), smoothstep(0.12, 0.97, warmth)));
    vec3 grains = mix(hue, srgbToLin(vec3(1.0, 0.94, 0.83)), smoothstep(0.75, 1.0, bright) * 0.76);
    float albedo = bright * (0.68 + 0.39 * smoothstep(0.11, 0.55, tau));
    vec3 flux = grains * albedo * reflectance;
    flux += srgbToLin(mix(vec3(0.65, 0.82, 1.0), vec3(1.0, 0.67, 0.35), warmth)) * forwardGlow * (0.24 + 0.52 * bright);

    float shine = sq(sat(1.0 - (r - 1.05) / 1.62));
    vec3 c = flux * (0.018 + 0.982 * spot) + srgbToLin(vec3(0.21, 0.48, 0.92)) * bright * (0.042 + 0.28 * shine);
    c += texStrength * srgbToLin(vec3(0.38, 0.62, 1.0)) * spot * smoothstep(0.28, 0.43, wakes);

    gl_FragColor = vec4(max(c, vec3(0.0)), clamp(alpha, 0.0, 0.98));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * 判断当前近轨目标是否为天狼星官方目录中的 Sirius III。
 */
export function isSirius3Orbit(target, state) {
  const body = target?.body ?? target;
  const sys = state?.systemSpec;
  if (!target || !body || state?.procedural) return false;
  if (sys && (sys.id !== SYSTEM_ID || sys.isCatalogPreset !== true || sys.procedural)) return false;
  const sysId = target.systemId ?? body.systemId ?? sys?.id;
  if (sysId !== SYSTEM_ID) return false;
  return Boolean(
    target.id === BODY_ID
    && body.id === BODY_ID
    && !target.isMoon && !body.isMoon
    && !target.isStar && !body.isStar
    && target.parentId == null && body.parentId == null
    && !target.procedural && !body.procedural
    && [target.route, body.route].every((r) => r == null || r === ROUTE_ID),
  );
}

/**
 * 构造 Sirius III 原生 09/07 真身球体与同轴暖冰尘宽环。
 */
export function createSirius3OrbitGlobe(THREE, radius) {
  if (!THREE || !Number.isFinite(radius) || radius <= 0) {
    throw new RangeError('Sirius III globe requires THREE and a positive finite radius');
  }

  const grainTex = new THREE.DataTexture(getNoiseLatticeBytes().slice(), 256, 256, THREE.RGBAFormat);
  grainTex.wrapS = THREE.RepeatWrapping;
  grainTex.wrapT = THREE.RepeatWrapping;
  grainTex.magFilter = THREE.LinearFilter;
  grainTex.minFilter = THREE.LinearFilter;
  grainTex.generateMipmaps = false;
  grainTex.needsUpdate = true;

  const ringProfileTex = new THREE.DataTexture(
    getRingProfileBytes().slice(),
    RING_PROFILE_WIDTH,
    1,
    THREE.RGBAFormat,
  );
  ringProfileTex.wrapS = THREE.ClampToEdgeWrapping;
  ringProfileTex.wrapT = THREE.ClampToEdgeWrapping;
  ringProfileTex.magFilter = THREE.LinearFilter;
  ringProfileTex.minFilter = THREE.LinearFilter;
  ringProfileTex.generateMipmaps = false;
  ringProfileTex.needsUpdate = true;

  const fallbackWeatherTex = createFallbackWeatherTex(THREE);
  const sharedLight = { value: new THREE.Vector3(-0.68, 0.48, 0.55).normalize() };
  const sharedWeatherTime = { value: 0 };

  const globeMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uGrain: { value: grainTex },
      uRingProfile: { value: ringProfileTex },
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
  globe.name = 'sirius-3-native-globe';
  globe.userData.sirius3NativeOrbit = true;
  globe.userData.nativeTrueFormGlobe = true;
  globe.userData.skipBuiltinRings = true;

  const ringGeo = new THREE.RingGeometry(radius * RING_INNER_RATIO, radius * RING_OUTER_RATIO, 192, 4);
  ringGeo.rotateX(-Math.PI * 0.5);
  ringGeo.computeBoundingSphere();

  const ringMat = new THREE.ShaderMaterial({
    uniforms: {
      uLight: sharedLight,
      uGrain: { value: grainTex },
      uRingProfile: { value: ringProfileTex },
      uWeatherTime: sharedWeatherTime,
      uPlanetRadius: { value: radius },
    },
    vertexShader: RING_VERTEX_SHADER,
    fragmentShader: RING_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true },
  });

  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.name = 'sirius-3-native-rings';
  ringMesh.userData = {
    sirius3NativeRing: true,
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
    grainTex.dispose();
    ringProfileTex.dispose();
  });

  return globe;
}
